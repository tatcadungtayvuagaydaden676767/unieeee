import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Link, MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthProvider, SESSION_STORAGE_KEY } from '@/shared/auth/AuthContext';
import { TuatProvider } from './TuatProvider';
import { TuatPet, TuatToggle } from './TuatPet';
import { AdvisorChat } from './AdvisorChat';

const terms = [
  { id: 'closed', code: 'HK1', name: 'Kỳ 1', status: 'COMPLETED' },
  { id: 'open', code: 'HK2', name: 'Kỳ 2', status: 'REGISTRATION_OPEN' },
];
const result = {
  termId: 'open',
  summary: 'Tuất đã tìm được lịch học.',
  scheduleOptions: [{ optionLabel: 'Buổi sáng', projectedTotalCredits: 15, sections: [], policyNotes: [] }],
  recommendedCourseCodes: [],
  guardrailWarnings: [],
  fallbackUsed: false,
  disclaimer: 'Chỉ tham khảo.',
};

function portal(entry = '/student/grades') {
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <AuthProvider>
        <TuatProvider>
          <Link to="/student/?from=grades">Đăng ký</Link>
          <Link to="/student/timetable">Xem lịch</Link>
          <TuatToggle />
          <TuatPet />
          <Routes>
            <Route path="/student/advisor" element={<AdvisorChat />} />
            <Route path="*" element={null} />
          </Routes>
        </TuatProvider>
      </AuthProvider>
    </MemoryRouter>,
  );
}

function backend(answer: () => Promise<Response>) {
  const fetchMock = vi.fn((path: string, _init?: RequestInit) => {
    if (path === '/api/v1/academic/terms') return Promise.resolve(Response.json(terms));
    if (path === '/api/v1/ai/advisor/chat') return answer();
    throw new Error('Unexpected URL ' + path);
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const motion = () => document.querySelector('[data-motion]')?.getAttribute('data-motion');
const chatButton = () => screen.getByRole('button', { name: 'Trò chuyện với Tuất' });
const input = () => screen.getByRole('textbox', { name: 'Nhắn tin với Tuất' });
async function chat() {
  fireEvent.click(chatButton());
  await screen.findByRole('option', { name: /HK2/ });
}

function send(text: string) {
  fireEvent.change(input(), { target: { value: text } });
  fireEvent.keyDown(input(), { key: 'Enter' });
}

describe('Tuất on portal pages', () => {
  beforeEach(() => {
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        accessToken: 'unit-test',
        expiresAtMs: Date.now() + 600_000,
        user: { subject: 'student-one', roles: ['STUDENT'] },
      }),
    );
  });
  afterEach(() => {
    sessionStorage.clear();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('waits for the entire response body and keeps the conversation when expanding chat', async () => {
    let stream!: ReadableStreamDefaultController<Uint8Array>;
    const body = new ReadableStream<Uint8Array>({
      start(c) {
        stream = c;
      },
    });
    const api = backend(async () => new Response(body));
    portal();
    await chat();
    fireEvent.change(input(), { target: { value: 'Xếp lịch học' } });
    expect(motion()).toBe('listening');
    fireEvent.click(screen.getByRole('button', { name: 'Gửi tin nhắn' }));
    await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
    const [url, request] = api.mock.calls[1];
    expect(url).toBe('/api/v1/ai/advisor/chat');
    expect(request?.method).toBe('POST');
    expect(new Headers(request?.headers).get('Authorization')).toBe('Bearer unit-test');
    expect(JSON.parse(String(request?.body))).toEqual({ termId: 'open', message: 'Xếp lịch học' });
    const bytes = new TextEncoder().encode(JSON.stringify(result));
    stream.enqueue(bytes.slice(0, -1));
    expect(motion()).toBe('thinking');
    expect(screen.queryByText(result.summary)).not.toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Mở trang tư vấn đầy đủ'));
    expect(motion()).toBe('thinking');
    stream.enqueue(bytes.slice(-1));
    stream.close();
    expect(await screen.findByText(result.summary)).toBeInTheDocument();
    expect(motion()).toBe('shyReply');
    expect(screen.getByText('Xếp lịch học')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Chọn học kỳ tư vấn AI'), { target: { value: 'closed' } });
    expect(screen.queryByText(result.summary)).not.toBeInTheDocument();
  });

  it.each([
    ['HTTP error', () => new Response(null, { status: 503 })],
    ['no available schedule', () => Response.json({ ...result, scheduleOptions: [] })],
    [
      'blocked action',
      () => Response.json({ ...result, guardrailWarnings: ['WRITE_ACTION_NOT_PERMITTED: denied'] }),
    ],
    ['fallback', () => Response.json({ ...result, fallbackUsed: true })],
    ['incomplete response', () => Response.json({ termId: 'open' })],
  ] as const)('looks confused on %s', async (_, response) => {
    backend(async () => response());
    portal();
    await chat();
    send('Câu hỏi');
    await waitFor(() => expect(motion()).toBe('confused'));
    expect(input()).not.toHaveAttribute('readonly');
  });

  it('rejects blank messages without sending them', async () => {
    const api = backend(async () => Response.json(result));
    portal();
    await chat();
    send('   ');
    expect(motion()).toBe('confused');
    expect(screen.getByRole('alert')).toHaveTextContent('Hãy nhập câu hỏi');
    expect(api).toHaveBeenCalledTimes(1);
  });

  it('remembers the toggle and position and excludes registration even with query and trailing slash', async () => {
    const api = backend(async () => Response.json(result));
    const first = portal();
    const originalLeft = chatButton().style.left;
    fireEvent.keyDown(chatButton(), { key: 'ArrowLeft' });
    const movedLeft = chatButton().style.left;
    expect(movedLeft).not.toBe(originalLeft);
    fireEvent.click(screen.getByLabelText('Ẩn Tuất'));
    first.unmount();
    portal();
    expect(motion()).toBeUndefined();
    fireEvent.click(screen.getByLabelText('Hiện Tuất'));
    expect(chatButton().style.left).toBe(movedLeft);
    expect(api).not.toHaveBeenCalled();
    await chat();
    fireEvent.click(screen.getByText('Đăng ký'));
    expect(motion()).toBeUndefined();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Ẩn Tuất')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Xem lịch'));
    expect(chatButton().style.left).toBe(movedLeft);
  });

  it('allows hiding the inline mascot while still chatting on the full advisor page', async () => {
    backend(async () => Response.json(result));
    portal('/student/advisor');
    await screen.findByRole('option', { name: /HK2/ });
    fireEvent.click(screen.getByLabelText('Ẩn Tuất'));
    expect(motion()).toBeUndefined();
    send('Xếp lịch học');
    expect(await screen.findByText(result.summary)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Hiện Tuất'));
    expect(motion()).toBe('idle');
  });

  it('does not send student requests for a non-student account', () => {
    const api = backend(async () => Response.json(result));
    sessionStorage.setItem(
      SESSION_STORAGE_KEY,
      JSON.stringify({
        accessToken: 'unit-test',
        expiresAtMs: Date.now() + 600_000,
        user: { subject: 'lecturer-one', roles: ['LECTURER'] },
      }),
    );
    portal('/lecturer');
    fireEvent.click(chatButton());
    expect(screen.getByText(/Tư vấn lịch học chỉ dành cho sinh viên/)).toBeInTheDocument();
    expect(api).not.toHaveBeenCalled();
  });
});
