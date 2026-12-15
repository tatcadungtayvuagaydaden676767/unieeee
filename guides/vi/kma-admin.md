# Quản lý học vụ KMA

Đăng nhập bằng tài khoản Phòng Đào tạo. Khi nâng cấp từ bản cũ, chạy bản mới của cả frontend và backend. Flyway V006 tạo các khoa còn thiếu và cập nhật tên, trạng thái hoạt động của bốn mã cố định. Các bản ghi cùng mã giữ nguyên ID. Các mã khoa cũ khác, mã sinh viên, khóa học và ngành cũ vẫn giữ nguyên để tra cứu. Hãy kiểm tra các ngành trước khi cấp tài khoản.

## Khoa, khóa và chương trình

| Khoa | Tuyển sinh 2025 | Tuyển sinh 2026 | Tuyển sinh 2027 |
|---|---|---|---|
| CT · Công nghệ thông tin | CT10 | CT11 | CT12 |
| AT · An toàn thông tin | AT24 | AT25 | AT26 |
| DT · Điện tử vi mạch | DT09 | DT10 | DT11 |
| CB · Cơ bản | — | — | — |

Mỗi năm nhập học tăng một số. Dùng hai chữ số từ 01 tới 99. Mã khóa độc lập với mã sinh viên. CB phụ trách môn học và giảng viên đại cương. Sinh viên AT, CT, DT có thể học các môn do CB phụ trách.

1. Trong **Danh mục học vụ → Khoa / Ngành / CTK**, thêm ngành thuộc một trong ba khoa tuyển sinh, nhập số tín chỉ theo chương trình đã được phê duyệt. Hệ thống không tự đặt mã ngành hay số tín chỉ tốt nghiệp.
2. Trong **Môn học & Tiên quyết**, tạo môn, chọn khoa phụ trách và khai báo điều kiện học. Ví dụ, chọn CB cho Giải tích và Tiếng Anh.
3. Tạo chương trình khung theo ngành và năm nhập học. Thêm các môn bắt buộc hoặc tự chọn theo kỳ gợi ý từ 1 đến 16. **Sửa** đổi kỳ hoặc tính chất. **Gỡ môn** chỉ gỡ liên kết với chương trình đó. Tổng tín chỉ danh mục có tính cả môn tự chọn, không phải kết luận đủ điều kiện tốt nghiệp.
4. Tạo học kỳ thực tế trong **Học kỳ**. Trong chương trình khung, chọn kỳ gợi ý và học kỳ thực tế ở **Đối chiếu lớp theo học kỳ** để xem môn còn thiếu lớp hoặc giảng viên. **Lập lớp** chuyển sang màn hình lớp, chọn sẵn học kỳ và gợi ý môn khi mở biểu mẫu. Kiểm tra mã lớp, lịch, phòng, giảng viên và sĩ số trước khi lưu và mở từng lớp.
5. Trong **Tài khoản SV & GV**, chọn khoa và năm nhập học khi cấp tài khoản sinh viên. Danh sách ngành tự lọc theo khoa. Nếu chưa có ngành, hãy tạo ngành trước. Khi mở khảo sát hoặc tạo đợt đăng ký, có thể chọn nhanh nhiều khóa theo năm. Để trống danh sách nếu muốn áp dụng cho tất cả. Môn trong chương trình và lớp mở không tự kích hoạt cổng đăng ký. Xem [quy trình vận hành](./operations-and-hotpath.md) để chuẩn bị quy chế, đợt và cổng đăng ký.

## Đối tượng đăng ký và ngoại lệ

Khi nâng cấp, chạy core-java để Flyway áp dụng V008 trước khi khởi động phiên bản mới của cụm Rust và frontend. Lớp cũ mặc định không giới hạn khoa, khóa. Hãy đối chiếu chương trình của từng ngành và khóa trước khi mở cổng. Sinh viên thiếu chương trình đang hoạt động hoặc thiếu môn trong chương trình chỉ đăng ký được lớp có ngoại lệ cá nhân.

1. Trong **Lớp học phần & Lịch học**, chọn **Mở lớp học phần mới** hoặc **Sửa**. Ở **Đối tượng đăng ký**, chọn các khoa và khóa. Để trống một danh sách nếu không giới hạn theo tiêu chí đó. Khi điền cả hai, sinh viên cần khớp cả hai.
2. Ví dụ, để mở lớp Giải tích chung cho CT11 và AT25, thêm Giải tích vào chương trình của các ngành liên quan, chọn khoa CT và AT, rồi chọn khóa CT11 và AT25. Cả hai khoa dùng chung sĩ số. Khoa phụ trách môn có thể là CB.
3. Sinh viên CT10 có Giải tích trong chương trình có thể học lại ở lớp trên nếu đã trượt và chưa đạt môn. Nếu đã đạt, sinh viên chỉ được cải thiện khi quy chế cho phép, điểm tốt nhất không vượt ngưỡng và còn lượt. Đợt đăng ký phải cho phép khoa, khóa và hình thức tương ứng. CT10 chưa từng học môn này không thể đăng ký mới ở lớp dành cho CT11.
4. Trong **Chi tiết & DS SV → Ngoại lệ đăng ký**, nhập mã sinh viên, lý do và chọn **Cấp ngoại lệ**. Ngoại lệ miễn điều kiện chương trình, khoa và khóa cho đúng lớp đó. Các điều kiện về đợt, điểm, tiên quyết, học phí, lịch, tín chỉ và sĩ số vẫn áp dụng. **Thu hồi** giữ nguyên các đăng ký đã xác nhận.
5. Ở trang **Đăng ký học phần**, hệ thống tự chọn hình thức theo lịch sử học. Nếu trang đã mở trước khi cấp ngoại lệ, chọn **Cập nhật lớp và sĩ số**. Cụm Rust kiểm tra thay đổi quyền mỗi giây. PostgreSQL kiểm tra lại phạm vi lớp khi ghi đăng ký.

## Xếp lịch và duyệt đăng ký dạy

Sau khi cập nhật, chạy lại frontend và core-java. Flyway V007 giữ các tài khoản cũ và mặc định xếp vào nhóm giảng viên của trường.

1. **Tài khoản SV & GV → Giảng viên**. Chọn loại giảng viên, nhập học hàm hoặc học vị và họ tên ở các ô riêng. Với tên Nguyễn An và học vị TS., sinh viên thấy **TS. Nguyễn An** hoặc **GVM TS. Nguyễn An**. Hệ thống thêm GVM tự động. Để sửa tài khoản cũ, mở chi tiết hồ sơ và chọn **Tên giảng viên trên lịch học → Lưu thông tin hiển thị**. Hồ sơ cũ chưa có học vị sẽ chỉ hiện họ tên đến khi được bổ sung.
2. **Lớp học phần & Lịch học → Mở lớp học phần mới**. Chọn học kỳ, môn, mã lớp và sĩ số. Mỗi buổi cần thứ, tiết bắt đầu, số tiết, phòng và các tuần học. Sau khi nhập phòng, bấm vào một giờ trống gợi ý để đổi thứ và tiết bắt đầu. Nút **Lịch phòng và giảng viên** cho phép xem theo tuần. Các lớp cùng học kỳ có thể dùng chung phòng vào cùng giờ nếu không trùng tuần.
3. Để **Chưa phân công** khi muốn nhận đơn. Giảng viên đang công tác có thể chọn **Đăng ký dạy** trong cổng giảng viên, tìm lớp nháp hoặc lớp đang mở đã có lịch và gửi đơn. Giảng viên có thể rút đơn đang chờ. Chọn **Chỉ hiện đơn của tôi** để xem trạng thái gần nhất của từng lớp. Phòng đào tạo vẫn có thể phân công trực tiếp.
4. **Lớp học phần & Lịch học → Duyệt đăng ký dạy**. So sánh giảng viên, lớp và lịch trước khi duyệt hoặc từ chối. Một lớp chỉ có một giảng viên. Phê duyệt ghi tên lên lịch và đóng các đơn còn chờ của cùng lớp. Hệ thống kiểm tra lại trùng giờ khi duyệt. Nếu hai đơn cùng giờ của một giảng viên đang chờ, sau khi duyệt một đơn, đơn còn lại cần được từ chối hoặc rút.
5. Đổi phòng hoặc khung giờ làm hết hiệu lực đơn chờ của lớp. Giảng viên có thể gửi lại nếu lớp còn trống. Chỉ đổi lịch trước khi có sinh viên ghi danh và khi cổng đăng ký đã đóng. Để gỡ phân công, chọn **Sửa → Chưa phân công** rồi lưu. Sau khi duyệt lớp nháp, phòng đào tạo vẫn cần mở lớp để sinh viên nhìn thấy.
6. **Đăng ký học phần → Xếp lịch thử**. Sinh viên ghép các lớp đang mở với lớp đã đăng ký, xem cảnh báo trùng tiết và lọc theo tuần. Lịch thử chỉ lưu trong trang hiện tại. Để giữ chỗ, sinh viên cần đăng ký từng lớp khi cổng mở.

## Xóa và khôi phục

Vào **Xóa & khôi phục** ở đường dẫn `/admin/records`. Chọn loại dữ liệu, tìm mã hoặc tên và chọn tối đa 50 mục trên trang. Xác nhận thao tác rồi xem kết quả từng mục. Một mục bị từ chối không hủy các mục đã hoàn tất.

- **Xóa** đưa dữ liệu vào thùng rác, giữ mã và email. Tài khoản sinh viên hoặc giảng viên tương ứng bị vô hiệu hóa trên Keycloak. Khôi phục tôn trọng trạng thái khóa từ trước.
- **Thùng rác → Khôi phục** đưa bản ghi trở lại. Khôi phục học kỳ, môn và giảng viên trước khi khôi phục lớp liên quan.
- **Xóa vĩnh viễn** chỉ dùng trong thùng rác và không thể hoàn tác. Hệ thống kiểm tra cả liên kết trong thùng rác. Điểm, lịch sử đăng ký và nguyện vọng được bảo vệ. Nếu Keycloak gián đoạn sau khi xóa vĩnh viễn tài khoản, tác vụ nền thử lại mỗi 30 giây.
- Bốn khoa cố định được bảo vệ. Có thể xóa khoa cũ khi hết liên kết. Chỉ đưa học kỳ đang lập kế hoạch hoặc đã kết thúc vào thùng rác. Hãy xử lý các lớp trước. Khi cổng đăng ký mở, dùng chức năng khóa tài khoản thay vì xóa sinh viên.
- Danh mục công khai có bộ nhớ đệm, nên có thể mất vài chục giây để cập nhật. Sau khi thay đổi dữ liệu, hãy chuẩn bị lại dữ liệu đăng ký trước đợt mới.
