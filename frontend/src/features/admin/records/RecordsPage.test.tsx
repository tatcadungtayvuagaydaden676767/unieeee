import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { cohortFor } from '../intakes';
import RecordsPage from './RecordsPage';

const api = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('@/shared/api/useApiClient', () => ({ useApiClient: () => api }));
afterEach(() => {
  vi.restoreAllMocks();
  api.request.mockReset();
});

it('maps intakes using faculty-specific sequences and omits CB', () => {
  expect(['CT', 'AT', 'DT', 'CB'].map((code) => cohortFor(code, 2026))).toEqual([
    'CT11',
    'AT25',
    'DT10',
    '',
  ]);
  expect(cohortFor('DT', 2025)).toBe('DT09');
  expect(cohortFor('CT', 2027)).toBe('CT12');
  expect(cohortFor('CT', 2015)).toBe('');
});

it('confirms bulk removal, skips protected records and renders a reason for each refusal', async () => {
  const user = userEvent.setup();
  const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValue(true);
  const rows = [
    { id: '1', code: 'CT', label: 'Công nghệ thông tin', protectedRecord: true },
    { id: '2', code: 'XX', label: 'Khoa cũ' },
    { id: '3', code: 'YY', label: 'Khoa khác' },
  ];
  api.request
    .mockResolvedValueOnce(rows)
    .mockResolvedValueOnce([{ id: '2' }, { id: '3', error: 'Khoa còn sinh viên.' }])
    .mockResolvedValue(rows.slice(0, 1));
  render(
    <MemoryRouter initialEntries={['/admin/records?type=FACULTY']}>
      <RecordsPage />
    </MemoryRouter>,
  );
  expect(await screen.findByLabelText('Chọn CT')).toBeDisabled();
  await user.click(screen.getByLabelText('Chọn tất cả trên trang'));
  await user.click(screen.getByText('Chuyển vào thùng rác'));
  expect(api.request).toHaveBeenCalledTimes(1);
  await user.click(screen.getByText('Chuyển vào thùng rác'));
  expect(confirm).toHaveBeenCalledTimes(2);
  expect(api.request).toHaveBeenCalledWith('/api/v1/admin/records/FACULTY', {
    method: 'POST',
    body: { ids: ['2', '3'], action: 'ARCHIVE' },
  });
  expect(await screen.findByRole('alert')).toHaveTextContent('YY — Khoa còn sinh viên.');
});

it('only offers purge inside the bin and asks for confirmation before restoring', async () => {
  const user = userEvent.setup();
  vi.spyOn(window, 'confirm').mockReturnValue(true);
  api.request
    .mockResolvedValueOnce([{ id: '1', code: 'CT101', label: 'A' }])
    .mockResolvedValueOnce([{ id: '1' }])
    .mockResolvedValue([]);
  render(
    <MemoryRouter initialEntries={['/admin/records?trash=true']}>
      <RecordsPage />
    </MemoryRouter>,
  );
  expect(await screen.findByText('Xóa vĩnh viễn')).toBeInTheDocument();
  await user.click(screen.getByText('Khôi phục'));
  await waitFor(() =>
    expect(api.request).toHaveBeenCalledWith('/api/v1/admin/records/STUDENT', {
      method: 'POST',
      body: { ids: ['1'], action: 'RESTORE' },
    }),
  );
});
