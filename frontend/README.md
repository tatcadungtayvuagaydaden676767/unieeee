# Tuất trong cổng học vụ

Giao diện React được tích hợp từ nhánh `feat/react-frontend-and-demo-mode` của dự án unieee tại `5c1374e`. Mã kết nối Tuất với cổng học vụ nằm ở [src/features/student/tuat](src/features/student/tuat). [tuat-mascot](tuat-mascot/README.md) cung cấp hình vẽ và chuyển động, kèm một bản thử độc lập dùng dữ liệu mô phỏng.

## Chạy cùng backend

Chuẩn bị môi trường, TLS và tài khoản theo [hướng dẫn khởi động](../guides/vi/getting-started.md). Từ thư mục gốc của repo, chạy lệnh sau để dựng cả cổng web và dịch vụ đăng ký.

```sh
./scripts/unieee.sh --runtime docker up --hot-path --build
```

Để dùng OpenAI, đặt `SPRING_AI_CHAT_PROVIDER=openai` và `OPENAI_API_KEY` trong môi trường máy chủ hoặc tệp `.env` tại gốc repo trước khi khởi động. Có thể đặt `OPENAI_CHAT_MODEL`. Script sẽ nạp thêm `infra/compose.ai.yml` để cấp kết nối ra ngoài cho `core-java`. Giữ khóa ở máy chủ, tránh đưa vào Git hoặc các biến `VITE_*`. Mặc định Java dùng bộ xếp lịch dự phòng khi thiếu mô hình AI.

Để phát triển giao diện riêng, dùng Node.js 24, chạy `npm ci` rồi `npm run dev` trong `frontend`. Vite chuyển tiếp `/api` và `/auth` đến cổng HTTPS 8443 trên máy cục bộ. Có thể đặt `VITE_PROXY_TARGET` để đổi đích. Keycloak cần cho phép URI chuyển hướng về đường dẫn `/oidc/callback` của máy chủ Vite.

## Sử dụng

- Bấm **Tuất** trên thanh đầu trang để bật hoặc tắt. Kéo bằng chuột, chạm và kéo hoặc dùng phím mũi tên khi Tuất có tiêu điểm. Trình duyệt lưu vị trí và lựa chọn hiển thị theo từng tài khoản. Trang đăng ký học phần `/student` luôn ẩn Tuất.
- Bấm Tuất để trò chuyện, nhấn Esc để đóng. Mở rộng sang `/student/advisor` để chỉnh tiêu chí và xem lịch chi tiết. Hai giao diện dùng chung bản nháp và hội thoại trong bộ nhớ. Lịch sử được xóa khi đổi học kỳ, đổi tài khoản hoặc tải lại trang.
- API yêu cầu quyền `STUDENT`. Cổng tải học kỳ từ `GET /api/v1/academic/terms` rồi gửi câu hỏi hiện tại, học kỳ và tiêu chí đến `POST /api/v1/ai/advisor/chat` bằng phiên đăng nhập Keycloak. Trợ lý chỉ tư vấn xếp lịch. Sinh viên tự xác nhận và đăng ký học phần.
- Tuất nghe khi gõ, suy nghĩ đến khi nhận đủ phản hồi và xoa đầu khi có phương án hợp lệ. Tuất bối rối khi dữ liệu sai, yêu cầu bị từ chối, kết nối lỗi, không có phương án hoặc máy chủ phải dùng bộ xếp lịch dự phòng. Giao diện vẫn hiển thị các phương án dự phòng nếu có.
- Khi rảnh, Tuất gãi mũi hoặc gãi mông ngẫu nhiên ở giây 45, 90 và 135. Đến giây 180, Tuất ngủ 10 giây rồi thức dậy và bắt đầu chu kỳ mới. Tương tác sẽ đánh thức Tuất. Bộ đếm tạm dừng khi ẩn tab hoặc ẩn Tuất.

## Kiểm tra trong thư mục frontend

```sh
npm ci
npm run lint
npm test
npm run build
npm --prefix tuat-mascot ci
npm --prefix tuat-mascot test
```

## Trang chủ học vụ KMA

Trang `/` cho khách xem và tìm môn học qua `GET /api/v1/public/courses`. Nếu đã có mã học kỳ công khai, đặt `VITE_PUBLIC_TERM_ID` bằng UUID của học kỳ trước khi dựng frontend để hiển thị lớp đang mở qua `GET /api/v1/public/sections?termId=…`. Nếu để trống, cổng yêu cầu đăng nhập rồi chọn học kỳ từ danh sách học kỳ của tài khoản. Dữ liệu số chỗ trên trang chủ có thể thay đổi khi đăng ký.

Trên trang chủ, khách có thể hỏi Tuất về cách dùng cổng và tìm môn theo tên hoặc mã. Phần hướng dẫn này dùng câu trả lời theo chủ đề và dữ liệu danh mục công khai. Chỉ tài khoản sinh viên mới gửi yêu cầu đến dịch vụ AI xếp lịch. Sau đăng nhập, cổng mở lại chức năng sinh viên đã chọn. Từ kết quả tra cứu, ô tìm trong trang đăng ký được điền sẵn mã lớp hoặc mã môn.

Ảnh `src/features/home/campus.png` là bản chuyển khung bằng AI từ hình tòa nhà trong tin nhắn. Cần đối chiếu với ảnh gốc trước khi công bố dưới dạng ảnh tư liệu chính thức.
