import { expect, it } from 'vitest';
import { applyGroup, arrange, check, createRows, demand, newRow, type PlanItem } from './plan';

const math: PlanItem = {
  id: '1', major: 'IT', curriculumId: 'a', curriculumName: 'IT', faculty: 'CT', cohort: 'CT11', semester: 1,
  mandatory: true, courseId: 'c1', code: 'GT', name: 'Giải tích', credits: 3, planned: true, sectionIds: [],
};
const shared = { ...math, id: '2', curriculumId: 'b', cohort: 'AT25', faculty: 'AT' };
const english = { ...math, id: '3', courseId: 'c2', code: 'ENG' };
const items = [math, shared, english];

it('groups only the same course on request and avoids room, cohort and lecturer overlaps', () => {
  const separate = createRows('HK', items, [], false);
  expect(separate.map(row => row.code)).toEqual(['HK-GT-01', 'HK-GT-02', 'HK-ENG-01']);
  const joint = createRows('HK', items, [], true);
  expect(joint.map(r => r.items.length)).toEqual([2,1]);
  const result = arrange(joint, ['A', 'B'], [], items);
  expect(result.map(r => r.slots[0].dayOfWeek)).toEqual([1,2]);
  const sameTime = { ...result[1], slots: result[0].slots };
  expect(check(sameTime, [result[0]], [], items)?.error).toContain('Trùng phòng');
  const staff = separate.map(r => ({ ...r, lecturerId: 'g1' }));
  expect(arrange(staff, ['A','B'], [], items).map(r => r.slots[0].dayOfWeek)).toEqual([1,2,3]);
});

it('respects existing classes in a different course and allows alternating weeks', () => {
  const rows = createRows('HK', [english], [], false);
  const existing = {
    id: 50, termId: 't1', courseId: 'c1', courseCode: 'GT', courseName: 'GT', sectionCode: 'A', credits: 3,
    minCapacity: 0, maxCapacity: 30, enrolledCount: 0, availableSeats: 30, status: 'OPEN' as const,
    lecturerId: null, schedules: [{ ...rows[0].slots[0], roomCode: 'P1', weeksMask: '10'.repeat(10) }],
  };
  const catalog = [{ ...math, sectionIds: [50] }, english];
  expect(arrange(rows, ['P2'], [existing], catalog)[0].slots[0].dayOfWeek).toBe(2);
  rows[0].slots[0].weeksMask = '01'.repeat(10);
  expect(arrange(rows, ['P1'], [existing], catalog)[0].slots[0].dayOfWeek).toBe(1);
});

it('checks all dates and schedules around manually edited classes in any order', () => {
  const [first, second] = createRows('HK', [math, english], [], false);
  const slot = { ...second.slots[0], roomCode: 'P1' };
  const fixed = { ...second, manual: true, slots: [{ ...slot, dayOfWeek: 2 }, slot] };
  const result = arrange([first, fixed], ['P1'], [], items);
  expect(result[1]).toBe(fixed);
  expect(result[0].slots[0].dayOfWeek).toBe(3);
  expect(check({ ...first, slots: [slot] }, [fixed], [], items)?.error).toContain('Trùng phòng');
  expect(check({ ...first, slots: [slot, slot] }, [], [], items)?.error).toContain('trùng tiết');
  expect(check({ ...first, slots: [] }, [], [], items)?.error).toBeTruthy();
});

it('allocates independent class counts and continues numbering beyond gaps and archived codes', () => {
  const batch = createRows('HK', [math, english], [], false, {
    '1': { count: 3, capacity: 40 }, '3': { count: 1, capacity: 65 },
  }, ['HK-GT-01', 'HK-GT-04']);
  expect(batch.map(r => r.code)).toEqual(['HK-GT-05', 'HK-GT-06', 'HK-GT-07', 'HK-ENG-01']);
  expect(batch.map(r => r.capacity)).toEqual([40,40,40,65]);
  batch[0].slots[0].roomCode = 'A';
  batch[0].lecturerId = 'staff';
  batch[0].capacity = 44;
  batch[0].slots[0].startPeriod = 6;
  batch[1].slots[0].roomCode = 'B';
  const copy = newRow('HK', [math], batch.map(r => r.code), 50, batch[0]);
  expect(copy).toMatchObject({ code: 'HK-GT-08', lecturerId: 'staff', capacity: 44, slots: batch[0].slots });
  expect(copy.slots[0]).not.toBe(batch[0].slots[0]);
  const capacity = applyGroup(batch, batch[0], 'capacity');
  expect(capacity.map(r => r.capacity)).toEqual([44,44,44,65]);
  const timetable = applyGroup(batch, batch[0], 'slots');
  expect(timetable[1].slots[0]).toMatchObject({ roomCode: 'B', startPeriod: 6 });
  expect(timetable[3]).toBe(batch[3]);
});

it('estimates active students and electives, counting seats of shared classes just once', () => {
  const a = { ...math, studentCount: 120, wishCount: 30, sectionIds: [1] };
  const b = { ...shared, studentCount: 60, wishCount: 35, mandatory: false, sectionIds: [1] };
  const sections = [{
    id: 1, termId: 't1', courseId: 'c1', courseCode: 'GT', courseName: 'GT', sectionCode: 'A', credits: 3,
    minCapacity: 0, maxCapacity: 60, enrolledCount: 0, availableSeats: 60, status: 'DRAFT' as const, lecturerId: null,
  }];
  expect(demand([a,b], sections, [a,b], 40)).toEqual({ students: 180, wishes: 65, expected: 155, seats: 60, count: 3 });
  expect(demand([a], sections, [a,b], 40)).toMatchObject({ seats: 40, count: 2 });
  expect(demand([b], sections, [a,b], 40)).toMatchObject({ seats: 20, count: 1 });
});
