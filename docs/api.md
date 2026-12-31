# API

所有路由與它們的規則。欄位名稱與格式以程式碼為準，路由登記在 `backend/internal/httpapi/router.go`。

## 共同規則

- 路由以 `/api` 開頭，資源用複數名詞（只有一份的用單數，例如 `session`、`queue`），JSON 欄位用 camelCase。
- 除了 `GET /api/health` 與 `POST`、`DELETE /api/session`，都要登入，音檔也是。
- 錯誤一律用 RFC 9457 Problem Details（`application/problem+json`），`detail` 是可以直接顯示的繁體中文。
- 記錄學習的 `PUT` 與 `DELETE`（評分、小考成績、練習、記住、收字、配對、讀完）是冪等的（idempotent，重送的結果相同），斷網後可以放心重送。評分、練習、小考與留下的句子由前端產生編號。
- 隔天以後才補送時，標頭 `Study-Day`（`YYYY-MM-DD`）寫出是哪一天做的，看過單字、評分、練習、小考與讀完記在那一天（記住、收字和留下的句子記收到的時間）；沒有這個標頭、日期在未來或超過 30 天前時，記在收到的那天。同一個單字之後在別台裝置複習過時，仍記在做的那一天，但不改變現在的記憶狀態和下次複習的日子。

## 登入

| 路由 | 用途與規則 |
|------|-----------|
| `GET /api/health` | 檢查服務有沒有回應 |
| `POST`、`GET`、`DELETE /api/session` | 登入、確認、登出。連續試 5 次密碼後，每 12 秒才能再試一次，超過時回 429；依來源位址分開算（取 `X-Forwarded-For` 最後一個，IPv6 取前 64 位元），別人一直試不會擋到擁有者。登出時用 `Clear-Site-Data` 請瀏覽器清掉快取的音檔與頁面圖片。期限 90 天，剩不到 60 天時打開網站會自動延長 |
| `DELETE /api/sessions/others` | 讓其他裝置全部登出 |

## 每日學習

| 路由 | 用途與規則 |
|------|-----------|
| `GET /api/summary` | 「今天」需要的個數、連續天數與進度，欄位見[下面](#summary-的欄位) |
| `GET /api/queue` | 這一輪的單字，依序是複習（當天每做完 10 個，接 3 個新單字）、其餘的新單字、今天看過待回想的。`next`：評「想起來了」或「很熟」時幾天後再複習，和實際排程用同一個函式。`spare`：備用的新單字，按「早就會了」時前端直接補上，沒有網路也能補。`daysForgotten`：隔天以後複習時，有幾天沒想起來。`confirmsKnown`：說過早就會、現在第一次確認。`seen`：看過、還沒回想，`earlier` 是之前看的，`today` 是今天看的 |
| `GET /api/queue/tomorrow` | 用同一個函式算出明天的清單（`date` 是那一天），讓瀏覽器先存起來；隔天連得上時仍以 `GET /api/queue` 為準 |
| `PUT /api/words/{id}/card` | 標記看過新單字 |
| `PUT /api/words/{id}/reviews/{reviewID}` | 評分：`forgot`、`recalled`、`easy`。同一天第三次評「忘了」時，到期日改成明天；`missedToday` 是今天已經忘了幾次，讓畫面先算出同樣的結果 |
| `DELETE /api/words/{id}/reviews/{reviewID}` | 復原評分，用的是評分時一併存下的評分前狀態。只能復原那個單字最後一次的評分 |
| `GET /api/unlearned-words` | 還沒學的單字，常見字在前、少見字在最後，同一級照書的順序；同一個字只列一次 |
| `PUT /api/words/{id}/known/{reviewID}` | 記下早就會的單字，等於看過加上一次「很熟」；用上面的 `DELETE` 復原 |
| `PUT`、`DELETE /api/words/{id}/postponement` | 把還沒學的單字放到最後再學，或放回原來的順序。仍算在整本書裡，但 `learnedThroughPage` 不等它，免得短文一直打不開。放到最後的單字帶 `postponed` |
| `GET /api/postponed-words` | 放到最後、還沒學的單字，照書的順序 |
| `POST /api/reviews/tomorrow` | 把 `wordIds` 裡還不熟的單字改到明天複習，記憶也照「忘了」重算，之後的間隔才會變短；不寫評分紀錄，已經到期的不動 |
| `POST /api/extra-words` | 讓今天可以多學 1 到 30 個（`count`）新單字，只對當天有效；還沒學新的之前重複呼叫不會再增加 |
| `DELETE /api/extra-words` | 取消今天多加、還沒學的新單字；已經學的不受影響 |
| `PUT /api/settings` | 一次改一項：`newPerDay`（0 到 50）、`reviewsPerRound`（10 到 100，預設 40）、`targetDate`（考試或目標日期，空字串是清除）、`daysPerWeek`（打算一週來幾天，1 到 7，0 是清除）。前兩項在當天的份做完以前立刻生效；做完以後改的隔天才生效，今天仍算做完，再做一輪也照原本的個數，這時 `GET /api/summary` 的 `changesTomorrow` 是 `true`，`newPerDay`、`reviewsPerRound`、`newGoal` 是新的個數。後兩項只用來推算，不影響每天排的份 |
| `GET /api/finish-options` | 推算改用其他個數時還要幾天學完。`daysPerWeek` 是一週來幾天（大於 0，最多 7，可以有小數，預設 7）；`recent` 照最近來的天數和做的份量，算法同 `summary` 的 `daysToFinishAtPace`。`reviewsPerRound` 的選項有 `daysToCatchUp`：每天都做完時幾天後不再積著。帶 `target`（今天以後的日期）時，每個選項多 `learnedByTarget`：那天以前大約學過幾個；只調一個都來不及時，另有 `both`（`newPerDay`、`reviewsPerRound`、`days`）：兩個都調時來得及的最小組合，都來不及時是最大的組合。要算九次以上，所以展開時才讀取，不放進 `summary` |
| `GET /api/reminder.ics` | 每天重複的行事曆事件。`time=HH:MM`；加上 `days=MO,TU` 時只在那幾天。時間不帶時區，以手機所在地為準 |

### summary 的欄位

只列看名稱猜不到規則的。

| 欄位 | 規則 |
|------|------|
| `learnedThroughPage` | 「這一頁以前的單字都學過」的最大頁碼，前端用它決定哪一篇延伸短文可以讀 |
| `newPages`、`pagesToday` | 這一輪新單字在書的第幾頁；今天看過的新單字在第幾頁（不含早就會的） |
| `carriedOverToday` | 之前看過、到今天還沒回想或今天才回想的新單字，佔今天的名額；改按「早就會了」的不算 |
| `knownCount` | 學過的裡面，自己說早就會、之後也沒忘過的有幾個 |
| `repeatsLeft` | 還沒學的裡面，有幾個在別頁學過或會再出現一次 |
| `expectsKnown` | 估計學完日期時，把後面也會有早就會的字算進去了（比例達 5% 以上才標） |
| `finished` | 整本書學完後才有：學完那天、到那天為止來學了幾天、推算第 61 到 90 天平均每天複習幾個 |
| `recalledAgain` | 今天問到、上次複習時忘記的單字：`asked` 幾個，其中第一次作答就想起來的 `recalled` 幾個 |
| `firstWeek` | 開始滿 7 天後才有：第一週學了 `learned` 個，隔天以後再問過的 `reviewed` 幾個，最近一次第一次作答就想起來的 `remembered` 幾個（再問過不到 10 個時不給）。`GET /api/learned` 也有 |
| `recoveredToday`、`stillOutToday` | 今天忘過、後來才想起來的個數；今天到最後都沒想起來的個數 |
| `daysSavedByReviews` | 每輪複習多 10 個時大約早幾天學完：設了一週來幾天就照那個天數，否則照最近步調；沒有被複習拖慢、加 10 個會超過 50 個或要三年以上時是 0 |
| `backupOverdue` | 距離上次下載備份（沒有的話從第一天算起）滿 30 天 |

### 重複出現的單字

書裡重複出現的單字（同樣的 `headword`，不分大小寫）共用一份記憶狀態：

- 評分或復原其中一個時，已學過的同字卡片一起更新；同一天到期只問其中一個，優先問較久沒問的那一頁。
- 今天忘了幾次、有幾天忘記過、「常忘記的」和早就會的，都是同一個字的每一頁合起來算。
- 還沒學的單字如果在別頁學過，`GET /api/queue` 給 `mode: "review"` 與 `learnedOnPage`；第一次評分時才建立卡片，並從先前的記憶狀態往下算。它仍算在每天的新單字個數裡，今天有幾個寫在 `repeatedToday`。`metBeforeToday` 是今天評過分的新單字裡，不是今天才第一次看到的有幾個（在別頁學過的，加上之前看過、今天才回想的），和 `learnedToday` 相加就是今天的新單字。今天才學、忘過的單字另外排在這一輪的複習最後，不佔複習的個數。同一天先前那一頁也該複習時，只問新的這一頁，一次評分兩頁都更新。

## 回顧與練習

| 路由 | 用途與規則 |
|------|-----------|
| `GET /api/learned` | 學過的單字與複習成效，欄位見[下面](#learned-的欄位) |
| `GET /api/history` | 每個有學習的日子，各學了幾個新單字、挑出幾個早就會的、複習了幾個以前學過的、練習幾題、讀完幾篇短文。前三項由 `cards` 與 `reviews` 算出，後兩項來自 `activities` |
| `PUT`、`DELETE /api/practice-answers/{id}` | 記下或收回練習的一題 |
| `PUT /api/use-answers/{id}` | 記下用法題（選介系詞、選搭配、選詞性、意思相近的、聽句子）第一次作答的結果：`wordId`、`clue`、`isRight`，也算一題練習；收回用 `DELETE /api/practice-answers/{id}` |
| `PUT /api/reading-answers/{id}` | 記下閱讀測驗（`kind` 是 `reading-question`）與段落填空（`passage-gap`）的作答：`readingId`、`kind`、`place`（第幾題，從 1 開始）、`isRight`；用聽的另加 `isByEar`，成績在 `/api/use-answers` 歸到 `heard-question`。也算一題練習。成績只算第一次；第一次錯的，之後的日子重做時另外記下對不對。收回最後一次重做時，回到前一次重做的結果。收回用 `DELETE /api/practice-answers/{id}` |
| `GET /api/use-answers` | `missed` 是答錯後還沒在之後的日子答對的題目（最多 60 個），`results` 是每種最近 60 題第一次有沒有答對，舊的在前，包含閱讀測驗與段落填空 |
| `GET /api/exam-results` | 最近 10 次小考的日期、交卷時間（`submittedAt`，UTC）、答對題數與總題數，新的在前 |
| `PUT /api/exam-results/{id}` | 記下一次小考（`correct`、`total`，總題數 1 到 100）。第一次記下時，也在 `activities` 依題數加入練習紀錄 |
| `GET /api/related-terms` | 書裡各種字的個數（`size`，不重複計算）、已經記得和還沒記得的衍生字與同義字個數，以及接下來要練的最多 20 個（`terms`）與所屬的單字；沒有中文意思的不列入 |
| `PUT`、`DELETE /api/related-terms/{term}` | 記住或取消。標頭 `Answer-Id` 是這次作答的編號；復原時用 `DELETE` 加上 `Undo-Answer`（同一個編號），回到作答前記得的日期和次數。下面三種 `remembered` 也一樣 |
| `GET /api/beyond-words` | 書裡沒有、但用到的字首字根都已經學過的字，一次最多 10 個：先給該再問的，再依字首字根在書裡的順序；全書學過一半以後，太簡單的（`isPlain`）排到最後。附拆解、一句話、中文和三個錯的意思 |
| `GET /api/split-words` | 書裡沒有的字怎麼拆：常用字（`study/common_words.json`）加上「猜書外的字」的字，各附拆解和一句說明 |
| `PUT`、`DELETE /api/beyond-words/{term}/remembered` | 記住或取消一個猜對的字 |
| `PUT`、`DELETE /api/affixes/{term}/remembered` | 記住或取消一個字首字根 |
| `GET /api/kept-sentences` | 留下來的句子，最近留的在前。`source` 是出自哪個單字或哪篇短文的篇名 |
| `PUT`、`DELETE /api/kept-sentences/{id}` | 留下一句（同一句只留一次）或不留了。`keptAt` 可以省略，復原時用來放回原來的位置 |
| `GET /api/saved-words` | 讀文章時自己收的字 |
| `PUT`、`DELETE /api/saved-words/{term}` | 收起來或不收 |
| `PUT`、`DELETE /api/saved-words/{term}/remembered` | 記住或取消一個自己收的字 |

間隔與選項：

- 衍生字、同義字、字首字根和自己收的字用同一套間隔：記得後滿 30 天、再滿 120 天各問一次，排在最前面；`times` 是記得過幾次，還沒到期時再記一次不會改變日期。`isWaiting` 是學過、還沒記得或該再問一次的。
- 衍生字與同義字的 `choices` 是每題另外三個錯的選項：詞性相同、和正確答案及同一個單字的其他字沒有共用的中文字，優先用學過的，最多兩個挑開頭或結尾拼法相近的，同一輪裡盡量不重複，每天換一次；湊不滿三個就不給。`nextChoices` 是答錯後再問時換用的另外三個。

### learned 的欄位

只列看名稱猜不到規則的。

| 欄位 | 規則 |
|------|------|
| `days` | 最近 7 個有學新單字的日子各學了哪些 |
| `oftenForgotten` | 在兩天以上忘過、還沒記牢的，最多 20 個，天數多的在前 |
| `recall`、`recallBefore` | 最近 30 天的複習記得幾個，和再往前 30 天的。只算隔天以後的複習，每個單字每天看第一次的評分 |
| `longRecall` | 最近一次複習隔了 30 天以上還想起來的有幾個、隔最久的是哪一個（`longest`、`longestDays`），不含早就會的 |
| `upcoming` | 接下來 7 天每天要複習的個數，還沒做完的算在明天；每天最多一輪（`reviewsPerRound`），多的順延 |
| `forgottenLately`、`sectionsLately` | 最近 7 天；前者最多 200 個，剛忘的在前，第一次回想就按忘了的也算，和完成畫面的 `recoveredToday` 加 `stillOutToday` 對得上 |
| `lookalikes` | 複習過、容易搞混的，先列自己配的，再自動找最多 10 對 |
| `nearSynonyms` | 同一組至少學過兩個的單字，最近複習過的組在前，最多 10 組 |
| `wordForms`、`patterns`、`collocations` | 複習過、有那種題目的單字，最近複習的在前，各最多 20 個 |
| `firmWords` | 已經記牢、有搭配的單字，每天隨機換 10 個 |

## 單字與查閱

| 路由 | 用途與規則 |
|------|-----------|
| `GET /api/sections`、`GET /api/sections/{id}` | 全書目錄與一個章節的單字。目錄的 `laterCount` 是還沒學、放到最後的個數，沒有時省略 |
| `GET /api/words?q=` | 找單字、衍生字和同義字（比對每個字的開頭）、中文意思與自己的記法，兩個字以上的詞組也找例句與常用搭配。英文不分大小寫，最多 100 個，完全相同的在最前面；中文先列意思完全相同的，再列部分相同的，最後是衍生字與同義字。打頁碼（`62`、`第62頁`、`p.62`）或音檔編號（`MP3 059`、`059`）時，照書的順序列出那一頁或那一段。每筆帶 `part`，別頁學過的帶 `learnedElsewhere`。都找不到時：英文給拼法最接近的最多 5 個（`similar` 為 true），4 到 6 個字母容許錯 1 處，7 個以上 2 處；中文給意思最接近的最多 5 個，至少兩個字相同，而且佔打的字一半以上。`passages` 是延伸短文裡提到這個中文的句子（自己貼的文章找英文），至少要打兩個字，一篇一句，中英文句數對得起來才附英文；沒有網路時沒有這一項 |
| `GET /api/words/{id}/families` | 書裡同字首或同字根的單字，學過的在前。拼法變化以章節列的為準；拼法一樣但意思不同的不算同一個。字首只列它自己那一章的單字，避免一次列出上百個。`lookalikes` 最多 5 個拼法只差一兩個字母的單字，不含同一個字的衍生形；`paired` 是自己配成一對的，不再列進 `lookalikes` |
| `PUT /api/words/{id}/note` | 存自己的記法（500 個字以內，空白就是刪除）。有記法的單字不能因為重新匯入而消失 |
| `PUT`、`DELETE /api/words/{id}/pairs/{otherID}` | 把兩個會搞混的單字配成一對或拿掉 |
| `GET /api/affixes` | 附錄的字首字根，依書的順序；`sectionId` 指向書裡第一個同名的章節 |
| `GET /api/guides`、`GET /api/guides/{id}` | 書裡的說明，以及一篇的重點與每一頁的尺寸 |
| `GET /api/guides/{id}/pages/{number}` | 原書頁面的 JPEG，瀏覽器留一天 |
| `GET /api/glosses` | 常用字的簡單意思，缺的用書裡單字和衍生字的意思補上，變化形由前端對回原形。瀏覽器留一小時，之後先用舊的再更新，斷網也能用；從這台裝置匯入後立刻換新 |

單字資料裡這幾個欄位在讀取時才算出來，不另外存。`story`、`newSentence`、`pattern`、`collocation`、`wordForm` 和 `nearSynonym` 沒有時是 null，`ownSentences` 是空陣列，其他省略；舊的離線資料可能沒有 `pattern` 和 `wordForm`：

- `storyIds`：所有用到它的延伸短文。
- `story`：延伸短文裡第一個用到它的句子，優先選這個單字學完就能讀的那一篇。`GET /api/queue` 裡，有兩篇以上讀得懂（頁數不超過已學完的頁數）時，依之前複習過幾天輪流給，同一天不會換；讀過的連載裡也有這個單字時，和其他短文輪流（`isEpisode`）。不到 10 個字時連同前一句（沒有就後一句）一起給，合計不超過 30 個字。
- `ownSentences`：自己貼的文章裡用到它的句子，最多兩篇各一句。
- `newSentence`：練習用的新句子。
- `pattern`：單字常接的介系詞，有 `phrase`、`meaning`、`text`、`translation`、`focus`（正確的介系詞）、`wrong`（三個錯的）與可以省略的 `again`（答錯再問時換的第二句，答案相同）與 `tip`（為什麼不能用別的字）。
- `collocation`：單字常和哪個字一起用，格式和 `pattern` 相同，`focus` 是搭配的字。
- `wordForm`：同一個字的詞性變化題，有 `text`、`translation`、`focus`（答案）、`forms`（四個拼法，各有 `term`、`partOfSpeech`、`meaning`）、`reason`（為什麼用這個詞性）與可以省略的 `again`（欄位和第一句相同，選項共用 `forms`）。
- `nearSynonym`：和意思相近的單字差在哪，有 `difference`、`text`、`translation`、`focus`、可以省略的 `again` 與 `others`（同組其他字的 `headword`、`meaning`、`difference`）；`text` 是空的代表這一組不出題。
- `origin`：拆解的意思怎麼變成單字的意思，一句話。
- `usageNote`：語氣和場合的提醒，例如很正式、會冒犯人，一句話。
- `mixUps`：拼法很像的單字怎麼分，每筆有 `tip` 與 `others`（`headword`、`meaning`）。同組其他字都還沒複習過時不附。
- `related` 缺中文意思時（書上的同義字），用 `glosses` 補上。
- 構詞的 `translation` 是自己寫的中文意思，可以省略；沒有的話畫面只顯示英文。

## 短文與自己的文章

| 路由 | 用途與規則 |
|------|-----------|
| `GET /api/readings` | 書裡的短文、延伸短文（`extra` 為 true）與自己貼的文章，欄位見[下面](#短文清單的欄位) |
| `GET /api/readings/{id}` | 全文、逐段翻譯、可以查的單字與閱讀測驗題（`questions`）與段落填空（`gaps`），沒有時都是空陣列。自己貼的文章在讀取時才比對書裡有的單字，不存起來，網址裡的字不比對；另外有 `slips`：接錯介系詞的地方（第幾段、第幾到第幾個字元、該接什麼，空字串代表直接接名詞） |
| `GET /api/paragraphs?form=` | 用到某個字的段落，最多 4 篇各一段。`form` 可以重複，1 到 20 個小寫英文字形；還沒讀的連載不列 |
| `GET /api/readings/{id}/words` | 文章裡標出的單字。同一個字在書裡出現多次時，取這篇用到的頁碼以前最後一次，自己貼的文章取第一次。`forgottenLately` 是最近 14 天忘過 |
| `PUT /api/readings/{id}/finished` | 記錄讀完。可以附 `seconds`（讀了幾秒），前端覺得不像真的在讀就不送。第一次讀完時也在 `activities` 加一筆，刪掉文章後仍保留 |
| `DELETE /api/readings/{id}/finished` | 按錯時改回還沒讀完，並拿掉那一天在 `activities` 的一筆；本來就沒讀完時不變 |
| `PUT`、`DELETE /api/readings/{id}/liked` | 放進或拿出喜歡的短文 |
| `POST /api/readings` | 存一篇自己貼的文章。標題空白時取第一行英文（最多 40 個字元），重複就加編號；自己寫的標題重複時回 409。標題最多 200 個字，內文最多 50,000 個字元 |
| `PUT /api/readings/{id}` | 修改自己貼的文章，檢查和新增時一樣，但標題重複時回 409 |
| `DELETE /api/readings/{id}` | 只能刪自己貼的 |

### 短文清單的欄位

只列看名稱猜不到規則的。

| 欄位 | 規則 |
|------|------|
| `page` | 用到的單字最後在第幾頁 |
| `wordsLeft` | 到 `page` 那一頁為止，全書還有幾個單字沒學過，不含放到最後的（只有延伸短文） |
| `questionCount`、`gapCount` | 閱讀測驗有幾題、段落填空有幾格 |
| `questionsRight`、`gapsRight` | 第一次做對幾題、幾格，還沒做是 null |
| `questionsMissed`、`gapsMissed` | 第一次錯、之後的日子還沒做對的個數 |
| `missedOn` | 最後錯的那天，沒有是 null |
| `forgottenCount` | 還沒讀的延伸短文裡，有幾個最近 14 天忘過的單字 |
| `wordCount`、`opening` | 英文幾個字；延伸短文中文的第一句（連載、信件與公告沒有） |
| `finishedAt`、`readSeconds` | 讀完的時間；讀了幾秒，不知道是 null |
| `liked` | 放進喜歡的短文 |

## 匯入、備份與離線

| 路由 | 用途與規則 |
|------|-----------|
| `POST /api/imports` | 匯入一個單字檔，上限 10 MB |
| `POST /api/imports/finished` | 選的單字檔全部傳完後呼叫一次，記下匯入完成的時間 |
| `GET /api/imports` | 上次匯入完成的時間、常用字的個數，以及 `unfinished`：有檔案傳上來之後還沒收到完成，代表傳到一半就停了 |
| `GET /api/audio` | 已有的音檔與雜湊，用來略過沒變動的上傳 |
| `GET`、`PUT /api/audio/{track}` | 讀取或儲存一個音檔，只收 MP3，上限 8 MB。瀏覽器留 7 天，之後用 `ETag` 確認有沒有變 |
| `GET`、`PUT /api/backup` | 下載學習進度，或用備份取代全部進度，上限 30 MB |
| `GET /api/offline-copy` | 一次給全部單字（含學習狀態）與短文（含每篇用到的單字編號、閱讀測驗題與段落填空），約 1.8 MB（壓縮後，2026-12-28 用全書內容、學過約 540 個單字量過）。`content` 是內容的雜湊；帶 `?content=` 而且內容沒變時只回傳 `progress`（每個單字的狀態、下次複習、容易搞混的字，每篇短文的進度），約 13 KB。寫記法、改自己貼的文章、把單字放到最後或重新匯入後內容就變了，會再給整份 |

### 匯入檔

一個 JSON 檔可以有下面任何幾項，先後沒有關係。

| 欄位 | 內容 | 重新匯入時 |
|------|------|-----------|
| `sections` | 章節與單字 | 只影響檔案裡的章節，學習進度保留。少了已經看過、有記法或配成一對的單字時，整份不匯入 |
| `readings` | 書裡的短文與延伸短文，可以附 `questions` 與 `gaps`；段落可以附 `senses`（小寫的字對這一段用的意思），單字的例句和新句子也可以；例句還可以附 `underlines`（書上畫底線的地方，從第幾個字元到第幾個） | 同標題取代內容與題目（沒附題目就清空，題目改了或拿掉的，作答一起刪掉），保留讀過的紀錄；不會蓋掉自己貼的同名文章 |
| `guides` | 書裡的說明，圖片是 base64 的 JPEG | 同標題取代全部頁面 |
| `affixes` | 附錄的字首字根表 | 整份取代 |
| `sentences` | 練習用的新句子，每個單字最多一句 | 整份取代 |
| `patterns` | 單字常接的介系詞，每個單字最多一個。`focus` 要出現在 `phrase` 和 `text` 裡，`wrong` 剛好 3 個，彼此和答案都不同；有 `again` 時答案要和第一句相同 | 整份取代 |
| `collocations` | 單字常和哪個字一起用，格式與規則和 `patterns` 相同；可以附 `tip` 說明為什麼不能用別的字（`patterns` 也可以） | 整份取代 |
| `wordForms` | 同一個字的詞性變化，每個單字最多一題。`forms` 剛好 4 個、拼法都不同，`focus` 要是其中一個，`reason` 必填；有 `again` 時規則相同 | 整份取代 |
| `nearSynonyms` | 意思相近的單字，每組 `words` 有 2 到 4 個，每個有 `headword`、`difference`、`text`、`translation` 與 `focus`（只有一個，就是單字本身），可以再有 `again`（答錯再問時換的第二句，欄位和第一句相同）。句子裡常常換哪個都對的一組，整組只寫 `headword` 和 `difference`，不出題。一個單字最多在一組裡 | 整份取代 |
| `origins` | 拆解的意思怎麼變成單字的意思，每筆有 `headword` 與 `text`，每個單字最多一句 | 整份取代 |
| `usageNotes` | 語氣和場合的提醒，格式與規則同 `origins` | 整份取代 |
| `mixUps` | 拼法很像的單字怎麼分，每筆有 `headwords`（2 到 4 個）與 `tip`。同一個單字可以在好幾筆裡 | 整份取代 |
| `glosses` | 常用字的簡單意思，字一律小寫 | 整份取代 |
| `frequencies` | 單字的常見程度，`level` 是 `common` 或 `rare`，其他不列 | 整份取代 |

`questions` 每題有 `question`、`answer`、`distractors`（剛好 3 個，彼此和答案都不同）、`paragraph`（從 1 開始的段落編號，要在這篇裡）與 `explanation`（中文解釋），都必填。

`gaps` 是段落填空，每格有 `paragraph`、`answer`、`distractors` 與 `explanation`，規則和 `questions` 相同。`answer` 要在那一段裡剛好出現一次（整個字，不算字的一部分），各格依文章順序排列、不重疊。

### 備份檔

- 用章節與單字辨識單字，用標題辨識讀過的短文。包含設定、評分紀錄、自己的文章、記法、配對、記得的衍生字與字首字根、練習紀錄、用法題與閱讀題的作答、小考成績、自己收的字、留下來的句子、喜歡的短文和放到最後的單字；不含書的內容與音檔。
- 有單字還沒匯入或內容不正確時，整份不還原。有短文還沒匯入時照樣還原其他的，回應的 `missingReadings` 是少了幾篇，匯入後再還原一次就補上。
- 舊備份沒有 `articles`、`notes`、`pairs`、`rememberedTerms`、`activities`、`savedWords`、`keptSentences`、`postponedWords`、`examResults`、`useAnswers`、`readingAnswers` 或 `likedReadings` 時，保留現有的；沒有考試日期（`targetOn`）或一週來幾天（`daysPerWeek`）時也一樣；沒有 `reviewsPerRound` 時還原成 40。
- 下載與還原都會記下日期。加上 `?automatic=true` 時不記，給裝置每週自動留一份用。
