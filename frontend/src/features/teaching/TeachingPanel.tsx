import { useEffect, useState } from 'react';
import type { ApiClient } from '@/shared/api/useApiClient';
import type { CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { formatSlotVi, slotsConflict } from '@/shared/lib/scheduleBitmask';
import { ProblemAlert } from '@/shared/ui/ProblemAlert';
import { lecturerName, weekRanges, type TeachingRequest } from './scheduling';
import './teaching.css';

interface Teacher {
  id: string;
  fullName: string;
  lecturerCode: string;
  departmentCode: string;
  academicTitle: string | null;
  visiting?: boolean;
  status: string;
}

type Props = { api: ApiClient; termId: string } & (
  | { mode: 'review'; lecturers: Teacher[]; onDecision: () => Promise<void> }
  | { mode: 'apply'; profile: Teacher }
);

const labels = {
  PENDING: 'Chờ duyệt', WITHDRAWN: 'Đã rút', APPROVED: 'Đã duyệt',
  REJECTED: 'Đã từ chối', EXPIRED: 'Đơn hết hiệu lực',
};

export function TeachingPanel(props: Props) {
  const { api, termId } = props;
  const review = props.mode === 'review';
  const base = '/api/v1/' + (review ? 'admin' : 'lecturers/me') + '/teaching-requests';
  const [sections, setSections] = useState<Section[]>([]);
  const [requests, setRequests] = useState<TeachingRequest[]>([]);
  const [search, setSearch] = useState('');
  const [onlyMine, setOnlyMine] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(true);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    let current = true;
    setBusy(true);
    const query = '?termId=' + encodeURIComponent(termId);
    Promise.all([
      api.request<Section[]>('/api/v1/sections' + query),
      api.request<TeachingRequest[]>(base + query),
    ]).then(([all, applications]) => {
      if (!current) return;
      setSections(all);
      setRequests(applications);
    }).catch(err => {
      if (current) setError(err);
    }).finally(() => {
      if (current) setBusy(false);
    });
    return () => { current = false; };
  }, [api, termId, reload, base]);

  async function submit(path: string, message: string) {
    setBusy(true);
    setNotice('');
    setError(null);
    try {
      await api.request<void>(base + path, { method: 'POST' });
      setNotice(message);
      if (props.mode === 'review') await props.onDecision();
    } catch (err) {
      setError(err);
    } finally {
      setReload(n => n + 1);
    }
  }

  const byId = new Map(sections.map(s => [s.id, s]));
  const assigned = new Map<string, Section[]>();
  for (const section of sections) {
    if (!section.lecturerId || section.status === 'CANCELLED') continue;
    const list = assigned.get(section.lecturerId) ?? [];
    list.push(section);
    assigned.set(section.lecturerId, list);
  }
  const myRequests = new Map(requests.map(r => [r.sectionId, r]));
  const rows: { section: Section; teacher: Teacher; request?: TeachingRequest }[] = [];
  if (props.mode === 'review') {
    const teachers = new Map(props.lecturers.map(t => [t.id, t]));
    for (const request of requests) {
      const section = byId.get(request.sectionId);
      const teacher = teachers.get(request.lecturerId);
      if (section && teacher) rows.push({ section, teacher, request });
    }
  } else {
    for (const section of sections) {
      const request = myRequests.get(section.id);
      const available = !section.lecturerId && ['OPEN', 'DRAFT'].includes(section.status) && section.schedules?.length;
      if (request || (available && !onlyMine)) rows.push({ section, teacher: props.profile, request });
    }
  }
  const filtered = rows.filter(({ section: s, teacher: t }) =>
    [s.courseCode, s.courseName, s.sectionCode, t.lecturerCode, t.fullName, ...s.schedules?.map(slot => slot.roomCode) ?? []]
      .join(' ').toLowerCase().includes(search.toLowerCase().trim()));

  return (
    <div className="teaching-panel">
      <div className="ledger-panel-header">
        <div>
          <h3>{review ? 'Đơn đăng ký dạy' : 'Đăng ký giảng dạy'}</h3>
          <p className="page-subtitle">{review
            ? 'Duyệt một giảng viên sẽ đóng các đơn còn lại của cùng lớp.'
            : 'Phòng đào tạo duyệt đơn trước khi lớp xuất hiện trên lịch giảng dạy.'}</p>
        </div>
        <button type="button" className="btn btn-sm" disabled={busy}
          onClick={() => { setError(null); setReload(n => n + 1); }}>Tải lại đơn</button>
      </div>
      <div className="teaching-controls">
        <input type="search" className="input" aria-label="Tìm lớp giảng dạy"
          placeholder={review ? 'Tìm giảng viên, môn, lớp…' : 'Tìm môn, lớp, phòng…'}
          value={search} onChange={e => setSearch(e.target.value)} />
        {!review && <label><input type="checkbox" checked={onlyMine}
          onChange={e => setOnlyMine(e.target.checked)} /> Chỉ hiện đơn của tôi</label>}
      </div>
      {notice && <div className="notice-banner" role="status">{notice}</div>}
      <ProblemAlert error={error} />
      {busy ? <p role="status">Đang cập nhật…</p> : !filtered.length ? (
        <p className="text-muted">{search ? 'Không có kết quả phù hợp.' : review
          ? 'Không có đơn chờ duyệt.' : onlyMine ? 'Bạn chưa gửi đơn.' : 'Chưa có lớp cần giảng viên.'}</p>
      ) : <div className="table-scroll">
        <table className="ledger-table">
          <thead><tr><th>Lớp học phần</th><th>Lịch dạy</th>{review && <th>Giảng viên</th>}
            <th>Trạng thái</th><th>Thao tác</th></tr></thead>
          <tbody>{filtered.map(({ section: s, request: r, teacher: t }) => {
            const conflict = assigned.get(t.id)?.find(other => other.id !== s.id && slotsConflict(other.schedules ?? [], s.schedules ?? []));
            const unavailable = !!s.lecturerId || !['OPEN', 'DRAFT'].includes(s.status);
            const warning = t.status !== 'ACTIVE' ? 'Không trong thời gian công tác' :
              conflict ? 'Trùng giờ với ' + conflict.sectionCode : '';
            return (
              <tr key={r?.id ?? s.id}>
                <td><strong>{s.courseName}</strong><br />{s.sectionCode} · {s.credits} TC</td>
                <td>{s.schedules?.map((slot, i) => <div key={i}>{formatSlotVi(slot)}
                  <div className="text-muted">Tuần {weekRanges(slot.weeksMask)}</div></div>)}</td>
                {review && <td><strong>{lecturerName(t)}</strong><br />{t.lecturerCode} · {t.departmentCode}</td>}
                <td>{r ? labels[r.status] : 'Chưa đăng ký'}
                  {r && <div className="text-muted">{new Date(r.requestedAt).toLocaleDateString('vi-VN')}</div>}
                  {warning && !unavailable && <div className="teaching-warning">{warning}</div>}
                  {unavailable && <div>{s.lecturerId === t.id ? 'Đang phụ trách' : 'Đã đóng đăng ký'}</div>}
                </td>
                <td><div className="teaching-controls">
                  {review && r ? <>
                    <button className="btn btn-sm btn-primary" disabled={!!warning || unavailable}
                      onClick={() => void submit('/' + r.id + '/approve', 'Đã phân công ' + lecturerName(t) + ' dạy lớp ' + s.sectionCode + '.')}>Duyệt</button>
                    <button className="btn btn-sm btn-danger"
                      onClick={() => void submit('/' + r.id + '/reject', 'Đã từ chối đơn của ' + lecturerName(t) + '.')}>Từ chối</button>
                  </> : r?.status === 'PENDING' ?
                    <button className="btn btn-sm" onClick={() => void submit('/' + r.id + '/withdraw', 'Đã rút đơn lớp ' + s.sectionCode + '.')}>Rút đơn</button>
                    : !unavailable && <button className="btn btn-sm btn-primary" disabled={!!warning}
                      onClick={() => void submit('/sections/' + s.id, 'Đã gửi đơn lớp ' + s.sectionCode + ' đến phòng đào tạo.')}>Đăng ký dạy</button>}
                </div></td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>}
    </div>
  );
}
