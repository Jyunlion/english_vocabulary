# 模擬使用者回饋

由 AI 扮演使用者，用瀏覽器實際操作網站後提出，不是真人回饋。

## 使用者角色

### 通勤學單字的上班族
- 目標：把買來的字首字根單字書真的學完
- 熟悉程度：一般
- 使用情境：早上站在捷運上，單手用 Android 手機 10 到 15 分鐘，常被打斷，不一定能開聲音
- 最在意：不用自己決定學什麼、不會白做、中斷幾天後不會想放棄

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
