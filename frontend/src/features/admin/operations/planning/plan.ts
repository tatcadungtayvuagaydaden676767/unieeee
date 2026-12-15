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
  studentCount?: number;
  wishCount?: number;
}
export interface Plan {
  reservedCodes?: string[];
  items: PlanItem[];
  activePolicy: boolean;
  windows: number;
}
export interface Row {
  key: string;
  sectionId?: number;
  minimum?: number;
  items: PlanItem[];
  code: string;
  capacity: number;
  lecturerId: string;
  slots: Slot[];
  manual?: boolean;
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

export function demand(group: PlanItem[], sections: Section[], catalog: PlanItem[], capacity: number) {
  const students = group.reduce((n, item) => n + (item.studentCount ?? 0), 0);
  const wishes = group.reduce((n, item) => n + (item.wishCount ?? 0), 0);
  const expected = group.reduce((n, item) =>
    n + (item.mandatory ? item.studentCount ?? 0 : item.wishCount || item.studentCount || 0), 0);
  // Allocate shared seats proportionally so separate cohort estimates never count the same seats twice.
  let seats = 0;
  for (const section of sections) {
    if (!group.some(i => i.sectionIds.includes(section.id))) continue;
    const audiences = catalog.filter(i => i.sectionIds.includes(section.id));
    const size = audiences.reduce((n, i) => n + (i.studentCount ?? 0), 0);
    const covered = group.filter(i => i.sectionIds.includes(section.id));
    const share = size ? covered.reduce((n, i) => n + (i.studentCount ?? 0), 0) / size
      : covered.length / Math.max(1, audiences.length);
    seats += Math.floor(section.maxCapacity * share);
  }
  return { students, wishes, expected, seats, count: capacity > 0 ? Math.ceil(Math.max(0, expected - seats) / capacity) : 0 };
}

export function nextCode(term: string, course: string, codes: string[]) {
  const prefix = (term + '-' + course).slice(0, 59) + '-';
  let max = 0;
  for (const code of codes) {
    const suffix = code.trim().slice(prefix.length);
    if (code.trim().startsWith(prefix) && /^\d{1,4}$/.test(suffix)) max = Math.max(max, Number(suffix));
  }
  return prefix + String(max + 1).padStart(2, '0');
}

export function newRow(term: string, items: PlanItem[], used: string[], capacity = 50, source?: Row): Row {
  return {
    key: crypto.randomUUID(), items, code: nextCode(term, items[0].code, used),
    lecturerId: source?.lecturerId ?? '', capacity: source?.capacity ?? capacity,
    manual: source?.manual,
    slots: source ? source.slots.map(s => ({ ...s })) :
      [{ dayOfWeek: 1, startPeriod: 1, periodCount: 3, weeksMask: '1'.repeat(15) + '00000', roomCode: '' }],
  };
}

export function existingRow(section: Section, items: PlanItem[]): Row {
  return {
    key: 'saved-' + section.id, sectionId: section.id, items: items.filter(i => i.sectionIds.includes(section.id)),
    code: section.sectionCode, lecturerId: section.lecturerId ?? '', minimum: section.minCapacity,
    capacity: section.maxCapacity, manual: true,
    slots: (section.schedules ?? []).map(({ dayOfWeek, startPeriod, periodCount, roomCode, weeksMask }) =>
      ({ dayOfWeek, startPeriod, periodCount, roomCode, weeksMask })),
  };
}

export interface Quantity { count: number; capacity: number }
export function createRows(termCode: string, items: PlanItem[], sections: Section[], together: boolean,
  quantities: Record<string, Quantity> = {}, reserved: string[] = []): Row[] {
  const used = [...reserved, ...sections.map(s => s.sectionCode)];
  return (together ? grouped(items) : items.map(i => [i])).flatMap(group => {
    const { count, capacity } = quantities[together ? group[0].courseId : group[0].id] ?? { count: 1, capacity: 50 };
    return Array.from({ length: count }, () => {
      const row = newRow(termCode, group, used, capacity);
      used.push(row.code);
      return row;
    });
  });
}

export function applyGroup(rows: Row[], source: Row, field: 'capacity' | 'slots') {
  return rows.map(r => {
    if (r.key === source.key || r.items[0].courseId !== source.items[0].courseId) return r;
    if (field === 'capacity') return { ...r, capacity: source.capacity };
    const room = r.slots[0]?.roomCode ?? '';
    return { ...r, manual: source.manual, slots: source.slots.map((slot, index) =>
      ({ ...slot, roomCode: r.slots[index]?.roomCode || room || slot.roomCode })) };
  });
}

export function check(row: Row, others: Row[], sections: Section[], catalog: PlanItem[]) {
  if (!Number.isInteger(row.capacity) || row.capacity < Math.max(1, row.minimum ?? 0)) {
    return { error: 'Sĩ số tối đa phải từ ' + Math.max(1, row.minimum ?? 0) + ' trở lên.' };
  }
  if (!row.slots.length) return { error: 'Chưa có buổi học.' };
  let warning = '';
  for (let i = 0; i < row.slots.length; i++) {
    const slot = row.slots[i];
    if (!slot.weeksMask.includes('1')) return { error: 'Không có buổi nào trong kỳ.' };
    if (slotsConflict([slot], row.slots.slice(0, i))) return { error: 'Các buổi của lớp bị trùng tiết.' };
    const issue = checkSlot(slot, row, others, sections, catalog);
    if (issue?.error) return issue;
    if (issue?.warning) warning = issue.warning;
  }
  return warning ? { warning } : null;
}

function checkSlot(slot: Slot, row: Row, others: Row[], sections: Section[], catalog: PlanItem[]) {
  const { items, lecturerId } = row;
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
    const overlaps = other.slots.filter(busy => slotsConflict([slot], [busy]));
    if (!overlaps.length) continue;
    if (overlaps.some(busy => room === busy.roomCode.trim().toUpperCase())) return { error: 'Trùng phòng với ' + other.code };
    if (lecturerId && lecturerId === other.lecturerId) return { error: 'Trùng giảng viên với ' + other.code };
    if (items.some(i => other.items.some(o => o.cohort === i.cohort))) warning = 'Cùng khóa với ' + other.code;
  }
  return warning ? { warning } : null;
}

// Greedy preview only. Keep duration, selected weeks, instructor and capacity unchanged.
export function arrange(
  rows: Row[], rooms: string[], sections: Section[], catalog: PlanItem[],
  withinTerm: (slot: Slot) => Slot = slot => slot,
) {
  const busy = rows.filter(row => row.manual);
  const result: Row[] = [];
  for (const row of rows) {
    if (row.manual) { result.push(row); continue; }
    const [slot] = row.slots;
    let placed = false;
    search: for (let startPeriod = 1; startPeriod + slot.periodCount <= 17; startPeriod++) {
      for (let dayOfWeek = 1; dayOfWeek <= 6; dayOfWeek++) {
        for (const roomCode of rooms) {
          const option = { ...row, slots: [{ ...slot, dayOfWeek, startPeriod, roomCode }] };
          const scheduled = { ...option, slots: option.slots.map(withinTerm) };
          if (check(scheduled, busy, sections, catalog)) continue;
          busy.push(scheduled);
          result.push(option);
          placed = true;
          break search;
        }
      }
    }
    if (!placed) result.push({ ...row, slots: [{ ...slot, roomCode: '' }] });
  }
  return result;
}
