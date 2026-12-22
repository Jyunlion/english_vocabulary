# 自主開發紀錄

- 狀態：執行中
- 優先方向：每天用手機打開（擁有者 2026-12-22 提出）

## 排程
- 自動繼續：英文字彙：繼續自主開發（`trig_01Us5vTMLZDmeGfq1jgW5cNL`，每 2 小時）
- 每週研究：英文字彙：每週研究（`trig_01DsVnqLj9s6gWg35JBB943M`，每週六 14:51，台北時間）

## 產品願景
- 目標使用者：擁有者一人，手上有字首字根單字書與隨書音檔。
- 核心價值：每天打開就知道要學什麼，持續到學完整本書。
- 主要使用情境：每天用手機學新單字、複習到期單字，並看到全書進度。

## 類別
- 手機與上線：部署、從手機開啟、主畫面圖示、載入速度
- 學習體驗：每日學習、複習、發音、進度
- 書的內容：整理、校對與匯入各章（內容檔只放在專案檔案區，不進這個 repo）
- 維運與品質：備份、安全、測試、文件

## 需求清單
| # | 類別 | 類型 | 需求 | 價值 | 成本 | 狀態 | PR |
|---|------|------|------|------|------|------|----|
| 1 | 手機與上線 | 功能 | 登入後從網站上傳單字檔與音檔 | 高 | 中 | 完成 | [PR 3](https://github.com/Jyunlion/english_vocabulary/pull/3) |
| 2 | 手機與上線 | 功能 | 加到手機主畫面 | 高 | 低 | 完成 | [PR 3](https://github.com/Jyunlion/english_vocabulary/pull/3) |
| 3 | 手機與上線 | 功能 | Google Cloud Run 與 Neon 的部署流程和操作步驟 | 高 | 中 | 完成，尚未實際部署 | [PR 4](https://github.com/Jyunlion/english_vocabulary/pull/4) |
| 4 | 書的內容 | 功能 | 整理 Part 1 其餘章節（共 326 個單字） | 高 | 高 | 完成 | 不開 PR |
| 5 | 書的內容 | 功能 | 整理 Part 2 到 Part 5（全書完成，共 1,898 個單字，MP3 001 到 512） | 高 | 高 | 完成 | 不開 PR |
| 6 | 學習體驗 | 功能 | 復原上一次評分 | 中 | 中 | 完成 | [PR 5](https://github.com/Jyunlion/english_vocabulary/pull/5) |
| 7 | 學習體驗 | 功能 | 搜尋單字 | 中 | 低 | 完成 | [PR 7](https://github.com/Jyunlion/english_vocabulary/pull/7) |
| 8 | 學習體驗 | 功能 | 當天學完後再加學幾個新字 | 中 | 低 | 完成 | [PR 8](https://github.com/Jyunlion/english_vocabulary/pull/8) |
| 9 | 維運與品質 | 功能 | 下載學習進度備份並還原 | 高 | 中 | 完成 | [PR 6](https://github.com/Jyunlion/english_vocabulary/pull/6) |
| 10 | 維運與品質 | 測試 | 第一輪模擬使用者測試（手機尺寸） | 高 | 中 | 完成 | [回饋](user-feedback.md) |
| 11 | 手機與上線 | 功能 | 直接上傳整包單字檔 zip，不必先解壓縮 | 中 | 低 | 完成 | [PR 11](https://github.com/Jyunlion/english_vocabulary/pull/11) |
| 12 | 學習體驗 | 功能 | 搜尋容許拼錯一兩個字母 | 低 | 中 | 完成 | [PR 12](https://github.com/Jyunlion/english_vocabulary/pull/12) |
| 13 | 學習體驗 | 功能 | 今天頁顯示大約要幾分鐘 | 中 | 低 | 待辦，等有實際使用資料 | |
| 14 | 書的內容 | 校對 | 核對發音切段（語音辨識比對全書 2,654 段例句，沒有發現錯位；單字本身的發音段未直接辨識） | 高 | 中 | 完成 | |
| 15 | 學習體驗 | 修正 | 斷網、連點、中斷後的進度（使用者測試 #1 到 #5） | 高 | 中 | 完成 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 16 | 學習體驗 | 改善 | 全書目錄收合、搜尋結果、匯入後的下一步（使用者測試 #6 到 #10） | 中 | 中 | 完成 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 17 | 學習體驗 | 改善 | 評分按鈕寫出多久後再複習 | 中 | 低 | 完成 | [PR 13](https://github.com/Jyunlion/english_vocabulary/pull/13) |

### #1 登入後從網站上傳單字檔與音檔
- 使用者故事：身為擁有者，我想要直接在瀏覽器選檔案上傳，以便不用操作資料庫或指令。
- 驗收條件：
  - [x] 可以一次選多個單字檔和音檔，逐檔顯示進度與結果，失敗的可以重試
  - [x] 音檔存在 PostgreSQL，雲端主機不需要另外的硬碟
  - [x] 重複上傳會更新內容，不影響學習進度
  - [x] 未登入無法上傳或讀取
- 不包含：在網站上編輯單字

### #2 加到手機主畫面
- 使用者故事：身為擁有者，我想要從手機主畫面點圖示就打開，以便養成每天使用的習慣。
- 驗收條件：
  - [x] iOS 與 Android 都有圖示、名稱與全螢幕開啟
- 不包含：離線學習、推播

### #3 部署流程
- 使用者故事：身為擁有者，我想要照著步驟就能把網站放上網，以便每天用手機打開。
- 驗收條件：
  - [x] 部署流程用 GitHub Actions 執行，不在 repo 放長期金鑰
  - [x] 文件寫清楚每一步要建立什麼、費用上限怎麼設定
- 不包含：代替擁有者建立帳號、金鑰或執行正式部署

## 重大決策
| 日期 | 決策 | 理由 | PR |
|------|------|------|----|
| 2026-12-22 | 部署平台用 Google Cloud Run，資料庫用 Neon 免費版（擁有者選定） | 幾乎免費，閒置後也能很快打開 | |
| 2026-12-22 | 音檔存進 PostgreSQL | 全部約 262 MB，放得進免費額度，主機就不需要硬碟或另外的儲存空間 | [PR 3](https://github.com/Jyunlion/english_vocabulary/pull/3) |
| 2026-12-22 | 不設測試環境，`develop` 不部署 | 只有一位使用者，避免多管一份資料庫與內容 | [PR 4](https://github.com/Jyunlion/english_vocabulary/pull/4) |

## 循環紀錄
| 日期 | 需求 | PR | 結果 |
|------|------|----|------|
| 2026-12-22 | #1、#2 上傳內容、加到主畫面 | [PR 3](https://github.com/Jyunlion/english_vocabulary/pull/3) | 已合併 |
| 2026-12-22 | #3 部署流程 | [PR 4](https://github.com/Jyunlion/english_vocabulary/pull/4) | 已合併，等帳號建立後才能實際驗證 |
| 2026-12-22 | #6 復原上一次評分 | [PR 5](https://github.com/Jyunlion/english_vocabulary/pull/5) | 已合併 |
| 2026-12-22 | #9 進度備份與還原 | [PR 6](https://github.com/Jyunlion/english_vocabulary/pull/6) | 已合併 |
| 2026-12-22 | #7 搜尋單字 | [PR 7](https://github.com/Jyunlion/english_vocabulary/pull/7) | 已合併 |
| 2026-12-22 | #8 加學新單字 | [PR 8](https://github.com/Jyunlion/english_vocabulary/pull/8) | 已合併 |
| 2026-12-22 | #10 第一輪模擬使用者測試 | [回饋](user-feedback.md) | 10 項問題，9 項修正、1 項部分修正 |
| 2026-12-22 | #15 學習流程修正 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) | 已合併 |
| 2026-12-22 | #16 查閱與匯入改善 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) | 已合併 |
| 2026-12-22 | #11 上傳整包單字檔 | [PR 11](https://github.com/Jyunlion/english_vocabulary/pull/11) | 已合併 |
| 2026-12-22 | #5 全書內容整理 | 不開 PR | 1,898 個單字，用正式的匯入流程完整匯入本機資料庫 |
| 2026-12-22 | #12 拼錯時的搜尋建議 | [PR 12](https://github.com/Jyunlion/english_vocabulary/pull/12) | 已合併 |
| 2026-12-22 | #17 評分按鈕寫出多久後再複習 | [PR 13](https://github.com/Jyunlion/english_vocabulary/pull/13) | 已合併 |

## 需要你處理
- 照[部署文件](deploy.md)步驟 1 到 6 建立 Neon、Google Cloud 與 GitHub 變數，完成後說「上線」
- 在 GitHub 分支頁刪除已合併的 `chore/initial-project-setup`、`feat/daily-study`、`feat/browser-content-upload`、`feat/cloud-run-deploy`、`feat/undo-last-rating`、`feat/progress-backup`、`feat/word-search`、`feat/extra-new-words`、`fix/study-interruptions`、`feat/easier-lookup`、`feat/word-zip-upload`、`feat/typo-tolerant-search` 與 `feat/rating-next-review`（這個環境無法刪除遠端分支）

## 提案（未實作）
- 無
