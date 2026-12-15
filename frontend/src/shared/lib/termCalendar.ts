import { SCHEDULE_WEEKS, SCHEDULE_PERIODS_PER_DAY } from './scheduleBitmask';
import type { AcademicTermResponse, ScheduleSlotResponse as Slot } from './types';

export type TermDates = Pick<AcademicTermResponse, 'startDate' | 'endDate'>;
export interface Lesson { start: number; end: number; room: string }
const DAY = 86400000;

// ISO dates are civil days. UTC arithmetic keeps them independent of the browser's zone.
export function shiftDate(date: string, days: number) {
  return new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
}

export function weekday(date: string) {
  return new Date(date).getUTCDay() || 7;
}

export function displayDate(date: string) {
  return date.split('-').reverse().join('/');
}

export function termCalendar({ startDate, endDate }: TermDates) {
  const monday = shiftDate(startDate, 1 - weekday(startDate));
  const last = shiftDate(monday, SCHEDULE_WEEKS * 7 - 1);
  const end = endDate < last ? endDate : last;
  const dates = [];
  for (let date = startDate; date <= end; date = shiftDate(date, 1)) dates.push(date);
  const weekIndex = (date: string) => Math.floor((Date.parse(date) - Date.parse(monday)) / (7 * DAY));
  const dateAt = (week: number, day: number) => shiftDate(monday, (week - 1) * 7 + day - 1);
  function withinTerm(slot: Slot) {
    const weeksMask = [...slot.weeksMask].map((bit, w) => {
      if (bit !== '1') return bit;
      const date = dateAt(w + 1, slot.dayOfWeek);
      return date >= startDate && date <= end ? '1' : '0';
    }).join('');
    return weeksMask === slot.weeksMask ? slot : { ...slot, weeksMask };
  }
  return { start: startDate, end, dates, weekIndex, dateAt, withinTerm };
}

type Calendar = ReturnType<typeof termCalendar>;

export function onDate(calendar: Calendar, slots: Slot[], date: string) {
  const day = weekday(date);
  const week = calendar.weekIndex(date);
  return slots.filter(s => s.dayOfWeek === day && s.weeksMask[week] === '1' && s.roomCode.trim())
    .sort((a, b) => a.startPeriod - b.startPeriod);
}

function setWeek(mask: string, index: number, bit: string) {
  return mask.slice(0, index) + bit + mask.slice(index + 1);
}

export function removeDate(calendar: Calendar, slots: Slot[], date: string, target: Slot) {
  return slots.flatMap(s => {
    if (s !== target) return [s];
    const weeksMask = setWeek(s.weeksMask, calendar.weekIndex(date), '0');
    return weeksMask.includes('1') ? [{ ...s, weeksMask }] : [];
  });
}

// Work on a copy so a collision on the last day cannot leave a partially applied series.
export function addDates(calendar: Calendar, slots: Slot[], dates: string[], lesson: Lesson) {
  const { start, end } = lesson;
  const room = lesson.room.trim();
  if (!room || room.length > 64) throw new Error('Nhập phòng học (tối đa 64 ký tự).');
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 1 || end > SCHEDULE_PERIODS_PER_DAY || end < start) {
    throw new Error('Chọn tiết từ 1 đến 16, tiết kết thúc phải từ tiết bắt đầu trở đi.');
  }
  if (!dates.length) throw new Error('Chọn ít nhất một ngày học trong khoảng đã chọn.');
  const result = slots.length === 1 && !slots[0].roomCode.trim() ? [] : [...slots];
  for (const date of dates) {
    if (!calendar.dates.includes(date)) throw new Error('Ngày học nằm ngoài lịch học kỳ.');
    const day = weekday(date);
    const count = end - start + 1;
    const matches = (s: Slot) => s.dayOfWeek === day && s.startPeriod === start &&
      s.periodCount === count && s.roomCode.trim().toUpperCase() === room.toUpperCase();
    const busy = onDate(calendar, result, date).find(s =>
      s.startPeriod <= end && s.startPeriod + s.periodCount > start);
    if (busy) {
      if (matches(busy)) continue;
      throw new Error('Trùng buổi ngày ' + displayDate(date) + ' tại phòng ' + busy.roomCode + '.');
    }
    const index = result.findIndex(matches);
    const previous = result[index];
    const weeksMask = setWeek(previous?.weeksMask ?? '0'.repeat(SCHEDULE_WEEKS), calendar.weekIndex(date), '1');
    if (previous) result[index] = { ...previous, weeksMask };
    else result.push({ dayOfWeek: day, startPeriod: start, periodCount: count, weeksMask, roomCode: room });
  }
  return result;
}
