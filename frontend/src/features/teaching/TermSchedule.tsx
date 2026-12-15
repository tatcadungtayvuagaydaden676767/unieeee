import { useState } from 'react';
import type { AcademicTermResponse, CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';

export function TermSchedule({ sections, term }: { term: AcademicTermResponse; sections: Section[] }) {
  const active = sections.filter(s => s.status !== 'CANCELLED');
  const rooms = Array.from(new Set(active.flatMap(s =>
    s.schedules?.map(slot => slot.roomCode.trim().toUpperCase()) ?? []))).sort();
  const teachers = new Map(active.flatMap(s => s.lecturerId && s.lecturerDisplayName
    ? [[s.lecturerId, s.lecturerDisplayName] as const] : []));
  const [selected, setSelected] = useState('');
  const key = selected || (rooms[0] ? 'room-' + rooms[0] : '');
  const entries = active.flatMap(s => {
    const slots = s.schedules?.filter(slot => key === 'room-' + slot.roomCode.trim().toUpperCase()
      || key === 'teacher-' + s.lecturerId);
    return slots?.length ? [{ ...s, id: String(s.id), slots }] : [];
  });

  return <div className="teaching-panel">
    <label className="field-group">
      <span className="field-label">Xem lịch theo phòng hoặc giảng viên</span>
      <select className="select" value={key} onChange={e => setSelected(e.target.value)}>
        <optgroup label="Phòng học">
          {rooms.map(room => <option key={room} value={'room-' + room}>Phòng {room}</option>)}
        </optgroup>
        <optgroup label="Giảng viên">
          {[...teachers].map(([id, name]) => <option key={id} value={'teacher-' + id}>{name}</option>)}
        </optgroup>
      </select>
    </label>
    <WeeklyTimetableGrid term={term} title="Lịch học trong học kỳ" entries={entries} emptyMessage="Chưa có lịch học." />
  </div>;
}
