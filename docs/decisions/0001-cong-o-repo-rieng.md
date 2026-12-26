# 0001. Cổng quyết định nằm ở repo riêng

**Quyết định:** `main` chỉ nhận kết quả `factory-gate` do một GitHub App riêng ghi, chạy từ repo `factory-gate`.

**Lý do:** workflow của một PR chạy bằng bản nằm trong PR đó. Nếu cổng ở cùng repo, agent sửa được tiêu chuẩn chấm chính mình.

**Cái giá:** thêm một repo và một App phải trông. Sửa cổng cần hai bước: merge vào `main` trước, PR sau mới dùng bản mới.

**Mở lại khi:** GitHub cho khóa workflow bắt buộc ở cấp repo cá nhân.
