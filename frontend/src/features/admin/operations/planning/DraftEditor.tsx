import { useState } from 'react';
import type { CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import { lecturerName } from '@/features/teaching/scheduling';
import type { LecturerProfileResponse } from '../operationsApi';
import { DAY_OPTIONS, WEEKS_MASK_PRESETS } from '../operationsHelpers';
import { arrange, audience, check, type PlanItem, type Row } from './plan';

interface Props {
  initial: Row[];
  items: PlanItem[];
  sections: Section[];
  lecturers: LecturerProfileResponse[];
  busy: boolean;
  cancel: () => void;
  save: (rows: Row[]) => void;
}

export function DraftEditor({ initial, items, sections, lecturers, busy, cancel, save }: Props) {
  const [rows, setRows] = useState(initial);
  const [rooms, setRooms] = useState('');
  const [preview, setPreview] = useState('');
  const roomList = [...new Set(rooms.split(',').map(r => r.trim()).filter(Boolean))];
  const checks = rows.map((r, i) => check(r, rows.filter((_, n) => i !== n), sections, items));
  const cohorts = [...new Set(rows.flatMap(r => r.items.map(item => item.cohort)))];
  const cohort = preview || cohorts[0];
  const covered = new Set(items.filter(i => i.cohort === cohort).flatMap(i => i.sectionIds));
  const entries = [
    ...sections.filter(s => covered.has(s.id)).map(s => ({ ...s, id: String(s.id), slots: s.schedules ?? [] })),
    ...rows.flatMap((r, i) => r.items.some(item => item.cohort === cohort) ? [{
      id: 'new-' + i, courseCode: r.items[0].code, courseName: r.items[0].name,
      sectionCode: r.code, slots: [r.slot],
    }] : []),
  ];

  return <form onSubmit={e => { e.preventDefault(); save(rows); }} className="plan-editor">
    <div className="plan-actions">
      <label className="field-group">Phòng có thể sử dụng
        <input className="input" value={rooms} onChange={e => setRooms(e.target.value)} placeholder="A101, A102, B201" />
      </label>
      <button className="btn" type="button" disabled={!roomList.length || busy}
        onClick={() => setRows(arrange(rows, roomList, sections, items))}>Gợi ý xếp lịch</button>
    </div>
    <p className="page-subtitle">Gợi ý từ thứ 2 đến thứ 7, ưu tiên giờ sớm và tránh trùng phòng, giảng viên, khóa. Kiểm tra từng buổi trước khi lưu. Có thể thêm buổi trong phần sửa lớp.</p>
    {rows.map((r, i) => {
      function patch(change: Partial<Row>) {
        setRows(prev => prev.map((old, n) => n === i ? { ...old, ...change } : old));
      }
      const slot = r.slot;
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
          <label>Phòng<input className="input" maxLength={64} required value={slot.roomCode}
            onChange={e => patch({ slot: { ...slot, roomCode: e.target.value } })} /></label>
          <label>Ngày học<select className="select" value={slot.dayOfWeek}
            onChange={e => patch({ slot: { ...slot, dayOfWeek: Number(e.target.value) } })}>
            {DAY_OPTIONS.map(day => <option key={day.value} value={day.value}>{day.label}</option>)}
          </select></label>
          <label>Tiết đầu<input type="number" className="input" min={1} max={16} required value={slot.startPeriod || ''}
            onChange={e => patch({ slot: { ...slot, startPeriod: Number(e.target.value) } })} /></label>
          <label>Số tiết<input type="number" className="input" min={1} max={16} required value={slot.periodCount || ''}
            onChange={e => patch({ slot: { ...slot, periodCount: Number(e.target.value) } })} /></label>
          <label>Tuần học<select className="select" value={slot.weeksMask}
            onChange={e => patch({ slot: { ...slot, weeksMask: e.target.value } })}>
            <option value={WEEKS_MASK_PRESETS.WEEKS_1_15}>Tuần 1–15</option>
            <option value={WEEKS_MASK_PRESETS.WEEKS_1_20}>Tuần 1–20</option>
            <option value={WEEKS_MASK_PRESETS.WEEKS_ODD}>Tuần lẻ</option>
            <option value={WEEKS_MASK_PRESETS.WEEKS_EVEN}>Tuần chẵn</option>
          </select></label>
        </div>
        {issue && <span className="teaching-warning">{issue.error || ('Trùng giờ · ' + issue.warning)}</span>}
      </fieldset>;
    })}
    <details><summary>Xem trước lịch theo khóa</summary>
      <select className="select" aria-label="Xem trước lịch theo khóa" value={cohort} onChange={e => setPreview(e.target.value)}>
        {cohorts.map(c => <option key={c}>{c}</option>)}
      </select>
      <WeeklyTimetableGrid title={'Lịch dự kiến ' + cohort} entries={entries} />
    </details>
    <div className="plan-actions">
      <button className="btn btn-primary" disabled={busy || checks.some(c => c?.error)}>Lưu {rows.length} lớp nháp</button>
      <button className="btn" type="button" disabled={busy} onClick={cancel}>Hủy xếp lịch</button>
    </div>
  </form>;
}
