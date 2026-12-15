import { MemoryRouter } from 'react-router-dom';
import type { ApiClient } from '@/shared/api/useApiClient';
import { PlanTab } from './PlanTab';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DraftEditor } from './DraftEditor';
import { createRows, type PlanItem, type Row } from './plan';

const item: PlanItem = {
  id: '1', major: 'IT', curriculumId: 'a', curriculumName: 'IT', faculty: 'CT', cohort: 'CT11', semester: 1,
  mandatory: true, courseId: 'c1', code: 'GT', name: 'Giải tích', credits: 3, planned: true, sectionIds: [],
};
const term = { id: 'term', name: 'Kỳ 1', code: 'HK', startDate: '2026-12-28', endDate: '2027-01-10', status: 'PLANNING' as const };
function setup() {
  const save = vi.fn();
  render(<DraftEditor term={term} initial={createRows('HK', [item], [], false)} items={[item]} sections={[]}
    reserved={[]} lecturers={[]} busy={false} cancel={vi.fn()} save={save} />);
  return save;
}

function drag(source: HTMLElement, destination: HTMLElement) {
  const dataTransfer = { setData: vi.fn(), effectAllowed: '' };
  fireEvent.dragStart(source, { dataTransfer });
  fireEvent.dragOver(destination, { dataTransfer });
  fireEvent.drop(destination, { dataTransfer });
  fireEvent.dragEnd(source);
}
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));

it('adds, duplicates, validates conflicts, collapses, applies capacity, and removes drafts', () => {
  const save = setup();
  fireEvent.change(screen.getByLabelText('Phòng'), { target: { value: 'A' } });
  click('Nhân bản lớp');
  expect(screen.getByRole('button', { name: 'Lưu 2 lớp nháp' })).toBeDisabled();
  fireEvent.change(screen.getAllByLabelText('Phòng')[1], { target: { value: 'B' } });
  click(/Thêm lớp · CT11/);
  expect(screen.getByDisplayValue('HK-GT-03')).toBeInTheDocument();
  fireEvent.click(screen.getAllByText('Xóa lớp nháp')[2]);
  fireEvent.change(screen.getAllByLabelText('Sĩ số tối đa')[0], { target: { value: '65' } });
  fireEvent.click(screen.getAllByText('Áp dụng sĩ số cho cả môn')[0]);
  click(/Giải tích · 2 lớp/);
  expect(screen.getByDisplayValue('HK-GT-02')).not.toBeVisible();
  click('Lưu 2 lớp nháp');
  expect(save.mock.calls[0][0].map((r: Row) => r.capacity)).toEqual([65,65]);
});

it('selects a range, drags, resizes, edits and creates a second class from the week board', () => {
  const save = setup();
  click('Mở lịch kéo thả');
  const cell = (day: string, period: number) => screen.getByLabelText('Thêm buổi ' + day + '/12/2026 tiết ' + period);
  fireEvent.mouseDown(cell('28', 2));
  fireEvent.mouseEnter(cell('28', 5));
  fireEvent.mouseUp(cell('28', 5));
  const modal = () => within(screen.getByRole('dialog'));
  expect(modal().getByLabelText('Tiết kết thúc')).toHaveValue('5');
  fireEvent.change(modal().getByLabelText('Phòng học'), { target: { value: 'A' } });
  click('Áp dụng trên lịch');
  drag(screen.getByLabelText(/HK-GT-01 · 28.*2–5/), cell('29', 4));
  expect(screen.getByLabelText(/HK-GT-01 · 29.*4–7/)).toBeInTheDocument();
  drag(screen.getByTitle('Kéo để đổi tiết kết thúc'), cell('29', 6));
  click(/HK-GT-01 · 29.*4–6/);
  fireEvent.change(modal().getByLabelText('Sĩ số tối đa'), { target: { value: '70' } });
  click('Áp dụng trên lịch');
  drag(screen.getByRole('button', { name: /Lớp mới · GT/ }), cell('30', 5));
  expect(modal().getByLabelText('Mã lớp')).toHaveValue('HK-GT-02');
  fireEvent.change(modal().getByLabelText('Phòng học'), { target: { value: 'B' } });
  click('Áp dụng trên lịch');
  click('Lưu 2 lớp nháp');
  expect(save.mock.calls[0][0]).toMatchObject([
    { capacity: 70, slots: [{ dayOfWeek: 2, startPeriod: 4, periodCount: 3, roomCode: 'A' }] },
    { code: 'HK-GT-02', slots: [{ dayOfWeek: 3, startPeriod: 5, roomCode: 'B' }] },
  ]);
});

it('updates just the changed saved class, preserving its identity and the other group', () => {
  const save = vi.fn();
  const rows = createRows(term.code, [item], [], false, { '1': { count: 2, capacity: 35 } });
  const initial = rows.map((row, i) => ({ ...row, sectionId: i + 1, manual: true,
    slots: [{ ...row.slots[0], roomCode: 'P' + i, weeksMask: '1' + '0'.repeat(19) }] }));
  render(<DraftEditor term={term} initial={initial} items={[item]} sections={[]}
    reserved={[]} lecturers={[]} busy={false} cancel={vi.fn()} save={save} />);
  expect(screen.getByDisplayValue('HK-GT-01')).toHaveAttribute('readonly');
  fireEvent.change(screen.getAllByLabelText('Sĩ số tối đa')[1], { target: { value: '65' } });
  fireEvent.click(screen.getByText('Lưu 1 lớp nháp'));
  expect(save.mock.calls[0][0]).toMatchObject([{ sectionId: 2, code: 'HK-GT-02', capacity: 65 }]);
});

it('applies demand for one course independently and archives saved drafts only on confirmation', async () => {
  const path = '/api/v1/admin/term-plans/term';
  const request = vi.fn(async (url: string) => {
    if (url === path) return { items: [
      { ...item, studentCount: 151, sectionIds: [9] },
      { ...item, id: '2', courseId: 'c2', name: 'Tiếng Anh', code: 'TA', mandatory: false, wishCount: 10 },
    ] };
    if (url.includes('sections?')) return [{ id: 9, status: 'DRAFT', sectionCode: 'HK-GT-04', maxCapacity: 50, schedules: [] }];
    return undefined;
  });
  render(<MemoryRouter><PlanTab api={{ request } as ApiClient} term={term} lecturers={[]} refresh={vi.fn()} /></MemoryRouter>);
  fireEvent.click(await screen.findByLabelText('Xếp lớp GT CT11 IT'));
  fireEvent.click(screen.getByLabelText('Xếp lớp TA CT11 IT'));
  fireEvent.click(screen.getByText('Dùng gợi ý · 3'));
  expect(screen.getByText('2 môn · 4 lớp mới')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Xếp lịch đã chọn'));
  expect(screen.getByDisplayValue('HK-GT-07')).toBeInTheDocument();
  expect(screen.getByDisplayValue('HK-TA-01')).toBeInTheDocument();
  fireEvent.click(screen.getByText('Hủy xếp lịch'));
  fireEvent.click(screen.getByText('Xóa lớp nháp'));
  expect(request).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText('Xác nhận xóa'));
  await screen.findByText('Đã chuyển HK-GT-04 vào thùng rác.');
  expect(request).toHaveBeenCalledWith(path + '/drafts/9', expect.objectContaining({ method: 'DELETE' }));
});
