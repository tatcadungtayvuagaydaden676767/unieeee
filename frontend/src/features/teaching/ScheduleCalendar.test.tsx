import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { WeeklyTimetableGrid } from '@/shared/ui/WeeklyTimetableGrid';
import type { ScheduleSlotResponse as Slot } from '@/shared/lib/types';
import { ScheduleCalendar } from './ScheduleCalendar';

const term = { startDate: '2026-12-28', endDate: '2027-01-10' };

function Editor() {
  const [slots, setSlots] = useState<Slot[]>([{
    dayOfWeek: 1, startPeriod: 1, periodCount: 3, roomCode: '', weeksMask: '1'.repeat(20),
  }]);
  return <>
    <ScheduleCalendar term={term} slots={slots} onChange={setSlots} />
    <WeeklyTimetableGrid term={term} entries={[{ id: '1', courseName: 'GT', courseCode: 'GT', sectionCode: 'GT01', slots }]} />
  </>;
}

it('selects several weekdays, edits one occurrence, removes and restores a session, and filters by date', () => {
  render(<Editor />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  const change = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  click(/Xếp lịch theo ngày/);
  click('Thứ 4');
  change('Phòng học buổi này', 'A101');
  click('Áp dụng cho 4 ngày');
  expect(screen.getByText('4 buổi · 12 tiết')).toBeInTheDocument();
  click('Tháng sau');
  click('04/01/2027, Tiết 1–3 · A101');
  click('Sửa buổi');
  change('Tiết bắt đầu', '5');
  change('Tiết kết thúc', '6');
  change('Phòng học buổi này', 'B1');
  click('Cập nhật buổi học');
  expect(screen.getByText('4 buổi · 11 tiết')).toBeInTheDocument();
  click('06/01/2027, Tiết 1–3 · A101');
  click('Bỏ buổi');
  expect(screen.getByText('3 buổi · 8 tiết')).toBeInTheDocument();
  click('Hoàn tác lần chỉnh cuối');
  expect(screen.getByText('4 buổi · 11 tiết')).toBeInTheDocument();
  change('Lọc thời khóa biểu theo tuần học', '2');
  expect(screen.getByText('04/01/2027')).toBeInTheDocument();
  expect(screen.getByText('Tiết 5–6, phòng B1')).toBeInTheDocument();
  change('Lọc thời khóa biểu theo tuần học', '1');
  expect(screen.queryByText('Tiết 5–6, phòng B1')).not.toBeInTheDocument();
  click('Tháng trước');
  click('28/12/2026, Tiết 1–3 · A101');
  click('Thêm buổi học');
  expect(screen.getByText('5 buổi · 13 tiết')).toBeInTheDocument();
});

it('moves one meeting across months and refuses to merge it into an occupied date', () => {
  render(<Editor />);
  const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
  click(/Xếp lịch theo ngày/);
  fireEvent.change(screen.getByLabelText('Phòng học buổi này'), { target: { value: 'A101' } });
  click('Áp dụng cho 2 ngày');
  click('28/12/2026, Tiết 1–3 · A101');
  click('Sửa buổi');
  const destination = screen.getByLabelText('Ngày học sau khi sửa');
  fireEvent.change(destination, { target: { value: '2027-01-04' } });
  click('Cập nhật buổi học');
  expect(screen.getByRole('alert')).toHaveTextContent('Trùng buổi ngày 04/01/2027');
  expect(screen.getByText('2 buổi · 6 tiết')).toBeInTheDocument();
  fireEvent.change(destination, { target: { value: '2027-01-05' } });
  click('Cập nhật buổi học');
  expect(screen.getByRole('button', { name: '05/01/2027, Tiết 1–3 · A101' })).toHaveAttribute('aria-pressed', 'true');
  click('Tháng trước');
  expect(screen.getByRole('button', { name: '28/12/2026' })).toBeInTheDocument();
});
