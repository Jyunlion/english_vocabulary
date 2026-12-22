# 字彙

每天學一點，把一整本字首字根單字書學完的個人網站。每天給新單字，並用間隔複習安排舊單字。

> 書的內文、音檔與 PDF 有著作權，**不放在這個公開 repo**。它們放在 `private/`（已被 git 忽略），由你自己提供。

## 開發

需要 Go、Node.js 22 以上與 Docker。

```bash
docker compose up -d db
cd backend && go run ./cmd/server
```

```bash
cd frontend && npm ci && npm run dev
```

其他指令（測試、lint、建置）見 [AGENTS.md](AGENTS.md#commands)，文件索引見 [docs/README.md](docs/README.md)。
