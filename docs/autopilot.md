# 自主開發紀錄

- 狀態：已結束（第九次，2026-12-30 10:25 到 14:45，擁有者說「第八批完成後，就結束自主開發」）；第八、九次的改動已在 2026-12-30 上線（[PR 397](https://github.com/Jyunlion/english_vocabulary/pull/397)）
- 優先方向：
  - 每天用手機打開（擁有者 2026-12-22 提出）。
  - 畫面「用視覺層次和 signifier 引導，不要加過多說明文字」，也寫進畫面開發規則（擁有者 2026-12-29 提出，第七到九次的主軸）。

## 排程
- 自動繼續：無（結束時已刪除）
- 每週研究：英文字彙：每週研究（`trig_01DsVnqLj9s6gWg35JBB943M`，每週六 14:51，台北時間）

## 開發速度
擁有者 2026-12-29 同意，2026-12-31 再加三項（讀檔、20 分鐘先交、先派工）。和 `wf-autopilot` 不同時以這裡為準，收尾整理文件時要保留這一節。

- **使用者測試不單獨跑**，用自己的連接埠、資料庫和建置。這個環境就算加 `run_in_background: true`，主流程仍會等到同一次派出的子代理全部結束（第八次實測），所以和其他項目一起派出，並讓前一批的 CI 和合併在這段時間跑完。
- **同時做 2～3 項**，同一個類別也可以，但不能改到同一個畫面或檔案。每個子代理用自己的 git worktree（工具的隔離模式不能用時，自己用 `git worktree add` 建）、連接埠和測試資料庫。測試因為搶 CPU 而逾時，就降為 2 項。
- **小改動每 3～5 項合成一個 PR**，每項一個 commit。做好的不等還沒做完的；`develop` 壞掉、資料遺失和資安問題單獨先修。
- **下一批的分支從合併後的 `develop` 開**：疊在還沒合併的分支上，rebase 合併後 commit 編號會變，下一個 PR 就會衝突、CI 不跑（PR 380 等了 8 分鐘才發現）。非疊不可時，合併後把自己的 commit 重新 cherry-pick 到 `develop`。
- **最慢的一項決定整批的時間**：主流程要等同一次派出的子代理全部結束。第八次最長等了 37 分鐘，第九次有一批三項各花 22、29、33 分鐘。一批裡每一項的份量要相近，預估超過 25 分鐘的先拆開；派工時寫明做到 20 分鐘就收尾，交出已完成且驗證過的部分，並列出沒做的，排進下一批。
- **只讀需要的部分**：先用 `rg -n` 找位置，再用 `sed -n` 讀那幾行，不要整份印出來；測試只印失敗的部分和最後的統計。讀進來的內容之後每一步都要重讀，第九次抽查約一小時，讀檔和搜尋占指令輸出的 76%。派工時把這條寫進給子代理的說明。
- **先派工，再等檢查**：派子代理的同一則回覆裡，不要在前面放會等待的指令（`sleep`、等 CI），子代理會等它跑完才開始（第九次晚了 2 分鐘）。
- **e2e 測試跑的時候不要切換分支**：測試檔讀的是工作目錄，切換後會和建置對不起來，看起來像壞掉（第九次）。用另外的 worktree 跑。
- **下次比較用**：第七次到第九次的數字在[批次紀錄](#批次紀錄)。

## 類別
- 手機與上線：部署、從手機開啟、主畫面圖示、載入速度
- 學習體驗：每日學習、複習、發音、進度
- 書的內容：整理、校對與匯入各章（內容檔只放在專案檔案區，不進這個 repo）
- 維運與品質：備份、安全、測試、文件

## 需求清單
### 直覺化盤點（2026-12-30，第九次已完成）
擁有者要求先盤點全部畫面，把還不夠直覺的加進清單。在 PR 384 的版面上看過所有頁面（390 px 為主，另抽看 320 px、深色、1366 px、沒有資料和斷網），用學了 48 天、420 個單字的測試資料。由上往下做。共同的驗收條件：遮住說明文字，第一次用的人仍看得出這裡是什麼、能按什麼；作法照[視覺引導優先](design.md#視覺引導優先少用說明文字)，不減少功能。

| # | 優先 | 畫面 | 現在的問題 | 改成 | 狀態 |
|---|------|------|------------|------|------|
| 762 | 高 | 四選一答完（各種練習） | 為什麼錯、怎麼拆解在「下一個」按鈕後面，390 px 只露出一行；選項排兩欄時，較長的單字會從中間斷行 | 答完第一個畫面就看得到關鍵的一段（拆解或理由），題目和選項仍不移動；單字不從中間斷開，放不下就改一欄 | 完成（[PR 386](https://github.com/Jyunlion/english_vocabulary/pull/386)） |
| 763 | 高 | 短文：對話、信件、公告 | 不管什麼體裁都是一樣的段落；對話每一句下面都重複一排「看翻譯、聽、書籤」，工具比內容還搶眼 | 看樣子就知道體裁：對話是左右兩邊的泡泡，信件有寄件人和主旨，公告像公告；點那一段才出現工具，但要留看得到的線索（第 86 輪有人找不到翻譯） | 完成（[PR 386](https://github.com/Jyunlion/english_vocabulary/pull/386)） |
| 764 | 高 | 自己的文章：刪除 | 按「刪除這篇」後，「確定刪除」出現在導覽列後面，看起來像沒反應 | 按了就刪，原位出現「復原」；和留下來的句子同一種做法 | 完成（[PR 386](https://github.com/Jyunlion/english_vocabulary/pull/386)） |
| 765 | 高 | 練習 | 15 個格子大小、粗細都一樣，下面「看清單」又把 11 個名稱列一次，只能逐一讀字 | 依用途分出輕重（要補救的、想換口味的），格子裡用小題目示意考什麼；清單併進同一組，不重複列。一格仍只有一個動作（第 95 輪） | 完成（[PR 387](https://github.com/Jyunlion/english_vocabulary/pull/387)） |
| 766 | 高 | 選練法 | 「看英文，想意思」「看中文和構詞，想單字」等最多 11 列文字，要讀完才分得出差別 | 每種練法畫成一張小題目（看到什麼、要答什麼），用這一組的單字當例子，看圖就能選 | 完成（[PR 387](https://github.com/Jyunlion/english_vocabulary/pull/387)） |
| 767 | 中 | 做完今天的份、做完後的「今天」 | 兩個畫面重複同一批內容；完成畫面還放複習方式的設定；看不出今天讓全書前進了多少 | 完成畫面只留成果和一個下一步，用進度條長出今天那一段來表示前進；再多做的收在一起，設定移回設定 | 完成（[PR 389](https://github.com/Jyunlion/english_vocabulary/pull/389)） |
| 768 | 中 | 全書（手機） | 還沒學的 60 多格全部攤開，約五個畫面高，只有名稱和數字；一覽表、留下來的句子、短文排在最下面 | 還沒學的 Part 和學完的一樣先收成一列；工具和短文往上移，捲一次就看得到 | 完成（[PR 389](https://github.com/Jyunlion/english_vocabulary/pull/389)） |
| 769 | 中 | 紀錄 | 月曆每天同一個顏色，看不出哪天做得多；「51 / 60」「每分鐘字數，之前 69」要讀字才懂；這個月的第四個數字落單換行 | 月曆用深淺表示做了多少（配數字給螢幕閱讀器）；比例和前後比較都畫成長條或箭頭；數字排滿不落單。退步仍不強調 | 完成（[PR 389](https://github.com/Jyunlion/english_vocabulary/pull/389)） |
| 770 | 中 | 小考結果 | 「大約記得 30 到 100 個」的長條要對照三段字，還要一句話說明怎麼評分才準 | 一條長條直接標出學過、記牢、小考推算三個位置，標籤貼著位置；看得懂後拿掉那句說明 | 完成（[PR 389](https://github.com/Jyunlion/english_vocabulary/pull/389)） |
| 771 | 中 | 短文裡查字 | 第一次點只露出單字和一行意思，發音和拆解要再點一次；上面那行小字根像標題 | 點一次就看到大字的意思、喇叭和拆解；更多內容往上拉或按展開 | 完成（[PR 387](https://github.com/Jyunlion/english_vocabulary/pull/387)） |
| 772 | 中 | 字首字根一覽表 | 列表前有四排控制，320 px 佔掉大半個畫面；「練習」「全部」「A」三塊深色一樣搶眼 | 搜尋和篩選合成一排，捲動後只留字母列；深色只給一個主要動作，選到的改用較輕的樣子 | 完成（[PR 387](https://github.com/Jyunlion/english_vocabulary/pull/387)） |
| 773 | 低 | 今天：調整每天的份 | 各個數的長條幾乎一樣長，看不出選多選少差在哪；建議調多的話寫了兩次 | 長條只畫出和現在的差距（早或晚多久），時間和日期一起變；建議只留一處。仍保留一列一種個數、按了就改（第 86 輪） | 完成（[PR 390](https://github.com/Jyunlion/english_vocabulary/pull/390)） |
| 774 | 低 | 全站：看不出能不能按 | 「念慢一點」像標題；練習完成畫面的「練別組」是底線文字；電腦上「邊看邊聽」「只用聽的」像一般的列 | 照 signifier 表改：速度用 1x／慢 的切換，其他用外框按鈕 | 完成（[PR 390](https://github.com/Jyunlion/english_vocabulary/pull/390)） |
| 775 | 低 | 沒有內容時 | 留下來的句子只寫「按書籤就會放在這裡」；文意選填湊不滿格數時只有一段字，沒有下一步 | 都用 `EmptyState`：畫出按下書籤的樣子，按鈕帶去讀一篇短文 | 完成（[PR 386](https://github.com/Jyunlion/english_vocabulary/pull/386)） |
| 776 | 低 | 搜尋結果 | 每一列都寫「還沒學」；常用字的意思和「找到 9 個單字」擠在同一句 | 狀態用和地圖一致的圖形，還沒學的不寫；常用字的意思自成一格，個數放標題旁 | 完成（[PR 389](https://github.com/Jyunlion/english_vocabulary/pull/389)） |
| 777 | 低 | 匯入與備份 | 三段都靠圖示加一句話說明，格式要求列在按鈕下面 | 只留選錯會失敗的格式，寫在選檔按鈕裡；備份、匯入、回報問題分出輕重 | 完成（[PR 386](https://github.com/Jyunlion/english_vocabulary/pull/386)） |

看過、這次不用改的：登入、每天的單字卡（題目、答案、新單字）、導覽、連續播放、段落填空、閱讀測驗的題目、章節頁、放到最後的單字、挑早就會的、貼文章、還沒匯入時的畫面、斷網時的「今天」、深色模式。書裡的說明文字多，是書本內容，不改。

### 試用與設計檢查找到的（第九次）
第 99、100 輪試用和一次沒參與設計的人重看全部畫面的結論，做法和上面相同。

| # | 優先 | 畫面 | 現在的問題 | 改成 | 狀態 |
|---|------|------|------------|------|------|
| 778 | 高 | 四選一題目 | 選項停在畫面中段，下面空著，每天要按幾十次卻按不到順手的位置；答完「為什麼」不夠突出，小手機看不到「答對了」 | 選項靠近畫面下方，答完縮小其他選項、把位置留給理由，按過的選項不移動 | 完成（[PR 391](https://github.com/Jyunlion/english_vocabulary/pull/391)） |
| 779 | 高 | 今天 | 做完今天的份後把每天新單字調多，馬上變回沒做完；「還在複習 今天 +8」和實際減少的個數對不起來；完成畫面沒寫什麼時候學完；按鈕下面兩句灰字佔掉短文的位置 | 調整從明天開始；記牢寫增加、還沒學寫減少；完成畫面寫學完的日期；原因畫在數字旁邊 | 完成（[PR 391](https://github.com/Jyunlion/english_vocabulary/pull/391)） |
| 780 | 中 | 短文清單與單字狀態 | 每篇三、四行小字像資料表；「早就會」和「還在複習」同一個半圈；信件裡「翻譯」太多 | 長短、測驗、類型用圖示；早就會有自己的圖示；信頭、稱呼、署名的翻譯合併；讀完後的格子改成一列一件 | 完成（[PR 391](https://github.com/Jyunlion/english_vocabulary/pull/391)） |
| 781 | 中 | 練習頁與選練法 | 推薦的和下面的格子像兩件事；小考藏在下面；「清單」不知道按了會怎樣；選練法上面空一大塊 | 推薦的那一格標出來；小考往上移；清單在格子下方展開；選練法第一個畫面看得到更多種 | 完成（[PR 392](https://github.com/Jyunlion/english_vocabulary/pull/392)） |
| 782 | 中 | 紀錄 | 數字區塊太多而且一樣大，「短文 79」連看兩次 | 月曆往上移，其他縮成一列，重複的只留一處 | 完成（[PR 392](https://github.com/Jyunlion/english_vocabulary/pull/392)） |
| 783 | 中 | 段落填空與只用聽的 | 同一封信到了填空變成一般段落；聽對話時看不出誰在說話 | 沿用閱讀時的信件、對話樣子；每段用聲波長短表示 | 完成（[PR 392](https://github.com/Jyunlion/english_vocabulary/pull/392)） |
| 784 | 低 | 小考 | 最後一題還寫「下一題」；「記牢了」和今天的數字不同卻沒寫原因 | 最後一題寫「看交卷前的檢查」這類真正的下一步；兩個數字都標明是不同的單字 | 完成（[PR 392](https://github.com/Jyunlion/english_vocabulary/pull/392)） |
| 785 | 高 | 第一次打開 | 全站是一支 834 KB 的程式，比正式版多 18%，手機網路第一次打開慢 0.4 秒；找單字的查詢慢 4 倍 | 只先下載今天和學習，其他用到才拿，離線照樣能開；改用更小的壓縮；查詢一樣快 | 完成（[PR 394](https://github.com/Jyunlion/english_vocabulary/pull/394)） |
| 786 | 高 | 練習，字調到最大 | 進度條只剩 11 px，第四個選項在畫面外；猜書外的字答完看不到書籤；朗讀軟體聽不到答案 | 320 px 最大字看得到進度和四個選項；書籤在句子旁；答完焦點移到結果 | 完成（[PR 394](https://github.com/Jyunlion/english_vocabulary/pull/394)） |
| 787 | 高 | 信件題目與今天的數字 | 信頭改成信封後，解說說的第幾段差一段；今天幾個新單字有三種說法；忘過的個數對不起來 | 解說的段落和畫面一致；同一件事只有一個數字 | 完成（[PR 394](https://github.com/Jyunlion/english_vocabulary/pull/394)） |
| 788 | 中 | 字根卡 | 書上的意思和字源不同時兩個都很大聲；nat＋uralize 這類字尾套不到別的單字 | 先看得出記哪一個；字尾裡常見的部分（ize）標出來 | 完成（[PR 395](https://github.com/Jyunlion/english_vocabulary/pull/395)） |
| 789 | 低 | 各畫面一致 | 目前選的有兩種畫法、進度有兩種說法、選了某一天的短文沒有 `>` 也不會收起來、每一頁的標題都叫「字彙」 | 同一件事同一種樣子 | 完成（[PR 395](https://github.com/Jyunlion/english_vocabulary/pull/395)） |

### 第八次（已完成）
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
| 2026-12-29 | 第八次自主開發：#737 到 #761，PR 376 到 383 | 7 批，2026-12-30 上線（[PR 397](https://github.com/Jyunlion/english_vocabulary/pull/397)）。約 4 小時 30 分鐘、25 項、7 個 PR，約改 11,600 行；每次停下來等最多 37 分鐘。每一項比第七次大（整頁重排），所以項數不能直接比；端對端測試點得太快造成的 CI 失敗多花約 40 分鐘 |
| 2026-12-30 | 第九次自主開發：#762 到 #789，PR 386 到 395（不含 388） | 8 批，2026-12-30 上線（[PR 397](https://github.com/Jyunlion/english_vocabulary/pull/397)）。約 4 小時 20 分鐘、28 項、9 個 PR，約改 10,600 行；每次停下來等最多 33 分鐘。CI 失敗兩次：最長的端對端測試超過 WebKit 的時間上限，拆成兩個；離線測試太早斷線，改成等網站存好 |

逐批紀錄見[整理前的版本](https://github.com/Jyunlion/english_vocabulary/blob/6359bdd6882e9914e1f49a4666cccb6ed387ddd2/docs/autopilot.md#循環紀錄)。

## 需要你處理
- 無

## 提案（未實作）
無。

## 執行摘要
第九次把直覺化盤點的 16 項做完，再照三輪試用、一次設計檢查和一次全站量測多做 12 項。逐項和 PR 看上面的需求清單，規則寫進[設計](design.md)。2026-12-30 已上線。

### 需要你執行或核准
- 無。

### 重大決策（已照建議處理）
- **四選一選了就算作答**：答案當下就存，沒按「下一個」就離開也不會再問一次；「復原」會一起收回（[PR 391](https://github.com/Jyunlion/english_vocabulary/pull/391)）。
- **做完今天的份以後才改個數，明天才生效**：以前會馬上變回沒做完（[PR 391](https://github.com/Jyunlion/english_vocabulary/pull/391)、[PR 393](https://github.com/Jyunlion/english_vocabulary/pull/393)）。
- **字根卡以字源為主**：書上的拆法和字源不同的 43 個字，書上的意思退到最後、用書本圖示標出，沒有刪掉（[PR 395](https://github.com/Jyunlion/english_vocabulary/pull/395)）。
- **網站分成兩支程式**：先下載今天和每天這一輪，其他頁面在背景下載，離線一樣能用（[PR 394](https://github.com/Jyunlion/english_vocabulary/pull/394)）。

### 改了什麼
- **每天的份**：完成畫面的長條長出今天那一段，寫預計什麼時候學完；「之後」寫出還有幾個；今天幾個新單字只有一個數字。
- **練習**：推薦的那一組就是放大的那一格；練法畫成小題目；四選一的選項固定在拇指旁，理由出現在題目和選項中間；320 px 加最大字也看得到進度和選項。
- **短文**：對話、信件、公告各有樣子，填空和閱讀測驗也一樣；清單用圖示看長短和類型；信件題目的解說和畫面上的段落一致；自己的文章當天刪了救得回來。
- **全書與紀錄**：還沒學的 Part 先收起來；月曆用深淺表示做了多少；紀錄先看全書進度和月曆。
- **小考**：一條長條看出學過、記牢和推算的位置；最後一題寫真正的下一步。
- **速度**：慢速手機第一次打開從 5.2 秒變 3.8 秒（正式版 4.8 秒）；搜尋的資料庫查詢從 86 毫秒變 12 毫秒。

更早的摘要：[第八次](https://github.com/Jyunlion/english_vocabulary/blob/b5327bc/docs/autopilot.md#執行摘要)、[第七次](https://github.com/Jyunlion/english_vocabulary/blob/5bac3c3/docs/autopilot.md#執行摘要)、[第六次](https://github.com/Jyunlion/english_vocabulary/blob/9b2f5343ed9c714a00caef044896bb052f53ff26/docs/autopilot.md#執行摘要)、[第五次](https://github.com/Jyunlion/english_vocabulary/blob/4c23e8ea45f8d31b19e6b31ab8546b5f7fb9b67d/docs/autopilot.md#執行摘要)、[前四次](https://github.com/Jyunlion/english_vocabulary/blob/db1c7a8/docs/autopilot.md#執行摘要)。網站現在做得到什麼，看[設計](design.md)。

### 驗證
- 每個 PR 的 CI 都用 Chromium 與 WebKit 通過，最後一版的 e2e 有 9 項。
- 模擬使用者試用第 99 到 101 輪（3 種人），嚴重的問題都已修正。
- [PR 382](https://github.com/Jyunlion/english_vocabulary/pull/382) 到 [PR 394](https://github.com/Jyunlion/english_vocabulary/pull/394) 的程式由另外的人檢查過，沒有會遺失或重複計算答案的問題，找到的問題都修了。[PR 395](https://github.com/Jyunlion/english_vocabulary/pull/395) 還沒有另外的人檢查。
- axe 檢查過所有主要畫面（一般、深色、320 px 最大字）；鍵盤做得完複習、練習、填空和小考。

### 已知的問題與限制
- 沒有用真的手機、螢幕閱讀器和語音控制測過。
- 短文、句子、題目和說明都是 AI 寫的，由另外的 AI 校對過，沒有真人校對。
- 還沒確認 Cloud Run 會不會把 brotli 壓縮檔原樣送到瀏覽器；不行時會用 gzip，只是慢一點。上線後還沒看，這個環境連不到正式網站。
- 做完今天的份後改了個數、同一天又退回舊版時，舊版會立刻套用新的個數，隔天恢復正常。
- 填過考試日期後，新版下載的備份檔不能還原到 PR 193；學習紀錄不受影響。
