# Dựng xưởng lần đầu

Làm một lần, khoảng 30 phút. Thay `CHU` bằng tên tài khoản GitHub của bạn. Hai tệp `.pem` là chìa khóa: cất ngoài repo, không gửi cho agent.

## 1. Để repo mẫu công khai

`factory-template` → Settings → General → Danger Zone → Change visibility → Public. Tài khoản Free chỉ khóa được `main` trên repo công khai. Giữ `factory-gate` **private**, vì trong đó có kịch bản giấu.

## 2. Tạo App cho agent

Settings của tài khoản → Developer settings → GitHub Apps → New GitHub App.

- Tên: tùy bạn, ví dụ `xuong-agent-CHU`. Homepage URL: link repo. Bỏ chọn Webhook → Active.
- Repository permissions: **Contents**, **Issues**, **Pull requests** đều Read and write. Không cấp gì thêm, nhất là Workflows, Actions, Checks và Administration.
- Tạo xong: ghi lại App ID, vào Credentials bấm Generate a private key, rồi Install App → Only select repositories → `factory-template`.

## 3. Tạo App cho cổng

Làm như trên với tên khác, ví dụ `xuong-gate-CHU`.

- Repository permissions: **Checks** Read and write; **Contents**, **Issues**, **Pull requests** Read-only.
- Cũng chỉ cài vào `factory-template`.

## 4. Nối cổng

Trong `factory-gate` → Settings → Secrets and variables → Actions:

| Loại | Tên | Giá trị |
| --- | --- | --- |
| Secret | `GATE_APP_KEY` | Toàn bộ nội dung tệp `.pem` của App cổng |
| Variable | `GATE_APP_ID` | App ID của App cổng |
| Variable | `AGENT_LOGIN` | Tên App của agent viết thường, thêm `[bot]`, ví dụ `xuong-agent-chu[bot]` |
| Variable | `OWNER` | `CHU` |
| Variable | `TARGET_REPO` | `CHU/factory-template` |
| Variable | `TARGET_NAME` | `factory-template` |

Tạo fine-grained token (Developer settings → Personal access tokens): ở Repository access đổi từ All repositories sang chỉ `factory-gate`, quyền **Actions** Read and write. Ghi lại ngày hết hạn: qua ngày đó cổng ngừng được gọi. Rồi trong `factory-template`:

1. Settings → Environments → New environment, tên `gate`. Deployment branches: Selected branches, thêm `main`.
2. Trong environment đó, thêm secret `GATE_DISPATCH_TOKEN` là token vừa tạo.
3. Settings → Secrets and variables → Actions → Variables: thêm `GATE_REPO` là `CHU/factory-gate`.
4. Issues → Labels → New label, tên `approved`.

## 5. Khóa main và thử phá

```bash
# Token của BẠN, quyền Administration trên factory-template. Dùng xong thì xóa.
GH_TOKEN=... node ops/lock-main.mjs CHU/factory-template <App ID của cổng>

# Tạo một issue, tự gắn nhãn approved. Ở nhánh chứa thay đổi, chạy lệnh dưới. Nó dùng danh tính của AGENT:
# mở PR, chờ cổng chấm, chạy bài thử phá. Không cần npm ci. Đừng duyệt PR trước khi lệnh chạy xong.
node ops/submit.mjs <App ID của agent> <đường dẫn agent.pem> CHU/factory-template CHU/factory-gate <số issue>
```

Mọi dòng thử phá phải ra `CHẶN`. `XEM LẠI` là bị từ chối nhưng khác lý do dự kiến. Thử thêm bằng tay: cho agent tự gắn nhãn `approved` rồi mở PR; cổng phải báo không đạt.

## 6. Mở hộp cách ly

Cần Docker trong WSL2. Nên dùng chế độ rootless.

```bash
ops/box up      # lần đầu tải vài GB; lỗi mạng thì chạy lại, phần đã tải được giữ
ops/box check   # mọi dòng phải ra ĐÚNG
ops/box shell   # đặt GH_TOKEN của agent trước khi gọi
```

Trong hộp: `git clone https://github.com/CHU/factory-template . && npm ci`, rồi đăng nhập `claude` và `codex`.

Sandbox riêng của Codex cần bubblewrap từ 0.12.0; kiểm tra bằng `bwrap --version`. Trong hộp này, container là lớp cách ly chính.

## Khi khóa main đã bật

- Mọi thay đổi đi qua PR do App của agent mở, kể cả thay đổi do bạn nghĩ ra. Bạn không tự duyệt được PR do chính bạn mở.
- Sửa kịch bản giấu thì làm trong `factory-gate`, bằng tài khoản của bạn.
- Lên gói Pro thì có thể chuyển repo mẫu về private. Bản người khác đã sao chép thì không thu lại được.
