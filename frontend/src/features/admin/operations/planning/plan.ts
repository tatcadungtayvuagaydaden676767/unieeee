import type { ScheduleSlotResponse as Slot, CourseSectionSummaryResponse as Section } from '@/shared/lib/types';
import { slotsConflict } from '@/shared/lib/scheduleBitmask';

export interface PlanItem {
  id: string;
  curriculumId: string;
  curriculumName: string;
  major: string;
  faculty: string;
  cohort: string;
  semester: number;
  mandatory: boolean;
  courseId: string;
  code: string;
  name: string;
  credits: number;
  planned: boolean;
  sectionIds: number[];
}
export interface Plan {
  items: PlanItem[];
  activePolicy: boolean;
  windows: number;
}
export interface Row {
  items: PlanItem[];
  code: string;
  capacity: number;
  lecturerId: string;
  slot: Slot;
}

export function grouped(items: PlanItem[]) {
  const groups = new Map<string, PlanItem[]>();
  for (const item of items) {
    const group = groups.get(item.courseId) ?? [];
    group.push(item);
    groups.set(item.courseId, group);
  }
  return [...groups.values()];
}

export function audience(items: PlanItem[]) {
  return [...new Set(items.map(i => i.cohort))].join(', ');
}

export function createRows(termCode: string, items: PlanItem[], sections: Section[], together: boolean): Row[] {
  const used = new Set(sections.map(s => s.sectionCode));
  return (together ? grouped(items) : items.map(i => [i])).map(group => {
    const prefix = (termCode + '-' + group[0].code).slice(0, 59);
    let n = 1;
    while (used.has(prefix + '-' + String(n).padStart(2, '0'))) n++;
    const code = prefix + '-' + String(n).padStart(2, '0');
    used.add(code);
    return {
      items: group, code, lecturerId: '', capacity: 50,
      slot: { dayOfWeek: 1, startPeriod: 1, periodCount: 3, weeksMask: '1'.repeat(15) + '00000', roomCode: '' },
    };
  });
}

export function check(row: Row, others: Row[], sections: Section[], catalog: PlanItem[]) {
  const { slot, items, lecturerId } = row;
  const room = slot.roomCode.trim().toUpperCase();
  if (!room || !row.code.trim()) return { error: 'Thiếu mã lớp hoặc phòng.' };
  if (slot.startPeriod + slot.periodCount > 17) return { error: 'Quá tiết 16.' };
  if (sections.some(s => s.sectionCode === row.code.trim()) || others.some(r => r.code.trim() === row.code.trim())) {
    return { error: 'Mã lớp bị trùng.' };
  }
  let warning = '';
  const relevant = new Set(catalog.filter(i => items.some(target => target.cohort === i.cohort)).flatMap(i => i.sectionIds));
  for (const section of sections) {
    if (section.status === 'CANCELLED') continue;
    for (const busy of section.schedules ?? []) {
      if (!slotsConflict([busy], [slot])) continue;
      if (room === busy.roomCode.trim().toUpperCase()) return { error: 'Trùng phòng với ' + section.sectionCode };
      if (lecturerId && section.lecturerId === lecturerId) return { error: 'Trùng giảng viên với ' + section.sectionCode };
      if (relevant.has(section.id)) warning = 'Cùng khóa với ' + section.sectionCode;
    }
  }
  for (const other of others) {
    if (!slotsConflict([slot], [other.slot])) continue;
    if (room === other.slot.roomCode.trim().toUpperCase()) return { error: 'Trùng phòng với ' + other.code };
    if (lecturerId && lecturerId === other.lecturerId) return { error: 'Trùng giảng viên với ' + other.code };
    if (items.some(i => other.items.some(o => o.cohort === i.cohort))) warning = 'Cùng khóa với ' + other.code;
  }
  return warning ? { warning } : null;
}

// Greedy preview only. Keep duration, selected weeks, instructor and capacity unchanged.
export function arrange(rows: Row[], rooms: string[], sections: Section[], catalog: PlanItem[]) {
  const result: Row[] = [];
  for (const row of rows) {
    let placed = false;
    search: for (let startPeriod = 1; startPeriod + row.slot.periodCount <= 17; startPeriod++) {
      for (let dayOfWeek = 1; dayOfWeek <= 6; dayOfWeek++) {
        for (const roomCode of rooms) {
          const option = { ...row, slot: { ...row.slot, dayOfWeek, startPeriod, roomCode } };
          if (check(option, result, sections, catalog)) continue;
          result.push(option);
          placed = true;
          break search;
        }
      }
    }
    if (!placed) result.push({ ...row, slot: { ...row.slot, roomCode: '' } });
  }
  return result;
}
