# Kiến trúc

| Lớp | Chứa gì | Được gọi |
| --- | --- | --- |
| `src/domain` | Logic thuần: tính toán, kiểm tra đầu vào | Không gọi lớp nào, không Node, không thư viện ngoài |
| `src/server` | HTTP, đọc tệp | `domain` |
| `src/web` | Giao diện trong trình duyệt | `domain` |

Ranh giới do `eslint.config.js` giữ. Nhờ vậy phần tính tiền test được mà không cần mở server hay trình duyệt.

## Hai tầng kiểm chứng

1. **`ci` trong repo này** chạy `scripts/verify` để agent có phản hồi nhanh. PR sửa được chính nó, nên kết quả này không quyết định merge.
2. **`factory-gate` ở repo cổng riêng** lấy bản `scripts/` và cấu hình từ `main`, chạy lại `verify`, rồi chạy 10 kịch bản giấu. `main` chỉ nhận kết quả do GitHub App của cổng ghi. Cổng chỉ được gọi khi `ci` của PR đã đạt.

## Giới hạn đã biết

- Test trong PR là mã chạy được, cùng máy ảo với bước `verify` của cổng. Mã cố tình phá có thể làm sai kết quả bước đó. Kịch bản giấu chạy ở máy ảo khác nên không bị ảnh hưởng, và bạn vẫn là người đọc PR cuối cùng.
- Hộp cách ly cho agent tới GitHub và npm, nên mã xấu vẫn có thể gửi dữ liệu qua hai nơi đó. Vì vậy trong hộp không được có khóa production hay dữ liệu thật.
