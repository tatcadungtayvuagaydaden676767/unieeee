import type { ApiClient } from '@/shared/api/useApiClient';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TrialSchedule } from '@/features/student/components/TrialSchedule';
import type { CourseSectionSummaryResponse } from '@/shared/lib/types';
import { TeachingPanel } from './TeachingPanel';
import { lecturerName, suggestSlots, timetableConstraints, weekRanges } from './scheduling';

const profile = {
  id: 'g1', lecturerCode: 'GV01', departmentCode: 'CB', fullName: 'Trần An',
  academicTitle: 'TS.', visiting: true, status: 'ACTIVE',
};
const slot = { roomCode: 'A1', dayOfWeek: 1, startPeriod: 2, periodCount: 3, weeksMask: '10'.repeat(10) };
const empty: CourseSectionSummaryResponse = {
  id: 1, lecturerId: null, termId: 't1', sectionCode: 'GT01', courseName: 'Giải tích', courseCode: 'GT',
  courseId: 'c1', status: 'OPEN', credits: 3, minCapacity: 1, maxCapacity: 30, enrolledCount: 0,
  availableSeats: 30, schedules: [slot],
};
const assigned = {
  ...empty, id: 2, sectionCode: 'TA01', courseId: 'c2', courseName: 'Tiếng Anh', lecturerId: profile.id,
  lecturerDisplayName: lecturerName(profile), schedules: [{ ...slot, roomCode: 'B1' }],
};
const application = {
  id: 'r1', status: 'PENDING', lecturerId: profile.id, sectionId: 1, requestedAt: '2026-11-01T00:00:00Z',
};

describe('Teaching and scheduling', () => {
  it('checks room, lecturer, week and duration for suggested starts', () => {
    const busy = timetableConstraints([assigned], undefined, profile.id, []);
    expect(busy(slot)).toContain('TA01');
    expect(busy({ ...slot, weeksMask: '01'.repeat(10) })).toBeNull();
    expect(timetableConstraints([assigned], 2, profile.id, [])(slot)).toBeNull();
    expect(timetableConstraints([assigned], undefined, '', [])({ ...slot, roomCode: ' b1 ' })).toContain('Phòng');
    expect(suggestSlots(slot, busy)[0]).toEqual({ ...slot, startPeriod: 5 });
    expect(weekRanges('110100111')).toEqual('1–2, 4, 7–9');
    expect(lecturerName({ ...profile, visiting: false })).toBe('TS. Trần An');
  });

  it('submits and withdraws only the current lecturer’s requests', async () => {
    const user = userEvent.setup();
    let sent = false;
    const request = vi.fn(async (url: string) => {
      if (url.includes('/sections?')) return [empty];
      if (url.endsWith('/sections/1')) sent = true;
      if (url.endsWith('/r1/withdraw')) sent = false;
      return sent ? [application] : [];
    });
    render(<TeachingPanel mode="apply" termId="t1" api={{ request } as ApiClient} profile={profile} />);
    await user.click(await screen.findByRole('button', { name: 'Đăng ký dạy' }));
    expect(await screen.findByText('Chờ duyệt')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Rút đơn' }));
    expect(await screen.findByRole('button', { name: 'Đăng ký dạy' })).toBeEnabled();
    expect(request).toHaveBeenCalledWith('/api/v1/lecturers/me/teaching-requests/r1/withdraw', { method: 'POST' });
  });

  it('displays GVM, identifies conflicts and approves once the lecturer is free', async () => {
    const user = userEvent.setup();
    let occupied = true;
    const request = vi.fn(async (url: string) => url.includes('/sections?')
      ? (occupied ? [empty, assigned] : [empty]) : [application]);
    const refresh = vi.fn(async () => {});
    render(<TeachingPanel mode="review" termId="t1" api={{ request } as ApiClient} lecturers={[profile]} onDecision={refresh} />);
    expect(await screen.findByText('GVM TS. Trần An')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeDisabled();
    occupied = false;
    await user.click(screen.getByRole('button', { name: 'Tải lại đơn' }));
    await user.click(await screen.findByRole('button', { name: 'Duyệt' }));
    expect(request).toHaveBeenCalledWith('/api/v1/admin/teaching-requests/r1/approve', { method: 'POST' });
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('simulates overlapping classes while keeping enrolled classes fixed', async () => {
    const user = userEvent.setup();
    render(<TrialSchedule sections={[assigned, empty]} enrolledIds={[2]} />);
    await user.click(screen.getByText(/Xếp lịch thử/));
    expect(screen.getByText('GVM TS. Trần An')).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Thêm lớp vào lịch thử'), '1');
    expect(screen.getByText('Phát hiện 2 khung giờ trùng tiết')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bỏ GT01 khỏi lịch thử' }));
    expect(screen.queryByText(/khung giờ trùng tiết/)).not.toBeInTheDocument();
  });
});
