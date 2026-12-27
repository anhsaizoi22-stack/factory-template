# Nhật ký lỗi của agent

Lỗi lặp lần thứ hai phải thành một check.

| Ngày | Lỗi | Check đã thêm |
| --- | --- | --- |
| 2026-12-26 | Test tràn ngang trên điện thoại vẫn xanh vì `innerWidth` tự giãn theo nội dung | So với bề rộng khung nhìn đã cấu hình, có trong `ops/fault-test.mjs` |
| 2026-12-27 | Cổng không được gọi: GitHub chặn sẵn `pull_request_target` trên repo công khai | `request-gate.yml` chạy bằng `workflow_run`; PR thử phải có kết quả `factory-gate` |
| 2026-12-27 | `gh workflow run` đòi quyền đọc mã của repo cổng | Gọi API thẳng, token chỉ cần quyền Actions |
