# 字彙

每天學一點，把一整本字首字根單字書學完的個人網站。每天給新單字，並用間隔複習安排舊單字。

> 書的內文、音檔與 PDF 有著作權，**不放在這個公開 repo**。它們放在 `private/`（已被 git 忽略），由你自己提供。

## 在自己的電腦使用

需要 Docker。

1. 把內容 JSON 放進 `private/content/`，把 `000.mp3` 到 `512.mp3` 放進 `private/audio/`。
2. 把 `.env.example` 複製成 `.env`，填入至少 12 個字元的 `OWNER_PASSWORD`。
3. 啟動並匯入：

```bash
docker compose up -d --build
docker compose run --rm import /content/01-negation.json
```

打開 <http://localhost:8080>。要用同一個 Wi-Fi 下的手機開，在 `.env` 加上 `BIND_ADDRESS=0.0.0.0`，再執行一次 `docker compose up -d`。

重新匯入同一份檔案會更新內容，學習進度會保留。進度存在 Docker volume `db-data`，備份：

```bash
docker compose exec db pg_dump -U vocab vocab > private/backup.sql
```

## 開發

需要 Go、Node.js 22 以上與 Docker。

```bash
docker compose up -d db
cd backend
export DATABASE_URL='postgres://vocab:vocab@localhost:5432/vocab?sslmode=disable'
export OWNER_PASSWORD='local-dev-password' AUDIO_DIR=../private/audio COOKIE_SECURE=false
go run ./cmd/migrate
go run ./cmd/import ../private/content/01-negation.json
go run ./cmd/server
```

```bash
cd frontend && npm ci && npm run dev
```

其他指令（測試、lint、建置）見 [AGENTS.md](AGENTS.md#commands)，文件索引見 [docs/README.md](docs/README.md)。
