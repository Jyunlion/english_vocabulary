# 模擬使用者回饋

由 AI 扮演使用者，用瀏覽器實際操作網站後提出，不是真人回饋。

## 使用者角色

### 通勤學單字的上班族
- 目標：把買來的字首字根單字書真的學完
- 熟悉程度：一般
- 使用情境：早上站在捷運上，單手用 Android 手機 10 到 15 分鐘，常被打斷，不一定能開聲音
- 最在意：不用自己決定學什麼、不會白做、中斷幾天後不會想放棄

### 第一次使用、不熟電腦的人
- 目標：退休前把買來的單字書學完
- 熟悉程度：低，平常只用手機看訊息和新聞，怕按錯
- 使用情境：每天晚上在客廳用 iPhone 學 15 分鐘，開聲音跟著念，曾連續三週沒開
- 最在意：字夠大、看得懂下一步、按錯救得回來

## 2026-12-23 第 18 輪：第一次使用、不熟電腦的人
- 角色：五十歲出頭的行政人員，二十年沒碰英文，手機字體放大到 130%，怕按錯
- 測試版本：PR 100 的內容，390×780 觸控畫面，從沒學過任何單字開始，走了 4 天，學了 30 個
- 嘗試的目標：看懂第一天要做什麼、按錯救回來、找昨天的單字、讀短文查字、改每天個數、設提醒；提醒只看到下載檔案，其他都完成
- 限制：沒有真的手機，不知道提醒會不會響；沒聽發音；「使用者說」是整理後的大意
- 使用者說會繼續用，先每天 5 個；最可能在第二、三週難字變多，或提醒沒設成功時放棄

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 卡住 | 短文 | 「harbor 按了沒反應，全書也找不到」 | 嚴重 | 採納 | [PR 101](https://github.com/Jyunlion/english_vocabulary/pull/101) |
| 2 | 困惑 | 第一個新單字 | 「整頁在講字首字根，看不到要學的字」 | 嚴重 | 採納 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 3 | 困惑 | 每天提醒 | 「檔案在哪？可能要叫小孩來」 | 嚴重 | 採納，寫清楚步驟 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 4 | 困惑 | 今天 | 「3 分鐘還是 10 分鐘，到底多久」 | 輕微 | 採納 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 5 | 困惑 | 放到主畫面 | 「不用再提醒，我以為會關掉每天提醒」 | 輕微 | 採納 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 6 | 困惑 | 練常忘記的 | 「按 × 跑到學過的單字，不是原來那頁」 | 輕微 | 採納 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 7 | 困惑 | 隔天第一題 | 「還沒按就有復原，按了跑出昨天那題」 | 嚴重 | 不是問題 |  |
| 8 | 困惑 | 單字順序 | 「一開始就是日常用不到的難字」 | 嚴重 | 不採納 |  |
| 9 | 困惑 | 登出、匯入、早就會了、音標 | 「怕按到登出；.json 看不懂」 | 輕微 | 不採納 |  |
| 10 | 喜歡 | 一個大按鈕、按錯能復原、忘了今天再來、打中文也找得到字 | 「忘了也不丟臉」 |  | 保留 |  |

### 討論
- #7：測試只把資料庫往前推一天，手機的日期沒變；真的換日時，前一天的步驟會清掉。
- #8：順序照書，目標是學完整本；真的會的可以按「早就會了」，難的附句子和短文。
- #9：密碼可以由手機記住；匯入平常用不到，放在最下面。

## 2026-12-23 第 17 輪：忘得快、每天只有 5 分鐘的人
- 角色：二十九歲的門市店員，通勤時用手機，背單字 App 因為「欠太多複習」放棄過兩次
- 測試版本：PR 98 的內容，390×780 觸控畫面，已學三百多個單字，走了 9 天，其中 7 天有學，忘記率三到四成
- 嘗試的目標：調成 5 分鐘、常做到一半就關、空兩天再回來、練不熟的再找回來、試設定；都做得到，但明天複習的約定沒有兌現
- 限制：操作比真人快；聽不到聲音；記得或忘記是模擬決定的；「使用者說」是整理後的大意
- 使用者說會繼續用，比前兩個 App 好；最可能在第三、四週放棄，因為每天做完，累積的數字卻不變

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 練習完成 | 「說最晚明天會複習，3 個只來 1 個」 | 嚴重 | 採納 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 2 | 卡住 | 今天 | 「按了明天複習，名單就不見了」 | 嚴重 | 採納 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 3 | 困惑 | 今天 | 「做完三天，累積還是一百多個，像欠債」 | 嚴重 | 採納 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99)、[PR 100](https://github.com/Jyunlion/english_vocabulary/pull/100) |
| 4 | 困惑 | 今天 | 「第 1 天看過的新字，第 3 天才輪到回想」 | 輕微 | 採納 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 5 | 困惑 | 比較個數 | 「選 5 個到 20 個都一樣，那選它幹嘛」 | 輕微 | 採納，加說明 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 6 | 想要 | 今天 | 「再學 5 個不見了，沒說為什麼」 | 輕微 | 採納 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 7 | 困惑 | 學完日期 | 「兩個日期都好遠，不知道看哪個」 | 輕微 | 不採納 |  |
| 8 | 困惑 | 作答 | 「連忘三個，都停在還剩 26 步」 | 輕微 | 不採納 |  |
| 9 | 喜歡 | 空兩天再回來、新單字變少有說原因、隨時可以離開、附一句英文 | 「沒罵我也沒歸零羞辱我」 |  | 保留 |  |

### 討論
- #7：一個是照自己的步調，一個是每天都做完；差距就是多來幾天的好處。改成同時讓人看到最近 7 天的成果。
- #8：忘了的今天還會再來，步數不變才是真的還剩幾步。

## 2026-12-23 第 16 輪：主要靠短文學的人
- 角色：四十二歲的編輯，喜歡閱讀、討厭死背單字卡，已學 319 個單字，睡前用手機約 15 分鐘
- 測試版本：develop，PR 95，390×780 觸控畫面，走了 5 天，讀了 10 篇短文、貼了一篇自己寫的文章
- 嘗試的目標：每晚讀一篇並練習、多讀幾篇、找用到某個單字的短文、讀自己的文章、接著上次讀到的地方；多數完成，找短文勉強完成
- 限制：第 2 天測試用的機器重開，中斷後接著測；操作比真人快；沒聽聲音；記得或忘記是模擬決定的；「使用者說」是整理後的大意
- 使用者說會繼續每天用，而且主要是為了短文；若一直推很前面的短文，可能慢慢只剩勉強做複習

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 想要 | 推薦的短文 | 「剛學完的字有一篇全用到，首頁卻推很前面的」 | 嚴重 | 採納 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 2 | 錯誤 | 自己的文章 | 「found 是找到，卻教我創立，還拿來考」 | 嚴重 | 採納 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 3 | 想要 | 讀完短文 | 「想連讀兩篇要先繞回首頁」 | 輕微 | 採納 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 4 | 想要 | 搜尋 | 「打篇名說書裡找不到」 | 輕微 | 採納 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 5 | 想要 | 短文清單 | 「讀到一半的看不出來」 | 輕微 | 採納 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 6 | 想要 | 每日複習 | 「只有孤零零的單字，最像背單字卡」 | 輕微 | 採納，做成選項 | [PR 97](https://github.com/Jyunlion/english_vocabulary/pull/97) |
| 7 | 困惑 | 練習做完 | 「沒按明天複習就離開，名單不見了」 | 輕微 | 採納 | #157 |
| 8 | 想要 | 單字說明 | 「自己文章裡的句子沒有回到單字卡」 | 輕微 | 採納 | #156 |
| 9 | 困惑 | 三篇短文 | 「翻譯留英文、結尾硬湊單字」 | 輕微 | 採納，已改寫並重包單字檔 | 不開 PR |
| 10 | 困惑 | 看例句，想單字 | 「考的不是剛讀的故事」 | 輕微 | 不採納 |  |
| 11 | 困惑 | 短文裡的單字太多 | 「一篇二十到三十個，像在串單字」 | 輕微 | 不採納 |  |
| 12 | 喜歡 | 點字看正在讀的句子、沒讀過的句子練習、逐段翻譯、接著上次讀到的地方 | 「學完字當晚就在故事裡遇到，比單字卡更有印象」 |  | 保留 |  |

### 討論
- #10：剛讀過的句子容易靠印象答對，換句子才知道有沒有學會；看答案時仍會列出短文原句。
- #11：每個單字都要至少在一篇短文出現，篇數才不會多到讀不完。

## 2026-12-23 第 15 輪：本來就會三成單字的人
- 角色：三十五歲的專案經理，多益約 750，通勤和午休各學 10 分鐘；討厭把時間花在早就會的字，也怕自己以為會其實不會
- 測試版本：develop，PR 92，390×780 觸控畫面，全新進度走了 19 天，其中一天沒來
- 嘗試的目標：快速跳過早就會的字、確認它們不會被丟掉、改回其實不會的字、弄清楚每天多久和什麼時候學完；兩個完成，兩個部分完成
- 限制：操作比真人快；沒聽聲音；日期用腳本往前推；會不會是模擬決定的；「使用者說」是整理後的大意
- 使用者說會繼續每天用；但早就會的字若一直佔掉新單字個數，幾週後會覺得進度是假的

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 想要 | 早就會了 | 「10 個裡 4 個早就會，真正新學的只有 6 個」 | 嚴重 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 2 | 想要 | 全書還沒學的字 | 「一眼就知道會，卻要等輪到才能按」 | 輕微 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 3 | 困惑 | 早就會的字的狀態 | 「和剛學的一樣寫學習中，看不到何時再考」 | 輕微 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 4 | 卡住 | 改回其實不會的字 | 「要練完整組 7 個，最後一頁才改得了」 | 嚴重 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 5 | 困惑 | 標不熟後的間隔 | 「昨天才說不熟，想起來一次就 26 天後」 | 嚴重 | 採納，改短到十天內 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 6 | 困惑 | 一般單字的間隔 | 「第二次想起來就跳到 31 天後」 | 嚴重 | 先用模擬評估再決定 | #149 |
| 7 | 困惑 | 做完的統計 | 「想起 10 個，其中 4 個根本沒考」 | 輕微 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 8 | 困惑 | 學完日期 | 「照做了卻從 4 月中旬變成下旬」 | 輕微 | 早就會的比例已算進估計；其餘先查證 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93)、#150 |
| 9 | 困惑 | 忘過的單字 | 「當天忘的沒列出，也沒說」 | 輕微 | 採納 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 10 | 想要 | 推薦的短文 | 「十幾天都同一篇」 | 輕微 | 採納 | [PR 94](https://github.com/Jyunlion/english_vocabulary/pull/94) |
| 11 | 喜歡 | 約半個月後確認、忘了會救回來、可以一路復原、寫出幾天後再考、漏一天不責備 | 「剛好對上我怕的事」 |  | 保留 |  |

## 2026-12-23 第 14 輪：快學完整本書的人
- 角色：五十歲的國中理化老師，睡前用手機學了一年多，已學 1,848 個，剩 50 個；想看到終點，也擔心學完後忘光
- 測試版本：develop，PR 88，390×780 觸控畫面，走到學完後約一週，其中四天沒來
- 嘗試的目標：看剩下的有沒有變少、想辦法早點學完、學完後怎麼維持、回頭複習一組字首並讀短文；三個完成，第一個部分完成
- 限制：操作比真人快；沒聽聲音；日期用腳本往前推，預估日期的跳動可能和實際不同；「使用者說」是整理後的大意
- 使用者說學完後會繼續用；但最後 50 個若沒有自己亂試設定，可能會洩氣

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 明天要複習幾個 | 「說 41 個，隔天 36 個，每次都對不上」 | 輕微 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 2 | 困惑 | 學完日期 | 「早晚看到的不一樣，像在哄我」 | 嚴重 | 採納，最後 100 個不再忽多忽少 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 3 | 困惑 | 快學完時的新單字 | 「選每天 10 個，卻只給 3 到 4 個，終點看得到走不到」 | 嚴重 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 4 | 卡住 | 想早點學完 | 「做完一輪只能再複習，不能加學」 | 嚴重 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 5 | 想要 | 再學 5 個 | 「剩 26 個要按六次」 | 輕微 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 6 | 想要 | 學完整本書的畫面 | 「有點冷清，也沒說接下來要做什麼」 | 輕微 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 7 | 困惑 | 記牢 | 「沒說怎麼算」 | 輕微 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 8 | 困惑 | 停幾天後的累積 | 「沒說幾天會追平」 | 輕微 | 採納，寫再做幾輪 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 9 | 困惑 | 練習答「還不熟」 | 「我都說忘了，卻沒辦法讓它早點回來」 | 嚴重 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 10 | 錯誤 | 最近 7 天忘過的單字 | 「同一個字列了兩次」 | 輕微 | 採納 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 11 | 困惑 | 推薦的短文 | 「整本學完了還推薦最前面的」 | 輕微 | 不採納 |  |
| 12 | 喜歡 | 學完最後一字、學完後的每日份量、記得的比例、練習一組字首 | 「數字很實在，我有感動；負擔很輕；最能讓我放心」 |  | 保留 |  |

### 討論
- #11：推薦照書的順序，從還沒讀過的第一篇開始；想讀後面的可以在「全書」挑。

## 2026-12-23 第 13 輪：學了兩個半月、中斷兩天後回來的人
- 角色：三十多歲準備換工作的工程師，已學 400 個單字，累積 144 個複習
- 測試版本：develop，PR 84 前後，390×780 觸控畫面
- 嘗試的目標：把累積的做完、做完每天的份、練常忘記的、評估有沒有進步、讀短文與自己的英文；四個完成，「評估有沒有進步」只完成一部分
- 限制：操作比真人快；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意
- 使用者說會繼續用，但前提是自己把每輪改成 50 個

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 困惑 | 今天的累積 | 「每天做完一輪，累積從 107 降到 77 又回到 107」 | 嚴重 | 採納 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 2 | 錯誤 | 按「忘了」後離開再回來 | 「那個字這一輪沒再出現」 | 嚴重 | 採納 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 3 | 困惑 | 學完日期 | 「我天天做完，日期卻一直往後」 | 嚴重 | 採納 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 4 | 想要 | 學過的單字 | 「想知道比上個月記得牢多少、幾個已經記牢」 | 嚴重 | 採納 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 5 | 困惑 | 每輪複習的設定 | 「藏在最下面，也不知道改了差多少」 | 輕微 | 採納 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 6 | 困惑 | 今天、學過的單字 | 「一頁叫我調少新單字，一頁叫我調多複習」 | 輕微 | 採納 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 7 | 困惑 | 按鈕上的天數 | 「連續幾天都想起來，還是 1 天後」 | 輕微 | 採納 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 8 | 想要 | 字首字根表的常忘記的 | 「沒有照忘記的次數排」 | 輕微 | 採納 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 9 | 想要 | 單字卡 | 「想自己造句」 | 輕微 | 暫緩 |  |
| 10 | 喜歡 | 中斷後回來、沒讀過的句子、短文與自己的英文、連續播放 | 「沒有罵我；句子是新的；貼自己的英文很實用」 |  | 保留 |  |

### 討論
- #9：沒有人能批改句子，寫錯了反而記錯；「自己的記法」已可以寫下句子。

## 2026-12-23 第 12 輪：完全沒學過字首字根的新手
- 角色：四十多歲的行政人員，英文擱下二十年，每天用手機學十分鐘，看不懂說明就容易放棄
- 測試版本：develop，PR 78，390×780 觸控畫面，從第一天到第七天，第五天沒來
- 嘗試的目標：弄懂要做什麼並做完第一天、過完第一週、弄懂字首字根、練老是忘的字、知道多久學完；四個完成，「弄懂字首字根」只完成一半
- 限制：操作比真人快；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意
- 第一週每天的步數：20、24、29、35、沒來、45、29

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 困惑 | 今天的學完日期 | 「我自己算差了四個月，畫面沒說為什麼，不太信」 | 嚴重 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 2 | 困惑 | 改每天新單字 | 「選 20 個和 30 個，學完日期一樣」 | 嚴重 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80)、#122 |
| 3 | 困惑 | 第一張單字卡 | 「「開始學新的字首」，但沒有地方說字首是什麼」 | 嚴重 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 4 | 困惑 | 單字卡的小塊 | 「藍、紅、綠代表什麼要自己猜」 | 嚴重 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 5 | 困惑 | 單字卡的小塊 | 「拆出來的拼法單字裡沒有，以為是打錯」 | 嚴重 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 6 | 困惑 | 搜尋「字首」 | 「整本書都在講字首，卻說找不到」 | 輕微 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 7 | 卡住 | 今天的最後一個單字 | 「一直忘，同一張卡一直跳，很累時會騙它」 | 輕微 | 採納 | [PR 81](https://github.com/Jyunlion/english_vocabulary/pull/81) |
| 8 | 困惑 | 休息一天後的今天 | 「步數變兩倍，怕以後每天都這樣」 | 輕微 | 採納 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 9 | 困惑 | antiquated 的拆解 | 「後面一大串都叫字尾，沒有幫助」 | 輕微 | 不採納 |  |
| 10 | 困惑 | 按鈕上的天數 | 「同樣按「想起來了」，天數卻不同」 | 輕微 | 不採納 |  |
| 11 | 喜歡 | 常忘記的、短文、開頭與結尾 | 「忘記的字它幫我記著；讀完一篇英文很有成就感；一顆大按鈕，做完就結束」 |  | 保留 |  |

### 討論
- #9：書上就是這樣拆，保留原樣。
- #10：每顆按鈕都已寫出幾天後再來；再加說明會讓每張卡都變長。

## 2026-12-23 第 11 輪：通勤學單字的上班族
- 測試版本：develop，PR 73，360×780 觸控畫面，已學 206 個單字，隔兩天沒來
- 嘗試的目標：被打斷和斷網的情況下做完該做的、用新句子練老是忘的字、讀短文並練習、看進度與之後的量、查朋友問的字；全部完成
- 限制：不是真的 Android；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 困惑 | 今天的學完日期 | 「我平均一天才學四個多，它卻當我天天都來，太樂觀」 | 嚴重 | 採納 | [PR 74](https://github.com/Jyunlion/english_vocabulary/pull/74) |
| 2 | 困惑 | 沒讀過的句子 | 「按「還不熟」後又是同一句，變成記句子」 | 輕微 | 採納 | [PR 74](https://github.com/Jyunlion/english_vocabulary/pull/74) |
| 3 | 困惑 | 練習完了的畫面 | 「關掉再回來，還不熟的名單就不見了」 | 輕微 | 不採納 |  |
| 4 | 困惑 | 學習中按「忘了」再離開 | 「剩 5 步變成 3 步，懷疑漏記」 | 輕微 | 不採納 |  |
| 5 | 困惑 | 搜尋 circumspect | 「找到兩個一樣的，不知道點哪個、要不要學兩次」 | 輕微 | 採納 | #108 |
| 6 | 困惑 | 單字卡的短文句子 | 「有些句子單獨看不懂」 | 輕微 | 採納 | #109 |
| 7 | 喜歡 | 斷網、隔幾天回來、單手、填空題 | 「斷網照樣能學；沒有罵我中斷；按鈕都在下面；字母數讓我分得出來」 |  | 保留 |  |

### 討論
- #3：還不熟的單字本來就會照複習安排再出現；若保留結果畫面，想重練整組時反而多一步。
- #4：離開後把忘掉的移到下一輪，是第 7 輪為了「剩下的步數不要變多」定的，維持不變。

## 2026-12-23 第 10 輪：第一次使用、不熟電腦的人
- 測試版本：develop，PR 71 之後，390×844，另抽查 320×568（字放大 150%），已看過 186 個單字
- 嘗試的目標：做兩天的份並按錯救回、把搞混的字放一起練、用沒看過的句子考自己、看這個月來幾天並只練一個字首、放到手機桌面；最後一項只能看說明，其餘完成
- 限制：不是真的 iPhone；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 困惑 | 沒讀過的句子 | 「兩題都是 p 開頭、都是「預感」，不知道要哪一個」 | 嚴重 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 2 | 困惑 | 單字卡的短文句子 | 「句子太短，引號只有一半，單獨看不懂」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 3 | 困惑 | 沒讀過的句子的中文 | 「「交替著用」「同職位主管」讀了會停一下」 | 輕微 | 採納（單字檔已改） | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 4 | 困惑 | 容易搞混的 | 「找不到從哪裡加自己的單字」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 5 | 困惑 | 加入搞混的單字 | 「打完字像沒反應，結果在畫面外」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 6 | 困惑 | 拿掉搞混的單字 | 「碰一下就沒了，沒有復原」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 7 | 困惑 | 不用再提醒 | 「之後想照著做，找不到步驟」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 8 | 困惑 | 今天 | 「練習做到一半，推薦的短文就不見了」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 9 | 想要 | 練習還沒做完 | 「只是進去看看也多一筆，又收不掉」 | 輕微 | 部分採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 10 | 困惑 | 小手機加大字的答案 | 「看答案後，單字跑到畫面上面」 | 輕微 | 部分採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 11 | 困惑 | 搜尋 decompose | 「出現兩個，一個寫還沒學」 | 輕微 | 採納 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 12 | 喜歡 | 學習、練習、月曆 | 「離開都接得回來；復原一直都在；拼錯也找得到」 |  | 保留 |  |

### 討論
- #9：一題都沒答就不算。答過的不另外加「不練了」的按鈕，隔天會自己消失，免得多一個可能按錯的按鈕。
- #10：看答案後先看到中文意思是第 6 輪定的規則，維持不變；新句子移到意思下面，少捲一段。

## 2026-12-23 第 9 輪：通勤學單字的上班族
- 測試版本：develop，PR 64 之後，360×780 觸控畫面，字放大 130% 也試過，已學 156 個單字
- 嘗試的目標：被打斷又按錯的早上、練搞混和忘記的單字、十分鐘的進階練習、漏掉三天再回來；全部完成
- 限制：不是真的 Android；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 單字練習 | 「練到一半，去練別組就從頭來，等於白做」 | 嚴重 | 採納 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 2 | 困惑 | 常忘記的、容易搞混的 | 「練到一半離開，網站都不提醒」 | 輕微 | 採納 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 3 | 卡住 | 單字練習 | 「選了練法就不能換」 | 輕微 | 採納 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 4 | 困惑 | 做完一輪後的首頁 | 「說今天可以休息了，首頁卻像還沒做完」 | 輕微 | 採納 | [PR 66](https://github.com/Jyunlion/english_vocabulary/pull/66) |
| 5 | 困惑 | 搜尋「向前」 | 「兩個 pro- 長得一模一樣」 | 輕微 | 採納 | [PR 66](https://github.com/Jyunlion/english_vocabulary/pull/66) |
| 6 | 困惑 | 搜尋「否定」 | 「找不到那一整類字首」 | 輕微 | 採納 | [PR 66](https://github.com/Jyunlion/english_vocabulary/pull/66) |
| 7 | 困惑 | 單字練習 | 「離開再回來就不能復原」 | 輕微 | 採納 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 8 | 想要 | 容易搞混的 | 「自己老是搞混的字，沒地方放進去」 | 輕微 | 採納 | [PR 67](https://github.com/Jyunlion/english_vocabulary/pull/67) |
| 9 | 想要 | 練習做完 | 「沒說哪幾個不熟，也不能直接練別組」 | 輕微 | 採納 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 10 | 困惑 | 字放大 130% 的答案頁 | 「兩個按鈕上下排，例句要滑才看得到」 | 輕微 | 不採納 |  |
| 11 | 喜歡 | 學習中的復原 | 「過了幾個字還能退，關掉再回來也還在」 |  | 保留 |  |
| 12 | 喜歡 | 答案畫面、短文 | 「拆字、例句和短文串在一起，很好記」 |  | 保留 |  |

### 討論
- #10：字放大時，按鈕好按比多看一行例句重要，維持上下排。

### 先前回饋追蹤
- 第 7 輪的四個抱怨（剩餘步數變多、遮住的答案全開、打「向前」找不到字首、首頁沒提短文練習）都確認已改善。

## 2026-12-23 第 8 輪：第一次使用、不熟電腦的人
- 測試版本：develop，PR 59 之後，390×844 與 320×568（字放大 150%），從空的網站開始，學四天
- 嘗試的目標：匯入內容、學完第一天、接著學三天、連續播放、查容易搞混的單字；全部完成
- 限制：不是真的 iPhone；沒聽聲音；日期用腳本往前推；「使用者說」是整理後的大意

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 困惑 | 復原 | 「只能退一步，晚一個單字才發現按錯就救不回來」 | 嚴重 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 2 | 困惑 | 單字拆解 | 「意思都是英文，看不懂」 | 嚴重 | 採納 | [PR 62](https://github.com/Jyunlion/english_vocabulary/pull/62) |
| 3 | 困惑 | 同字根清單 | 「標題只有英文，和前面看到的意思對不起來」 | 輕微 | 採納 | [PR 62](https://github.com/Jyunlion/english_vocabulary/pull/62) |
| 4 | 困惑 | 容易搞混的單字 | 「只看到同字根的，不知道是沒有還是壞了」 | 輕微 | 採納 | [PR 62](https://github.com/Jyunlion/english_vocabulary/pull/62) |
| 5 | 想要 | 單字卡的短文句子 | 「只有英文，沒有中文」 | 輕微 | 採納 | [PR 62](https://github.com/Jyunlion/english_vocabulary/pull/62) |
| 6 | 困惑 | 從單字卡點開短文 | 「返回後跑到全書，找不到剛剛在學的地方」 | 嚴重 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 7 | 困惑 | 連續播放 | 「離開再回來又從第一個開始」 | 輕微 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 8 | 想要 | 連續播放 | 「想一次聽完最近學的，播完也不知道怎麼回去」 | 輕微 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 9 | 想要 | 第一輪結束 | 「不知道可以自動播放發音」 | 輕微 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 10 | 困惑 | 匯入 | 「只傳了音檔，不知道還缺什麼」 | 輕微 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 11 | 錯誤 | 學新單字，字放大時 | 「畫面自己捲下去，上面的按鈕不見了」 | 輕微 | 採納 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |

## 2026-12-23 第 7 輪：通勤學單字的上班族
- 測試版本：develop，PR 54 之後，360×780 觸控畫面，已學 126 個單字
- 嘗試的目標：被打斷又遇到不穩網路的早上、複習字首字根、看書上建議怎麼學、讀一篇短文；複習字首字根只有部分成功，其餘完成
- 限制：不是真的 Android；沒聽聲音；日期用腳本往回推；沒有操作備份與匯入

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 學習中離開再回來 | 「剩下的步數反而變多，像是做白工」 | 嚴重 | 採納 | [PR 55](https://github.com/Jyunlion/english_vocabulary/pull/55) |
| 2 | 錯誤 | 字首字根一覽表 | 「返回後，遮住的答案全部打開」 | 輕微 | 採納 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 3 | 想要 | 字首字根一覽表 | 「學過沒學過混在一起，大多是沒看過的」 | 嚴重 | 採納 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 4 | 困惑 | 用中文找字首字根 | 「打『向前』找不到 pro-」 | 輕微 | 採納 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 5 | 困惑 | 找不到單字時的建議 | 「打 water 它建議 ensuing，一點都不像」 | 輕微 | 採納 | [PR 55](https://github.com/Jyunlion/english_vocabulary/pull/55) |
| 6 | 想要 | 單字卡 | 「明明有整頁 para-，卡片上卻過不去」 | 輕微 | 採納 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 7 | 困惑 | 同字根的單字 | 「fic 寫的是『臉』，下面卻是『做』的字」 | 輕微 | 採納 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 8 | 想要 | 今天 | 「短文練到一半離開，首頁沒提到」 | 輕微 | 採納 | [PR 55](https://github.com/Jyunlion/english_vocabulary/pull/55) |
| 9 | 喜歡 | 今天、網路不穩、短文練習 | 「好幾天沒來沒有責備我；網路斷斷續續也不會卡住；不用聲音也能練」 | | 保留 | |

### 討論
- #3：想看「常忘的字首字根」先不做。忘記是記在單字上，還沒有字首字根自己的紀錄。

### 先前回饋追蹤
- 第 5、6 輪的 9 項修正，8 項確認已改善；「用意思找字根」只有英文可以，在這一輪補上中文。

## 2026-12-23 第 6 輪：第一次使用、不熟電腦的人
- 測試版本：develop 7185048，390×844 與 320×568 觸控畫面，另用 1.5 倍字級
- 嘗試的目標：連學三天、停三週後回來、看懂別人傳來的英文、寫記法並在複習時用到、看自己有沒有進步；看懂英文與寫記法只有部分成功，其餘完成
- 限制：不是真的 iPhone；聽不到聲音；日期用腳本往回推

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 寫自己的記法 | 「打好口訣直接按「想起來了」，寫的全沒了」 | 嚴重 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 2 | 卡住 | 寫自己的記法 | 「找不到要按哪裡存」 | 嚴重 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 3 | 錯誤 | 我的文章（長網址） | 「整頁比手機寬，中文意思在螢幕外面」 | 嚴重 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 4 | 想要 | 我的文章 | 「沒有看翻譯，還是不知道孩子在講什麼」 | 嚴重 | 部分採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 5 | 困惑 | 貼文章（沒存就離開） | 「再返回，全部空白」 | 嚴重 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 6 | 卡住 | 學習（離開後） | 「再進來『復原』就沒了」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 7 | 困惑 | 看新單字 | 「按太快，找不到上一個」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 8 | 困惑 | 貼文章的錯誤訊息 | 「標題明明有填，它還是叫我填」 | 輕微 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 9 | 困惑 | 貼文章的標題 | 「孩子傳來的東西沒有標題」 | 輕微 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 10 | 困惑 | 今天 | 「找不到可以貼文章的地方」 | 輕微 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 11 | 困惑 | 沒有底線的文章 | 「一個底線都沒有，我以為壞了」 | 輕微 | 採納 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 12 | 困惑 | 登出其他裝置 | 「只是手滑，它沒問我」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 13 | 卡住 | 答案畫面（大字） | 「按『看答案』還是看不到中文」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 14 | 困惑 | 今天、學習 | 「複習 20 個、學 10 個，進去卻寫還剩 40 步」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 15 | 想要 | 搜尋 | 「只記得自己寫過『腿麻』，忘了是哪個字」 | 輕微 | 採納 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 16 | 喜歡 | 回來那天、復原、記法 | 「三週沒開，它沒罵我；按錯馬上復原真的回得去；口訣放在中文下面，很像我在書邊寫的字」 | | 保留 | |

### 討論
- #4：產品負責人：部分採納。網站不自動翻譯，每段附「用 Google 翻譯」，按下才把那一段傳出去。

## 2026-12-23 第 5 輪：通勤學單字的上班族
- 測試版本：develop，PR 41 之後，360×780 觸控畫面
- 嘗試的目標：連學幾天到 80 個單字、隧道裡學習與讀短文、看單字的關聯、設定提醒、停 6 天後回來；都完成，只有「看關聯」是部分成功
- 限制：不是真的 Android；斷線是完全斷網，沒有試訊號忽強忽弱；沒聽聲音；日期用腳本往回推

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 今天（斷網做完後） | 「我以為白做了」 | 嚴重 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 2 | 困惑 | 今天（斷網重新整理） | 「語氣讓我擔心紀錄不見」 | 輕微 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 3 | 卡住 | 今天、練習 | 「出隧道後畫面不會自己恢復」 | 輕微 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 4 | 想要 | 一天的開始 | 「上車時就沒訊號，完全不能學」 | 輕微 | 採納 | [PR 43](https://github.com/Jyunlion/english_vocabulary/pull/43) |
| 5 | 困惑 | 短文「讀完了」（斷網） | 「只變灰，不知道算不算」 | 輕微 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 6 | 想要 | 短文查字（斷網） | 「連學過的字也查不到」 | 輕微 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 7 | 困惑 | 短文查字 | 「同一個字一筆學習中、一筆還沒學」 | 輕微 | 採納 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 8 | 困惑 | 書裡的短文第 2 篇 | 「有底線卻沒有解釋」 | 輕微 | 不採納 | |
| 9 | 想要 | 同字根的單字 | 「點那些字沒反應」 | 輕微 | 採納 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 10 | 想要 | 全書搜尋 | 「搜意思找不到字根」 | 輕微 | 採納 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 11 | 困惑 | 每天提醒我 | 「看不出加過沒」 | 輕微 | 採納 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 12 | 困惑 | 短文練習中斷後 | 「看不出還剩 16 個」 | 輕微 | 採納 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 13 | 困惑 | 看例句想單字 | 「句點單獨掉到下一行」 | 輕微 | 採納 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 14 | 喜歡 | 評分、短文、回來那天 | 「按鈕寫出下次何時出現；只用學過的字寫的短文很有成就感；停 6 天沒有指責的話」 | | 保留 | |

### 討論
- #8：產品負責人：不採納。原書短文標了這個字，但書裡沒有單獨收錄，照書保留；畫面已經說明沒有解釋。

### 先前回饋追蹤
- 第 3 輪：斷網離開、練習重來、回到短文、閱讀位置、短文位置、常忘記的位置都已解決；查到相反意思大致解決。
- 第 3 輪 #4（不知道要多久）：測試時還沒改善，已在 [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) 加上估計時間。

## 2026-12-23 第 4 輪：第一次使用、不熟電腦的人
- 測試版本：develop 6d07f9f，390×844 與 320×568 觸控畫面，另用 1.5 倍字級
- 嘗試的目標：連學幾天到 60 個單字、發現並讀完延伸短文、停三週後回來、聽發音練習與找單字、保管進度；全部完成
- 限制：不是真的 iPhone；聲音只確認有播完；日期用腳本往回推；三週後的第二輪沒有試

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 錯誤 | 評分按鈕（大字） | 「字被切掉，看不清楚就不敢按」 | 嚴重 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 2 | 錯誤 | 學習（小手機、大字） | 「想改，『復原』兩個字不見了」 | 嚴重 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 3 | 錯誤 | 今天、全書（小手機、大字） | 「按鈕凸出藍框，整頁會左右晃」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 4 | 困惑 | 做完一輪 | 「跟早上一樣是 30，我以為白做了」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 5 | 困惑 | 今天（停三週） | 「累積 60 個還要我再學 10 個新的」 | 輕微 | 不採納 | |
| 6 | 想要 | 練習 | 「按錯『記得』沒有復原」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 7 | 想要 | 短文 | 「不能聽整段」 | 輕微 | 採納 | #45 |
| 8 | 困惑 | 短文 | 「從今天點進來，返回卻是去全書」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 9 | 困惑 | 單字卡 | 「字根的意思是英文」 | 輕微 | 不採納 | |
| 10 | 困惑 | 匯入與備份 | 「最顯眼的是我用不到的」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 11 | 困惑 | 還原備份 | 「沒說會少 20 個」 | 輕微 | 採納 | [PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 12 | 喜歡 | 今天、短文 | 「一個大按鈕，下一步很清楚；點底線字就跳出意思」 | | 保留 | |

### 討論
- #5：產品負責人：不採納。每天學 10 個時，平常的複習量就會到 60 個左右，太早暫停新單字會讓整本書學不完。複習排在新單字前面，隨時可以離開，累積超過 100 個才暫停新單字。
- #9：產品負責人：不採納。這是原書的寫法，照書保留。

### 先前回饋追蹤
- 第 2 輪 #1、#2、#5、#7、#8、#9：已改善。
- 第 2 輪 #4、#6：大致改善，做完一輪仍會誤會的部分見本輪 #4。

## 2026-12-22 第 3 輪：通勤學單字的上班族
- 測試版本：develop f545c90，360×780 觸控畫面
- 嘗試的目標：學完前三天、途中斷網與中斷、5 天沒來再回來、回顧與練習、讀短文查單字
- 限制：用電腦上的模擬手機，不是真的 Android；只確認發音有開始播放；「還原備份」沒有按到最後

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 卡住 | 學習（斷網） | 「在隧道裡按到叉叉就回不去了，只剩一行沒有網路」 | 嚴重 | 採納 | [PR 28](https://github.com/Jyunlion/english_vocabulary/pull/28) |
| 2 | 錯誤 | 短文查字 | 「點 inhabited，出來的是「無人居住的」」 | 嚴重 | 採納 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 3 | 卡住 | 練習 | 「回個訊息再進來，又從 10 個開始」 | 嚴重 | 採納 | [PR 28](https://github.com/Jyunlion/english_vocabulary/pull/28) |
| 4 | 困惑 | 今天（5 天沒來） | 「還剩 43 步，不知道 10 分鐘做不做得完」 | 輕微 | 暫緩 | #13 |
| 5 | 困惑 | 短文查字 | 「查完找不到回到文章，打開的翻譯全收起來」 | 輕微 | 採納 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 6 | 想要 | 閱讀短文 | 「一趟車讀不完，下次又從最上面開始」 | 輕微 | 採納 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 7 | 困惑 | 全書 | 「短文藏在最底下，要滑大約十個畫面」 | 輕微 | 採納 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 8 | 錯誤 | 短文查字 | 「有底線卻說找不到，還叫我檢查拼法」 | 輕微 | 採納 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 9 | 困惑 | 學過的單字 | 「最想練的常忘記的，卻在最下面」 | 輕微 | 採納 | [PR 28](https://github.com/Jyunlion/english_vocabulary/pull/28) |
| 10 | 困惑 | 看例句，想單字 | 「兩個字意思一樣，不知道算不算記得」 | 輕微 | 部分採納，提示第一個字母 | [PR 28](https://github.com/Jyunlion/english_vocabulary/pull/28) |
| 11 | 喜歡 | 學習（斷網） | 「進隧道照樣能學，關掉再開也沒少」 | — | 保留 |  |
| 12 | 喜歡 | 學習／練習 | 「打開就按開始，不用想要學什麼」 | — | 保留 |  |

### 討論
- #4：做到一半離開隨時接得回來，所以先不加「只複習」的選項；估計分鐘數要等有實際使用時間才準。
- #10：同義字是書的內容，不另外判斷對錯，用第一個字母區分。

### 先前回饋追蹤
- 第 1 輪 #1 到 #4、#6、#7、#9、#10 — 已改善
- 第 1 輪 #5（沒有音檔時喇叭沒反應）— 這次音檔都有匯入，沒有複測到
- 第 1 輪 #8（離開後搜尋不見）— 按上一頁會保留，從上方「全書」進去會重新開始，維持現狀

## 2026-12-22 第 2 輪：第一次使用、不熟電腦的人
- 測試版本：develop 3e17e77，390×844 觸控畫面，另看過 320 寬與 125% 字級
- 嘗試的目標：匯入並學完第一天、連續用幾天並調整份量、21 天沒開後回來、查單字與回顧、備份
- 限制：過了幾天是用「下載備份、改日期、還原」模擬；沒有真的 iPhone，只確認發音有開始播放

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 想要 | 全書 | 「想看昨天學了哪些字，找不到地方看」 | 嚴重 | 採納 | [PR 21](https://github.com/Jyunlion/english_vocabulary/pull/21) |
| 2 | 想要 | 全書 | 「哪些字常忘記也看不出來」 | 嚴重 | 採納 | [PR 21](https://github.com/Jyunlion/english_vocabulary/pull/21) |
| 3 | 困惑 | 搜尋 | 「查 exit 卻給我另一個字，我會以為那就是它的意思」 | 嚴重 | 採納 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 4 | 困惑 | 學習 | 「休息一下回來，剩下的反而變多」 | 嚴重 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 5 | 困惑 | 今天 | 「昨天沒做完的疊上今天的，太多」 | 輕微 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 6 | 困惑 | 學習 | 「說學 10 個，進去卻是 20 步」 | 輕微 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 7 | 困惑 | 評分 | 「兩個按鈕都寫 1 天後，不知道該按哪個」 | 輕微 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 8 | 困惑 | 今天 | 「多加 5 個沒學，變得好像今天沒做完」 | 輕微 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 9 | 困惑 | 備份 | 「按下載後沒有任何反應，也沒說換手機怎麼用」 | 輕微 | 採納 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 10 | 困惑 | 匯入 | 「備份檔放錯地方，只說內容不正確」 | 輕微 | 採納 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 11 | 困惑 | 搜尋 | 「沒說是我拼錯，還是書裡沒有」 | 輕微 | 部分採納 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 12 | 困惑 | 全書 | 「有的字沒有喇叭，以為壞了」 | 輕微 | 不採納 | |
| 13 | 困惑 | 全書 | 「中文重複，像打錯」 | 輕微 | 採納 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 14 | 困惑 | 今天 | 「選 0 個後，什麼時候學完那行直接消失」 | 輕微 | 採納 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 15 | 喜歡 | 整體 | 「匯入很快、按錯能復原、三週沒開也沒有責備、字夠大」 | | 保留 | |

### 討論
- #11：產品負責人：改成說明「這本書裡找不到」並建議檢查拼法。無法判斷是不是拼錯，因為網站沒有完整的英文字典。
- #12：產品負責人：不採納。這次只匯入 19 個音檔；正式使用時 512 個音檔會一起上傳，每個單字都會有喇叭。

### 先前回饋追蹤
- 這輪換了角色，沒有複測第 1 輪的項目，排在需求 #30。

## 2026-12-22 第 1 輪：通勤學單字的上班族
- 測試版本：develop 2b2566d，360×740 觸控畫面
- 嘗試的目標：匯入內容並完成第一天、第二天中斷後接續、跳過四天再回來並加學、查單字與備份

| # | 類型 | 位置 | 使用者說 | 嚴重度 | 結論 | 需求／PR |
|---|------|------|---------|--------|------|----------|
| 1 | 卡住 | 學習 | 「進隧道後按鈕變灰，沒說怎麼了，我以為當掉」 | 嚴重 | 採納 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 2 | 錯誤 | 學習 | 「手快連點兩下，跳過一個新單字，或還沒看答案就評分」 | 嚴重 | 採納 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 3 | 困惑 | 今天 | 「做完複習再回來，複習數反而變多」 | 輕微 | 採納 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 4 | 困惑 | 學習 | 「中斷後進度條歸零，也看不出還剩幾個」 | 輕微 | 採納 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 5 | 困惑 | 發音 | 「沒有音檔時按喇叭沒反應，以為手機靜音」 | 輕微 | 採納 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 6 | 困惑 | 搜尋 | 「中文意思只剩一兩個字」 | 輕微 | 採納 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 7 | 想要 | 搜尋 | 「拼錯一個字母、或用衍生字的中文就找不到」 | 輕微 | 部分採納 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10)、[PR 12](https://github.com/Jyunlion/english_vocabulary/pull/12) |
| 8 | 困惑 | 全書 | 「目錄要滑三十多個畫面，離開後搜尋不見了」 | 輕微 | 採納 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 9 | 困惑 | 匯入與備份 | 「匯入完沒有下一步，還原的確認在畫面外」 | 輕微 | 採納 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 10 | 困惑 | 學習 | 「長單字下面還有內容，看不出來」 | 輕微 | 採納 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 11 | 喜歡 | 整體 | 「打開只要按開始；忘了的字會再出現；跳過幾天也沒有責備」 | | 保留 | |

### 討論
- #2：使用者希望能回到上一個新單字。產品負責人：不加「上一個」。新單字當天最後一定會再出現，擋住連點後就不會漏看。
- #7：使用者希望搜尋先列出學過的單字。產品負責人：不採納。只有範圍很大的搜尋才有差別，多打一個字就能縮小。拼錯字母的容錯另外做（PR 12）。
- 使用者猜測（未證實）：每天學 20 到 30 個時，中斷後的複習量可能太多；看不出今天要花幾分鐘。先列為需求 #13，等有實際使用資料再決定。另外也猜「想起來了」和「很熟」的差別不清楚，按鈕已寫出多久後再複習（PR 13）。

### 先前回饋追蹤
- 第 1 輪，沒有先前回饋。以上修正在開發時用同樣尺寸的瀏覽器確認過，還沒有由使用者角色複測。
