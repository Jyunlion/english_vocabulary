# 字彙

每天學一點，把一整本字首字根單字書學完的個人網站。每天給新單字，並用間隔複習安排舊單字。

> 書的內文、音檔與 PDF 有著作權，**不放在這個公開 repo**。它們放在 `private/`（已被 git 忽略），由你自己提供。

## 在自己的電腦使用

需要 Docker。

1. 把 `.env.example` 複製成 `.env`，填入至少 12 個字元的 `OWNER_PASSWORD`。
2. 啟動：

```bash
docker compose up -d --build
```

3. 打開 <http://localhost:8080> 並登入，按「匯入單字檔和音檔」（之後在「今天」最下面的「字的大小與設定」裡，按「匯入與備份」），再按「選擇檔案」，一次選好單字檔（`.json`，或整包 `.zip`）和音檔（`000.mp3` 到 `512.mp3`）。

也可以用指令匯入：把檔案放進 `private/`，執行 `docker compose run --rm import /content`，它會找出資料夾裡所有 `.json` 和音檔；`.zip` 要先解開。

要用同一個 Wi-Fi 下的手機開，在 `.env` 加上 `BIND_ADDRESS=0.0.0.0`，再執行一次 `docker compose up -d`。

在手機瀏覽器選「加入主畫面」，之後就能像 App 一樣打開。iPhone 需要 iOS 16.4 以上。

重新匯入同一份檔案會更新內容，學習進度會保留。「匯入與備份」可以下載學習進度，之後用同一個畫面還原。單字、音檔和進度都存在 Docker volume `db-data`，備份：

```bash
docker compose exec db pg_dump -U vocab vocab > private/backup.sql
```

## 放到網路上

照 [部署文件](docs/deploy.md) 設定一次，之後合併進 `main` 就會自動部署到 Google Cloud Run。

## 開發

需要 Go、Docker 與 Node.js（22.22.2 以上的 22、24.15 以上的 24，或 26 以上）。

```bash
docker compose up -d db
cd backend
export DATABASE_URL='postgres://vocab:vocab@localhost:5432/vocab?sslmode=disable'
export OWNER_PASSWORD='local-dev-password' COOKIE_SECURE=false
go run ./cmd/migrate
go run ./cmd/import ../private
go run ./cmd/server
```

```bash
cd frontend && npm ci && npm run dev
```

伺服器的環境變數：

| 名稱 | 說明 |
|------|------|
| `DATABASE_URL` | 必填 |
| `OWNER_PASSWORD` | 必填，至少 12 個字元 |
| `PORT` | 預設 8080 |
| `COOKIE_SECURE` | 預設 `true`，用 http 時設 `false` |
| `TIME_ZONE` | 預設 `Asia/Taipei` |
| `STATIC_DIR` | 前端建置結果的資料夾，沒設就只提供 API |

其他指令（測試、lint、建置）見 [AGENTS.md](AGENTS.md#commands)，文件索引見 [docs/README.md](docs/README.md)。
