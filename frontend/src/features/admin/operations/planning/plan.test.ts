import { expect, it } from 'vitest';
import { arrange, check, createRows, type PlanItem } from './plan';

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
