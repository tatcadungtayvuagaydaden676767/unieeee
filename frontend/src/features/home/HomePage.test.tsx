import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { AuthProvider, SESSION_STORAGE_KEY } from '@/shared/auth/AuthContext';
import { AppRouter } from '@/app/router/AppRouter';
import { portalFor } from '@/shared/auth/portal';

const course = {
    id: 'id',
    code: 'CT201',
    name: 'Lập trình',
    departmentCode: 'CNTT',
    credits: 3,
    active: true,
};
function start(student = false) {
    if (student)
        sessionStorage.setItem(
            SESSION_STORAGE_KEY,
            JSON.stringify({
                user: { subject: 'sv', username: 'sv', roles: ['STUDENT'] },
                accessToken: 'test',
                expiresAtMs: Date.now() + 60000,
            }),
        );
    const fetcher = vi.fn(async (url: string) => {
        if (url === '/api/v1/public/courses')
            return Response.json([course, { ...course, id: 'other', name: 'Môn đã ẩn', active: false }]);
        if (url === '/api/v1/academic/terms')
            return Response.json([{ id: 'hk1', name: 'Học kỳ 1', status: 'REGISTRATION_OPEN' }]);
        if (url === '/api/v1/public/sections?termId=hk1')
            return Response.json([
                {
                    id: 1,
                    sectionCode: 'CT201-01',
                    courseName: course.name,
                    courseCode: course.code,
                    availableSeats: 4,
                    credits: 3,
                },
            ]);
        throw new Error(url);
    });
    vi.stubGlobal('fetch', fetcher);
    render(
        <MemoryRouter>
            <AuthProvider>
                <AppRouter />
            </AuthProvider>
        </MemoryRouter>,
    );
    return fetcher;
}
afterEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.unstubAllGlobals();
});

it('shows an anonymous searchable catalog and routes protected actions to login', async () => {
    const fetcher = start();
    const courseName = await screen.findByText('Lập trình');
    expect(screen.queryByText('Môn đã ẩn')).toBeNull();
    const input = screen.getByRole('searchbox');
    fireEvent.change(input, { target: { value: 'lap trinh' } });
    expect(courseName).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'xyz' } });
    expect(screen.queryByText('Lập trình')).toBeNull();
    fireEvent.click(screen.getByText('Lớp đang mở'));
    expect(screen.getByText(/Đăng nhập để xem lớp/)).toBeInTheDocument();
    expect(fetcher.mock.calls.map(([path]) => path)).toEqual(['/api/v1/public/courses']);
    fireEvent.click(screen.getByText('Thời khóa biểu'));
    expect(await screen.findByText('Đăng nhập cổng học vụ')).toBeInTheDocument();
});

it('checks the current term before showing open sections and carries the section code into registration', async () => {
    start(true);
    await screen.findByText('Lập trình');
    fireEvent.click(screen.getByText('Lớp đang mở'));
    expect(await screen.findByText('CT201-01')).toBeInTheDocument();
    expect(screen.getByText('4 chỗ trống')).toBeInTheDocument();
    expect(screen.getByLabelText('Xem trong đăng ký CT201-01')).toHaveAttribute(
        'href',
        '/student?q=CT201-01',
    );
});

it('lets guests ask Tuất about a course without calling student APIs', async () => {
    const fetcher = start();
    await screen.findByText('Lập trình');
    fireEvent.click(screen.getByLabelText('Ẩn Tuất'));
    expect(screen.queryByLabelText('Trò chuyện với Tuất')).toBeNull();
    fireEvent.click(within(screen.getByLabelText('Truy cập nhanh')).getByText('Trợ lý AI'));
    const edit = screen.getByLabelText('Nhắn tin với Tuất');
    fireEvent.change(edit, { target: { value: 'ct201' } });
    expect(document.querySelector('[data-motion=listening]')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Gửi tin nhắn'));
    expect(await screen.findByText('CT201 · Lập trình · 3 tín chỉ')).toBeInTheDocument();
    expect(await screen.findByText('Bạn thử tham khảo nhé!')).toBeInTheDocument();
    expect(fetcher.mock.calls.every(([path]) => path === '/api/v1/public/courses')).toBe(true);
});

it('only returns to permitted study destinations', () => {
    expect(portalFor(['STUDENT'], '/student/advisor')).toBe('/student/advisor');
    expect(portalFor(['STUDENT'], '/admin/operations')).toBe('/student');
    expect(portalFor(['LECTURER'], '/student/grades')).toBe('/lecturer');
});
