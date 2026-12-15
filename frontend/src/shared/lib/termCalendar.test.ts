import { expect, it } from 'vitest';
import { addDates, onDate, removeDate, termCalendar } from './termCalendar';
import { encodeScheduleSlotsToHex, hasBitmaskConflict } from './scheduleBitmask';

const cal = termCalendar({ startDate: '2026-12-30', endDate: '2027-01-13' });
const morning = { start: 1, end: 3, room: 'A101' };

it('maps partial weeks across New Year and keeps inclusive endpoints', () => {
  expect(cal.dateAt(1, 1)).toBe('2026-12-28');
  const slots = addDates(cal, [], ['2026-12-30', '2027-01-03', '2027-01-13'], morning);
  expect(slots).toMatchObject([
    { dayOfWeek: 3, periodCount: 3, weeksMask: '101' + '0'.repeat(17) },
    { dayOfWeek: 7, periodCount: 3, weeksMask: '1' + '0'.repeat(19) },
  ]);
  expect(addDates(cal, slots, ['2027-01-03'], morning)).toEqual(slots);
  expect(() => addDates(cal, slots, ['2027-01-14'], morning)).toThrow(/ngoài/);
  expect(() => addDates(cal, slots, ['2026-12-28'], morning)).toThrow(/ngoài/);
});

it('changes only one meeting and checks conflicts using the registration bitmask', () => {
  const series = addDates(cal, [], ['2026-12-30', '2027-01-06', '2027-01-13'], morning);
  const date = '2027-01-06';
  const moved = addDates(cal, removeDate(cal, series, date, series[0]), [date], { start: 4, end: 6, room: 'B' });
  const other = addDates(cal, moved, [date], { start: 16, end: 16, room: 'C' });
  expect(onDate(cal, other, date).map(s => s.roomCode)).toEqual(['B', 'C']);
  expect(onDate(cal, other, '2027-01-13')[0].roomCode).toBe('A101');
  const busy = (d: string) => hasBitmaskConflict(encodeScheduleSlotsToHex(other),
    encodeScheduleSlotsToHex(addDates(cal, [], [d], morning)));
  expect(busy(date)).toBe(false);
  expect(busy('2026-12-30')).toBe(true);
  expect(() => addDates(cal, other, ['2027-01-05', date], { ...morning, end: 4 })).toThrow(/06\/01\/2027/);
  expect(onDate(cal, other, '2027-01-05')).toEqual([]);
  expect(() => addDates(cal, [], [date], { ...morning, end: 17 })).toThrow();
  expect(() => addDates(cal, [], [date], { ...morning, start: 4 })).toThrow();
});

it('handles leap days and the last encodable Sunday', () => {
  const leap = termCalendar({ startDate: '2028-02-28', endDate: '2028-12-31' });
  expect(leap.dates[1]).toBe('2028-02-29');
  expect(leap.dates).toHaveLength(140);
  expect(addDates(leap, [], [leap.end], morning)[0].weeksMask).toBe('0'.repeat(19) + '1');
  expect(() => addDates(leap, [], [leap.dateAt(21, 1)], morning)).toThrow();
});
