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
4. Tạo học kỳ thực tế trong **Học kỳ**. Trong chương trình khung, chọn kỳ gợi ý và học kỳ thực tế ở **Đối chiếu lớp theo học kỳ** để xem môn còn thiếu lớp hoặc giảng viên. **Lập lớp** chuyển tới kế hoạch học kỳ và chọn sẵn môn tương ứng. Kiểm tra mã lớp, lịch, phòng, giảng viên và sĩ số trước khi lưu và mở từng lớp.
5. Trong **Tài khoản SV & GV**, chọn khoa và năm nhập học khi cấp tài khoản sinh viên. Danh sách ngành tự lọc theo khoa. Nếu chưa có ngành, hãy tạo ngành trước. Khi mở khảo sát hoặc tạo đợt đăng ký, có thể chọn nhanh nhiều khóa theo năm. Để trống danh sách nếu muốn áp dụng cho tất cả. Môn trong chương trình và lớp mở không tự kích hoạt cổng đăng ký. Xem [quy trình vận hành](./operations-and-hotpath.md) để chuẩn bị quy chế, đợt và cổng đăng ký.

## Kế hoạch học kỳ và xếp lịch

Khi cập nhật, chạy phiên bản mới của core-java để Flyway tạo bảng kế hoạch V009. Lớp cũ vẫn giữ nguyên. Phòng đào tạo chọn những môn cần tổ chức cho từng ngành và khóa. Hệ thống tự đối chiếu cả các lớp đã lập trước đó.

1. Tạo học kỳ trong **Danh mục học vụ → Học kỳ**. Chọn **Môn học và xếp lịch** tại dòng của kỳ đó, hoặc vào **Kế hoạch học kỳ** trong màn hình quản lý lớp. Kiểm tra mã kỳ ở đầu trang.
2. Chọn chương trình, khóa và kỳ gợi ý. Chọn từng môn hoặc **Chọn cả kỳ**, rồi bấm **Thêm … môn vào kỳ**. Các môn tự chọn cũng được đánh dấu khi chọn cả kỳ. Bỏ dấu chọn ở những môn chưa dạy đợt này. Lặp lại với các chương trình khác. Thao tác này lưu kế hoạch khi chưa có phòng hoặc giảng viên.
3. Bấm **Chọn môn chưa có lớp** hoặc đánh dấu từng dòng. Để mở Giải tích chung cho CT11 và AT25, chọn hai dòng cùng mã môn rồi đánh dấu **Ghép các khóa cùng môn**. Nếu cần thêm nhóm song song, chọn lại dòng của môn đã có lớp. Phạm vi đăng ký thực tế vẫn theo khoa, khóa và chương trình có môn đó.
4. Đặt **Số lớp thêm** và **Sĩ số/lớp** riêng cho từng môn, kiểm tra tổng số lớp rồi bấm **Xếp lịch đã chọn**. Nhập phòng có thể dùng, ví dụ `A101, A102`. Chọn tiết bắt đầu, tiết kết thúc, tuần và giảng viên nếu đã phân công. **Gợi ý xếp lịch** tìm giờ trống từ thứ 2 đến thứ 7 theo thứ tự ưu tiên tiết sớm. Có thể chỉnh thủ công cả Chủ nhật. Thời lượng, số chỗ và tuần mặc định là gợi ý để sửa trước khi lưu. Kiểm tra **Xem trước lịch theo khóa**. Hai nhóm của cùng khóa có thể học song song nếu quản lý chủ động chọn giờ, nhưng không thể dùng cùng phòng hoặc giảng viên trong cùng tiết và tuần.
5. **Lưu … lớp nháp** ghi tất cả các buổi đã xếp cho từng lớp. Một lần lưu tối đa 100 lớp. Nếu một lớp lỗi, toàn bộ lần lưu đó được hoàn tác. Chọn **Sửa lịch và phân công → Sửa** để thêm buổi, chỉnh tuần lẻ, tuần chẵn hoặc từng tuần, đổi phòng và duyệt đăng ký dạy. Quay lại **Kế hoạch học kỳ** để xem kết quả.
6. Chọn lớp nháp rồi bấm **Mở … lớp cho sinh viên**. Kiểm tra các môn còn thiếu lớp. Chỉ lớp mở đúng môn và đúng đối tượng học mới được tính. Lớp chỉ cho học lại, cải thiện hoặc có ngoại lệ cá nhân không đủ để chốt cho toàn khóa. **Gỡ khỏi kế hoạch** chỉ bỏ dòng dự kiến. Muốn ngừng nhận đăng ký ở lớp đã tạo, xử lý riêng tại **Lớp học phần & Lịch học**.
7. **Chốt danh sách lớp** sau khi đóng khảo sát nếu có. Thiết lập và kích hoạt quy chế, tạo đợt đăng ký cho đúng kỳ. Mở **Lệnh mở cổng đăng ký trên Windows** trong trang đợt đăng ký để xem lệnh nạp dữ liệu và mở cổng cho đợt đã chọn. Chỉ chạy lệnh nạp lại khi hệ thống đã đóng cổng và hoàn tất đối soát đợt trước. Xem [quy trình vận hành](./operations-and-hotpath.md) trước khi chạy.

### Tạo và quản lý nhiều lớp

- Tại **Kế hoạch học kỳ → Xếp lịch cho các môn trong kỳ**, chọn môn cần mở. Để mở ba lớp Giải tích 50 chỗ và hai lớp Tiếng Anh 35 chỗ, nhập 3 và 50 ở dòng Giải tích, 2 và 35 ở dòng Tiếng Anh. Nếu chọn **Ghép các khóa cùng môn**, các khóa đã chọn sẽ dùng chung số lớp và chỉ tiêu của môn đó. Có thể tạo hoặc chỉnh tối đa 100 lớp trong một lần.
- **Dùng gợi ý** điền số lớp cần thêm. Môn bắt buộc dùng số sinh viên đang học đúng chương trình. Môn tự chọn dùng số sinh viên có nguyện vọng trong các đợt đang mở hoặc đã đóng của kỳ này. Mỗi sinh viên chỉ tính một lần cho mỗi môn. Khi chưa có nguyện vọng, hệ thống ước tính theo số sinh viên đang học. Hệ thống trừ sức chứa của lớp nháp và lớp đã mở, chia phần chỗ của lớp chung theo tỷ lệ sinh viên từng chương trình, rồi chia nhu cầu còn lại cho sĩ số mỗi lớp và làm tròn lên. Đây là ước tính phục vụ lập kế hoạch. Bạn vẫn có thể tự nhập số lớp.
- Bấm tên môn để thu gọn hoặc mở rộng. **+ Thêm lớp** tạo một lớp mới cùng đối tượng. **Nhân bản lớp** sao chép sĩ số, giảng viên, phòng và lịch. Mã tự sinh tiếp sau số lớn nhất của cùng tiền tố học kỳ và môn, kể cả mã trong thùng rác. Sau khi nhân bản, đổi lịch hoặc phòng và kiểm tra lại giảng viên trước khi lưu.
- **Áp dụng sĩ số cho cả môn** hoặc **Áp dụng lịch cho cả môn** lấy lớp đang chọn làm mẫu cho các lớp cùng môn trong khung chỉnh sửa. Khi áp dụng lịch, lớp đích giữ phòng riêng nếu đã có. Giảng viên không đổi. Hệ thống cảnh báo các lớp trùng giờ của cùng khóa và chặn lưu nếu trùng phòng hoặc lịch giảng viên.
- **Xóa lớp nháp** bỏ lớp chưa lưu khỏi biểu mẫu. Với lớp đã lưu, chọn **Xóa lớp nháp → Xác nhận xóa** trên dòng lớp trong bảng kế hoạch. Lớp chuyển vào **Xóa & khôi phục**. Chỉ xóa lớp nháp chưa ghi danh khi học kỳ đang lập kế hoạch hoặc đã đóng khảo sát. Thao tác này giữ lại môn trong kế hoạch.

### Thao tác trực tiếp trên lịch tuần

1. Bấm **Mở lịch kéo thả** trong biểu mẫu xếp lịch. Với lớp nháp đã lưu, bấm **Sửa trên lịch** ở dòng lớp hoặc **Sửa … lớp nháp trên lịch**. Lịch hiển thị các lớp đang chỉnh. Chọn tuần, lớp và **Chỉ lớp này** nếu có nhiều buổi trùng giờ.
2. Kéo **+ Buổi** vào ô có ngày và tiết mong muốn, hoặc kéo chuột qua các ô trống trong một ngày để chọn khoảng tiết. Kéo **+ Lớp mới** để tạo nhóm lớp khác của cùng môn và khóa. Trên điện thoại, chạm nút hoặc chạm ô rồi chọn ngày và tiết.
3. Kéo thẻ buổi học để đổi ngày hoặc tiết bắt đầu trong tuần. Kéo cạnh dưới để đổi tiết cuối. Bấm thẻ để chỉnh ngày bất kỳ trong kỳ, tiết, phòng, sĩ số và giảng viên hoặc bỏ buổi. Mã lớp đã lưu được giữ nguyên. Thay đổi ngày, tiết và phòng chỉ tác động tới buổi đó. Sĩ số và giảng viên áp dụng cho cả lớp.
4. **Áp dụng trên lịch** cập nhật bản đang soạn. Kiểm tra các cảnh báo, bấm **Hoàn tác thay đổi** nếu cần, rồi **Lưu thay đổi trên lịch** để ghi vào hệ thống. Nếu hai lớp nháp đổi phòng cho nhau, có thể sửa cả hai lớp trong biểu mẫu và lưu chung. Khi lưu, hệ thống kiểm tra lịch cuối cùng của cả nhóm.

### Xếp nhiều buổi và đổi lịch theo ngày

Chọn **Xếp lịch theo ngày** tại từng lớp trong **Kế hoạch học kỳ → Xếp lịch đã chọn** hoặc **Lớp học phần & Lịch học → Sửa**.

1. Chọn **Lặp theo thứ**. Ví dụ, từ 07/09/2026 đến 30/09/2026, chọn **T2** và **T4**, tiết bắt đầu **1**, tiết kết thúc **3**, phòng A101. Bấm **Áp dụng cho 8 ngày**. Lớp có 8 buổi, tổng cộng 24 tiết. Lặp lại với thứ và khoảng tiết khác để thêm buổi. Nếu lớp đã được gợi ý lịch, kiểm tra lịch đang có trước khi áp dụng. Chỉ đánh dấu **Thay toàn bộ lịch** nếu muốn bỏ mọi buổi cũ của lớp.
2. Bấm vào một ngày trên lịch tháng. Chọn **Sửa buổi** để thay đổi phòng, tiết hoặc **Ngày học sau khi sửa**. Ví dụ, chuyển riêng buổi thứ Tư 16/09 sang thứ Sáu 18/09 rồi bấm **Cập nhật buổi học**. Các thứ Tư còn lại giữ nguyên. Bấm **Bỏ buổi** để nghỉ một buổi hoặc **Thêm buổi học** để lên lịch học bù. Có thể học nhiều buổi trong cùng một ngày nếu các tiết không trùng nhau.
3. Kiểm tra số buổi, tổng số tiết và lịch theo khóa. **Hoàn tác lần chỉnh cuối** dùng được trong khi đang mở lịch. Gợi ý tự động giữ nguyên lịch đã áp dụng bằng lịch ngày. Bấm **Lưu … lớp nháp**, **Lưu lớp học phần** hoặc **Cập nhật lớp học phần** để ghi thay đổi vào hệ thống.

Tuần 1 bắt đầu vào thứ Hai của tuần chứa ngày bắt đầu học kỳ. Lịch tháng chỉ cho chọn ngày thuộc học kỳ, tối đa đến hết Chủ nhật tuần 20. Với học kỳ qua năm mới, dùng danh sách tháng và năm hoặc các nút mũi tên để chuyển tháng. Tiết học từ 1 đến 16, tính cả hai đầu. Khi lọc thời khóa biểu theo tuần, sinh viên và giảng viên thấy ngày tương ứng trong từng cột.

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
2. **Lớp học phần & Lịch học → Mở lớp học phần mới**. Chọn học kỳ, môn, mã lớp và sĩ số. Chọn **Xếp lịch theo ngày** hoặc điền thứ, tiết bắt đầu, tiết kết thúc, phòng và các tuần học. Sau khi nhập phòng, bấm vào một giờ trống gợi ý để đổi thứ và tiết bắt đầu. Nút **Lịch phòng và giảng viên** cho phép xem theo tuần. Các lớp cùng học kỳ có thể dùng chung phòng vào cùng giờ nếu không trùng tuần.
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
