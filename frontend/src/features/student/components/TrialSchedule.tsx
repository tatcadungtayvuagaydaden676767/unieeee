import { useState } from 'react';
import type { AcademicTermResponse, CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { slotsConflict } from '@/shared/lib/scheduleBitmask';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import '@/features/teaching/teaching.css';

interface Props {
  sections: Section[];
  term?: AcademicTermResponse | null;
  enrolledIds: number[];
}

export function TrialSchedule({ sections, enrolledIds, term }: Props) {
  const [ids, setIds] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const fixed = sections.filter(s => enrolledIds.includes(s.id));
  const trial = sections.filter(s => !enrolledIds.includes(s.id) && ids.includes(s.id) && s.status === 'OPEN');
  const chosen = [...fixed, ...trial];
  const candidates = sections.filter(s => s.status === 'OPEN' && s.schedules?.length &&
    !chosen.some(c => c.courseId === s.courseId) &&
    [s.courseName, s.courseCode, s.sectionCode, s.lecturerDisplayName].join(' ').toLowerCase().includes(search.toLowerCase().trim()));
  const entries = chosen.map(s => ({ ...s, id: String(s.id), slots: s.schedules ?? [] }));

  return <details className="ledger-panel">
    <summary style={{ cursor: 'pointer', fontWeight: 600 }}>Xếp lịch thử · {chosen.reduce((n, s) => n + s.credits, 0)} tín chỉ</summary>
    <div className="teaching-panel">
      <p className="page-subtitle">Lịch thử gồm lớp đã đăng ký và lớp bạn chọn thêm. Thao tác này không giữ chỗ. Lịch thử được xóa khi đổi học kỳ hoặc rời trang.</p>
      <div className="teaching-controls">
        <input type="search" className="input" placeholder="Tìm môn, lớp hoặc giảng viên" aria-label="Tìm lớp để xếp lịch thử"
          value={search} onChange={event => setSearch(event.target.value)} />
        <select aria-label="Thêm lớp vào lịch thử" className="select" value=""
          onChange={e => { const id = Number(e.target.value); setIds(prev => [...prev, id]); setSearch(''); }}>
          <option value="" disabled>{candidates.length ? 'Chọn lớp để thêm vào lịch thử' : 'Không có lớp phù hợp'}</option>
          {candidates.map(s => {
            const busy = chosen.find(c => slotsConflict(c.schedules ?? [], s.schedules ?? []));
            return <option key={s.id} value={s.id}>
              {s.sectionCode} · {s.courseName} · {s.lecturerDisplayName ?? 'Chưa phân công'}{busy ? ' · Trùng ' + busy.sectionCode : ''}
            </option>;
          })}
        </select>
      </div>
      <div className="teaching-controls">
        {trial.map(s => <button key={s.id} className="btn btn-sm" type="button"
          aria-label={'Bỏ ' + s.sectionCode + ' khỏi lịch thử'} onClick={() => setIds(prev => prev.filter(id => id !== s.id))}>
          {s.sectionCode} ×
        </button>)}
      </div>
      <WeeklyTimetableGrid term={term} entries={entries} title="Lịch học dự kiến" emptyMessage="Chọn một lớp để bắt đầu xếp lịch." />
    </div>
  </details>;
}
