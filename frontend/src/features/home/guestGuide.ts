import { normalize, publicCourses } from './publicCatalog';

const topics = [
    [
        'dang ky',
        'Để đăng ký tín chỉ, hãy đăng nhập, chọn học kỳ và tìm lớp còn chỗ. Sau khi đăng ký, bạn nhớ kiểm tra trạng thái xác nhận.',
        '/student',
        'Đăng ký tín chỉ',
    ],
    [
        'thoi khoa bieu',
        'Mở Thời khóa biểu và chọn học kỳ để xem các lớp đã được xác nhận.',
        '/student/timetable',
        'Xem thời khóa biểu',
    ],
    [
        'diem',
        'Sau khi đăng nhập, mở Kết quả học tập để xem điểm từng môn và GPA.',
        '/student/grades',
        'Xem kết quả',
    ],
    [
        'khao sat',
        'Bạn có thể gửi nguyện vọng khi đợt khảo sát mở. Khảo sát không giữ chỗ trong lớp.',
        '/student/survey',
        'Gửi nguyện vọng',
    ],
    [
        'lich',
        'Mình có thể gợi ý tổ hợp lớp theo số tín chỉ và thời gian rảnh sau khi bạn đăng nhập bằng tài khoản sinh viên.',
        '/student/advisor',
        'Xếp lịch cùng Tuất',
    ],
    [
        'dang nhap',
        'Dùng tài khoản Học viện cấp để đăng nhập. Nếu quên mật khẩu, bạn liên hệ Phòng Đào tạo nhé.',
        '/login',
        'Đăng nhập',
    ],
    [
        'tra cuu',
        'Bạn có thể nhập mã môn hoặc tên học phần vào ô tra cứu trên trang chủ.',
        '/#tra-cuu',
        'Tra cứu học phần',
    ],
] as const;

export async function guestGuide(message: string, signal: AbortSignal) {
    const text = normalize(message);
    const topic = topics.find(([key]) => text.includes(key));
    if (topic) return { text: topic[1], path: topic[2], label: topic[3], ok: true };
    if (/^(xin chao|chao|hi|hello)\b/.test(text)) {
        return {
            text: 'Chào bạn! Bạn muốn tra cứu môn học nào? Mình có thể tìm theo tên hoặc mã môn.',
            ok: true,
        };
    }
    const courses = await publicCourses(signal);
    const query = text.replace(/^(tim |mon |hoc phan )+/, '');
    const matches = courses.filter((c) => query && normalize(c.code + ' ' + c.name).includes(query));
    if (!matches.length)
        return {
            text: 'Mình chưa tìm thấy môn phù hợp. Bạn thử nhập tên hoặc mã môn, hoặc đăng nhập để được tư vấn xếp lịch nhé.',
            path: '/student/advisor',
            label: 'Đăng nhập để tư vấn',
            ok: false,
        };
    return {
        text: matches
            .slice(0, 4)
            .map((c) => c.code + ' · ' + c.name + ' · ' + c.credits + ' tín chỉ')
            .join('\n'),
        path: '/#tra-cuu',
        label: 'Tra cứu học phần',
        ok: true,
    };
}
