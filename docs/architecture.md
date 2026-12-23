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
| Anki 手冊：Deck Options | https://docs.ankiweb.net/manual/deck-options | 目標記憶率可調，越高複習越多；積欠太多時先停新單字 |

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
  internal/httpapi/    路由、輸入驗證、錯誤轉換
frontend/src/
  app/                 路由與 provider
  features/            today、study、book、import、auth 的畫面與 API 呼叫
  components/word/     各頁共用的單字、構詞、發音元件
  components/ui/       shadcn/ui 元件
  lib/                 共用工具
private/               書的內容與音檔（git 忽略）
```

## 依賴方向

`cmd` → `httpapi` → 領域模組。`study` 可以用 `book` 的 Go API，反過來不行。領域模組不可匯入 `httpapi`，也不可查詢其他模組的資料表（外鍵可以）。前端 `lib`、`components` → `features` → `app`，`features` 之間不互相匯入內部檔案。

## 資料模型

```mermaid
erDiagram
  sections ||--o{ words : 包含
  words ||--o| cards : 學習狀態
  cards ||--o{ reviews : 每次評分
```

- `words.detail` 是 JSONB，放音標、構詞、意義、例句與音檔起訖秒數。它們永遠跟著單字一起讀寫，不單獨查詢，所以不拆表。
- `cards` 有資料列代表已經看過，`last_reviewed_on` 有值才算學過；`already_known` 是自己說早就會的，不佔每天的新單字個數。
- `audio_tracks` 每個音檔一列，內容用 `bytea`，雜湊由資料庫計算，用來略過沒變動的上傳和當作 ETag。
- `readings.paragraphs` 是 JSONB，段落永遠整篇一起讀寫。
- `affixes` 是附錄的字首字根表，用拼法對應 `sections`，不設外鍵，所以兩種檔案匯入的先後沒有關係。
- `guide_pages` 每頁一列，圖片用 `bytea`，和音檔一樣只給登入的擁有者。
- `study_settings` 只有一列；`sessions` 只存 token 的雜湊。

## 資料庫規範

- PostgreSQL。資料表用複數 `snake_case`，時間點用 `timestamptz`，「學習日」用 `date`。
- Migration 用 goose，已合併的檔案不再修改。

## API 規範

- 路由以 `/api` 開頭，資源用複數名詞，JSON 欄位用 camelCase。
- 錯誤一律用 RFC 9457 Problem Details（`application/problem+json`），`detail` 是可以直接顯示的繁體中文。

- 評分的路由帶有前端產生的編號，重送同一個編號只算一次。
- 評分時一併存下評分前的卡片狀態，`DELETE` 同一個路由可以復原；只能復原那個單字最後一次的評分，重送也不會出錯。
- `GET /api/queue/tomorrow` 用同一個函式算出明天的清單（`date` 是那一天），讓瀏覽器先存起來；隔天連得上時仍以 `GET /api/queue` 為準。
- 每個 `GET /api/queue` 項目與評分的回應都帶 `next`，是接下來評「想起來了」或「很熟」時幾天後再複習；用和實際排程相同的函式計算。
- `GET /api/words?q=` 在單字、衍生字和同義字（比對每個字的開頭）、中文意思與自己的記法裡找，英文不分大小寫，最多回 30 個，完全相同的排最前面。都找不到時改回拼法最接近的最多 5 個（`similar` 為 true）：4 到 6 個字母容許錯 1 處，7 個以上容許錯 2 處。
- `GET /api/readings` 列出書裡的閱讀短文，`GET /api/readings/{id}` 回傳全文、逐段翻譯與可以查的單字。短文和單字用同一種匯入檔，放在 `readings`，同標題重新匯入會取代內容，保留讀過的紀錄。`extra` 為 true 的是另外寫的延伸短文，`page` 是用到的單字最後在第幾頁。`PUT /api/readings/{id}/finished` 記錄讀完，重送不會改變時間；`GET /api/readings/{id}/words` 回傳文章裡標出的單字，同一個字在書裡出現多次時，取這篇用到的頁碼以前最後一次。
- `GET /api/affixes` 依書的順序列出附錄的字首字根，`sectionId` 指向書裡第一個同名的章節。匯入檔的 `affixes` 會整份取代，因為它是一張完整的表，沒有學習紀錄要保留。
- `GET /api/guides` 列出書裡的說明，`GET /api/guides/{id}` 回傳重點與每一頁的尺寸，`GET /api/guides/{id}/pages/{number}` 回傳原書頁面的 JPEG。匯入檔的 `guides` 把圖片放在 base64 裡，同標題重新匯入會取代全部頁面。
- `POST /api/readings` 存一篇自己貼的文章（`is_own`），`DELETE /api/readings/{id}` 只能刪自己貼的。標題空白時取第一行英文，重複就加編號。書裡有的單字在讀取時才比對，不存起來，網址裡的字不比對；匯入同名短文不會蓋掉自己的文章。文章包含在備份裡，備份沒有 `articles` 欄位時保留現有的。
- `PUT /api/words/{id}/note` 存自己的記法（500 個字以內，空白就是刪除），單字資料的 `note` 會帶出來，也包含在備份裡。有記法的單字不能因為重新匯入而消失。
- 書裡重複出現的單字（同樣的 `headword`，不分大小寫）共用一份記憶狀態：評分或復原其中一個時，已學過的同字卡片一起更新；同一天到期只問其中一個，優先問較久沒問的那一頁。
- 同一天第三次評「忘了」時，到期日改成明天；`missedToday` 是今天已經忘了幾次，讓畫面先算出同樣的結果。
- 還沒學的單字如果在別頁學過，`GET /api/queue` 給 `mode: "review"` 與 `learnedOnPage`；第一次評分時才建立卡片，並從先前的記憶狀態往下算。它仍算在每天的新單字個數裡。
- `GET /api/learned` 的 `recall` 只算隔天以後的複習，每個單字每天看第一次的評分；`upcoming` 是接下來 7 天到期的個數，還沒做完的算在明天。
- 單字資料的 `story` 是延伸短文裡第一個用到它的句子，優先選這個單字學完就能讀的那一篇；不到 10 個字時連同前一句（沒有就後一句）一起給，合計不超過 30 個字；讀取時從短文比對，不另外存。
- `PUT /api/settings` 一次改一項：`newPerDay`（0 到 50）或 `reviewsPerRound`（10 到 100，預設 40）。備份檔沒有 `reviewsPerRound` 時還原成 40。
- `GET /api/learned` 的 `forgottenLately`（最多 20 個）和 `sectionsLately` 算最近 7 天；第一次學的當天按忘了不算。
- `GET /api/finish-options` 推算改用其他個數時還要幾天學完，`daysPerWeek`（1 到 7，預設 7）是一週來幾天；要算九次，所以展開時才讀取，不放進 `summary`。
- `GET /api/history` 列出每個有學習的日子，各學了幾個新單字、複習了幾個以前學過的單字、練習幾題、讀完幾篇短文；前兩項由 `cards` 與 `reviews` 算出，後兩項來自 `activities`。
- `GET /api/saved-words` 列出讀文章時自己收的字，`PUT`、`DELETE /api/saved-words/{term}` 收起來或不收，`…/remembered` 記住或取消，重送結果相同；`isWaiting` 是還沒記得或該再問一次的，間隔和衍生字相同。存在 `saved_words`，備份的 `savedWords` 帶著它，舊備份沒有這一欄時保留現有的。
- `GET /api/affixes` 的 `isWaiting` 是學過、還沒記得或該再問一次的字首字根；`PUT`、`DELETE /api/affixes/{拼法}/remembered` 記住或取消，重送結果相同。和衍生字共用 `remembered_terms`，主鍵前面加 `affix:`，間隔與備份方式相同。
- `PUT`、`DELETE /api/practice-answers/{id}` 記下或收回練習的一題，編號由前端產生，重送結果相同。第一次讀完短文時也在 `activities` 加一筆，刪掉自己貼的文章後仍保留。備份的 `activities` 帶著它們，舊備份沒有這一欄時保留現有的。
- `word_pairs` 存自己配成一對、會搞混的單字，小的 id 放前面，同一對只存一筆。`PUT`、`DELETE /api/words/{id}/pairs/{otherID}` 加入或拿掉，重送結果相同。備份的 `pairs` 帶著它，舊備份沒有這一欄時保留現有的。
- 匯入檔的 `sentences` 是練習用的新句子，每個單字最多一句，用單字對應，不設外鍵，和單字匯入的先後無關；整份取代。單字資料的 `newSentence` 會帶出來，沒有就是 null。
- `GET /api/offline-copy` 一次給全部單字（含學習狀態）與短文（含每篇用到的單字編號），約 580 KB（壓縮後，2026-12-23 用全書內容量過）。瀏覽器每天存一份在 Cache Storage 的 `content-copies`，匯入後重存，登出時刪除；其他頁面讀過的回應也存在那裡。連不上時才用，見 `frontend/src/lib/copies.ts`。
- 匯入檔的 `glosses` 是常用字的簡單意思（自己寫的，字一律小寫），整份取代。`GET /api/glosses` 一次給全部，缺的用書裡單字和衍生字的意思補上，瀏覽器留一小時，之後先用舊的再更新，斷網時也能用；從這台裝置匯入後立刻換新；變化形由前端對回原形。短文、自己貼的文章和單字說明裡的例句共用。
- `GET /api/related-terms` 回傳書裡各種字的個數（`size`，不重複計算）、已經記得和還沒記得的衍生字與同義字個數，以及接下來要練的最多 20 個（`terms`）與它們所屬的單字；沒有中文意思的不列入。`choices` 是每題另外三個錯的選項：詞性相同、和正確答案及同一個單字的其他字沒有共用的中文字，優先用學過的，每天換一次；湊不滿三個就不給。`PUT`、`DELETE /api/related-terms/{term}` 記住或取消，重送結果相同。`times` 是記得過幾次，滿 30 天、再滿 120 天會重新列入要練的，排在最前面；還沒到期時再記一次不會改變日期。`remembered_terms` 用拼法當主鍵，不設外鍵，重新匯入不受影響；備份的 `rememberedTerms` 帶著它，舊備份沒有這一欄時保留現有的。
- 單字資料的 `related` 缺中文意思時（書上的同義字），讀取時用 `glosses` 補上。
- `last_import` 只有一列，記住單字檔上次匯入的時間；`GET /api/imports` 回傳這個時間與常用字的個數，匯入頁用來判斷要不要重新匯入。
- 構詞的 `translation` 是自己寫的中文意思，可以省略；沒有的話畫面只顯示英文。
- `GET /api/summary` 的 `learnedThroughPage` 是「這一頁以前的單字都學過」的最大頁碼，前端用它決定哪一篇延伸短文可以讀。
- `GET /api/words/{id}/families` 依單字的字首與字根，列出書裡同字首或同字根的單字，學過的在前。拼法變化以章節列的為準；拼法一樣但意思不同的不算同一個。字首只列它自己那一章的單字，避免一次列出上百個。`lookalikes` 最多列 5 個拼法只差一兩個字母的單字，不含同一個字的衍生形。
- `GET /api/learned` 回傳最近 7 個有學新單字的日子各學了哪些，以及忘過兩次以上、還沒記牢的單字（最多 20 個，次數多的在前）。
- `POST /api/reviews/tomorrow {wordIds}` 把還不熟的單字改到明天複習，記憶也照「忘了」重算，之後的間隔才會變短；不寫評分紀錄，已經到期的不動。
- `PUT /api/words/{id}/known/{reviewID}` 記下早就會的單字，等於看過加上一次「很熟」；用評分的 `DELETE` 復原。
- `GET /api/queue` 的 `spare` 是備用的新單字，按「早就會了」時前端直接拿來補，沒有網路也能補。
- `POST /api/extra-words {count}` 讓今天可以多學 1 到 30 個新單字，只對當天有效；還沒學新的之前重複呼叫不會再增加。
- `GET /api/reminder.ics?time=HH:MM` 回傳每天重複的行事曆事件，加上 `days=MO,TU` 時只在那幾天；時間不帶時區，以手機所在地為準。
- `GET /api/backup` 下載學習進度，`PUT /api/backup` 用備份取代全部進度。備份用章節與單字辨識，讀過的短文用標題辨識，不含內容與音檔；有單字還沒匯入或內容不正確時整份不還原。下載與還原都會記下日期；距離上次（沒有的話從第一天算起）滿 30 天時，`GET /api/summary` 的 `backupOverdue` 為 true。加上 `?automatic=true` 時不記日期，給裝置每週自動留一份用；那一份放在瀏覽器的 `device-backup` 快取，登入過期時保留，自己按「登出」才刪掉，學過的單字比原本那份少時不覆蓋。
- 除了 `GET /api/health` 與 `POST`、`DELETE /api/session`，所有 API 都要登入，音檔也是。登入期限 90 天，剩不到 60 天時打開網站會自動延長；`DELETE /api/sessions/others` 讓其他裝置全部登出。

## 設定、錯誤與日誌

設定只來自環境變數，啟動時驗證，錯了就不啟動。日誌是輸出到 stdout 的 JSON。

## 部署

`main` 更新時，`deploy-production.yml` 建置映像檔，用 Cloud Run job 執行 migration，再更新 Cloud Run 服務。新舊版本會短暫共用同一個資料庫，所以 migration 必須讓前一版程式仍能運作；要刪除欄位或資料表時分兩次上線。設定步驟見 [deploy.md](deploy.md)。

## 測試

單元測試放在程式碼旁。需要資料庫的測試連線到 `TEST_DATABASE_URL` 指定的真實 PostgreSQL；CI 沒有設定時必須失敗，不可默默略過。`frontend/e2e/` 用真的瀏覽器走一遍匯入、學習、播放、短文與斷網，CI 在 Chromium（Android 尺寸）與 WebKit（iPhone 尺寸）各跑一次，用 Playwright 官方映像檔執行，版本要和 `@playwright/test` 一致；測試會改資料，只能對空的資料庫執行。

## 本專案的架構規則

- repo 是公開的，任何書的內容都不可進 repo，測試資料要自己寫。
- 學習日從凌晨 4 點換日（`TIME_ZONE`，預設 `Asia/Taipei`），所有「今天」的計算都用 `study.studyDay`。

## 決策紀錄

| 日期 | 決策 | 考慮過的選項 | 理由 | 影響 |
|------|------|-------------|------|------|
| 2026-12-22 | repo 公開，書的內容只放資料庫 | 改成私人 repo | 擁有者的選擇 | 內容要另外備份 |
| 2026-12-22 | PostgreSQL | SQLite | 要能從手機每天使用，部署時硬碟不一定能長期保存檔案，資料庫獨立較安全 | 本機開發需要 Docker |
| 2026-12-22 | 用 FSRS | 自訂固定間隔、SM-2 | 有維護中的 Go 套件，依每個單字的記憶狀態調整 | 多一個依賴 |
| 2026-12-23 | 複習安排在還記得 85% 的時候 | 90% | 模擬每輪 40 個、常忘的人，學完從 613 天降到 288 天，一年後記得的單字也比較多 | 每次複習比較常忘 |
| 2026-12-22 | 一位使用者，用環境變數的密碼登入 | 帳號系統、第三方登入 | 只有擁有者使用 | 要給別人用時得改資料模型 |
| 2026-12-22 | Cloud Run（台灣）加 Neon（新加坡） | Render 免費版、Render 付費版 | 擁有者選定；幾乎免費，閒置後也能很快打開 | 要綁信用卡；閒置後第一次打開要等服務與資料庫啟動 |
| 2026-12-22 | 不設測試環境，`develop` 不部署 | 另外部署一套 staging | 只有一位使用者，多一套要多管一份資料庫與內容 | 上線前要在本機完整驗證 |
| 2026-12-22 | 音檔存進 PostgreSQL，取消 `AUDIO_DIR` | 本機目錄、物件儲存 | 全部約 262 MB，雲端主機不需要硬碟，也能從瀏覽器上傳 | 備份檔會變大；每次播放都要從資料庫讀取，靠瀏覽器快取減少流量 |
| 2026-12-22 | 音檔照原檔保存，只記錄每段的起訖秒數 | 切成單獨的檔案 | 不必產生上千個檔案，改錯也容易 | 播放時要由瀏覽器切出那一段 |
| 2026-12-22 | 壓縮檔在瀏覽器解開（`fflate`） | 伺服器解壓縮 | 沿用逐檔上傳與重試，不必為大檔調整伺服器的大小與時間限制 | 前端多一個小型依賴，選到壓縮檔才載入 |
| 2026-12-22 | 學習紀錄先存在瀏覽器（`localStorage`）再依序送出 | 每筆等伺服器回應才換下一個單字 | 斷網或伺服器剛啟動時不必等待；路由本來就能重送 | 載入今天的清單前要先送完未存的紀錄；伺服器以收到的那天計算 |
| 2026-12-23 | 播放前在瀏覽器解碼整個音檔，切出那一段再播 | 用 `<audio>` 跳到起始秒數 | 在 WebKit（iPhone 的瀏覽器核心）跳秒數不可靠，第一次播放會中斷或沒有聲音 | 第一次播放要先下載完整音檔（約 0.6 MB）；之後同一個音檔不必再下載 |
| 2026-12-23 | 延伸短文沿用書的匯入檔，內容不放進 repo | 隨程式一起發佈 | 文章依原書的選字與順序編寫，repo 是公開的 | 新增短文後要再上傳一次單字檔 |
| 2026-12-23 | 短文用瀏覽器內建的語音合成（Web Speech API） | 事先產生音檔、雲端語音服務 | 不用花錢，也不必產生和下載音檔 | 聲音因裝置而異，沒有英文語音的裝置會說明念不出來 |
| 2026-12-23 | 每天提醒用手機行事曆（`.ics`） | 網頁推播、寄信 | 推播要另外管理金鑰與定時工作，寄信要付費或另外的帳號；行事曆不必等伺服器醒來 | 網站不知道有沒有加入，改時間要到行事曆改 |
| 2026-12-23 | 自己寫 service worker（`frontend/public/service-worker.js`），只存網頁外殼，不存 API 內容 | `vite-plugin-pwa` | 需求只有斷網時能打開，幾十行就夠，不必多一個依賴 | 打開網頁先問伺服器，超過 4 秒才用存起來的版本；伺服器有新版時自動換掉 |
| 2026-12-23 | 斷網用的內容由網頁程式存進 Cache Storage，每天整份更新一次 | 由 service worker 攔截 API；只存最近看過的 | 不必先打開過就能用，登出時一次清掉；登入狀態與錯誤處理留在同一處 | 每天多下載約 580 KB；學習狀態最多晚一天 |
| 2026-12-23 | 書裡的說明文章放原書頁面的圖片，加上自己寫的重點 | 逐字打成文字 | 文字辨識的錯字太多，圖片保證完整，重點可以用大字讀 | 圖片約 5.5 MB；內文不能搜尋，斷網時看不到 |
