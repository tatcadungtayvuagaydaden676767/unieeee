import { ScheduleCalendar } from '@/features/teaching/ScheduleCalendar';
import { termCalendar } from '@/shared/lib/termCalendar';
import { useState } from 'react';
import type { AcademicTermResponse, CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import { lecturerName } from '@/features/teaching/scheduling';
import type { LecturerProfileResponse } from '../operationsApi';
import { DAY_OPTIONS, WEEKS_MASK_PRESETS } from '../operationsHelpers';
import { WeekBoard } from './WeekBoard';
import { applyGroup, newRow, arrange, audience, check, type PlanItem, type Row } from './plan';

interface Props {
  initial: Row[];
  term: AcademicTermResponse;
  reserved: string[];
  items: PlanItem[];
  sections: Section[];
  lecturers: LecturerProfileResponse[];
  busy: boolean;
  cancel: () => void;
  save: (rows: Row[]) => void;
}

export function DraftEditor({ initial, term, items, sections: all, reserved, lecturers, busy, cancel, save }: Props) {
  const [rows, setRows] = useState(initial);
  const [collapsed, setCollapsed] = useState<string[]>(() => initial.length > 6
    ? [...new Set(initial.map(r => r.items[0].courseId))].slice(1) : []);
  const [undo, setUndo] = useState<Row[]>();
  const [board, setBoard] = useState(initial.some(r => r.sectionId));
  const sections = all.filter(s => !rows.some(r => r.sectionId === s.id));
  const used = [...reserved, ...all.map(s => s.sectionCode), ...rows.map(r => r.code)];
  const courses = [...new Set(rows.map(r => r.items[0].courseId))];
  const make = (row: Row, copy = false) =>
    newRow(term.code, row.items, used, row.capacity, copy ? row : undefined);
  function change(next: Row[]) {
    setUndo(rows);
    setRows(next);
  }
  function append(row: Row) {
    change([...rows, row]);
    setCollapsed(collapsed.filter(id => id !== row.items[0].courseId));
  }
  const [rooms, setRooms] = useState('');
  const [preview, setPreview] = useState('');
  const roomList = [...new Set(rooms.split(',').map(r => r.trim()).filter(Boolean))];
  const cal = termCalendar(term);
  const planned = rows.map(r => r.manual ? r : { ...r, slots: r.slots.map(cal.withinTerm) });
  const checks = planned.map((r, i) => reserved.includes(r.code.trim()) ?
    { error: 'Mã lớp đã có trong thùng rác.', warning: undefined } : check(r, planned.filter((_, n) => i !== n), sections, items));
  const cohorts = [...new Set(rows.flatMap(r => r.items.map(item => item.cohort)))];
  const cohort = cohorts.includes(preview) ? preview : cohorts[0];
  const covered = new Set(items.filter(i => i.cohort === cohort).flatMap(i => i.sectionIds));
  const changed = planned.filter(r => !r.sectionId || !initial.includes(r));
  const invalid = checks.some(c => c?.error);
  const entries = [
    ...sections.filter(s => covered.has(s.id)).map(s => ({ ...s, id: String(s.id), slots: s.schedules ?? [] })),
    ...planned.flatMap((r, i) => r.items.some(item => item.cohort === cohort) ? [{
      id: 'new-' + i, courseCode: r.items[0].code, courseName: r.items[0].name,
      sectionCode: r.code, slots: r.slots,
    }] : []),
  ];

  return <form onSubmit={e => { e.preventDefault(); if (!busy && !invalid && changed.length) save(changed); }} className="plan-editor">
    <div className="plan-actions">
      <button type="button" className="btn btn-primary" aria-expanded={board} onClick={() => setBoard(!board)}>
        {board ? 'Ẩn lịch kéo thả' : 'Mở lịch kéo thả'}
      </button>
      <button type="button" className="btn" disabled={!undo || busy} onClick={() => {
        if (undo) setRows(undo);
        setUndo(undefined);
      }}>Hoàn tác thay đổi</button>
      {courses.length > 1 && <button className="btn" type="button" onClick={() =>
        setCollapsed(collapsed.length ? [] : courses)}>{collapsed.length ? 'Mở rộng tất cả' : 'Thu gọn tất cả'}</button>}
      <strong>{courses.length} môn · {rows.length}/100 lớp</strong>
      {board && <button type="submit" className="btn btn-primary" disabled={busy || invalid || !changed.length}>
        Lưu thay đổi trên lịch
      </button>}
    </div>
    {board && <WeekBoard rows={planned} term={term} lecturers={lecturers} busy={busy}
      sections={sections} make={make} change={next => {
        if (rows.some(r => r.key === next.key)) change(rows.map(r => r.key === next.key ? next : r));
        else append(next);
      }} />}
    <div className="plan-actions">
      <label className="field-group">Phòng có thể sử dụng
        <input className="input" value={rooms} onChange={e => setRooms(e.target.value)} placeholder="A101, A102, B201" />
      </label>
      <button className="btn" type="button" disabled={!roomList.length || busy}
        onClick={() => change(arrange(rows, roomList, sections, items, cal.withinTerm))}>Gợi ý xếp lịch</button>
    </div>
    <p className="page-subtitle">Gợi ý từ thứ 2 đến thứ 7, ưu tiên giờ sớm và tránh trùng phòng, giảng viên, khóa. Kiểm tra từng buổi trước khi lưu. Chọn “Xếp lịch theo ngày” để thêm nhiều buổi. Gợi ý tự động giữ nguyên các lớp đã chỉnh bằng lịch ngày.</p>
    {rows.some(r => r.sectionId) && <p className="page-subtitle">Chỉ lưu lớp đã thay đổi. Đổi lịch sẽ đóng các đơn đăng ký dạy đang chờ của lớp đó.</p>}
    {courses.map(course => {
      const group = rows.filter(r => r.items[0].courseId === course);
      const first = group[0];
      const hidden = collapsed.includes(course);
      const errors = group.filter(r => checks[rows.indexOf(r)]?.error).length;
      return <section className="course-stack" key={course}>
        <header className="plan-actions">
          <button className="stack-name" type="button" aria-expanded={!hidden} onClick={() =>
            setCollapsed(hidden ? collapsed.filter(id => id !== course) : [...collapsed, course])}>
            {hidden ? '▸' : '▾'} {first.items[0].name} · {group.length} lớp
          </button>
          {!!errors && <span className="teaching-warning">{errors} lớp cần kiểm tra</span>}
          <button type="button" className="btn btn-sm" disabled={busy || rows.length >= 100}
            onClick={() => append(make(first))}>+ Thêm lớp · {audience(first.items)}</button>
        </header>
        <div hidden={hidden}>
          {group.map(r => {
            const i = rows.indexOf(r);
            function patch(change: Partial<Row>) {
              setUndo(undefined);
              setRows(prev => prev.map(old => old.key === r.key ? { ...old, ...change } : old));
            }
            const [slot] = r.slots;
            function quick(change: Partial<typeof slot>) {
              patch({ slots: [{ ...slot, ...change }] });
            }
            const issue = checks[i];
            return <fieldset key={r.key} className="plan-class" disabled={busy}>
              <legend>{r.code || r.items[0].code} · {audience(r.items)} {r.sectionId ? '· Đã lưu' : ''}</legend>
              <div className="plan-actions stack-tools">
                {group.some(row => audience(row.items) !== audience(first.items)) &&
                  <button type="button" className="btn btn-sm" disabled={rows.length >= 100}
                    onClick={() => append(make(r))}>+ Thêm lớp · {audience(r.items)}</button>}
                <button type="button" className="btn btn-sm" disabled={rows.length >= 100}
                  onClick={() => append(make(r, true))}>Nhân bản lớp</button>
                {group.length > 1 && <>
                  <button type="button" className="btn btn-sm" disabled={!r.capacity}
                    onClick={() => change(applyGroup(rows, r, 'capacity'))}>Áp dụng sĩ số cho cả môn</button>
                  <button type="button" className="btn btn-sm" disabled={!r.slots.length}
                    onClick={() => change(applyGroup(rows, r, 'slots'))}>Áp dụng lịch cho cả môn</button>
                </>}
                {!r.sectionId && <button type="button" className="btn btn-sm btn-danger"
                  onClick={() => rows.length === 1 ? cancel() : change(rows.filter(other => other.key !== r.key))}>Xóa lớp nháp</button>}
              </div>
              <div className="plan-fields">
                <label>Mã lớp<input className="input" maxLength={64} readOnly={!!r.sectionId} required value={r.code}
                  onChange={e => patch({ code: e.target.value })} /></label>
                <label>Giảng viên<select className="select" value={r.lecturerId} onChange={e => patch({ lecturerId: e.target.value })}>
                  <option value="">Nhận đăng ký dạy</option>
                  {lecturers.filter(t => t.status === 'ACTIVE').map(t => <option value={t.id} key={t.id}>{lecturerName(t)}</option>)}
                </select></label>
                <label>Sĩ số tối đa<input type="number" className="input" min={1} required value={r.capacity || ''}
                  onChange={e => patch({ capacity: Number(e.target.value) })} /></label>
                {r.manual && r.slots.length > 0 && <label>Phòng cho mọi buổi<input className="input" maxLength={64}
                  placeholder="Nhiều phòng" value={r.slots.every(s => s.roomCode === slot.roomCode) ? slot.roomCode : ''}
                  onChange={e => patch({ slots: r.slots.map(s => ({ ...s, roomCode: e.target.value })) })} /></label>}
                {!r.manual && <>
                  <label>Phòng<input className="input" maxLength={64} required value={slot.roomCode}
                    onChange={e => quick({ roomCode: e.target.value })} /></label>
                  <label>Ngày học<select className="select" value={slot.dayOfWeek}
                    onChange={e => quick({ dayOfWeek: Number(e.target.value) })}>
                    {DAY_OPTIONS.map(day => <option key={day.value} value={day.value}>{day.label}</option>)}
                  </select></label>
                  <label>Tiết bắt đầu<select className="select" value={slot.startPeriod}
                    onChange={e => {
                      const startPeriod = Number(e.target.value);
                      quick({ startPeriod, periodCount: Math.min(slot.periodCount, 17 - startPeriod) });
                    }}>
                    {Array.from({ length: 16 }, (_, n) => <option key={n}>{n + 1}</option>)}
                  </select></label>
                  <label>Tiết kết thúc<select className="select" value={slot.startPeriod + slot.periodCount - 1}
                    onChange={e => quick({ periodCount: Number(e.target.value) - slot.startPeriod + 1 })}>
                    {Array.from({ length: 17 - slot.startPeriod }, (_, n) => <option key={n}>{n + slot.startPeriod}</option>)}
                  </select></label>
                  <label>Tuần học<select className="select" value={slot.weeksMask}
                    onChange={e => quick({ weeksMask: e.target.value })}>
                    <option value={WEEKS_MASK_PRESETS.WEEKS_1_15}>Tuần 1–15</option>
                    <option value={WEEKS_MASK_PRESETS.WEEKS_1_20}>Tuần 1–20</option>
                    <option value={WEEKS_MASK_PRESETS.WEEKS_ODD}>Tuần lẻ</option>
                    <option value={WEEKS_MASK_PRESETS.WEEKS_EVEN}>Tuần chẵn</option>
                  </select></label>
                </>}
              </div>
              <ScheduleCalendar term={term} slots={planned[i].slots} onChange={slots => patch({ slots, manual: !(slots.length === 1 && !slots[0].roomCode) })} />
              {issue && <span className="teaching-warning">{issue.error || ('Trùng giờ · ' + issue.warning)}</span>}
            </fieldset>;
          })}
        </div>
      </section>;
    })}
    <details><summary>Xem trước lịch theo khóa</summary>
      <select className="select" aria-label="Xem trước lịch theo khóa" value={cohort} onChange={e => setPreview(e.target.value)}>
        {cohorts.map(c => <option key={c}>{c}</option>)}
      </select>
      <WeeklyTimetableGrid term={term} title={'Lịch dự kiến ' + cohort} entries={entries} />
    </details>
    <div className="plan-actions">
      <button type="submit" className="btn btn-primary" disabled={busy || invalid || !changed.length}>
        {changed.length ? 'Lưu ' + changed.length + ' lớp nháp' : 'Chưa có thay đổi'}
      </button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>Hủy xếp lịch</button>
    </div>
  </form>;
}
