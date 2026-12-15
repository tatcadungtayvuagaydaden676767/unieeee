import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import type { ApiClient } from '@/shared/api/useApiClient';
import type { AcademicTermResponse, CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { formatScheduleSlotsVi } from '@/shared/lib/scheduleBitmask';
import { translateTermStatus } from '@/shared/lib/formatters';
import { ProblemAlert } from '@/shared/ui/ProblemAlert';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import type { LecturerProfileResponse } from '../operationsApi';
import { QuantityPicker } from './QuantityPicker';
import { createRows, existingRow, grouped, type Plan, type Quantity, type Row } from './plan';
import { DraftEditor } from './DraftEditor';
import './plan.css';

interface Props {
  api: ApiClient;
  term: AcademicTermResponse;
  lecturers: LecturerProfileResponse[];
  refresh: (sections: Section[]) => Promise<void>;
}

function toggle<T>(ids: T[], value: T) {
  return ids.includes(value) ? ids.filter(v => v !== value) : [...ids, value];
}

export function PlanTab({ api, term, lecturers, refresh }: Props) {
  const [params] = useSearchParams();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sections, setSections] = useState<Section[]>([]);
  const [curriculum, setCurriculum] = useState(params.get('curriculum') ?? '');
  const [semester, setSemester] = useState(Number(params.get('semester')));
  const [picks, setPicks] = useState<string[]>([]);
  const [targets, setTargets] = useState<string[]>([]);
  const [publish, setPublish] = useState<number[]>([]);
  const [together, setTogether] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, Quantity>>({});
  const [archive, setArchive] = useState<number>();
  const [rows, setRows] = useState<Row[]>([]);
  const [cohort, setCohort] = useState('');
  const [error, setError] = useState<unknown>(null);
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const base = '/api/v1/admin/term-plans/' + term.id;
  const locked = ['REGISTRATION_OPEN', 'COMPLETED'].includes(term.status);

  const load = useCallback(() => Promise.all([
    api.request<Plan>(base), api.request<Section[]>('/api/v1/sections?termId=' + term.id),
  ]), [api, base, term.id]);

  useEffect(() => {
    let current = true;
    load().then(([data, list]) => {
      if (!current) return;
      setPlan(data);
      setSections(list);
      const picked = data.items.find(i => i.courseId === params.get('course') && i.curriculumId === params.get('curriculum'));
      if (picked?.planned) setTargets([picked.id]);
      else if (picked) setPicks([picked.id]);
    }).catch(err => { if (current) setError(err); });
    return () => { current = false; };
  }, [load, params]);

  async function change(path: string, body: unknown, message: string) {
    setBusy(true);
    setError(null);
    setNotice('');
    setConfirm(false);
    try {
      await api.request(base + path, { method: path.startsWith('/courses/') || path.startsWith('/drafts/') ? 'DELETE' : 'POST', body });
      setNotice(message);
      setPicks([]);
      setArchive(undefined);
      setQuantities({});
      setTargets([]);
      setRows([]);
      setPublish([]);
      const [data, list] = await load();
      setPlan(data);
      setSections(list);
      await refresh(list);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  }

  if (!plan) return error ? <ProblemAlert error={error} /> : <p>Đang tải kế hoạch học kỳ…</p>;
  const programs = new Map(plan.items.map(i => [i.curriculumId, i]));
  const program = programs.get(curriculum) ?? plan.items[0];
  const source = plan.items.filter(i => i.curriculumId === program?.curriculumId);
  const semesters = [...new Set(source.map(i => i.semester))];
  const level = semesters.includes(semester) ? semester : semesters[0];
  const options = source.filter(i => i.semester === level);
  const remaining = options.filter(i => !i.planned);
  const chosen = remaining.filter(i => picks.includes(i.id));
  const planned = plan.items.filter(i => i.planned);
  const selected = planned.filter(i => targets.includes(i.id));
  const groups = together ? grouped(selected) : selected.map(item => [item]);
  const groupKey = (group: typeof selected) => together ? group[0].courseId : group[0].id;
  const amounts = groups.map(group => quantities[groupKey(group)] ?? { count: 1, capacity: 50 });
  const total = amounts.reduce((n, q) => n + q.count, 0);
  const invalid = amounts.some(q => !Number.isInteger(q.count) || q.count < 1 ||
    !Number.isInteger(q.capacity) || q.capacity < 1);
  const byId = new Map(sections.map(s => [s.id, s]));
  const missing = planned.filter(i => !i.sectionIds.some(id => byId.get(id)?.status === 'OPEN'));
  const covered = new Set(planned.flatMap(i => i.sectionIds));
  const scheduled = sections.filter(s => covered.has(s.id));
  const drafts = scheduled.filter(s => s.status === 'DRAFT');
  const editable = drafts.filter(s => !s.enrolledCount);
  const openEditor = (batch: Row[]) => {
    setArchive(undefined);
    setNotice('');
    setError(null);
    setRows(batch);
  };
  const cohorts = [...new Set(planned.map(i => i.cohort))];
  const view = cohorts.includes(cohort) ? cohort : cohorts[0];
  const inView = planned.filter(i => i.cohort === view);
  const timetable = scheduled.filter(s => inView.some(i => i.sectionIds.includes(s.id)));
  const canFinalize = ['PLANNING', 'SURVEY_CLOSED'].includes(term.status) && planned.length && !missing.length;
  const enrollment = '/admin/enrollment?term=' + term.id;

  return <div className="term-work">
    <header className="plan-actions">
      <div><h2>{term.name} · {term.code}</h2>
        <p className="page-subtitle">{translateTermStatus(term.status)} · {grouped(planned).length} môn · {drafts.length} lớp nháp · {scheduled.length - drafts.length} lớp đã mở</p>
      </div>
      <Link to={'/admin/operations?tab=sections&term=' + term.id} className="btn">Sửa lịch và phân công</Link>
    </header>
    {locked && <p className="notice-banner">Kế hoạch chỉ xem khi đang đăng ký hoặc học kỳ đã kết thúc.</p>}
    {notice && <div className="notice-banner" role="status">{notice}</div>}
    {!rows.length && <ProblemAlert error={error} />}
    {!locked && !rows.length && <section className="plan-block">
      <h3>1. Đưa môn vào học kỳ</h3>
      {!program ? <p>Chưa có môn trong chương trình đang hoạt động. <Link to="/admin/academic?tab=structure">Thiết lập chương trình khung</Link></p> : <>
        <div className="plan-actions">
          <label>Chương trình và khóa<select className="select" value={program.curriculumId}
            onChange={e => { setCurriculum(e.target.value); setPicks([]); setSemester(0); }}>
            {[...programs.values()].map(i => <option key={i.curriculumId} value={i.curriculumId}>
              {i.cohort} · {i.major} · {i.curriculumName}
            </option>)}
          </select></label>
          <label>Kỳ gợi ý<select className="select" value={level}
            onChange={e => { setSemester(Number(e.target.value)); setPicks([]); }}>
            {semesters.map(n => <option key={n} value={n}>Kỳ {n}</option>)}
          </select></label>
          <button className="btn btn-sm" disabled={busy || !remaining.length}
            onClick={() => setPicks(chosen.length === remaining.length ? [] : remaining.map(i => i.id))}>
            {remaining.length && chosen.length === remaining.length ? 'Bỏ chọn' : 'Chọn cả kỳ'}
          </button>
        </div>
        <div className="plan-options">{options.map(i => <label key={i.id}>
          <input type="checkbox" checked={i.planned || picks.includes(i.id)} disabled={busy || i.planned}
            onChange={() => setPicks(toggle(picks, i.id))} />
          <span><strong>{i.code} · {i.name}</strong><small>{i.credits} TC · {i.mandatory ? 'Bắt buộc' : 'Tự chọn'}{i.planned && ' · Đã thêm'}</small></span>
        </label>)}</div>
        <button className="btn btn-primary" disabled={!chosen.length || busy}
          onClick={() => void change('/courses', { itemIds: chosen.map(i => i.id) }, 'Đã thêm môn cho ' + program.cohort + '.')}>
          Thêm {chosen.length} môn vào kỳ · {chosen.reduce((n, i) => n + i.credits, 0)} TC
        </button>
      </>}
    </section>}
    <section className="plan-block">
      <h3>2. Xếp lịch cho các môn trong kỳ</h3>
      {!planned.length ? <p className="page-subtitle">Chưa có môn nào trong kế hoạch. Các lớp đã lập riêng vẫn nằm trong mục Lớp học phần &amp; Lịch học.</p> :
      rows.length ? <>
        <DraftEditor reserved={plan.reservedCodes ?? []} term={term} initial={rows} items={plan.items} sections={sections} lecturers={lecturers} busy={busy}
          cancel={() => { setRows([]); setError(null); }}
          save={batch => void change('/drafts', { drafts: batch.map(r => ({
            sectionId: r.sectionId, itemIds: r.items.map(i => i.id), code: r.code.trim(), capacity: r.capacity,
            lecturerId: r.lecturerId || null, slots: r.slots,
          })) }, 'Đã lưu ' + batch.length + ' lớp nháp. Kiểm tra lịch trước khi mở lớp.')} />
        <ProblemAlert error={error} />
      </> : <>
        <div className="table-scroll"><table className="ledger-table">
          <thead><tr><th>Học phần</th><th>Khóa · Ngành</th><th>Lớp phù hợp</th><th>Trong kế hoạch</th></tr></thead>
          <tbody>{planned.map(i => <tr key={i.id}>
            <td><label><input type="checkbox" disabled={busy || locked} checked={targets.includes(i.id)}
              onChange={() => setTargets(toggle(targets, i.id))} aria-label={'Xếp lớp ' + i.code + ' ' + i.cohort + ' ' + i.major} /> {i.code} · {i.name}</label></td>
            <td>{i.cohort} · {i.major}</td>
            <td>{i.sectionIds.length ? i.sectionIds.map(id => {
              const s = byId.get(id);
              return s && <div className="plan-saved" key={id}><strong>{s.sectionCode}</strong> · {s.status === 'OPEN' ? 'Đã mở' : 'Nháp'}
                <small>{formatScheduleSlotsVi(s.schedules)} · {s.lecturerDisplayName || 'Chưa phân công'}</small>
                {!locked && s.status === 'DRAFT' && !s.enrolledCount && <div className="plan-actions">
                  <button className="btn btn-sm" disabled={busy}
                    onClick={() => openEditor([existingRow(s, planned)])}>Sửa trên lịch</button>
                  {['PLANNING', 'SURVEY_CLOSED'].includes(term.status) && (archive === id ?
                    <><span>Đưa {s.sectionCode} vào thùng rác?</span>
                      <button className="btn btn-sm btn-danger" disabled={busy}
                        onClick={() => void change('/drafts/' + id, undefined, 'Đã chuyển ' + s.sectionCode + ' vào thùng rác.')}>Xác nhận xóa</button>
                      <button className="btn btn-sm" onClick={() => setArchive(undefined)}>Giữ lại</button></> :
                    <button className="btn btn-sm" disabled={busy} onClick={() => setArchive(id)}>Xóa lớp nháp</button>)}
                </div>}
              </div>;
            }) : <span className="badge badge-neutral">Chưa xếp lớp</span>}</td>
            <td>{!locked && <button className="btn btn-sm" disabled={busy}
              onClick={() => openEditor(createRows(term.code, [i], sections, false, {}, plan.reservedCodes))}>+ Thêm lớp</button>}
              <button className="btn btn-sm" disabled={busy || locked}
              onClick={() => void change('/courses/' + i.id, undefined, 'Đã gỡ môn khỏi kế hoạch. Các lớp đã tạo vẫn được giữ.')}>Gỡ khỏi kế hoạch</button></td>
          </tr>)}</tbody>
        </table></div>
        {!locked && <div className="plan-actions">
          <button className="btn" disabled={busy} onClick={() => setTargets(planned.filter(i => !i.sectionIds.length).map(i => i.id))}>Chọn môn chưa có lớp</button>
          <label className="plan-checkbox"><input type="checkbox" checked={together} onChange={e => setTogether(e.target.checked)} /> Ghép các khóa cùng môn</label>
          {editable.length > 0 && <button type="button" className="btn" disabled={busy || editable.length > 100}
            onClick={() => openEditor(editable.map(s => existingRow(s, planned)))}>Sửa {editable.length} lớp nháp trên lịch</button>}
        </div>}
        {!!groups.length && !locked && <>
          <p className="page-subtitle">Môn bắt buộc tính theo sinh viên đang học. Môn tự chọn ưu tiên số sinh viên có nguyện vọng, nếu chưa có thì dùng sĩ số khóa. Chỗ của lớp chung được chia theo tỷ lệ sinh viên.</p>
          {groups.map((group, index) => <QuantityPicker key={groupKey(group)} group={group} value={amounts[index]}
            catalog={plan.items} sections={sections}
            change={q => setQuantities({ ...quantities, [groupKey(group)]: q })} />)}
          <div className="plan-actions">
            <button className="btn btn-primary" disabled={busy || invalid || total > 100}
              onClick={() => openEditor(createRows(term.code, selected, sections, together, quantities, plan.reservedCodes))}>Xếp lịch đã chọn</button>
            <strong>{grouped(selected).length} môn · {total} lớp mới</strong>
          </div>
          {(invalid || total > 100) && <p role="alert">Số lớp và sĩ số phải là số nguyên dương. Mỗi lần xếp tối đa 100 lớp.</p>}
        </>}
        {scheduled.length > 0 && <details><summary>Lịch theo khóa</summary>
          <select className="select" aria-label="Khóa xem lịch" value={view} onChange={e => setCohort(e.target.value)}>
            {cohorts.map(c => <option key={c}>{c}</option>)}
          </select>
          <WeeklyTimetableGrid term={term} title={'Các nhóm lớp của ' + view} entries={timetable.map(s => ({ ...s, id: String(s.id), slots: s.schedules ?? [] }))} />
        </details>}
      </>}
    </section>
    {!rows.length && <section className="plan-block">
      <h3>3. Mở lớp và chuẩn bị đăng ký</h3>
      {drafts.length > 0 && !locked && <>
        <div className="plan-options">{drafts.map(s => <label key={s.id}>
          <input type="checkbox" disabled={busy || (publish.length >= 100 && !publish.includes(s.id))} checked={publish.includes(s.id)} onChange={() => setPublish(toggle(publish, s.id))} />
          <span><strong>{s.sectionCode} · {s.courseName}</strong>
            <small>{formatScheduleSlotsVi(s.schedules)} · {s.maxCapacity} chỗ · {s.lecturerDisplayName || 'Chưa phân công'}</small>
          </span>
        </label>)}</div>
        <div className="plan-actions">
          <button className="btn" disabled={busy} onClick={() => setPublish(drafts.slice(0, 100).map(s => s.id))}>{drafts.length > 100 ? 'Chọn 100 lớp đầu' : 'Chọn hết lớp nháp'}</button>
          <button className="btn btn-primary" disabled={!publish.length || busy}
            onClick={() => void change('/publish', { sectionIds: publish }, 'Đã mở các lớp đã chọn. Cổng đăng ký vẫn giữ trạng thái hiện tại.')}>
            Mở {publish.length} lớp cho sinh viên
          </button>
        </div>
      </>}
      {missing.length > 0 && <p className="teaching-warning">Còn thiếu lớp mở cho {missing.map(i => i.code + ' (' + i.cohort + ')').join(', ')}.</p>}
      <div className="plan-actions">
        {Boolean(canFinalize) && <button className="btn btn-primary" disabled={busy} onClick={() => setConfirm(true)}>Chốt danh sách lớp</button>}
        <Link className="btn" to={enrollment + '&tab=policies'}>{plan.activePolicy ? 'Đã có quy chế' : 'Thiết lập quy chế'}</Link>
        <Link className="btn" to={enrollment + '&tab=windows'}>{plan.windows ? plan.windows + ' đợt chưa kết thúc' : 'Tạo đợt đăng ký'}</Link>
      </div>
      {confirm && <div className="plan-actions" role="alert">
        Chốt lớp cho {term.code}? Thao tác này kết thúc bước lập kế hoạch.
        <button className="btn btn-primary" disabled={busy} onClick={() => void change('/finalize', undefined, 'Đã chốt lớp cho ' + term.code + '.')}>Xác nhận chốt</button>
        <button className="btn" onClick={() => setConfirm(false)}>Quay lại</button>
      </div>}
      <p className="page-subtitle">Mở lớp cho phép sinh viên đủ điều kiện xem lớp. Sau khi chốt, cần quy chế đang áp dụng, đợt đăng ký và cụm đăng ký đã nạp lịch mới trước khi mở cổng.</p>
      {term.status === 'SURVEY_OPEN' && <Link to="/admin/academic?tab=terms">Đóng khảo sát trước khi chốt lớp</Link>}
    </section>}
  </div>;
}
