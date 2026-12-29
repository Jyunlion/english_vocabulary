# 自主開發紀錄

- 狀態：已結束（第八次，擁有者 2026-12-29 19:35 說「開始自主開發，這次一樣從畫面設計為主」，23:15 說「第七批結束後就停止自主開發」）；第八次的改動都在 `develop`，還沒上線
- 優先方向：
  - 每天用手機打開（擁有者 2026-12-22 提出）。
  - 畫面「用視覺層次和 signifier 引導，不要加過多說明文字」，也寫進畫面開發規則（擁有者 2026-12-29 提出，第七、八次的主軸）。

## 排程
- 自動繼續：無（這次結束時已刪除，下次開始時重建）
- 每週研究：英文字彙：每週研究（`trig_01DsVnqLj9s6gWg35JBB943M`，每週六 14:51，台北時間）

## 開發速度
擁有者 2026-12-29 同意。和 `wf-autopilot` 不同時以這裡為準，收尾整理文件時要保留這一節。

- **使用者測試不單獨跑**，用自己的連接埠、資料庫和建置。這個環境就算加 `run_in_background: true`，主流程仍會等到同一次派出的子代理全部結束（第八次實測），所以和其他項目一起派出，並讓前一批的 CI 和合併在這段時間跑完。
- **同時做 2～3 項**，同一個類別也可以，但不能改到同一個畫面或檔案。每個子代理用自己的 git worktree（工具的隔離模式不能用時，自己用 `git worktree add` 建）、連接埠和測試資料庫。測試因為搶 CPU 而逾時，就降為 2 項。
- **小改動每 3～5 項合成一個 PR**，每項一個 commit。做好的不等還沒做完的；`develop` 壞掉、資料遺失和資安問題單獨先修。
- **下一批的分支從合併後的 `develop` 開**：疊在還沒合併的分支上，rebase 合併後 commit 編號會變，下一個 PR 就會衝突、CI 不跑（PR 380 等了 8 分鐘才發現）。非疊不可時，合併後把自己的 commit 重新 cherry-pick 到 `develop`。
- **最慢的一項決定整批的時間**：主流程要等同一次派出的子代理全部結束。第八次最長等了 37 分鐘。一批裡每一項的份量要相近，超過 25 分鐘的拆開。
- **下次比較用**：第七次與第八次的數字在[批次紀錄](#批次紀錄)。

## 類別
- 手機與上線：部署、從手機開啟、主畫面圖示、載入速度
- 學習體驗：每日學習、複習、發音、進度
- 書的內容：整理、校對與匯入各章（內容檔只放在專案檔案區，不進這個 repo）
- 維運與品質：備份、安全、測試、文件

## 需求清單
第七次把說明文字減到最少後，剩下的問題是構圖：每頁都是一樣粗細的橫線清單，主要的東西不突出。這次重新安排版面。驗收條件都一樣：第一眼看得出這頁最重要的是什麼、主要動作不用捲動就按得到；320 px、放大字、深色和電腦寬度都不跑版；沒有功能消失。

| # | 類別 | 類型 | 需求 | 狀態 | PR |
|---|------|------|------|------|----|
| 737 | 手機與上線 | 功能 | 導覽改成四個有圖示的入口（今天、全書、練習、紀錄），手機放在畫面下方拇指按得到的地方 | 完成 | [PR 377](https://github.com/Jyunlion/english_vocabulary/pull/377) |
| 738 | 書的內容 | 功能 | 「全書」改成一眼看完的地圖：每一章一格，看得出學到哪裡；常用工具不再各佔一整列 | 完成 | [PR 377](https://github.com/Jyunlion/english_vocabulary/pull/377) |
| 739 | 學習體驗 | 功能 | 單字卡用滿手機畫面：看答案前單字更大、放在視線中間，下半部不再空白 | 完成 | [PR 377](https://github.com/Jyunlion/english_vocabulary/pull/377) |
| 740 | 學習體驗 | 功能 | 「今天」的個數排成等寬的欄，不會落單換行；下面的次要項目分出輕重，頁面變短 | 完成 | [PR 378](https://github.com/Jyunlion/english_vocabulary/pull/378) |
| 741 | 書的內容 | 功能 | 字首字根一覽表可以直接跳到某個字母，一個畫面看得到更多個 | 完成 | [PR 378](https://github.com/Jyunlion/english_vocabulary/pull/378) |
| 742 | 學習體驗 | 功能 | 「學過的單字」專心放練習，「學習紀錄」專心放成績，同一張卡不出現兩次 | 完成 | [PR 378](https://github.com/Jyunlion/english_vocabulary/pull/378) |
| 743 | 手機與上線 | 功能 | 電腦寬螢幕用到兩側空間，不只是放大的手機版面 | 完成 | [PR 379](https://github.com/Jyunlion/english_vocabulary/pull/379) |
| 745 | 書的內容 | 功能 | 章節頁和單字清單：按鈕收成一組，單字清單一個畫面看得到更多個 | 完成 | [PR 378](https://github.com/Jyunlion/english_vocabulary/pull/378) |
| 746 | 學習體驗 | 功能 | 練習的題目和小考用滿畫面，和每天的單字卡同一種樣子；選練法和開始的按鈕在拇指按得到的地方 | 完成 | [PR 379](https://github.com/Jyunlion/english_vocabulary/pull/379) |
| 747 | 書的內容 | 功能 | 短文清單、閱讀頁、連續播放、搜尋的版面分出輕重；紀錄裡同一個字根合在一起 | 完成 | [PR 379](https://github.com/Jyunlion/english_vocabulary/pull/379) |
| 748 | 學習體驗 | 功能 | 閱讀測驗、段落填空、文意選填和練習的題目同一種版面 | 完成 | [PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 749 | 學習體驗 | 功能 | 做完今天的份、登入、斷網、出錯等其餘畫面跟上新版面 | 完成 | [PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 751 | 書的內容 | 功能 | 電腦上讀短文時，查字的說明放在文章右邊，不從下面蓋住；搜尋結果用到寬螢幕 | 完成 | [PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 752 | 學習體驗 | 功能 | 單字說明分出主次：先意思和拆解，例句、搭配、同字根和自己的記法各有固定位置 | 完成 | [PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 753 | 手機與上線 | 功能 | 手機上像 app：狀態列顏色跟著畫面、按下去有反應、讀取中先畫出版面、換頁不閃 | 完成 | [PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 754 | 維運與品質 | 品質 | 第 97 輪試用（用不出來的 PM）、請沒參與的人重看所有畫面、檢查第四到五批的程式 | 完成 | 紀錄在 [user-feedback.md](user-feedback.md) |
| 755 | 學習體驗 | 功能 | 四選一作答前後題目和選項不移動，說明接在下面；選練法先列四種 | 完成 | [PR 382](https://github.com/Jyunlion/english_vocabulary/pull/382) |
| 756 | 書的內容 | 功能 | 「全書」在手機上收起學完的部分，正在學的提早出現；中文搜尋也列出常用字和找到的原因 | 完成 | [PR 382](https://github.com/Jyunlion/english_vocabulary/pull/382) |
| 757 | 書的內容 | 功能 | 短文的單字改用細底線，只有這兩週忘過的加粗；讀完後下一步整塊看得到 | 完成 | [PR 382](https://github.com/Jyunlion/english_vocabulary/pull/382) |
| 758 | 學習體驗 | 功能 | 完成畫面、紀錄的數字、「今天」最下面、練習的格子各統一成一種樣子；修 8 個程式檢查找到的問題 | 完成 | [PR 382](https://github.com/Jyunlion/english_vocabulary/pull/382) |
| 759 | 學習體驗 | 功能 | 答案卡：「意思相近，怎麼分」不被評分鈕蓋住，沒有搭配的單字也看得到前後接什麼 | 完成 | [PR 383](https://github.com/Jyunlion/english_vocabulary/pull/383) |
| 760 | 手機與上線 | 功能 | 設定、貼文章、留下來的句子不再像預設的表單；深色模式的亮塊降低亮度 | 完成 | [PR 383](https://github.com/Jyunlion/english_vocabulary/pull/383) |
| 761 | 維運與品質 | 品質 | 第 98 輪試用：看第六批的新版面 | 完成 | 紀錄在 [user-feedback.md](user-feedback.md)，小修正在 [PR 383](https://github.com/Jyunlion/english_vocabulary/pull/383) |
| 750 | 維運與品質 | 品質 | 第 95 輪（第一次用、手機）與第 96 輪（午休用電腦）試用，並檢查第一到三批的程式 | 完成 | [user-feedback.md](user-feedback.md)、[PR 381](https://github.com/Jyunlion/english_vocabulary/pull/381) |
| 744 | 維運與品質 | 品質 | 第 94 輪試用：請沒看過新版面的人用 | 完成 | 紀錄在 [user-feedback.md](user-feedback.md) |

#1 到 #736 都已結案。完成的功能與規則寫在[設計](design.md)、[API](api.md) 和[架構](architecture.md)；逐項內容、驗收條件與 PR 看當時的清單：

- [#1 到 #239](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#需求清單)
- [#240 到 #287](https://github.com/Jyunlion/english_vocabulary/blob/31c824c2755842c81878a41229669c5a1b6a6d6f/docs/autopilot.md#需求清單)（#281、#285 到 #287 在 [PR 156](https://github.com/Jyunlion/english_vocabulary/pull/156) 完成）
- [#288 到 #457](https://github.com/Jyunlion/english_vocabulary/blob/a37c523/docs/autopilot.md#需求清單)
- [#458 到 #545](https://github.com/Jyunlion/english_vocabulary/blob/6898d3d/docs/autopilot.md#需求清單)
- [#546 到 #584](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#需求清單)
- [#695 到 #736](https://github.com/Jyunlion/english_vocabulary/blob/a0b8bf1/docs/autopilot.md#需求清單)
- #585 到 #694 沒有集中的清單，看[每個 PR 的內容](https://github.com/Jyunlion/english_vocabulary/blob/bf96734/docs/autopilot.md#批次紀錄)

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
| 407 | 複習間隔照個人紀錄調整 | 不做：模擬 540 天、5 種忘記速度。忘得快的人記得的比例只多 3 到 5 個百分點，卻要晚 17 到 83 天學完，最後記得的單字一樣多；忘得慢的人少複習 8% 到 16%，但記得的略少 |
| 550 | 少見字留到最後再學 | 不做：書裡標少見的只有 225 個（12%），其他單字大約只早三個星期學完；短文和小說照書的順序打開，跳過少見字會卡住。想先學的單字可以按「今天就學」，會的按「早就會了」。第 84 輪後改成可以一個一個「放到最後再學」（PR 324），仍不整批處理 |
| 667 | 小說一次連著顯示好幾集 | 不做：集數照學過的單字打開，一集短才能剛開始就常常有下一集；連著看時收起前情提要就不用重讀 |
| 686 | 每天的份混入看中文想英文 | 部分採納：改成每天推薦的練習（PR 323）。想出英文比認得難得多，混進去會把看得懂的判成忘記，複習量變多 |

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
| 2026-12-24 | 意思相近的單字自成一組練習，不排進每天的複習 | 要兩個以上都學過才問得出差別；避免每天的份變多 | [PR 148](https://github.com/Jyunlion/english_vocabulary/pull/148) |
| 2026-12-24 | 練習只留一個開始按鈕，其他種類和設定都收起來 | 第一次使用的人說，每天的份以外選擇太多是最可能放棄的原因；一次列九種時，不熟電腦的人不敢選（取代 [PR 149](https://github.com/Jyunlion/english_vocabulary/pull/149) 先列三種的做法） | [PR 155](https://github.com/Jyunlion/english_vocabulary/pull/155) |
| 2026-12-25 | 加入「猜書外的字」，考書裡沒有的字 | 擁有者同意擴充學習方法；字首字根學會後能用在沒背過的字，是這本書最大的好處 | [PR 215](https://github.com/Jyunlion/english_vocabulary/pull/215) |
| 2026-12-25 | 考試日期和一週來幾天存到伺服器；沒選過時用最近實際來的天數推算 | 換裝置就不見；預設每天來太樂觀。做到一半的練習仍留在那台裝置，要同步得多存很多狀態 | [PR 213](https://github.com/Jyunlion/english_vocabulary/pull/213) |
| 2026-12-25 | 加入連載小說，每學 25 個單字多一集；還沒輪到的集數只寫還差幾個單字，不能先打開 | 測試裡的人說最想要的是固定兩三天一集；先讀完就沒有回來的理由，也會遇到還沒學的單字 | [PR 219](https://github.com/Jyunlion/english_vocabulary/pull/219)、[PR 220](https://github.com/Jyunlion/english_vocabulary/pull/220) |
| 2026-12-25 | 中文意思固定放在單字正下方、拆字的上面 | 位置會變時每張都要重新找，字放大時還會被按鈕蓋住；先看拆解沒有比較好記（#95） | [PR 224](https://github.com/Jyunlion/english_vocabulary/pull/224) |
| 2026-12-26 | 「記牢了」改成下次複習排到 21 天以後就算，比原本寬 | 和評分按鈕寫的天數用同一個標準；原本寫著 27 天後再考卻不算記牢，讓人覺得努力沒有被算進去 | [PR 241](https://github.com/Jyunlion/english_vocabulary/pull/241) |
| 2026-12-26 | 每輪從「先複習完再學新的」改成每複習 10 個穿插 3 個新單字 | 只有五分鐘的日子一個新單字都碰不到。模擬 90 天，平日 15 步、週末做完的人從學過 370 個變 436 個；每天都做完的人不變 | [PR 262](https://github.com/Jyunlion/english_vocabulary/pull/262) |
| 2026-12-28 | 搜尋框打數字時一律當成書的頁碼，0 開頭的三位數當成 MP3 編號 | 把紙本書攤在旁邊學的人最常這樣找 | [PR 318](https://github.com/Jyunlion/english_vocabulary/pull/318) |
| 2026-12-29 | 單字可以一個一個放到最後再學，短文不等它 | 有些字現在用不到，不想每天卡在那裡；整批跳過少見字會讀不懂短文，所以只讓人自己選 | [PR 324](https://github.com/Jyunlion/english_vocabulary/pull/324) |

## 批次紀錄
每次自主開發一列；進行中的批次照 `wf-autopilot` 的範本逐批記。

| 日期 | 範圍 | 結果 |
|------|------|------|
| 2026-12-22 到 12-23 | 第一次自主開發：#1 到 #169，PR 3 到 103 | 2026-12-23 上線（[PR 104](https://github.com/Jyunlion/english_vocabulary/pull/104)） |
| 2026-12-23 | 第二次自主開發：#170 到 #239，PR 105 到 139 | 2026-12-23 上線（[PR 141](https://github.com/Jyunlion/english_vocabulary/pull/141)） |
| 2026-12-24 到 12-25 | 第三次自主開發：#240 到 #401，PR 144 到 192 | 2026-12-25 上線（[PR 193](https://github.com/Jyunlion/english_vocabulary/pull/193)） |
| 2026-12-25 | 第四次自主開發：#402 到 #490，PR 194 到 224 | 第 51 到 72 批，2026-12-28 上線（[PR 277](https://github.com/Jyunlion/english_vocabulary/pull/277)） |
| 2026-12-26 | 第五次自主開發：#491 到 #584，PR 225 到 276 | 第 73 到 105 批，2026-12-28 上線（[PR 277](https://github.com/Jyunlion/english_vocabulary/pull/277)） |
| 2026-12-28 到 12-29 | 第六次自主開發：#585 到 #694，PR 283 到 327 | 第 106 到 150 批，2026-12-29 上線（[PR 331](https://github.com/Jyunlion/english_vocabulary/pull/331)）；[每個 PR 的內容](https://github.com/Jyunlion/english_vocabulary/blob/bf96734/docs/autopilot.md#批次紀錄) |
| 2026-12-29 | 第七次自主開發：#695 到 #736，PR 333 到 369 | 第 151 到 184 批，2026-12-29 上線（[PR 370](https://github.com/Jyunlion/english_vocabulary/pull/370)）。約 5 小時、42 項、34 個 PR，程式與測試約改 5,300 行；每次停下來等最多 21 分鐘 |
| 2026-12-29 | 第八次自主開發：#737 到 #761，PR 376 到 383 | 7 批，還沒上線。約 4 小時 30 分鐘、25 項、7 個 PR，約改 11,600 行；每次停下來等最多 37 分鐘。每一項比第七次大（整頁重排），所以項數不能直接比；端對端測試點得太快造成的 CI 失敗多花約 40 分鐘 |

逐批紀錄見[整理前的版本](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#循環紀錄)。

## 需要你處理
- 無

## 提案（未實作）
第 98 輪試用留下的，下次開始時先看：

- 搜尋「商業」找不到商業短文；「權限」「專案」沒有結果，也不建議「授權」這類相近的字。
- 「常忘記的」寫「還剩 13 個，再問 2 個」，練習頁卻寫「還剩 15 個」。
- 看一眼連載就離開後，「還有時間的話」的位置換成別的練習。
- 考完小考再按「小考」，出現的是剛才的成績，不是新的考試。
- 小考寫學過 1,318 個、「今天」寫 1,327 個：小考不重複算同一個字，成績頁沒有寫明。

## 執行摘要
第八次的主軸是構圖：說明文字已經很少，這次讓每個畫面第一眼就看得出最重要的是什麼。逐項和 PR 看上面的需求清單，規則寫進[設計](design.md)。都在 `develop`，還沒上線。

- **導覽與全書**：手機下方四個入口；全書是一張地圖，學完的收成一列，正在學的在第一個畫面。
- **每天的份**：單字用滿畫面；答案卡第一個畫面就看得到意思、拆解、例句、搭配和「怎麼分」；學新單字時每張都有進度。
- **練習**：格子按了就開始；四選一作答前後題目和選項不移動；答完的句子可以留下來。
- **搜尋**：中文也找得到常用字，寫出是因為哪個字；書以外的字附短文裡的句子。
- **短文**：單字改用細底線，只有這兩週忘過的加粗；電腦上查字的說明在文章旁邊。
- **其餘畫面**：完成畫面、紀錄、設定、登入、貼文章、留下來的句子、斷網與出錯都是同一種樣子。
- **修正的錯誤**：手機查字的說明被導覽蓋住；練習用到幾小時前的清單；短文裡的單字狀態最多舊 24 小時；空白鍵會把小考交出去；天天來的人換日後少一天。

第七次改了什麼、怎麼驗證，看[當時的摘要](https://github.com/Jyunlion/english_vocabulary/blob/5bac3c3/docs/autopilot.md#執行摘要)；第六次改了什麼、怎麼驗證，看[當時的摘要](https://github.com/Jyunlion/english_vocabulary/blob/9b2f5343ed9c714a00caef044896bb052f53ff26/docs/autopilot.md#執行摘要)；更早的：[前四次](https://github.com/Jyunlion/english_vocabulary/blob/db1c7a8/docs/autopilot.md#執行摘要)、[第五次](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#執行摘要)。網站現在做得到什麼，看[設計](design.md)。

### 驗證
- 每個 PR 的 CI 都用 Chromium 與 WebKit 通過；最後一批單元測試 609 個、e2e 6 個通過。
- 模擬使用者試用第 94 到 98 輪（5 種人），採納的問題大多已修正，剩下的在[提案](#提案未實作)。
- 請沒參與設計的人看過所有畫面，12 個建議都做了；第一到五批的程式由另外的人檢查過，第六、七批還沒有。
- 沒有新的 migration（最新 00046）。

### 已知的問題與限制
- 主要流程用 WebKit 與 Chromium 測過，還沒有用真的手機和螢幕閱讀器測過。
- 短文、句子、題目和說明都是 AI 寫的，由另外的 AI 校對過，沒有真人校對。
- iPhone SE 用瀏覽器打開、字又放到最大時，第一次介紹字首的卡片要捲一下才看得到拆字。
- 填過考試日期後，新版下載的備份檔不能還原到 PR 193；學習紀錄不受影響。
