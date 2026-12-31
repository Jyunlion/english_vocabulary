# 架構

## 概觀

單一 Go 後端提供 JSON API，React 前端是獨立建置的靜態檔。只有一位使用者。書的內容（單字、例句、音檔）不在 repo，由擁有者登入後上傳，或用匯入指令，存進資料庫。

```mermaid
flowchart LR
  瀏覽器 -->|學習、上傳單字檔與音檔| API[Go 後端]
  API --> DB[(PostgreSQL)]
  檔案[private/ 單字檔與音檔] --> 匯入指令 --> DB
```

## 參考資料

| 參考 | 連結 | 採用的做法 |
|------|------|-----------|
| Organizing a Go module | https://go.dev/doc/modules/layout | `cmd/` 放進入點，邏輯放 `internal/` |
| go-fsrs | https://github.com/open-spaced-repetition/go-fsrs | 用 FSRS 計算記憶狀態與間隔，不自己發明演算法 |
| Anki 手冊：Deck Options | https://docs.ankiweb.net/manual/deck-options | 目標記憶率可調，越高複習越多；積欠越多，新單字越少（規則見[基本規則](design.md#基本規則)） |

基本規則來自 ai-workflow 的 `wf-architecture`，這裡只寫本專案的決定。

## 資料夾結構

```
backend/
  cmd/server/          HTTP 服務進入點
  cmd/migrate/         套用資料庫 migration
  cmd/import/          匯入單字檔與音檔
  migrations/          goose SQL 檔
  internal/config/     讀取並驗證環境變數
  internal/book/       書的內容：章節、單字、音檔、匯入
  internal/study/      學習：每日安排、FSRS、複習紀錄、進度
  internal/auth/       密碼登入與 session
  internal/postgres/   連線、migration、測試用資料庫
  internal/concurrent/ 同時進行互不相依的查詢
  internal/httpapi/    路由、輸入驗證、錯誤轉換
frontend/src/
  app/                 路由與 provider
  features/            today、study、learned、book、import、auth 的畫面與 API 呼叫
  components/word/     各頁共用的單字、構詞、發音元件
  components/ui/       shadcn/ui 元件
  lib/                 共用工具
frontend/public/       圖示、manifest 與 service worker
frontend/e2e/          用真的瀏覽器走主要流程的測試
scripts/               Google Cloud 的設定腳本
private/               書的內容與音檔（git 忽略）
```

## 依賴方向

- 後端：`cmd` → `httpapi` → 領域模組（`auth`、`book`、`study`）。`study` 可以用 `book` 的 Go API，反過來不行。領域模組不可匯入 `httpapi`。
- 資料表各有負責的模組，見下表，不可寫入別的模組的資料表。目前的例外：`study` 還原備份時會更新 `readings` 並換掉自己貼的文章，`book` 重新匯入時會刪掉題目已改的 `reading_answers`；讀取時 `study` 會 join `book` 的資料表，`book` 會 join `word_notes` 與 `reading_answers`。
- 前端：`app` → `features` → `components`、`lib`。`features` 之間會共用彼此的 API hook 與小元件，主要是用到 `book` 和 `learned`；`components/word` 也用到 `book` 的 API 和 `study` 記住卡片打開的函式。新增共用的東西時優先放 `components` 或 `lib`。
- 收合的清單用 `components/kept-details.tsx`：裡面的內容第一次打開才畫出來，離開再回來會保留開合。單字多的頁面靠這樣在慢的手機上也不卡。
- 一頁的內容分好幾份載入時，用 `components/steady.tsx` 等會影響高低的都到齊再一起出現，最多等 1 秒。
- 主要頁面用到的清單在 `app/main-copies.ts` 登記，打開時先放進存好的那一份（`lib/copy-first.ts`，算作過期）；練習和連續播放要等新的內容才開始。

## 資料模型

```mermaid
erDiagram
  sections ||--o{ words : 包含
  words ||--o| cards : 學習狀態
  cards ||--o{ reviews : 每次評分
```

| 模組 | 資料表 | 內容 |
|------|--------|------|
| `book` | `sections`、`words` | 章節與單字 |
| `book` | `audio_tracks` | 每個音檔一列 |
| `book` | `readings` | 書裡的短文、延伸短文與自己貼的文章（`is_own`） |
| `book` | `affixes` | 附錄的字首字根表 |
| `book` | `guides`、`guide_pages` | 書裡的說明，每頁一列圖片 |
| `book` | `new_sentences` | 練習用的新句子 |
| `book` | `word_forms`、`word_patterns`、`word_collocations` | 詞性變化題、單字常接的介系詞、常一起用的字 |
| `book` | `near_synonyms`、`mix_ups` | 意思相近的單字、拼法很像的單字怎麼分；同一組的 `group_number` 相同 |
| `book` | `word_origins`、`word_usage_notes` | 拆解的意思怎麼變成單字的意思、語氣和場合的提醒 |
| `book` | `glosses` | 常用字的簡單意思 |
| `book` | `word_frequencies` | 常見字與少見字 |
| `book` | `last_import` | 只有一列，單字檔上次全部傳完的時間，和最後一次有檔案傳上來的時間；後者比較晚代表沒有傳完 |
| `study` | `cards`、`reviews` | 學習狀態與每次評分；`is_late` 是別台裝置晚到的複習，只留紀錄，不影響記憶狀態 |
| `study` | `study_settings` | 只有一列，每天個數（做完當天才改時，連同那一天照用的個數）、今天多加的新單字、考試日期、打算一週來幾天與備份日期 |
| `study` | `word_notes`、`word_pairs` | 自己的記法、會搞混的一對單字 |
| `study` | `remembered_terms` | 記得的衍生字、同義字、字首字根（`affix:` 開頭）與猜對的書外的字（`beyond:` 開頭） |
| `study` | `remembered_changes` | 每個字最後一次作答前記得的日期和次數，復原時用；不進備份，還原備份時清空 |
| `study` | `saved_words` | 讀文章時自己收的字 |
| `study` | `postponed_words` | 自己放到最後再學的單字 |
| `study` | `kept_sentences` | 從例句或短文留下來的句子 |
| `study` | `activities` | 練習的每一題與讀完的每一篇 |
| `study` | `use_answers` | 用法題每次第一次作答的結果，待考的題目和各題型成績由它算出來 |
| `study` | `reading_answers` | 閱讀測驗與段落填空每一題第一次的對錯，重做不蓋掉，才看得出真的會不會；第一次錯的另外記最後一次重做的日期和對錯，復原回到前一次重做（只留一次）；`is_by_ear` 是用聽的。重新匯入時，題目改了或拿掉的，作答一起刪掉 |
| `study` | `exam_results` | 每次小考的日期、答對題數與總題數 |
| `auth` | `sessions` | 只存 token 的雜湊 |

- `words.detail` 是 JSONB，放音標、構詞、意義、例句與音檔起訖秒數。它們永遠跟著單字一起讀寫，不單獨查詢，所以不拆表。`readings` 的 `paragraphs`、`questions`（閱讀測驗題）與 `gaps`（段落填空）也是。
- `cards` 有資料列代表已經看過，`last_reviewed_on` 有值才算學過；`wanted_on` 是排進隔天、要最先問的日子；`already_known` 是自己說早就會的，不佔每天的新單字個數。
- 音檔和頁面圖片用 `bytea`。音檔的雜湊由資料庫計算，用來略過沒變動的上傳和當作 ETag。
- `affixes`、`new_sentences`、`word_patterns`、`word_collocations`、`word_forms`、`near_synonyms`、`mix_ups`、`word_origins`、`word_usage_notes`、`word_frequencies` 和 `remembered_terms` 用拼法對應單字或章節，不設外鍵，所以匯入先後沒有關係，重新匯入也不受影響。
- `word_pairs` 小的 id 放前面，同一對只存一筆。

## 資料庫規範

- PostgreSQL。資料表用複數 `snake_case`，時間點用 `timestamptz`，「學習日」用 `date`。
- Migration 用 goose，已合併的檔案不再修改。

## API

路由、規則、匯入檔與備份檔的格式見 [api.md](api.md)。

## 離線與瀏覽器裡的資料

| 放在哪裡 | 內容 | 什麼時候清掉 |
|----------|------|--------------|
| service worker | 整個網站的程式（先下載的和 `later-pages`），不存 API 內容 | 新版的檔案全部存好才換掉舊的，換到一半斷網仍能用舊版；從背景切回來隔了 10 分鐘以上，又停在「今天」時，會檢查新版並重新載入 |
| Cache Storage 的 `content-copies` | 每天存一份全部單字與短文，加上其他頁面讀過的回應；當天已經存過的不再抓。匯入、還原備份、修改自己的文章後重存。連不上或 4 秒沒有回應時使用，頁面自己的和整份的都有時用較新的；修改文章只從伺服器讀取。主要頁面打開時也先顯示它（見[依賴方向](#依賴方向)），見 `frontend/src/lib/copies.ts` | 登出或登入過期時 |
| Cache Storage 的 `device-backup` | 每 7 天自動留一份學習進度；學過的單字比原本那份少時不覆蓋 | 登入過期時保留，自己按「登出」才刪 |
| Cache Storage 的 `shared-article` | 從別的 App 分享進來的文字，由 service worker 收下 | 打開貼文章的頁面時 |
| `localStorage` | 還沒送出的評分、當天這一輪與隔天的份、當天的小考、練習進度、待考的用法題與各題型成績（打開時和伺服器對齊）、裝置設定 | 這一輪的內容、小考、待考的用法題與成績、段落填空的作答、還沒存的文章草稿在登出或登入過期時清掉；還沒送出的紀錄保留；其他練習進度只存編號，登出後保留 |

## 設定、錯誤與日誌

設定只來自環境變數，啟動時驗證，錯了就不啟動。日誌是輸出到 stdout 的 JSON。

## 部署

`main` 更新時，`deploy-production.yml` 建置映像檔，用 Cloud Run job 執行 migration，再更新 Cloud Run 服務。新舊版本會短暫共用同一個資料庫，所以 migration 要向後相容；刪除欄位或資料表用 expand–contract（先停用、下次上線再刪）。設定步驟見 [deploy.md](deploy.md)。

`audit.yml` 每週一檢查一次前後端套件的已知漏洞，有問題時 GitHub 會寄信。

## 測試

- 單元測試放在程式碼旁。後端在 CI 用 `-race` 跑，因為查詢會同時進行。
- 需要資料庫的測試連線到 `TEST_DATABASE_URL` 指定的真實 PostgreSQL；沒有設定時一律失敗，不可默默略過。
- `frontend/e2e/` 走一遍匯入、學習、播放、短文與斷網，CI 在 Chromium（Android 尺寸）與 WebKit（iPhone 尺寸）各跑一次。用 Playwright 官方映像檔執行，版本要和 `@playwright/test` 一致。測試會改資料，只能對空的資料庫執行。

## 本專案的架構規則

- 使用者先看到的畫面（「今天」、`/study`）不可 import `later-pages`。`later-pages` 拿不到時（例如舊分頁遇到新版），由 `app/later-page.tsx` 處理：連得上就重新載入一次換成新版，連不上就等連上再載入；只有正要打開那些頁面時才會重新載入，不會打斷進行中的一輪。
- 查詢的估計成本（`EXPLAIN` 的 `cost`）要遠低於 100,000，超過時 PostgreSQL 會先花約 40 到 70 毫秒做 JIT 編譯。拆 `detail` 時用 `jsonb_path_query_array`，不用會被高估筆數的 `jsonb_path_query`（待確認：其他查詢仍有用 `jsonb_path_query` 的）；找單字先用整段文字比對，剩下的字才拆開排名次。
- repo 是公開的，任何書的內容都不可進 repo，測試資料要自己寫。
- 學習日從凌晨 4 點換日（`TIME_ZONE`，預設 `Asia/Taipei`），所有「今天」的計算都用 `study.studyDay`。前端的 `studyDay` 用 `GET /api/summary` 給的 `timeZone` 算同一天，手機在別的時區時也一樣；還沒連上過時才用手機的時區。學到一半跨過 4 點時，之後的作答算新的一天，畫面上的個數和每個單字今天忘記的次數也從那時重新算。

## 決策紀錄

| 日期 | 決策 | 考慮過的選項 | 理由 | 影響 |
|------|------|-------------|------|------|
| 2026-12-22 | repo 公開，書的內容只放資料庫 | 改成私人 repo | 擁有者的選擇 | 內容要另外備份 |
| 2026-12-22 | PostgreSQL | SQLite | 要能從手機每天使用，部署時硬碟不一定能長期保存檔案，資料庫獨立較安全 | 本機開發需要 Docker |
| 2026-12-22 | 用 FSRS | 自訂固定間隔、SM-2 | 有維護中的 Go 套件，依每個單字的記憶狀態調整 | 多一個依賴 |
| 2026-12-22 | 一位使用者，用環境變數的密碼登入 | 帳號系統、第三方登入 | 只有擁有者使用 | 要給別人用時得改資料模型 |
| 2026-12-22 | Cloud Run（台灣）加 Neon（新加坡） | Render 免費版、Render 付費版 | 擁有者選定；幾乎免費，閒置後也能很快打開 | 要綁信用卡；閒置後第一次打開要等服務與資料庫啟動 |
| 2026-12-22 | 不設測試環境，`develop` 不部署 | 另外部署一套 staging | 只有一位使用者，多一套要多管一份資料庫與內容 | 上線前要在本機完整驗證 |
| 2026-12-22 | 音檔存進 PostgreSQL，取消 `AUDIO_DIR` | 本機目錄、物件儲存 | 全部約 262 MB，雲端主機不需要硬碟，也能從瀏覽器上傳 | 備份檔會變大；每次播放都要從資料庫讀取，靠瀏覽器快取減少流量 |
| 2026-12-22 | 音檔照原檔保存，只記錄每段的起訖秒數 | 切成單獨的檔案 | 不必產生上千個檔案，改錯也容易 | 播放時要由瀏覽器切出那一段 |
| 2026-12-22 | 壓縮檔在瀏覽器解開（`fflate`） | 伺服器解壓縮 | 沿用逐檔上傳與重試，不必為大檔調整伺服器的大小與時間限制 | 前端多一個小型依賴，和匯入頁一起載入 |
| 2026-12-22 | 學習紀錄用 outbox：先存在瀏覽器（`localStorage`）再依序送出 | 每筆等伺服器回應才換下一個單字 | 斷網或伺服器剛啟動時不必等待；路由是冪等的 | 載入今天的清單前要先送完未存的紀錄；隔天才補送也記在做的那一天 |
| 2026-12-23 | 複習安排在還記得 85% 的時候 | 90% | 模擬每輪 40 個、常忘的人，學完從 613 天降到 288 天，一年後記得的單字也比較多 | 每次複習比較常忘 |
| 2026-12-23 | 播放前在瀏覽器解碼整個音檔，切出那一段再播 | 用 `<audio>` 跳到起始秒數 | 在 WebKit（iPhone 的瀏覽器核心）跳秒數不可靠，第一次播放會中斷或沒有聲音 | 第一次播放要先下載完整音檔（約 0.6 MB）；之後同一個音檔不必再下載 |
| 2026-12-23 | 延伸短文沿用書的匯入檔，內容不放進 repo | 隨程式一起發佈 | 文章依原書的選字與順序編寫，repo 是公開的 | 新增短文後要再上傳一次單字檔 |
| 2026-12-23 | 短文用瀏覽器內建的語音合成（Web Speech API） | 事先產生音檔、雲端語音服務 | 不用花錢，也不必產生和下載音檔 | 聲音因裝置而異，沒有英文語音的裝置會說明念不出來 |
| 2026-12-23 | 每天提醒用手機行事曆（`.ics`） | 網頁推播、寄信 | 推播要另外管理金鑰與定時工作，寄信要付費或另外的帳號；行事曆不必等伺服器醒來 | 網站不知道有沒有加入，改時間要到行事曆改 |
| 2026-12-23 | 自己寫 service worker（`frontend/public/service-worker.js`），只存網站的程式，不存 API 內容 | `vite-plugin-pwa` | 需求只有斷網時能打開，幾十行就夠，不必多一個依賴 | 打開網頁先問伺服器，超過 4 秒才用存起來的版本；伺服器有新版時自動換掉 |
| 2026-12-23 | 斷網用的內容由網頁程式存進 Cache Storage，每天整份更新一次 | 由 service worker 攔截 API；只存最近看過的 | 不必先打開過就能用，登出時一次清掉；登入狀態與錯誤處理留在同一處 | 每天多下載一次，內容沒變時只下載進度（約 13 KB）；學習狀態最多晚一天 |
| 2026-12-23 | 書裡的說明文章放原書頁面的圖片，加上自己寫的重點 | 逐字打成文字 | 文字辨識的錯字太多，圖片保證完整，重點可以用大字讀 | 圖片約 5.5 MB；內文不能搜尋，斷網時看不到 |
| 2026-12-25 | 「猜書外的字」的題目和常用字的拆解隨程式發佈（`study/beyond_words.json`、`study/common_words.json`） | 和短文一樣放在匯入檔 | 這些字和句子都不在書裡，也看不出書的選字與順序；上線就能用，不必重新匯入 | 改題目要改程式；只寫了約二百六十題、三百六十個常用字 |
| 2026-12-26 | 互不相依的查詢同時進行，匯入和還原備份整批送出 | 合併成一個大查詢；換成離台灣近的資料庫 | 資料庫在新加坡，來回一趟約 50 毫秒，「今天」要查二十多次。同時進行後從 1.4 到 2.8 秒縮短到約 0.5 秒，查詢本身不用改 | 一次最多開 10 條連線；同一批單字由多個查詢各填不同欄位，不可同時寫同一個欄位，測試要用 `-race` 跑 |
| 2026-12-26 | 資料庫連線閒置超過 4 分鐘就不再用；一條連線沒有回應時，比它更早用過的也一起換掉 | 逐條確認有沒有回應 | 服務暫停後連線可能無聲失效，10 條逐條等會讓下一次打開卡 20 秒以上 | 隔幾分鐘再打開，要多花約 0.3 秒重新連線 |
| 2026-12-30 | 程式只分兩支：「今天」、每天這一輪和共用元件先下載，其他頁面合成一支 `later-pages`，第一個畫面安靜下來就在背景下載 | 每頁一支；全部一支 | 手機網路第一次打開從 5.2 秒縮短到 3.8 秒（連同 brotli）；只有一支時，拿到就全部頁面都能立刻打開，離線也只要多存一個檔案 | 新頁面加在 `frontend/src/app/later-pages.ts`；service worker 等第一個畫面好了才註冊和存檔 |
| 2026-12-30 | 建置時用 Node 內建的 `zlib` 先壓好 `.br` 和 `.gz`，伺服器依 `Accept-Encoding` 選 | 執行時壓縮；CDN | 比執行時的 gzip 再小兩成，不花伺服器的 CPU，也不加依賴 | 只壓 `assets/` 裡的 `.js` 和 `.css`；其他仍在執行時用 gzip |
