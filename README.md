# Đưa các biểu mẫu lên GitHub Pages và lưu câu trả lời vào Google Sheets

## 1. Tạo Google Sheet và Apps Script

1. Tạo một Google Sheet mới, để quyền truy cập ở chế độ riêng tư.
2. Trong Sheet, chọn **Tiện ích mở rộng → Apps Script**.
3. Thay nội dung `Code.gs` mặc định bằng nội dung file `Code.gs` trong thư mục này rồi lưu.
4. Chọn **Triển khai → Lần triển khai mới → Ứng dụng web**.
5. Chọn **Thực thi với tư cách: Tôi** và **Ai có quyền truy cập: Bất kỳ ai**; triển khai và cấp quyền theo yêu cầu của Google.
6. Sao chép URL ứng dụng web kết thúc bằng `/exec`.

Ứng dụng web nhận dữ liệu từ bất kỳ ai có URL. Không dùng nó cho dữ liệu nhạy cảm; không chia sẻ công khai Google Sheet. Nếu tài khoản trường không cho phép chọn “Bất kỳ ai”, cần dùng tài khoản được phép triển khai web app công khai.

Nếu đã triển khai trước đó rồi sửa `Code.gs`, vào **Triển khai → Quản lý các tùy chọn triển khai**, bấm biểu tượng bút chì ở deployment web app, chọn **Phiên bản mới**, rồi bấm **Triển khai** để cập nhật mà giữ URL hiện tại. Sau khi phát hành phiên bản mới, kiểm tra lại URL `/exec` còn đúng; nếu tạo deployment Web App mới và URL đổi, cập nhật URL trong `submission-client.js` rồi tải lên repo.

## 2. Cấu hình trang form

Mở `submission-client.js`, thay giá trị `PASTE_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` bằng URL `/exec` vừa sao chép. URL này sẽ hiển thị công khai trong mã trang; nó không phải mật khẩu.

## 3. Đưa trang lên GitHub Pages

1. Repository đã có sẵn: tải `index.html`, cả ba file form, `submission-client.js` và file hướng dẫn này lên repo `OnlyUHomie/TDCN-KT`. Không đưa dữ liệu câu trả lời vào repository.
2. Trong repository, mở **Settings → Pages**.
3. Chọn nguồn **Deploy from a branch**, nhánh `main`, thư mục `/ (root)`, rồi lưu.
4. Chờ GitHub Pages công bố trang. URL dự kiến là `https://onlyuhomie.github.io/TDCN-KT/`; các form được liên kết từ trang chủ.

`Code.gs` chỉ cần dán vào trình soạn thảo Apps Script; không bắt buộc đưa file này lên GitHub. Không đưa dữ liệu trả lời hoặc thông tin đăng nhập vào repository.

## 4. Kiểm tra trước khi chia sẻ

1. Gửi thử một phản hồi mẫu cho mỗi biểu mẫu.
2. Xác nhận dữ liệu xuất hiện trong các tab `Vòng 1`, `Vòng 2`, `Vòng 3`, và số liệu/tỷ lệ xuất hiện trong tab `Thống kê`.
3. Thử chọn “Không đồng ý”; biểu mẫu sẽ không gửi câu trả lời.
4. Chỉ sau khi thử nghiệm thành công mới chia sẻ link rộng rãi. Bảng tính chứa MSSV, tên hoặc liên hệ phải được giữ riêng tư và chỉ cấp quyền cho người cần xem.

Tab `Thống kê` được tạo tự động, gồm số phản hồi, phân bố các lựa chọn, điểm Likert trung bình và tỷ lệ điểm 4–5, cùng thời gian/lỗi trung bình và tỷ lệ hoàn thành nhiệm vụ trong ≤45 giây ở Form 3. Các trường tự do và thông tin định danh không được đưa vào phần thống kê.

Sau khi lưu thành công, Form 1 tự chuyển sang Form 2 và Form 2 tự chuyển sang Form 3. Hoàn tất Form 3 thì trang hiện lời cảm ơn và giữ nguyên ở đó.

Trang xác nhận đã lưu bằng cách kiểm tra mã gửi trong bảng tính; nếu Apps Script mất callback nhưng dòng dữ liệu đã được ghi thì form vẫn nhận ra và tiếp tục đúng. Khi sửa `Code.gs`, cần phát hành **Phiên bản mới** của deployment Web App đang dùng.
