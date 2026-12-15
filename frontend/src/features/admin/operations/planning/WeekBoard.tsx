import { useEffect, useRef, useState, type DragEvent } from 'react';
import { ChevronLeft, ChevronRight, GripVertical } from 'lucide-react';
import type { CourseSectionSummaryResponse as Section, ScheduleSlotResponse as Slot } from '@/shared/lib/types';
import { addDates, displayDate, onDate, removeDate, termCalendar, type TermDates } from '@/shared/lib/termCalendar';
import { getDayLabelVi } from '@/shared/lib/scheduleBitmask';
import { lecturerName } from '@/features/teaching/scheduling';
import type { LecturerProfileResponse } from '../operationsApi';
import { audience, check, type Row } from './plan';

interface Props {
  rows: Row[];
  term: TermDates;
  sections: Section[];
  lecturers: LecturerProfileResponse[];
  busy: boolean;
  make: (source: Row) => Row;
  change: (next: Row) => void;
}

interface Source { date: string; slot: Slot }
interface Edit {
  row: Row;
  original?: Source;
  date: string;
  start: number;
  end: number;
  room: string;
}

type Drag = { row: Row; original?: Source; resize?: boolean; create?: boolean };
const periods = Array.from({ length: 16 }, (_, i) => i + 1);
const weekdays = [1, 2, 3, 4, 5, 6, 7];
const last = (s: Slot) => s.startPeriod + s.periodCount - 1;

// Reuse a lane once the previous lesson has ended. Simultaneous classes stay individually selectable.
function lanes(events: { row: Row; slot: Slot }[]) {
  const ends: number[] = [];
  const placed = events.sort((a, b) => a.slot.startPeriod - b.slot.startPeriod).map(event => {
    let lane = ends.findIndex(end => end < event.slot.startPeriod);
    if (lane < 0) lane = ends.length;
    ends[lane] = last(event.slot);
    return { ...event, lane };
  });
  return { placed, count: Math.max(1, ends.length) };
}

export function WeekBoard({ rows, term, sections, lecturers, busy, make, change }: Props) {
  const cal = termCalendar(term);
  const weeks = Array.from({ length: cal.weekIndex(cal.end) + 1 }, (_, i) => i + 1);
  const [week, setWeek] = useState(() => {
    const first = cal.dates.find(date => rows.some(r => onDate(cal, r.slots, date).length));
    return first ? cal.weekIndex(first) + 1 : 1;
  });
  const [key, setKey] = useState(rows[0].key);
  const [solo, setSolo] = useState(false);
  const [edit, setEdit] = useState<Edit>();
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [selection, setSelection] = useState<{ date: string; start: number; end: number }>();
  const [hover, setHover] = useState('');
  const drag = useRef<Drag | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const active = rows.find(r => r.key === key) ?? rows[0];
  const days = weekdays.map(day => {
    const date = cal.dateAt(week, day);
    const enabled = cal.dates.includes(date);
    const visible = solo ? [active] : rows;
    const events = enabled ? visible.flatMap(row => onDate(cal, row.slots, date).map(slot => ({ row, slot }))) : [];
    return { date, enabled, day, ...lanes(events) };
  });

  useEffect(() => {
    const stop = () => setSelection(undefined);
    window.addEventListener('mouseup', stop);
    return () => window.removeEventListener('mouseup', stop);
  }, []);
  useEffect(() => {
    if (edit && dialog.current && !dialog.current.open) {
      if (dialog.current.showModal) dialog.current.showModal();
      else dialog.current.open = true;
    }
  }, [edit]);

  function save(value: Edit) {
    const { row, original, date, start, end, room } = value;
    const base = original ? removeDate(cal, row.slots, original.date, original.slot) : row.slots;
    if (onDate(cal, base, date).some(s => s.startPeriod <= end && last(s) >= start)) {
      throw new Error('Buổi này trùng tiết với một buổi khác của lớp.');
    }
    const lesson = { start, end, room };
    const slots = addDates(cal, base, [date], lesson);
    const next = { ...row, slots, code: row.code.trim(), manual: true };
    const others = rows.filter(r => r.key !== row.key);
    // Let an administrator resolve a copied series one day at a time.
    // The editor rechecks the complete class before saving.
    const issue = check({ ...next, slots: addDates(cal, [], [date], lesson) }, others, sections, []);
    if (issue?.error) throw new Error(issue.error);
    change(next);
    setWeek(cal.weekIndex(date) + 1);
    setKey(row.key);
    setEdit(undefined);
    setError('');
    setNotice(next.code + ' · ' + displayDate(date) + ' · Tiết ' + start + '–' + end + ' · ' + room.trim());
  }

  function show(action: Drag, date: string, period: number, end?: number, drop = false) {
    setError('');
    setNotice('');
    const { original, resize } = action;
    const row = action.create ? make(action.row) : action.row;
    const start = resize && original ? original.slot.startPeriod : period;
    const slot = original?.slot ?? row.slots[0];
    const value: Edit = {
      row, original, date: resize && original ? original.date : date, start,
      end: resize ? Math.max(start, period) : end ?? Math.min(16, start + (slot?.periodCount ?? 3) - 1),
      room: slot?.roomCode ?? '',
    };
    if (drop && original) {
      if (!resize && start + original.slot.periodCount > 17) {
        setError('Không đủ tiết đến cuối ngày. Chọn tiết bắt đầu sớm hơn.');
        return;
      }
      try { save(value); return; }
      catch (err) { setError((err as Error).message); }
    }
    setEdit(value);
  }
  function begin(e: DragEvent, action: Drag) {
    drag.current = action;
    e.dataTransfer.setData('text/plain', action.row.code);
    e.dataTransfer.effectAllowed = 'move';
  }
  function patch(part: Partial<Edit>) {
    if (edit) setEdit({ ...edit, ...part });
    setError('');
  }
  function close() { setEdit(undefined); setError(''); }

  return <fieldset className="week-board" disabled={busy}>
    <legend>Lịch kéo thả</legend>
    <div className="plan-actions board-top">
      <div className="week-nav">
        <button type="button" className="btn btn-sm" aria-label="Tuần trước" disabled={week === 1}
          onClick={() => setWeek(week - 1)}><ChevronLeft size={16} /></button>
        <select className="select" aria-label="Tuần chỉnh lịch" value={week} onChange={e => setWeek(Number(e.target.value))}>
          {weeks.map(w => <option value={w} key={w}>Tuần {w} · {displayDate(cal.dateAt(w, 1))}</option>)}
        </select>
        <button type="button" className="btn btn-sm" aria-label="Tuần sau" disabled={week === weeks.length}
          onClick={() => setWeek(week + 1)}><ChevronRight size={16} /></button>
      </div>
      <select className="select" aria-label="Lớp đang xếp" value={active.key} onChange={e => setKey(e.target.value)}>
        {rows.map(row => <option value={row.key} key={row.key}>{row.code} · {audience(row.items)}</option>)}
      </select>
      <label className="plan-checkbox"><input type="checkbox" checked={solo} onChange={e => setSolo(e.target.checked)} /> Chỉ lớp này</label>
    </div>
    <div className="plan-actions board-tools">
      {[false, true].map(create => <button key={String(create)} type="button" className="btn btn-sm"
        draggable disabled={create && rows.length >= 100}
        onDragStart={e => begin(e, { row: active, create })} onDragEnd={() => { drag.current = null; setHover(''); }}
        onClick={() => show({ row: active, create }, days.find(d => d.enabled)!.date, 1)}>
        <GripVertical size={16} />{create ? '+ Lớp mới · ' + active.items[0].code : '+ Buổi · ' + active.code}
      </button>)}
      <small>Kéo vào một ô hoặc quét các tiết trống. Bấm một buổi để sửa, kéo cả thẻ để đổi giờ hoặc kéo cạnh dưới để đổi tiết cuối.</small>
    </div>
    <small>Lịch hiển thị các lớp đang chỉnh. Thao tác chỉ đổi một buổi. Bấm Lưu lớp nháp để ghi vào hệ thống.</small>
    {error && !edit && <p role="alert" className="teaching-warning">{error}</p>}
    {notice && <p role="status">{notice}</p>}
    <div className="week-scroll">
      <div className="week-cols" style={{ gridTemplateColumns: '48px ' + days.map(d =>
        'minmax(' + Math.max(108, d.count * 96) + 'px, 1fr)').join(' ') }}>
        <div className="period-axis"><strong>Tiết</strong>{periods.map(p => <span key={p}>{p}</span>)}</div>
        {days.map(({ day, date, enabled, placed, count }) => <div key={date} className="week-day">
          <strong>{getDayLabelVi(day)} · {displayDate(date).slice(0, 5)}</strong>
          <div className="day-track"
            onDragOver={e => { if (enabled && drag.current) e.preventDefault(); }}
            onDrop={e => {
              const action = drag.current;
              if (!enabled || !action) return;
              e.preventDefault();
              drag.current = null; setHover('');
              const bounds = e.currentTarget.getBoundingClientRect();
              const hit = Number((e.target as HTMLElement).dataset.period);
              const period = hit || Math.min(16, Math.max(1, 1 + Math.floor((e.clientY - bounds.top) * 16 / bounds.height)));
              show(action, date, period, undefined, true);
            }}>
            {periods.map(p => <button type="button" key={p} className={'period-cell' + (hover === date + p ? ' drop-target' : '')}
              onDragEnter={() => { if (enabled && drag.current) setHover(date + p); }}
              disabled={!enabled}
              aria-label={'Thêm buổi ' + displayDate(date) + ' tiết ' + p} data-period={p}
              data-range={selection?.date === date && p >= Math.min(selection.start, selection.end) && p <= Math.max(selection.start, selection.end)}
              onMouseDown={e => { if (e.button === 0) setSelection({ date, start: p, end: p }); }}
              onMouseEnter={() => { if (selection?.date === date) setSelection({ ...selection, end: p }); }}
              onMouseUp={() => {
                if (selection?.date === date && selection.start !== p)
                  show({ row: active }, date, Math.min(p, selection.start), Math.max(p, selection.start));
              }}
              onClick={() => show({ row: active }, date, p)} />)}
            {placed.map(({ row, slot, lane }) => {
              const original = { date, slot };
              const label = row.code + ' · ' + displayDate(date) + ' · Tiết ' + slot.startPeriod + '–' + last(slot) + ' · ' + slot.roomCode;
              return <div key={row.key + '-' + slot.startPeriod} className="week-event"
                data-active={row.key === active.key} style={{ top: (slot.startPeriod - 1) * 6.25 + '%',
                  height: slot.periodCount * 6.25 + '%', left: lane * 100 / count + '%', width: 100 / count + '%' }}>
                <button type="button" draggable title={label} aria-label={label}
                  onDragStart={e => begin(e, { row, original })} onDragEnd={() => { drag.current = null; setHover(''); }}
                  onClick={() => show({ row, original }, date, slot.startPeriod)}>
                  <b>{row.code}</b><span>{slot.roomCode} · {slot.startPeriod}–{last(slot)}</span>
                  {slot.periodCount > 1 && <span>{row.items[0].name}</span>}
                </button>
                <div className="resize-event" draggable title="Kéo để đổi tiết kết thúc"
                  onDragStart={e => begin(e, { row, original, resize: true })} onDragEnd={() => { drag.current = null; setHover(''); }} />
              </div>;
            })}
          </div>
        </div>)}
      </div>
    </div>
    {edit && <dialog className="lesson-dialog" ref={dialog} aria-label="Chỉnh lớp và buổi học" onCancel={close}
      onKeyDown={e => { if (e.key === 'Enter' && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        try { save(edit); } catch (err) { setError((err as Error).message); }
      } }}>
      <h3>{edit.original ? 'Sửa buổi học' : 'Thêm buổi học'} · {edit.row.items[0].name}</h3>
      <small>{audience(edit.row.items)} · Sĩ số và giảng viên áp dụng cho cả lớp.</small>
      <div className="plan-fields">
        <label>Mã lớp<input className="input" readOnly={!!edit.row.sectionId} maxLength={64} value={edit.row.code}
          onChange={e => patch({ row: { ...edit.row, code: e.target.value } })} /></label>
        <label>Sĩ số tối đa<input type="number" className="input" value={edit.row.capacity || ''} min={edit.row.minimum || 1}
          onChange={e => patch({ row: { ...edit.row, capacity: Number(e.target.value) } })} /></label>
        <label>Giảng viên<select className="select" value={edit.row.lecturerId}
          onChange={e => patch({ row: { ...edit.row, lecturerId: e.target.value } })}>
          <option value="">Nhận đăng ký dạy</option>
          {lecturers.filter(l => l.status === 'ACTIVE').map(l => <option value={l.id} key={l.id}>{lecturerName(l)}</option>)}
        </select></label>
        <label>Phòng học<input className="input" maxLength={64} value={edit.room}
          onChange={e => patch({ room: e.target.value })} /></label>
        <label>Ngày học<input className="input" type="date" min={cal.start} max={cal.end} value={edit.date}
          onChange={e => patch({ date: e.target.value })} /></label>
        <label>Tiết bắt đầu<select className="select" value={edit.start} onChange={e =>
          patch({ start: Number(e.target.value), end: Math.max(edit.end, Number(e.target.value)) })}>
          {periods.map(p => <option key={p}>{p}</option>)}
        </select></label>
        <label>Tiết kết thúc<select className="select" value={edit.end}
          onChange={e => patch({ end: Number(e.target.value) })}>
          {periods.slice(edit.start - 1).map(p => <option key={p}>{p}</option>)}
        </select></label>
      </div>
      {error && <p className="teaching-warning" role="alert">{error}</p>}
      <div className="plan-actions">
        <button className="btn btn-primary" type="button" onClick={() => {
          try { save(edit); } catch (err) { setError((err as Error).message); }
        }}>Áp dụng trên lịch</button>
        {edit.original && <button className="btn btn-danger" type="button" onClick={() => {
          const source = edit.original!;
          const row = rows.find(r => r.key === edit.row.key)!;
          change({ ...row, slots: removeDate(cal, row.slots, source.date, source.slot), manual: true });
          close();
        }}>Bỏ buổi này</button>}
        <button className="btn" type="button" onClick={close}>Đóng</button>
      </div>
    </dialog>}
  </fieldset>;
}
