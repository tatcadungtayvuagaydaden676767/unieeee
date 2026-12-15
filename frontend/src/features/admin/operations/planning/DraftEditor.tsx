import { ScheduleCalendar } from '@/features/teaching/ScheduleCalendar';
import { termCalendar, type TermDates } from '@/shared/lib/termCalendar';
import { useState } from 'react';
import type { CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import { lecturerName } from '@/features/teaching/scheduling';
import type { LecturerProfileResponse } from '../operationsApi';
import { DAY_OPTIONS, WEEKS_MASK_PRESETS } from '../operationsHelpers';
import { arrange, audience, check, type PlanItem, type Row } from './plan';

interface Props {
  initial: Row[];
  term: TermDates;
  items: PlanItem[];
  sections: Section[];
  lecturers: LecturerProfileResponse[];
  busy: boolean;
  cancel: () => void;
  save: (rows: Row[]) => void;
}

export function DraftEditor({ initial, term, items, sections, lecturers, busy, cancel, save }: Props) {
  const [rows, setRows] = useState(initial);
  const [rooms, setRooms] = useState('');
  const [preview, setPreview] = useState('');
  const roomList = [...new Set(rooms.split(',').map(r => r.trim()).filter(Boolean))];
  const cal = termCalendar(term);
  const planned = rows.map(r => r.manual ? r : { ...r, slots: r.slots.map(cal.withinTerm) });
  const checks = planned.map((r, i) => check(r, planned.filter((_, n) => i !== n), sections, items));
  const cohorts = [...new Set(rows.flatMap(r => r.items.map(item => item.cohort)))];
  const cohort = preview || cohorts[0];
  const covered = new Set(items.filter(i => i.cohort === cohort).flatMap(i => i.sectionIds));
  const entries = [
    ...sections.filter(s => covered.has(s.id)).map(s => ({ ...s, id: String(s.id), slots: s.schedules ?? [] })),
    ...planned.flatMap((r, i) => r.items.some(item => item.cohort === cohort) ? [{
      id: 'new-' + i, courseCode: r.items[0].code, courseName: r.items[0].name,
      sectionCode: r.code, slots: r.slots,
    }] : []),
  ];

  return <form onSubmit={e => { e.preventDefault(); if (!busy && !checks.some(c => c?.error)) save(planned); }} className="plan-editor">
    <div className="plan-actions">
      <label className="field-group">Phòng có thể sử dụng
        <input className="input" value={rooms} onChange={e => setRooms(e.target.value)} placeholder="A101, A102, B201" />
      </label>
      <button className="btn" type="button" disabled={!roomList.length || busy}
        onClick={() => setRows(arrange(rows, roomList, sections, items, cal.withinTerm))}>Gợi ý xếp lịch</button>
    </div>
    <p className="page-subtitle">Gợi ý từ thứ 2 đến thứ 7, ưu tiên giờ sớm và tránh trùng phòng, giảng viên, khóa. Kiểm tra từng buổi trước khi lưu. Chọn “Xếp lịch theo ngày” để thêm nhiều buổi. Gợi ý tự động giữ nguyên các lớp đã chỉnh bằng lịch ngày.</p>
    {rows.map((r, i) => {
      function patch(change: Partial<Row>) {
        setRows(prev => prev.map((old, n) => n === i ? { ...old, ...change } : old));
      }
      const [slot] = r.slots;
      function quick(change: Partial<typeof slot>) {
        patch({ slots: [{ ...slot, ...change }] });
      }
      const issue = checks[i];
      return <fieldset key={i} className="plan-class" disabled={busy}>
        <legend>{r.items[0].name} · {audience(r.items)}</legend>
        <div className="plan-fields">
          <label>Mã lớp<input className="input" maxLength={64} required value={r.code}
            onChange={e => patch({ code: e.target.value })} /></label>
          <label>Giảng viên<select className="select" value={r.lecturerId} onChange={e => patch({ lecturerId: e.target.value })}>
            <option value="">Nhận đăng ký dạy</option>
            {lecturers.filter(t => t.status === 'ACTIVE').map(t => <option value={t.id} key={t.id}>{lecturerName(t)}</option>)}
          </select></label>
          <label>Sĩ số tối đa<input type="number" className="input" min={1} required value={r.capacity || ''}
            onChange={e => patch({ capacity: Number(e.target.value) })} /></label>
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
    <details><summary>Xem trước lịch theo khóa</summary>
      <select className="select" aria-label="Xem trước lịch theo khóa" value={cohort} onChange={e => setPreview(e.target.value)}>
        {cohorts.map(c => <option key={c}>{c}</option>)}
      </select>
      <WeeklyTimetableGrid term={term} title={'Lịch dự kiến ' + cohort} entries={entries} />
    </details>
    <div className="plan-actions">
      <button className="btn btn-primary" disabled={busy || checks.some(c => c?.error)}>Lưu {rows.length} lớp nháp</button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>Hủy xếp lịch</button>
    </div>
  </form>;
}
