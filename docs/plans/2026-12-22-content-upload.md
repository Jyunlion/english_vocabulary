# 從網站匯入內容與加到主畫面

- 狀態：完成
- 日期：2026-12-22
- PR：https://github.com/Jyunlion/english_vocabulary/pull/3

## 目標

擁有者不必操作資料庫或指令，就能在瀏覽器匯入單字與音檔，並從手機主畫面打開網站。

## 做法

- 新增 `audio_tracks`，音檔存進 PostgreSQL，移除 `AUDIO_DIR`。
- `GET /api/audio` 列出已有的音檔與雜湊，`PUT /api/audio/{track}` 儲存（上限 8 MB，只收 MP3），`POST /api/imports` 匯入一個單字檔（上限 10 MB）。
- 前端一次傳 3 個檔案，先傳單字檔。雜湊相同的音檔不重傳；瀏覽器不能計算雜湊時（非 HTTPS）就直接重傳。
- 匯入一份單字檔只影響檔案裡的章節。檔案少了已經學過的單字時整份不匯入。
- 加上 manifest、圖示與安全區域留白。不做離線功能。

## 驗證

後端以真實 PostgreSQL 測試登入限制、格式與大小限制、進度保留；前端測試略過、失敗與中斷；再用瀏覽器在手機寬度實際上傳。
