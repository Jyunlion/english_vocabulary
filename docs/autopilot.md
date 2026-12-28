# 自主開發紀錄

- 狀態：執行中（擁有者 2026-12-28 14:05 說「開始自主開發」，第六次；17:24 誤判沒事可做而收尾，擁有者 17:25 要求繼續）；PR 276 為止的功能已上線，之後的只在 develop
- 優先方向：每天用手機打開（擁有者 2026-12-22 提出）

## 排程
- 自動繼續：英文字彙：自動繼續開發（`trig_01LpCLG4fK6zhSaBuZeoKthB`，每 2 小時）
- 每週研究：英文字彙：每週研究（`trig_01DsVnqLj9s6gWg35JBB943M`，每週六 14:51，台北時間）

## 產品願景
- 目標使用者：擁有者一人，手上有字首字根單字書與隨書音檔。
- 核心價值：每天打開就知道要學什麼，持續到學完整本書。
- 內容範圍：書是基底，全部內容一定要涵蓋；可以另外加入文章、例句與練習方式（擁有者 2026-12-23 提出）。
- 主要使用情境：每天用手機學新單字、複習到期單字，並看到全書進度。

## 類別
- 手機與上線：部署、從手機開啟、主畫面圖示、載入速度
- 學習體驗：每日學習、複習、發音、進度
- 書的內容：整理、校對與匯入各章（內容檔只放在專案檔案區，不進這個 repo）
- 維運與品質：備份、安全、測試、文件

## 需求清單
#1 到 #692 都已結案（#585 到 #692 見第 69 到 85 輪試用與 PR 283 到 326），下表只列還沒做的。完成的功能與規則寫在[設計](design.md)、[API](api.md) 和[架構](architecture.md)；逐項內容、驗收條件與 PR 看當時的清單：

- [#1 到 #239](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#需求清單)
- [#240 到 #287](https://github.com/Jyunlion/english_vocabulary/blob/31c824c2755842c81878a41229669c5a1b6a6d6f/docs/autopilot.md#需求清單)（#281、#285 到 #287 在 [PR 156](https://github.com/Jyunlion/english_vocabulary/pull/156) 完成）
- [#288 到 #457](https://github.com/Jyunlion/english_vocabulary/blob/a37c523/docs/autopilot.md#需求清單)
- [#458 到 #545](https://github.com/Jyunlion/english_vocabulary/blob/6898d3d/docs/autopilot.md#需求清單)
- [#546 到 #584](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#需求清單)

| # | 類別 | 類型 | 需求 | 價值 | 成本 | 狀態 | PR |
|---|------|------|------|------|------|------|----|
| 693 | 學習體驗 | 試用 | 身為在車上複習的人，單字卡上短文的句子要看得懂、讀得完。驗收：挑較短、難字較少的句子，中文一眼看得到 | 中 | 小 | 進行中 | |
| 694 | 練習 | 試用 | 身為練搭配的人，不想一眼就猜到答案。驗收：找出另外三個選項明顯不對的搭配題，換成說得通但不會這樣說的字 | 中 | 中 | 進行中 | |

### 評估後不做的
再想到同樣的點子時，先看當時的理由。

| # | 需求 | 結論與理由 |
|---|------|------------|
| 78 | 更新 Playwright 與 React 外掛 | 不做：開發環境的瀏覽器只配得上現在的版本，效益低 |
| 95 | 學新單字前先看拆解猜意思 | 不做：外語單字先猜再看，之後回想意思沒有比較好（[2021 年實驗](https://pmc.ncbi.nlm.nih.gov/articles/PMC8673917)） |
| 96 | 減少手機第一次打開的下載量 | 不用改：模擬慢速 4G，登入頁約 1.8 秒可用、下載約 340 KB，第二次約 0.9 秒 |
| 114 | 練習時打字拼出單字 | 不做：和在心裡想的效果差不多，花的時間更多 |
| 115 | 每個單字再多一句沒讀過的句子 | 暫緩：已有書裡、短文、新句子三種；換更多句子是否更有效，研究結果不一致 |
| 140 | 每組字首字根加一句「怎麼記」 | 不做：每組已附一個常見單字，再加會重複 |
| 149 | 縮短前兩次複習的間隔 | 維持現狀：要多複習、晚幾天到一個多月學完，記得的比例差不到 2 個百分點 |
| 150 | 改變學完日期的推算方式 | 維持現狀：模擬 24 種情況，三個月後誤差平均 2% 到 8%；前兩個月對常忘記的人偏樂觀 |
| 193 | 用短文裡的句子做填空 | 取消：和「看沒讀過的句子」重複 |
| 202 | 做完的畫面算進昨天看過、今天才回想的新單字 | 取消：為了一行字要多記一種狀態，不划算 |
| 270 | 小考加入詞性題和介系詞題 | 不做：小考分數會換算成大約記得幾個單字，混進文法題就不準；文法題有自己的入口 |
| 273 | 學新單字時列出同一組已經學過的單字 | 不做：單字說明裡的「同字根、容易搞混的單字」已經列出來 |
| 686 | 每天的份混入看中文想英文 | 部分採納：改成每天推薦的練習（PR 323）。想出英文比認得難得多，混進去會把看得懂的判成忘記，複習量變多 |
| 407 | 複習間隔照個人紀錄調整 | 不做：模擬 540 天、5 種忘記速度。忘得快的人記得的比例只多 3 到 5 個百分點，卻要晚 17 到 83 天學完，最後記得的單字一樣多；忘得慢的人少複習 8% 到 16%，但記得的略少 |
| 667 | 小說一次連著顯示好幾集 | 不做：集數照學過的單字打開，一集短才能剛開始就常常有下一集；連著看時收起前情提要就不用重讀 |
| 550 | 少見字留到最後再學 | 不做：書裡標少見的只有 225 個（12%），其他單字大約只早三個星期學完；短文和小說照書的順序打開，跳過少見字會卡住。想先學的單字可以按「今天就學」，會的按「早就會了」。第 84 輪後改成可以一個一個「放到最後再學」（PR 324），仍不整批處理 |

## 重大決策
這裡是產品決策，技術決策在[架構](architecture.md#決策紀錄)。

| 日期 | 決策 | 理由 | PR |
|------|------|------|----|
| 2026-12-22 | 前一天看過但沒回想的單字，佔掉今天的新單字名額 | 避免昨天沒做完的疊到今天 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 2026-12-23 | 在書以外加入自己寫的延伸短文，用已經學過的單字，不算進每天的份 | 擁有者同意擴充；新單字在另一個情境再出現一次，比較容易記住 | [PR 33](https://github.com/Jyunlion/english_vocabulary/pull/33) |
| 2026-12-23 | 自己貼的文章用 Google 翻譯的網頁，按下才傳送那一段 | 不用付費，也不必把文章自動交給別的服務 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 2026-12-23 | 每輪複習預設從 30 個改成 40 個 | 模擬中，常忘的人每輪 30 個會一直追不上 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 2026-12-23 | 累積再多，每天仍有 3 個新單字 | 模擬中，常忘的人完全不排新單字就學不完整本書 | [PR 95](https://github.com/Jyunlion/english_vocabulary/pull/95) |
| 2026-12-23 | 「今天」不寫累積總數，改寫最近新學和記牢幾個（開始不到 30 天寫 7 天，之後寫 30 天） | 每天做完數字卻不變，是測試裡最可能放棄的原因 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99)、[PR 100](https://github.com/Jyunlion/english_vocabulary/pull/100)、[PR 128](https://github.com/Jyunlion/english_vocabulary/pull/128) |
| 2026-12-23 | 常用字的意思自己寫，不接外部字典 | 不用付費，斷網也能查；代價是只有常用意思，還沒有真人校對 | [PR 101](https://github.com/Jyunlion/english_vocabulary/pull/101)、[PR 103](https://github.com/Jyunlion/english_vocabulary/pull/103) |
| 2026-12-23 | 衍生字與同義字想練才練，不排進每天的複習 | 避免複習量變多；同義字補上自己寫的中文後也能練 | [PR 109](https://github.com/Jyunlion/english_vocabulary/pull/109)、[PR 112](https://github.com/Jyunlion/english_vocabulary/pull/112) |
| 2026-12-24 | 介系詞題的錯選項逐題寫好，不自動產生 | 自動產生的選項常常也說得通 | [PR 146](https://github.com/Jyunlion/english_vocabulary/pull/146) |
| 2026-12-24 | 小考成績換算成學過的大約記得幾個，寫成範圍 | 只有分數看不出意義；20 題抓不準，單一數字會和「最近 30 天記得的比例」對不起來 | [PR 145](https://github.com/Jyunlion/english_vocabulary/pull/145)、[PR 153](https://github.com/Jyunlion/english_vocabulary/pull/153) |
| 2026-12-24 | 做完今天的份後一次只推薦一個練習 | 功能變多後連結排成一長串，反而不知道做哪個；全部練習仍在「學過的單字」 | [PR 147](https://github.com/Jyunlion/english_vocabulary/pull/147) |
| 2026-12-24 | 練法超過五種時先列三種，其他收起來 | 九種一次列出來，不熟電腦的人不敢選 | [PR 149](https://github.com/Jyunlion/english_vocabulary/pull/149) |
| 2026-12-24 | 意思相近的單字自成一組練習，不排進每天的複習 | 要兩個以上都學過才問得出差別；避免每天的份變多 | [PR 148](https://github.com/Jyunlion/english_vocabulary/pull/148) |
| 2026-12-24 | 練習只留一個開始按鈕，其他種類和設定都收起來 | 第一次使用的人說，每天的份以外選擇太多是最可能放棄的原因；取代 PR 149 一次列三種的做法 | [PR 155](https://github.com/Jyunlion/english_vocabulary/pull/155) |
| 2026-12-25 | 加入「猜書外的字」，考書裡沒有的字 | 擁有者同意擴充學習方法；字首字根學會後能用在沒背過的字，是這本書最大的好處 | [PR 215](https://github.com/Jyunlion/english_vocabulary/pull/215) |
| 2026-12-25 | 考試日期和一週來幾天存到伺服器；沒選過時用最近實際來的天數推算 | 換裝置就不見；預設每天來太樂觀。做到一半的練習仍留在那台裝置，要同步得多存很多狀態 | [PR 213](https://github.com/Jyunlion/english_vocabulary/pull/213) |
| 2026-12-25 | 加入連載小說，每學 25 個單字多一集；還沒輪到的集數只寫還差幾個單字，不能先打開 | 測試裡的人說最想要的是固定兩三天一集；先讀完就沒有回來的理由，也會遇到還沒學的單字 | [PR 219](https://github.com/Jyunlion/english_vocabulary/pull/219)、[PR 220](https://github.com/Jyunlion/english_vocabulary/pull/220) |
| 2026-12-25 | 中文意思固定放在單字正下方、拆字的上面 | 位置會變時每張都要重新找，字放大時還會被按鈕蓋住；先看拆解沒有比較好記（#95） | [PR 224](https://github.com/Jyunlion/english_vocabulary/pull/224) |
| 2026-12-26 | 「記牢了」改成下次複習排到 21 天以後就算，比原本寬 | 和評分按鈕寫的天數用同一個標準；原本寫著 27 天後再考卻不算記牢，讓人覺得努力沒有被算進去 | [PR 241](https://github.com/Jyunlion/english_vocabulary/pull/241) |
| 2026-12-28 | 搜尋框打數字時一律當成書的頁碼，0 開頭的三位數當成 MP3 編號 | 把紙本書攤在旁邊學的人最常這樣找 | [PR 318](https://github.com/Jyunlion/english_vocabulary/pull/318) |
| 2026-12-26 | 每輪從「先複習完再學新的」改成每複習 10 個穿插 3 個新單字 | 只有五分鐘的日子一個新單字都碰不到。模擬 90 天，平日 15 步、週末做完的人從學過 370 個變 436 個；每天都做完的人不變 | [PR 262](https://github.com/Jyunlion/english_vocabulary/pull/262) |
| 2026-12-29 | 單字可以一個一個放到最後再學，短文不等它 | 有些字現在用不到，不想每天卡在那裡；整批跳過少見字會讀不懂短文，所以只讓人自己選 | [PR 324](https://github.com/Jyunlion/english_vocabulary/pull/324) |

## 批次紀錄
每次自主開發一列；進行中的批次照 `wf-autopilot` 的範本逐批記。

| 日期 | 範圍 | 結果 |
|------|------|------|
| 2026-12-22 到 12-23 | 第一次自主開發：#1 到 #169，PR 3 到 103 | 2026-12-23 上線（[PR 104](https://github.com/Jyunlion/english_vocabulary/pull/104)） |
| 2026-12-23 | 第二次自主開發：#170 到 #239，PR 105 到 139 | 2026-12-23 上線（[PR 141](https://github.com/Jyunlion/english_vocabulary/pull/141)） |
| 2026-12-24 到 12-25 | 第三次自主開發：#240 到 #401，PR 144 到 192 | 2026-12-25 上線（[PR 193](https://github.com/Jyunlion/english_vocabulary/pull/193)） |
| 2026-12-25 | 第四次自主開發：#402 到 #490，PR 194 到 224 | 第 51 到 72 批，2026-12-28 上線（[PR 277](https://github.com/Jyunlion/english_vocabulary/pull/277)） |
| 2026-12-26 | 第五次自主開發：#491 到 #587，PR 225 到 276 | 第 73 到 105 批，2026-12-28 上線（[PR 277](https://github.com/Jyunlion/english_vocabulary/pull/277)） |
| 2026-12-28 | 第六次自主開發：第 106 到 149 批，#585 到 #692，PR 283 到 326 | 還沒上線；[PR 283](https://github.com/Jyunlion/english_vocabulary/pull/283)：挑出早就會的單字、首頁說明、學完日期估算；[PR 284](https://github.com/Jyunlion/english_vocabulary/pull/284)：早就會的不混進最近學的；[PR 285](https://github.com/Jyunlion/english_vocabulary/pull/285)：挑字時常見字在前；[PR 286](https://github.com/Jyunlion/english_vocabulary/pull/286)：確認早就會的字時說明原因；[PR 288](https://github.com/Jyunlion/english_vocabulary/pull/288)：沒有網路也能挑早就會的；[PR 289](https://github.com/Jyunlion/english_vocabulary/pull/289)：學完日期、猜書外的字、小考個數前後一致；[PR 293](https://github.com/Jyunlion/english_vocabulary/pull/293)：全書與短文單字更快；[PR 294](https://github.com/Jyunlion/english_vocabulary/pull/294)：小考個數一致、考試計畫的說明、填空數字鍵；[PR 295](https://github.com/Jyunlion/english_vocabulary/pull/295)：多 357 個字查得到意思、月初的學習紀錄；[PR 296](https://github.com/Jyunlion/english_vocabulary/pull/296)：停很久才回來、考試日期過了的說明；[PR 297](https://github.com/Jyunlion/english_vocabulary/pull/297)：學到一半跨過凌晨 4 點；[PR 298](https://github.com/Jyunlion/english_vocabulary/pull/298)：各頁個數與無障礙自動檢查；[PR 299](https://github.com/Jyunlion/english_vocabulary/pull/299)、[PR 300](https://github.com/Jyunlion/english_vocabulary/pull/300)：再 292 個單字有搭配題；[PR 301](https://github.com/Jyunlion/english_vocabulary/pull/301)、[PR 302](https://github.com/Jyunlion/english_vocabulary/pull/302)：再 137 個單字有詞性題；[PR 303](https://github.com/Jyunlion/english_vocabulary/pull/303)：再 39 篇短文有段落填空；[PR 304](https://github.com/Jyunlion/english_vocabulary/pull/304)：做完當天先重做答錯的、考前先出考試題型；[PR 305](https://github.com/Jyunlion/english_vocabulary/pull/305)：用法題的成績和之前比、選搭配的選項更難分辨；[PR 306](https://github.com/Jyunlion/english_vocabulary/pull/306)：剩下的長文有段落填空、每天少下載 1.8 MB；[PR 307](https://github.com/Jyunlion/english_vocabulary/pull/307)：學完日期的說明、明天再考先問一次、字最大時的小考；[PR 308](https://github.com/Jyunlion/english_vocabulary/pull/308)：匯入結果看得到、同一題換句子、填空不洩漏答案（#644 檢查第二個句子 650 多題，沒有問題）；[PR 309](https://github.com/Jyunlion/english_vocabulary/pull/309)：再 11 篇信件、公告和評論；[PR 310](https://github.com/Jyunlion/english_vocabulary/pull/310)：連著很多新單字時先回想幾個；[PR 311](https://github.com/Jyunlion/english_vocabulary/pull/311)：12 篇對話、6 篇工作類短文，7 題詞性題換句子；[PR 312](https://github.com/Jyunlion/english_vocabulary/pull/312)：用聽的能接著聽、成績分開算，連續播放不跳過新學的、斷網時跳過缺音檔的；[PR 313](https://github.com/Jyunlion/english_vocabulary/pull/313)、[PR 314](https://github.com/Jyunlion/english_vocabulary/pull/314)：短文、題目、例句全部重新校對（#659、#660）；[PR 315](https://github.com/Jyunlion/english_vocabulary/pull/315)：看得到讀了多少、喜歡的短文、重看小說（#661 到 #668）；[PR 316](https://github.com/Jyunlion/english_vocabulary/pull/316)：點字顯示這一句的意思、中文重新潤過（#669 到 #671）；[PR 317](https://github.com/Jyunlion/english_vocabulary/pull/317)：例句也寫明這一句的意思（#672）；[PR 318](https://github.com/Jyunlion/english_vocabulary/pull/318)：用頁碼、MP3 編號、詞組找單字（#673 到 #677）；[PR 319](https://github.com/Jyunlion/english_vocabulary/pull/319)：標出書上畫底線的詞組（#678）；[PR 320](https://github.com/Jyunlion/english_vocabulary/pull/320)：自己的文章可以修改並提醒介系詞、中文找得到短文的句子（#679 到 #682）；[PR 321](https://github.com/Jyunlion/english_vocabulary/pull/321)：留下想用的句子（#683）；[PR 322](https://github.com/Jyunlion/english_vocabulary/pull/322)：語氣和場合的提醒、18 篇工作上的信和報告（#684、#685、#687）；[PR 323](https://github.com/Jyunlion/english_vocabulary/pull/323)：記牢的單字看中文想英文（#686）；[PR 324](https://github.com/Jyunlion/english_vocabulary/pull/324)：單字可以放到最後再學、還剩幾個和忘過幾天各頁對得起來（#688 到 #690）；[PR 325](https://github.com/Jyunlion/english_vocabulary/pull/325)：看得到幾個單字隔一個月還想得起來、書外的字先出難的（#691）；[PR 326](https://github.com/Jyunlion/english_vocabulary/pull/326)：更新後說明多了什麼、學完日期只剩一個、放到最後的清單（#692） |

逐批紀錄見[整理前的版本](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#循環紀錄)。

## 需要你處理
- 下次上線後，到匯入頁重新匯入專案檔案區的「單字檔.zip」（MP3 不用），才看得到多出來的 292 個單字的搭配題、137 個單字的詞性題、39 篇短文的段落填空、244 句拆解說明、357 個字的意思，以及這一句的意思和書上畫的底線。這一版的單字檔.zip 要先上線才能匯入

## 提案（未實作）
- 無

## 執行摘要
2026-12-28 17:24 的現況：PR 283 到 298 都已合併進 develop、自動檢查通過，等擁有者說「上線」。

這一次改了什麼：
- **早就會的單字**：「全書」多一頁「挑出早就會的」，一次勾掉，沒有網路也能用。勾起來的不再排進新單字，兩個星期後起每天最多問 10 個確認；答錯就照一般單字複習。
- **學完日期**：照實際來的天數推算，早就會的也算進去；首頁、比較表和考試日期的說明用同一套算法。考試日期過了兩週內，會提醒把每天的份調輕鬆或填下一個日期。
- **回來學**：停幾天或更久才回來，先看到「先做五分鐘也有用」；學到一半跨過凌晨 4 點時，完成頁和首頁的數字一致。
- **小考與紀錄**：兩台裝置看到的個數一致；成績明顯低於「記牢」時說明原因；學習紀錄多了早就會的個數、最近一次小考，月初先打開有紀錄的月份。
- **內容**：多 244 句拆解說明、357 個字查得到意思，連載小說前 22 集排得比較密。
- **速度**：全書、短文單字與字首字根改成同時讀取，打開更快。

沒有需要決定的重大決策。

以前的摘要：[前四次](https://github.com/Jyunlion/english_vocabulary/blob/db1c7a8/docs/autopilot.md#執行摘要)、[第五次](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#執行摘要)。

### 目前做得到的
- **每天的份**：打開就有「開始」，複習和新單字穿插，隨時離開都接得回來；常常只做一部分時提議把一輪改小。
- **學完日期**：照實際的步調或自己選的一週幾天推算；填了考試日期，會寫來不來得及、怎麼調才學得完。
- **看得到成果**：最近新學與記牢幾個、第一週的單字還記得幾個、每天的學習紀錄。
- **練習**：小考、詞性、介系詞、搭配、意思相近的單字、聽句子、猜書外的字、字首字根。
- **閱讀**：433 篇自己寫的短文（其中 77 集是連載小說），附閱讀測驗與填空；也可以貼自己的文章。
- **穩定**：斷網、主機或資料庫停擺時照常學，紀錄不丟；手機和電腦接著學。

### 驗證
- PR 283 到 297 的程式差異整份檢查過，沒有發現問題；CI 用 Chromium 與 WebKit 都通過。
- 從線上版本更新到 PR 297 演練過：做到一半換版，學過的單字和紀錄都在。之後多一個：00042（PR 312），記下閱讀題是不是用聽的，舊版不受影響。
- 模擬使用者試用做完 83 輪，阻擋的問題都已修正。
- 收尾前另外做過：23 個畫面的無障礙掃描、約 2,500 步隨機操作、52 天的個數比對、連續 34 天逐天看首頁、抽查 170 題與 400 多句說明，除了 PR 298 修正的一個標題，沒有找到別的問題。

### 已知的問題與限制
- 主要流程用 WebKit 與 Chromium 測過，還沒有用真的手機和螢幕閱讀器測過。
- 短文、句子、題目和說明都是 AI 寫的，由另外的 AI 校對過，沒有真人校對。
- iPhone SE 用瀏覽器打開、字又放到最大時，第一次介紹字首的卡片要捲一下才看得到拆字。
- 填過考試日期後，新版下載的備份檔不能還原到 PR 193；學習紀錄不受影響。
