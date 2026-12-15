import { slotsConflict } from '@/shared/lib/scheduleBitmask';
import type { CourseSectionSummaryResponse, ScheduleSlotResponse } from '@/shared/lib/types';

export interface TeachingRequest {
  id: string;
  lecturerId: string;
  sectionId: number;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'WITHDRAWN' | 'EXPIRED';
  requestedAt: string;
}

export function lecturerName(person: { visiting?: boolean; fullName: string; academicTitle?: string | null }) {
  return [person.visiting && 'GVM', person.academicTitle?.trim(), person.fullName.trim()].filter(Boolean).join(' ');
}

export function weekRanges(mask: string) {
  return Array.from(mask.matchAll(/1+/g), ({ index, 0: weeks }) =>
    weeks.length === 1 ? String(index + 1) : `${index + 1}–${index + weeks.length}`,
  ).join(', ');
}

export function timetableConstraints(
  sections: CourseSectionSummaryResponse[],
  editingId: number | undefined,
  lecturerId: string,
  siblings: ScheduleSlotResponse[],
) {
  const others = sections.filter(s => s.id !== editingId && s.status !== 'CANCELLED');
  return (slot: ScheduleSlotResponse) => {
    if (slotsConflict([slot], siblings)) return 'Trùng giờ với buổi học khác của lớp.';
    const room = slot.roomCode.trim().toUpperCase();
    for (const section of others) {
      for (const busy of section.schedules ?? []) {
        const sameTeacher = lecturerId && section.lecturerId === lecturerId;
        const sameRoom = room && busy.roomCode.trim().toUpperCase() === room;
        if ((!sameTeacher && !sameRoom) || !slotsConflict([slot], [busy])) continue;
        if (sameTeacher) return 'Giảng viên đã dạy lớp ' + section.sectionCode;
        return 'Phòng đã dành cho lớp ' + section.sectionCode;
      }
    }
    return null;
  };
}

// Keep room, duration and teaching weeks fixed. Offer one free start per day.
export function suggestSlots(slot: ScheduleSlotResponse, conflict: (s: ScheduleSlotResponse) => string | null) {
  const result: ScheduleSlotResponse[] = [];
  if (!slot.roomCode.trim() || !slot.weeksMask.includes('1') || slot.periodCount < 1) return result;
  for (let dayOfWeek = 1; dayOfWeek <= 7; dayOfWeek++) {
    for (let startPeriod = 1; startPeriod + slot.periodCount <= 17; startPeriod++) {
      if (dayOfWeek === slot.dayOfWeek && startPeriod === slot.startPeriod) continue;
      const candidate = { ...slot, dayOfWeek, startPeriod };
      if (!conflict(candidate)) {
        result.push(candidate);
        break;
      }
    }
  }
  return result;
}
