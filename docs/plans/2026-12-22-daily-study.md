# 每日學習

- 日期：2026-12-22
- 狀態：完成
- PR：https://github.com/Jyunlion/english_vocabulary/pull/2

## 目標

讓擁有者每天打開網站，就能照書的順序學新單字並複習舊單字，長期學完整本書。

## 範圍

- 包含：登入、每日安排、間隔複習、連續天數、全書查閱、發音、內容匯入、本機 Docker 執行。
- 不包含：全書內容（先匯入「否定」字首 45 個單字試用）、部署、提醒通知、搜尋、測驗題型。

## 設計方向

「今天 → 學習 → 完成」與「全書 → 章節 → 單字」兩條流程，視覺重點是單字的構詞拆解。詳見 [design.md](../design.md)。

## 文件整理

無，初始化時剛寫好。

## 假設

- 每天 10 個新單字，可改成 0 到 50 個。
- 當天有任何學習或複習就算有來。
- 書的同義字、反義字暫時只顯示，不出題。

## 技術設計

模組、資料表與規範見 [architecture.md](../architecture.md)。API：

| 路由 | 用途 |
|------|------|
| `POST`／`GET`／`DELETE /api/session` | 登入、確認、登出 |
| `GET /api/summary` | 今天的份、連續天數、進度 |
| `GET /api/queue` | 這一輪的單字，依序為複習、新單字、待回想 |
| `PUT /api/words/{id}/card` | 標記看過新單字 |
| `PUT /api/words/{id}/reviews/{reviewID}` | 評分：`forgot`、`recalled`、`easy` |
| `GET /api/sections`、`GET /api/sections/{id}` | 全書與章節 |
| `PUT /api/settings` | 每天新單字數 |
| `GET /api/audio/{track}` | 音檔 |

## 步驟

1. [x] 資料表與內容匯入
2. [x] 每日安排與 FSRS
3. [x] 登入與 API
4. [x] 前端畫面
5. [x] Docker 執行方式

## 驗證方式

- 後端整合測試使用真實 PostgreSQL，前端測試走登入、看答案、評分失敗重試。
- 用瀏覽器在 390、360、1280 px 走完一整輪。

## 風險

- 內容由影像辨識整理，可能有錯字，發現後修正 JSON 再匯入即可。
