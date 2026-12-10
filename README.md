# Cúp cầu lông ao làng

Trang web một file (`index.html`) để bốc thăm ghép đội, xếp lịch vòng tròn, nhập tỷ số 2 set và xem bảng xếp hạng. Dữ liệu lưu trong trình duyệt (localStorage), không cần máy chủ.

## CI/CD

Workflow `.github/workflows/ci-cd.yml`:

| Sự kiện | Việc chạy |
|---|---|
| Pull request vào `main` | Kiểm tra (`scripts/check.js`) và đóng gói |
| Push vào `main` | Kiểm tra, đóng gói, rồi triển khai lên GitHub Pages |

Bật Pages một lần: **Settings → Pages → Build and deployment → Source: GitHub Actions**.

## Theo dõi công khai và cập nhật dữ liệu

- Ai mở https://chienzbi.github.io/web-cau-long/ đều **chỉ xem** dữ liệu trong `data.json` (đội, lịch, kết quả, bảng xếp hạng). Trang tự tải lại dữ liệu mỗi phút.
- BTC nhập liệu trên máy: mở `index.html` trực tiếp từ ổ đĩa, hoặc thêm `?edit` vào địa chỉ web.
- Cập nhật tự động: nút **🌐 Đăng lên web** (và mỗi lần **Tạo lịch thi đấu**) ghi dữ liệu hiện tại vào `data.json` trên GitHub, CI tự triển khai lại sau khoảng 1–2 phút. Lần đầu cần dán token: tạo tại https://github.com/settings/personal-access-tokens/new (Fine-grained, chỉ chọn repo này, quyền **Contents: Read and write**). Token chỉ lưu trong trình duyệt của BTC.
- Cập nhật thủ công: bấm **Sao lưu**, đổi tên file tải về thành `data.json`, thay vào repo rồi push vào `main`.

## Dùng trên điện thoại

- Giao diện tự co theo màn hình: thanh tab nằm dưới đáy, bảng xếp hạng rút gọn cột.
- Cài thành ứng dụng, không cần cửa hàng ứng dụng: mở link web trên điện thoại, trang tự hiện thanh **Cài ứng dụng** (Android/Chrome bấm nút; iPhone/Safari: Chia sẻ → **Thêm vào Màn hình chính**). Cũng cài được từ menu ⋮ của Chrome → **Cài đặt ứng dụng**. Trên máy tính Chrome/Edge: biểu tượng cài đặt ở thanh địa chỉ.
- Nhập liệu trên điện thoại: mở `https://chienzbi.github.io/web-cau-long/?edit` một lần, máy sẽ nhớ chế độ chỉnh sửa (dùng `?view` hoặc nút **Xem như khách** để quay lại chế độ xem). Lần đầu máy tự lấy dữ liệu đang đăng trên web; nút **Lấy từ web** lấy lại bất cứ lúc nào. Dữ liệu chỉnh sửa lưu trong trình duyệt của máy đó.

## Phân tích video trận (tab 6)

- Chọn trận (lấy tên 4 VĐV) → chọn video MP4 → bấm 4 góc sân đôi → bấm vào từng người trong video theo thứ tự tên → Phát. Người ở xa mà mô hình không thấy: bấm giữa thân rồi bấm thêm vào chân; trang theo dõi họ bằng hình ảnh (kém chính xác hơn).
- Nhận diện người bằng MediaPipe Pose chạy ngay trong trình duyệt. Video không tải lên đâu; lần đầu cần Internet để tải thư viện (jsDelivr) và mô hình khoảng 6 MB (Google Storage).
- Vẽ lên video: tên, vòng dưới chân, thời gian, quãng đường chạy của từng người, bản đồ sân. Số cú đánh và pha do người dùng bấm tay.
- Lớp phủ kiểu phân tích trận: 3 ô trên cùng (thời gian pha, số cú đánh, tốc độ cầu), bảng VĐV (quãng đường MOVE và thể lực STA), bản đồ chiến thuật, nhãn tên kèm pin thể lực. Thời gian pha và số cú đánh bấm tay (R: bắt đầu/kết thúc pha, S: thêm cú đánh). Tốc độ cầu chưa đo nên hiện "--". STA là điểm ước tính theo công thức cố định (trong pha trừ 0,25 điểm/mét và 1,5 điểm/giây khi chạy trên 3 m/s; giữa pha hồi 1 điểm/giây), không phải số đo sinh lý.
- Theo dõi an toàn: một VĐV chỉ được coi là "đang theo dõi" khi mô hình thấy đúng người đó hoặc mẫu ảnh khớp mạnh (NCC ≥ 0,65) và màu áo còn giống. Không xác nhận được thì nhãn mờ dần (có dấu ?), sau 2,5 giây thì ẩn và bảng ghi "MẤT DẤU"; vị trí và quãng đường không bị cập nhật. Khi đó chọn lại tên ở bước 4 rồi bấm vào người để gán lại.
- Kiểm thử logic: `node scripts/analysis-logic.test.js` (chạy trong CI).
- Giới hạn: vị trí và quãng đường chỉ là ước tính từ video; người ở xa nhỏ nên dễ bị bỏ sót; tốc độ cầu không được đo.

Chạy kiểm tra trên máy: `node scripts/check.js`
