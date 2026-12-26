# factory-template

Repo mẫu cho xưởng phần mềm: agent viết code, máy kiểm chứng, chủ giữ quyền merge.

- `scripts/verify`: lệnh duy nhất quyết định đạt hay không, gồm 8 mục.
- `ops/fault-test.mjs`: cài 5 lỗi cố ý để thử chính `verify`.
- `ops/box`: hộp cách ly cho agent, chỉ ra mạng qua danh sách tên miền cho phép.
- `ops/attack-test.mjs`: dùng token của agent để thử phá khóa `main`.
- [Dựng lần đầu](docs/setup.md) · [Kiến trúc](docs/architecture.md) · [Luật cho agent](AGENTS.md)

Chạy thử trên máy có Node 22, Go và Python 3:

```bash
npm ci && npx playwright install chromium
scripts/install-tools
scripts/verify
```

App chia tiền trong `src/` chỉ là vật thử. Khi làm sản phẩm thật, thay nó và giữ phần còn lại.
