# Tuất · Linh vật chatbot đăng ký tín chỉ KMA

Để nhắn tin với backend Java trong cổng học vụ, xem [hướng dẫn chạy cổng web](../README.md). Bản thử trong thư mục này dùng để kiểm tra chuyển động riêng.

Tuất được vẽ lại theo ảnh gốc thành các lớp SVG trong `src/TuatMascot.tsx`. Logo trên ngực áo là bản màu trích từ trang 1 của “Logo file gốc.pdf”, lưu ở `src/kma.png`. Phần hình vẽ chạy bằng React và GSAP. Các lớp đầu, mắt, miệng, tai, tóc, thân, tay áo, cổ tay và bàn tay có thể chỉnh riêng.

## Chạy bản thử

Dùng Node.js 24 và npm trong thư mục `frontend/tuat-mascot`.

```sh
npm ci
npm test
npm run dev
```

Chọn một động tác hoặc gõ tin nhắn rồi nhấn Enter. Bản thử dùng phản hồi mô phỏng sau 1,6 giây. Chạy `npm run build` để kiểm tra TypeScript và tạo `dist/index.html` chứa cả mã, phông chữ và logo. Có thể tải tệp này về và mở bằng trình duyệt khi ngoại tuyến.

## Điều khiển Tuất

| Trạng thái | Khi nào dùng |
| --- | --- |
| `idle` | Đứng thở nhẹ, chớp mắt, tóc và tai đung đưa |
| `listening` | Đưa tay trái lên tai khi gõ. Hạ tay khi xóa hết hoặc sau 3 giây ngừng gõ |
| `nosePicking`, `buttScratch` | Cứ 45 giây khi rảnh, Tuất ngẫu nhiên ngoáy mũi hoặc gãi mông, mắt mở và không có lời thoại |
| `thinking` | Suy nghĩ suốt thời gian chờ máy chủ |
| `shyReply` | Xoa đầu với vẻ suy tư và nói “Bạn thử tham khảo nhé!” |
| `confused` | Nghiêng đầu khi gặp lỗi |
| `sleeping`, `wakeUp` | Tự ngủ sau 3 phút rảnh, thức dậy sau 10 giây hoặc ngay khi có tương tác |

Cấu hình thời lượng tại `src/motions.ts`, chu kỳ rảnh ở `src/controller.ts`, chiều dài cố định của hai đoạn tay ở `src/arm.ts`, góc xoay và chuyển động ở `src/rig.ts`. Sau 3 phút rảnh, Tuất ngủ 10 giây rồi tự thức dậy. Khi có tương tác, Tuất phản hồi ngay. Tab ẩn sẽ tạm dừng bộ đếm và chuyển động. Khi thiết bị bật chế độ giảm chuyển động, Tuất hiển thị các tư thế tĩnh và tắt động tác ngẫu nhiên.

## Gắn vào chatbot của cổng sinh viên

Cài `gsap` trong ứng dụng React dùng Vite nếu ứng dụng chưa có. Đặt ví dụ sau cạnh thư mục `src` của gói này hoặc sửa đường dẫn import cho phù hợp. Ứng dụng cần truyền học kỳ đang chọn và hàm lấy access token của phiên đăng nhập sinh viên. Máy chủ web cần chuyển tiếp `/api` đến gateway của dự án.

```tsx
import { useState } from 'react';
import { TuatMascot, useTuat, askAdvisor, type AdvisorResponse } from './src';

type Props = {
    termId: string;
    getAccessToken: () => Promise<string>;
    onSuggestion: (response: AdvisorResponse) => void;
};

export function Advisor({ termId, getAccessToken, onSuggestion }: Props) {
    const tuat = useTuat();
    const [message, setMessage] = useState('');
    const [answer, setAnswer] = useState('');

    return (
        <form onSubmit={async event => {
            event.preventDefault();
            if (!termId || !message.trim() || tuat.pending) return;
            setAnswer('');
            try {
                const result = await tuat.ask(async signal =>
                    askAdvisor({ termId, message: message.trim() }, await getAccessToken(), signal)
                );
                if (!result) return;
                setMessage('');
                setAnswer([result.summary, ...result.guardrailWarnings, result.disclaimer].join(' '));
                onSuggestion(result);
            } catch {
                setAnswer('Chưa lấy được gợi ý. Bạn thử lại nhé.');
            }
        }}>
            <div style={{ width: 180 }}>
                <TuatMascot motion={tuat.motion} paused={tuat.paused} />
            </div>
            <p role="status">{tuat.pending ? 'Tuất đang xem lịch học…' : answer}</p>
            <input aria-label="Câu hỏi về lịch học" maxLength={2000}
                value={message} disabled={tuat.pending}
                onChange={event => {
                    setMessage(event.target.value);
                    tuat.typing(event.target.value);
                }} />
            <button disabled={!termId || tuat.pending || !message.trim()}>Gửi</button>
        </form>
    );
}
```

`askAdvisor` gọi `POST /api/v1/ai/advisor/chat` với quyền `STUDENT`. Dùng `onSuggestion` để hiển thị các phương án từ `scheduleOptions`. API này chỉ gợi ý lịch học. Xem [tài liệu API](../../guides/vi/api-reference.md).

Nếu đã có hàm gọi API riêng, truyền hàm đó vào `tuat.ask(signal => ...)`. Khi một yêu cầu mới, `typing` hoặc `play` chen vào, yêu cầu cũ bị hủy và kết quả cũ bị bỏ qua. Dùng `tuat.play('shyReply')` để chọn tư thế, `tuat.setAutomatic(false)` để tắt động tác ngẫu nhiên và `tuat.setPaused(true)` để tạm dừng.

## Ảnh dùng riêng

Thư mục `assets` có bản tĩnh `Tuat-KMA.svg` và `Tuat-KMA.png` nền trong suốt. Mỗi tệp `assets/webp/<trạng thái>.webp` là một đoạn lặp nền trong suốt 400 × 420 px dùng độc lập với React. Chỉ tải tệp cần hiển thị. Bản React tự điều khiển chuyển động và không tải các WebP. Khi thay logo hoặc chỉnh tư thế, cần xuất lại các ảnh dùng riêng.
