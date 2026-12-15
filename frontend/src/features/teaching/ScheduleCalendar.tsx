import { useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import type { ScheduleSlotResponse as Slot } from '@/shared/lib/types';
import { getDayLabelVi } from '@/shared/lib/scheduleBitmask';
import {
  addDates, displayDate, onDate, removeDate, shiftDate, termCalendar, weekday, type TermDates,
} from '@/shared/lib/termCalendar';
import './scheduleCalendar.css';

interface Props {
  term: TermDates;
  slots: Slot[];
  onChange: (slots: Slot[]) => void;
}

const days = [1, 2, 3, 4, 5, 6, 7];
const periods = Array.from({ length: 16 }, (_, i) => i + 1);
const range = (s: Slot) => s.startPeriod + '–' + (s.startPeriod + s.periodCount - 1);

export function ScheduleCalendar({ term, slots, onChange }: Props) {
  const [open, setOpen] = useState(false);
  const calendar = termCalendar(term);
  const lessons = calendar.dates.flatMap(date => onDate(calendar, slots, date));
  const total = lessons.reduce((n, s) => n + s.periodCount, 0);
  const outside = slots.some(s => s.roomCode.trim() && calendar.withinTerm(s) !== s);
  return <div className="schedule-calendar">
    <button className="sc-toggle" type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
      <CalendarDays size={18} aria-hidden /> Xếp lịch theo ngày
      <span>{lessons.length} buổi · {total} tiết</span>
    </button>
    {open && <CalendarEditor term={term} slots={slots} onChange={onChange} />}
    {outside && <div className="teaching-warning">Có tuần đã chọn nằm ngoài học kỳ. Tổng trên chỉ tính các ngày trong kỳ.</div>}
  </div>;
}

function CalendarEditor({ term, slots, onChange }: Props) {
  const cal = termCalendar(term);
  const months = [...new Set(cal.dates.map(d => d.slice(0, 7)))];
  const initial = slots[0];
  const [date, setDate] = useState(cal.start);
  const [from, setFrom] = useState(cal.start);
  const [to, setTo] = useState(cal.end);
  const [daysOfWeek, setDays] = useState<number[]>([initial?.dayOfWeek ?? 1]);
  const [bulk, setBulk] = useState(true);
  const [destination, setDestination] = useState(cal.start);
  const [editing, setEditing] = useState<Slot>();
  const [replace, setReplace] = useState(false);
  const [customRoom, setRoom] = useState<string>();
  const room = customRoom ?? initial?.roomCode ?? '';
  const [start, setStart] = useState(initial?.startPeriod ?? 1);
  const [end, setEnd] = useState(initial ? initial.startPeriod + initial.periodCount - 1 : 3);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [undo, setUndo] = useState<{ before: Slot[]; after: Slot[] }>();
  const month = date.slice(0, 7);
  const index = months.indexOf(month);
  const first = month + '-01';
  const gridStart = shiftDate(first, 1 - weekday(first));
  const monthDays = Array.from({ length: 42 }, (_, i) => shiftDate(gridStart, i)).filter(d => d.slice(0, 7) === month);
  const sessions = onDate(cal, slots, date);
  const target = editing && sessions.includes(editing) ? editing : undefined;
  const selected = bulk ? cal.dates.filter(d => d >= from && d <= to && daysOfWeek.includes(weekday(d))) : [target ? destination : date];

  function focusDay(next: string, series = false) {
    setDate(next);
    setBulk(series);
    setReplace(false);
    setEditing(undefined);
    setMessage('');
    setError('');
  }
  function commit(next: Slot[], notice: string) {
    setUndo({ before: slots, after: next });
    onChange(next);
    setEditing(undefined);
    setReplace(false);
    setError('');
    setMessage(notice);
  }
  function apply() {
    setMessage('');
    if (bulk && (from < cal.start || to > cal.end || from > to || !from || !to)) {
      setError('Chọn khoảng ngày hợp lệ trong học kỳ.');
      return;
    }
    try {
      const base = target ? removeDate(cal, slots, date, target) : replace ? [] : slots;
      if (!bulk && cal.dates.includes(selected[0]) && onDate(cal, base, selected[0]).some(s =>
        s.startPeriod <= end && s.startPeriod + s.periodCount > start)) {
        setError('Trùng buổi ngày ' + displayDate(selected[0]) + '. Chọn ngày hoặc tiết khác.');
        return;
      }
      const next = addDates(cal, base, selected, { start, end, room });
      setDate(selected[0]);
      commit(next, bulk ? 'Đã áp dụng cho ' + selected.length + ' ngày.' : 'Đã cập nhật ngày ' + displayDate(selected[0]) + '.');
    } catch (err) {
      setError((err as Error).message);
    }
  }
  return <div className="sc-body" onKeyDown={e => {
    if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault();
  }}>
    <div className="sc-month">
      <div className="sc-bar">
        <button type="button" className="btn btn-sm" aria-label="Tháng trước" disabled={index === 0}
          onClick={() => focusDay(cal.dates.find(d => d.startsWith(months[index - 1]))!, bulk)}><ChevronLeft size={16} /></button>
        <select className="select" aria-label="Tháng và năm" value={month}
          onChange={e => focusDay(cal.dates.find(d => d.startsWith(e.target.value))!, bulk)}>
          {months.map(m => <option key={m} value={m}>Tháng {m.slice(5)} / {m.slice(0, 4)}</option>)}
        </select>
        <button type="button" className="btn btn-sm" aria-label="Tháng sau" disabled={index === months.length - 1}
          onClick={() => focusDay(months[index + 1] + '-01', bulk)}><ChevronRight size={16} /></button>
      </div>
      <div className="sc-grid">
        {days.map(d => <strong key={d}>{d === 7 ? 'CN' : 'T' + (d + 1)}</strong>)}
        {monthDays.map(d => {
          const active = d >= cal.start && d <= cal.end;
          const list = active ? onDate(cal, slots, d) : [];
          const label = list.map(s => 'Tiết ' + range(s) + ' · ' + s.roomCode).join(', ');
          return <button key={d} type="button" style={d === first ? { gridColumnStart: weekday(d) } : undefined}
            aria-label={displayDate(d) + (label ? ', ' + label : '')} title={label}
            aria-pressed={!bulk && date === d} disabled={!active} data-booked={!!list.length}
            data-preview={bulk && selected.includes(d)} onClick={() => focusDay(d)}>
            {Number(d.slice(-2))}
            {list.map((s, i) => <span key={i}>{range(s)}</span>)}
          </button>;
        })}
      </div>
      <p>Chọn ngày để chỉnh từng buổi. Số dưới ngày là tiết học.</p>
      <p>Tuần 1 từ thứ Hai {displayDate(cal.dateAt(1, 1))}. Xếp lịch từ {displayDate(cal.start)} đến {displayDate(cal.end)}.</p>
      {cal.end < term.endDate && <div className="teaching-warning">Học kỳ dài hơn 20 tuần. Hệ thống chỉ hỗ trợ đến hết tuần 20.</div>}
    </div>
    <div className="sc-controls">
      <div className="sc-row">
        <button type="button" aria-pressed={bulk} onClick={() => focusDay(date, true)}>Lặp theo thứ</button>
        <button type="button" aria-pressed={!bulk} onClick={() => focusDay(date)}>Từng ngày</button>
      </div>
      {bulk ? <>
        <div className="sc-row">
          <label>Từ ngày<input className="input" type="date" min={cal.start} max={cal.end} value={from}
            onChange={e => setFrom(e.target.value)} /></label>
          <label>Đến ngày<input className="input" type="date" min={cal.start} max={cal.end} value={to}
            onChange={e => setTo(e.target.value)} /></label>
        </div>
        <div className="sc-grid" role="group" aria-label="Các thứ lặp trong tuần">
          {days.map(d => <button key={d} type="button" aria-label={getDayLabelVi(d)} aria-pressed={daysOfWeek.includes(d)}
            onClick={() => setDays(old => old.includes(d) ? old.filter(x => x !== d) : [...old, d])}>
            {d === 7 ? 'CN' : 'T' + (d + 1)}
          </button>)}
        </div>
      </> : <>
        <strong>{getDayLabelVi(weekday(date))}, {displayDate(date)}</strong>
        {!sessions.length && <p>Chưa có buổi học trong ngày.</p>}
        {sessions.map((s, i) => <div className="sc-bar" key={i}>
          <span>Tiết {range(s)} · {s.roomCode}</span>
          <button type="button" className="btn btn-sm" onClick={() => {
            setDestination(date); setEditing(s); setStart(s.startPeriod); setEnd(s.startPeriod + s.periodCount - 1);
            setRoom(s.roomCode); setMessage(''); setError('');
          }}>Sửa buổi</button>
          <button type="button" className="btn btn-sm" onClick={() =>
            commit(removeDate(cal, slots, date, s), 'Đã bỏ buổi tiết ' + range(s) + '.')}>Bỏ buổi</button>
        </div>)}
      </>}
      {target && <label>Ngày học sau khi sửa
        <input type="date" className="input" min={cal.start} max={cal.end} value={destination}
          onChange={e => setDestination(e.target.value)} />
      </label>}
      <div className="sc-row">
        <label>Tiết bắt đầu<select className="select" value={start} onChange={e => {
          setStart(Number(e.target.value)); setEnd(Math.max(end, Number(e.target.value)));
        }}>{periods.map(p => <option key={p}>{p}</option>)}</select></label>
        <label>Tiết kết thúc<select className="select" value={end} onChange={e => setEnd(Number(e.target.value))}>
          {periods.slice(start - 1).map(p => <option key={p}>{p}</option>)}
        </select></label>
      </div>
      <label>Phòng học buổi này<input className="input" maxLength={64} placeholder="Ví dụ A101" value={room}
        onChange={e => setRoom(e.target.value)} /></label>
      {bulk && slots.some(s => s.roomCode.trim()) && <label className="sc-check">
        <input type="checkbox" checked={replace} onChange={e => setReplace(e.target.checked)} />
        Thay toàn bộ lịch của lớp bằng các ngày đã chọn
      </label>}
      <button className="btn btn-primary" type="button" onClick={apply}>
        {bulk ? (replace ? 'Thay lịch bằng ' : 'Áp dụng cho ') + selected.length + ' ngày' :
          target ? 'Cập nhật buổi học' : 'Thêm buổi học'}
      </button>
      {target && <button className="btn btn-sm" type="button" onClick={() => focusDay(date)}>Hủy sửa buổi</button>}
      {error && <span role="alert" className="teaching-warning">{error}</span>}
      {message && <span role="status">{message} Hãy lưu lớp để ghi nhận.</span>}
      {undo?.after === slots && <button type="button" className="btn btn-sm" onClick={() => {
        onChange(undo.before); setUndo(undefined); focusDay(date, bulk);
      }}>Hoàn tác lần chỉnh cuối</button>}
    </div>
  </div>;
}
