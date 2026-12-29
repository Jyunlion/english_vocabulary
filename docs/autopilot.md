# 自主開發紀錄

- 狀態：已結束（第七次，2026-12-29 08:35 到 13:37，擁有者說「這批做完，先停止自主開發」）；功能都已上線（2026-12-29，[PR 370](https://github.com/Jyunlion/english_vocabulary/pull/370)）
- 優先方向：
  - 每天用手機打開（擁有者 2026-12-22 提出）。
  - 畫面「用視覺層次和 signifier 引導，不要加過多說明文字」，也寫進畫面開發規則（擁有者 2026-12-29 提出，這次的主軸）。

## 排程
- 自動繼續：無（自主開發結束時已刪除）
- 每週研究：英文字彙：每週研究（`trig_01DsVnqLj9s6gWg35JBB943M`，每週六 14:51，台北時間）

## 開發速度
擁有者 2026-12-29 同意。和 `wf-autopilot` 不同時以這裡為準，收尾整理文件時要保留這一節。

- **使用者測試一律在背景跑**（Claude Code 的 Agent 加 `run_in_background: true`），用自己的連接埠、資料庫和建置。開始後馬上回去做下一項，不停下來等結果。
- **同時做 2～3 項**，同一個類別也可以，但不能改到同一個畫面或檔案。每個子代理用自己的 git worktree（工具的隔離模式不能用時，自己用 `git worktree add` 建）、連接埠和測試資料庫。測試因為搶 CPU 而逾時，就降為 2 項。
- **小改動每 3～5 項合成一個 PR**，每項一個 commit。做好的不等還沒做完的；`develop` 壞掉、資料遺失和資安問題單獨先修。
- **比較基準**（第七次，約 5 小時、34 個 PR）：一次只做一項；第 93 輪使用者測試讓開發停了約 21 分鐘；每個 PR 從開到合併平均約 3 分鐘。下次結束時用同樣的方法量一次，記在批次紀錄。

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
這次要做的，驗收條件都一樣：說明文字換成版面、圖形或狀態，看得懂、按得到，錯誤和後果仍寫清楚。

| # | 需求 | 狀態 |
|---|------|------|
| 695 | 把「視覺層次和 signifier 優先，少用說明文字」寫進畫面開發規則 | 完成，[PR 333](https://github.com/Jyunlion/english_vocabulary/pull/333) |
| 696 | 「今天」：步數、進度、學完日期改用大字與圖形，說明句拿掉 | 完成，[PR 333](https://github.com/Jyunlion/english_vocabulary/pull/333) |
| 697 | 單字卡與完成畫面 | 完成，[PR 334](https://github.com/Jyunlion/english_vocabulary/pull/334) |
| 698 | 學過的單字與學習紀錄 | 完成，[PR 335](https://github.com/Jyunlion/english_vocabulary/pull/335) |
| 699 | 全書、挑早就會的、短文 | 完成，[PR 337](https://github.com/Jyunlion/english_vocabulary/pull/337) |
| 700 | 練習與小考 | 完成，[PR 338](https://github.com/Jyunlion/english_vocabulary/pull/338) |
| 701 | 匯入與備份、設定 | 完成，[PR 338](https://github.com/Jyunlion/english_vocabulary/pull/338) |
| 702 | 請沒看過網站的人試用，記錄每件事不看說明能不能完成 | 完成，第 86 輪：10 個目標有 9 個不看說明就完成 |
| 703 | 照新版 `wf-design` 重看主要流程和所有畫面，次要的資訊與操作改用 Hover Reveal（擁有者 12-29 09:12） | 完成，[PR 339](https://github.com/Jyunlion/english_vocabulary/pull/339) |
| 704 | 修正第 86 輪發現的 9 個問題 | 完成，[PR 342](https://github.com/Jyunlion/english_vocabulary/pull/342) |
| 705 | 每天的份直接點一列就改；提醒、設定與搜尋剩下的說明句 | 完成，[PR 343](https://github.com/Jyunlion/english_vocabulary/pull/343) |
| 706 | 放大字、深色、橫放、離線與讀不到資料時各看一遍，重複的句子合成一句 | 完成，[PR 344](https://github.com/Jyunlion/english_vocabulary/pull/344) |
| 707 | 練習附英文示範，留下句子後看得到存到哪裡 | 完成，[PR 345](https://github.com/Jyunlion/english_vocabulary/pull/345) |
| 708 | 修正第 87 輪發現的 9 個問題 | 完成，[PR 346](https://github.com/Jyunlion/english_vocabulary/pull/346) |
| 709 | 練習的答案不重複列；標出正在填的格子；小考沒答完不凸顯交卷 | 完成，[PR 347](https://github.com/Jyunlion/english_vocabulary/pull/347) |
| 710 | 單字說明先列中文意思；匯入結果用圖示和數字；說明頁的重點分段 | 完成，[PR 348](https://github.com/Jyunlion/english_vocabulary/pull/348) |
| 711 | 更新通知改成這一輪的內容，點了直接到那個畫面 | 完成，[PR 349](https://github.com/Jyunlion/english_vocabulary/pull/349) |
| 712 | 換一種使用者試用（只用電腦鍵盤、或常用聽的），找出下一批要改的 | 完成，第 88 輪（電腦和手機交替用） |
| 713 | 修正第 88 輪試用發現的問題：學完日期、搜尋、小考的按鍵、用詞 | 完成，[PR 350](https://github.com/Jyunlion/english_vocabulary/pull/350) |
| 714 | 「今天」和學習紀錄再看一次主次，合併重複的數字；導覽標出屬於哪一個 | 完成，[PR 351](https://github.com/Jyunlion/english_vocabulary/pull/351) |
| 715 | 修正第 89 輪試用發現的問題：學完日期、書外的字、用詞 | 完成，[PR 352](https://github.com/Jyunlion/english_vocabulary/pull/352) |
| 716 | 從「今天」就找得到用聽的 | 完成，[PR 353](https://github.com/Jyunlion/english_vocabulary/pull/353) |
| 717 | 每個練習和短文畫面，再看一次第一眼看得出下一步：會展開的小按鈕加箭頭 | 完成，[PR 354](https://github.com/Jyunlion/english_vocabulary/pull/354) |
| 718 | 換沒用過網站的人只看截圖，說出每個畫面哪裡能按、按了會怎樣，找出看不出來的 | 完成，第 90 輪，[PR 355](https://github.com/Jyunlion/english_vocabulary/pull/355) |
| 719 | 用同一種看截圖的方法檢查練習、做完和電腦畫面 | 完成，[PR 356](https://github.com/Jyunlion/english_vocabulary/pull/356) |
| 720 | 練習和小考的結果分得出先按哪個按鈕 | 完成，[PR 357](https://github.com/Jyunlion/english_vocabulary/pull/357) |
| 721 | 換一個角色試用（第 91 輪），再看一次先前的問題 | 完成，常常三天就放棄的人，第一次打開 |
| 722 | 打開和做完時先看到小說的下一集 | 完成，[PR 358](https://github.com/Jyunlion/english_vocabulary/pull/358) |
| 723 | 第 91 輪其他看不懂的：還剩幾個、忘過的個數、練習清單的箭頭、例句能點 | 完成，[PR 359](https://github.com/Jyunlion/english_vocabulary/pull/359) |
| 724 | 「今天」往下滑太長，次要的收起來 | 完成，[PR 360](https://github.com/Jyunlion/english_vocabulary/pull/360) |
| 725 | 還沒有內容的畫面都給下一步的按鈕，不只寫一句話 | 完成，[PR 361](https://github.com/Jyunlion/english_vocabulary/pull/361) |
| 726 | 電腦大小的每個畫面，再看一次第一眼看得出下一步 | 完成，[PR 362](https://github.com/Jyunlion/english_vocabulary/pull/362) |
| 727 | 搜尋、單字說明、自己貼文章的畫面，再看一次按鈕主次；會離開這頁的列都有 `>`，會展開的都用 `⌄` | 完成，[PR 363](https://github.com/Jyunlion/english_vocabulary/pull/363) |
| 728 | 第 92 輪試用（第一次使用、不熟電腦的人）和修正 | 完成，[PR 364](https://github.com/Jyunlion/english_vocabulary/pull/364) |
| 729 | 「調整每天的份」不用「一輪」也看得懂；設定、匯入、提醒再看一次 | 完成，[PR 365](https://github.com/Jyunlion/english_vocabulary/pull/365) |
| 730 | 平板和橫放的畫面，按鈕主次和手機一致 | 完成，看過截圖，不用改 |
| 731 | 單字卡從第一張到做完，再看一次每一步第一眼看得出下一步 | 完成，看過，不用改 |
| 732 | 電腦上，單字卡例句的書籤改成移過去才出現 | 完成，[PR 366](https://github.com/Jyunlion/english_vocabulary/pull/366) |
| 733 | 答題中、答錯、登入和貼文章的畫面，再看一次按鈕主次和說明 | 完成，[PR 367](https://github.com/Jyunlion/english_vocabulary/pull/367) |
| 734 | 第 93 輪試用（把紙本書攤在旁邊學的人，學了半年）和修正 | 完成，[PR 368](https://github.com/Jyunlion/english_vocabulary/pull/368) |
| 735 | 全部的練習：每一列都有「練習」按鈕，不用先猜要不要展開 | 完成，[PR 369](https://github.com/Jyunlion/english_vocabulary/pull/369) |
| 736 | 沒訊號、讀取中和出錯的畫面，看得出發生什麼事、下一步按哪裡 | 完成，看過，不用改 |

#1 到 #694 都已結案。完成的功能與規則寫在[設計](design.md)、[API](api.md) 和[架構](architecture.md)；逐項內容、驗收條件與 PR 看當時的清單：

- [#1 到 #239](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#需求清單)
- [#240 到 #287](https://github.com/Jyunlion/english_vocabulary/blob/31c824c2755842c81878a41229669c5a1b6a6d6f/docs/autopilot.md#需求清單)（#281、#285 到 #287 在 [PR 156](https://github.com/Jyunlion/english_vocabulary/pull/156) 完成）
- [#288 到 #457](https://github.com/Jyunlion/english_vocabulary/blob/a37c523/docs/autopilot.md#需求清單)
- [#458 到 #545](https://github.com/Jyunlion/english_vocabulary/blob/6898d3d/docs/autopilot.md#需求清單)
- [#546 到 #584](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#需求清單)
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
| 2026-12-29 | 第七次自主開發：#695 到 #736，PR 333 到 369 | 第 151 到 184 批，2026-12-29 上線（[PR 370](https://github.com/Jyunlion/english_vocabulary/pull/370)） |

逐批紀錄見[整理前的版本](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#循環紀錄)。

## 需要你處理
- 無

## 提案（未實作）
- 無

## 執行摘要
第七次的主軸是「用視覺層次和 signifier 引導，不要加過多說明文字」，逐項和 PR 看上面的需求清單。都已上線（2026-12-29，[PR 370](https://github.com/Jyunlion/english_vocabulary/pull/370)）。

- **規則**：寫進[設計](design.md)。去另一頁用 `>`，原地展開用 `⌄`，底線只給連結；一個畫面只有一個深色按鈕；次要的資訊與操作在電腦上移過去才出現，手機直接看得到。
- **每天的份**：「今天」用大字、刻度和長條取代說明句；不再寫「一輪」，改成每天最多幾個、幾分鐘；加學的單字可以取消；做完後只推薦一篇連載小說。
- **單字卡與完成畫面**：說明句改成圖示和數字；第一天記得第一個單字之後才顯示還剩幾個；書本頁碼點了就到那一頁。
- **全書、短文、練習、小考**：每一種練習都有「練習」按鈕；答對和答錯有圖示；沒答完的小考不凸顯交卷；空的畫面都有下一步。
- **修正的錯誤**：做完的練習再點進去，成績會變成都記得了（[PR 368](https://github.com/Jyunlion/english_vocabulary/pull/368)）。

第六次改了什麼、怎麼驗證，看[當時的摘要](https://github.com/Jyunlion/english_vocabulary/blob/9b2f5343ed9c714a00caef044896bb052f53ff26/docs/autopilot.md#執行摘要)；更早的：[前四次](https://github.com/Jyunlion/english_vocabulary/blob/db1c7a8/docs/autopilot.md#執行摘要)、[第五次](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#執行摘要)。網站現在做得到什麼，看[設計](design.md)。

### 驗證
- 每個 PR 的 CI 都用 Chromium 與 WebKit 通過；最後一批單元測試 517 個、e2e 6 個通過。
- 上線版本之後的前後端程式差異分段看過，著重邏輯，只找到上面那個成績的錯誤。
- 在測試站隨機亂按約 2,500 步（手機、320 px、電腦寬度），沒有程式錯誤、伺服器錯誤、空白頁或跑版。
- 模擬使用者試用做到第 93 輪，採納的問題都已修正。
- 演練過從上線前的版本升級到 PR 325；之後沒有新的 migration（最新 00046）。

### 已知的問題與限制
- 主要流程用 WebKit 與 Chromium 測過，還沒有用真的手機和螢幕閱讀器測過。
- 短文、句子、題目和說明都是 AI 寫的，由另外的 AI 校對過，沒有真人校對。
- iPhone SE 用瀏覽器打開、字又放到最大時，第一次介紹字首的卡片要捲一下才看得到拆字。
- 填過考試日期後，新版下載的備份檔不能還原到 PR 193；學習紀錄不受影響。
