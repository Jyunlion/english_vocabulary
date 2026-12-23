# 自主開發紀錄

- 狀態：已結束（擁有者 2026-12-23 16:56 說這批完成後先停止；本次從 11:04 開始）
- 優先方向：每天用手機打開（擁有者 2026-12-22 提出）

## 排程
- 自動繼續：無（已刪除，再次開始時重建）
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
| 13 | 學習體驗 | 功能 | 今天頁顯示大約要幾分鐘（先用預設速度，再依這台裝置的實際速度調整） | 中 | 低 | 完成 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 14 | 書的內容 | 校對 | 核對發音切段（語音辨識比對全書 2,654 段例句，沒有發現錯位；單字本身比對 1,843 個，1,835 個相符，8 個被認成同頁讀音很像的字，另 55 個不在辨識字典裡，沒有核對） | 高 | 中 | 完成 | |
| 15 | 學習體驗 | 修正 | 斷網、連點、中斷後的進度（使用者測試 #1 到 #5） | 高 | 中 | 完成 | [PR 9](https://github.com/Jyunlion/english_vocabulary/pull/9) |
| 16 | 學習體驗 | 改善 | 全書目錄收合、搜尋結果、匯入後的下一步（使用者測試 #6 到 #10） | 中 | 中 | 完成 | [PR 10](https://github.com/Jyunlion/english_vocabulary/pull/10) |
| 17 | 學習體驗 | 改善 | 評分按鈕寫出多久後再複習 | 中 | 低 | 完成 | [PR 13](https://github.com/Jyunlion/english_vocabulary/pull/13) |
| 18 | 學習體驗 | 功能 | 依每天的個數推算什麼時候學完 | 中 | 低 | 完成 | [PR 14](https://github.com/Jyunlion/english_vocabulary/pull/14) |
| 19 | 學習體驗 | 功能 | 看到答案時自動播放發音（預設關閉） | 中 | 低 | 完成 | [PR 15](https://github.com/Jyunlion/english_vocabulary/pull/15) |
| 20 | 手機與上線 | 功能 | 斷網時可以繼續學，連上後自動儲存 | 高 | 中 | 完成 | [PR 16](https://github.com/Jyunlion/english_vocabulary/pull/16) |
| 21 | 手機與上線 | 效能 | 壓縮文字內容，加快手機載入 | 中 | 低 | 完成 | [PR 17](https://github.com/Jyunlion/english_vocabulary/pull/17) |
| 22 | 維運與品質 | 安全 | 限制網頁只能載入本站內容 | 中 | 低 | 完成 | [PR 18](https://github.com/Jyunlion/english_vocabulary/pull/18) |
| 23 | 學習體驗 | 修正 | 中途離開或前一天沒做完時，份量不再變多（使用者測試第 2 輪） | 高 | 中 | 完成 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 24 | 學習體驗 | 修正 | 搜尋結果誤導、備份說明不清楚（使用者測試第 2 輪） | 中 | 低 | 完成 | [PR 20](https://github.com/Jyunlion/english_vocabulary/pull/20) |
| 25 | 學習體驗 | 功能 | 依日期看學過與常忘記的單字（使用者測試第 2 輪） | 高 | 中 | 完成 | [PR 21](https://github.com/Jyunlion/english_vocabulary/pull/21) |
| 26 | 學習體驗 | 功能 | 只練習常忘記的單字，不影響原本的複習排程 | 中 | 中 | 完成 | [PR 22](https://github.com/Jyunlion/english_vocabulary/pull/22) |
| 27 | 手機與上線 | 效能 | 先載入下一個單字的發音，減少等待 | 中 | 低 | 完成 | [PR 24](https://github.com/Jyunlion/english_vocabulary/pull/24) |
| 28 | 維運與品質 | 功能 | 每天使用時自動延長登入期限，不必每 90 天重新輸入密碼 | 低 | 低 | 完成 | [PR 23](https://github.com/Jyunlion/english_vocabulary/pull/23) |
| 29 | 書的內容 | 功能 | 收錄書裡的三篇閱讀短文（沒有音檔），點單字可以查 | 中 | 高 | 完成 | [PR 27](https://github.com/Jyunlion/english_vocabulary/pull/27) |
| 30 | 維運與品質 | 測試 | 第三輪模擬使用者測試，並複測第一輪的修正 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 31 | 維運與品質 | 安全 | 登出其他裝置（手機遺失時用） | 中 | 低 | 完成 | [PR 26](https://github.com/Jyunlion/english_vocabulary/pull/26) |
| 32 | 學習體驗 | 功能 | 看例句想單字，並可以練習任何一天學的單字 | 中 | 中 | 完成 | [PR 25](https://github.com/Jyunlion/english_vocabulary/pull/25) |
| 33 | 手機與上線 | 測試 | 用上線的映像檔演練更新資料庫、匯入全書與學一天 | 高 | 低 | 完成 | 不開 PR |
| 34 | 學習體驗 | 修正 | 斷網離開或練習中斷後可以接著做 | 高 | 中 | 完成 | [PR 28](https://github.com/Jyunlion/english_vocabulary/pull/28) |
| 35 | 書的內容 | 修正 | 短文裡直接查單字，不混到相反的意思 | 高 | 中 | 完成 | [PR 29](https://github.com/Jyunlion/english_vocabulary/pull/29) |
| 36 | 手機與上線 | 功能 | 當天打開過後，完全沒網路也能從主畫面打開網站 | 中 | 中 | 完成 | [PR 30](https://github.com/Jyunlion/english_vocabulary/pull/30) |
| 37 | 學習體驗 | 功能 | 聽發音想單字的練習方式 | 中 | 低 | 完成 | [PR 31](https://github.com/Jyunlion/english_vocabulary/pull/31) |
| 38 | 維運與品質 | 測試 | 核對三篇短文的中文翻譯與原書 | 中 | 低 | 完成 | 不開 PR |
| 39 | 維運與品質 | 測試 | 用 WebKit（iPhone 的瀏覽器核心）檢查主要流程，修正第一次播放發音會中斷 | 高 | 中 | 完成 | [PR 32](https://github.com/Jyunlion/english_vocabulary/pull/32) |
| 40 | 手機與上線 | 測試 | 檢查無障礙（axe-core）與大字級的使用狀況，修正版面 | 中 | 中 | 完成，還沒用真的螢幕閱讀器聽過 | [PR 35](https://github.com/Jyunlion/english_vocabulary/pull/35) |
| 41 | 維運與品質 | 功能 | 太久沒下載備份時，在「今天」提醒 | 中 | 低 | 完成 | [PR 34](https://github.com/Jyunlion/english_vocabulary/pull/34) |
| 42 | 學習體驗 | 功能 | 用學過的單字寫成的延伸短文，學到了就在「今天」推薦 | 高 | 高 | 完成 | [PR 33](https://github.com/Jyunlion/english_vocabulary/pull/33) |
| 43 | 書的內容 | 內容 | 延伸短文第 1 批：22 篇，用到第 1 到 480 個單字 | 高 | 高 | 完成 | 不開 PR |
| 44 | 書的內容 | 內容 | 延伸短文第 2 批起（第 43 到 53 篇，其餘在 #61） | 低 | 高 | 完成 | 不開 PR |
| 45 | 學習體驗 | 功能 | 短文可以整段念出來 | 中 | 低 | 完成 | [PR 37](https://github.com/Jyunlion/english_vocabulary/pull/37) |
| 46 | 維運與品質 | 測試 | 第四輪模擬使用者測試與修正 | 高 | 中 | 完成 | [回饋](user-feedback.md)、[PR 36](https://github.com/Jyunlion/english_vocabulary/pull/36) |
| 47 | 學習體驗 | 功能 | 讀完短文後練習那篇的單字 | 中 | 低 | 完成 | [PR 38](https://github.com/Jyunlion/english_vocabulary/pull/38) |
| 48 | 手機與上線 | 功能 | 每天提醒可以加進手機行事曆 | 高 | 低 | 完成 | [PR 39](https://github.com/Jyunlion/english_vocabulary/pull/39) |
| 49 | 維運與品質 | 測試 | CI 用 Chromium 與 WebKit 走一遍主要流程 | 高 | 中 | 完成 | [PR 40](https://github.com/Jyunlion/english_vocabulary/pull/40) |
| 50 | 學習體驗 | 功能 | 單字卡展開同字根的單字 | 高 | 中 | 完成 | [PR 41](https://github.com/Jyunlion/english_vocabulary/pull/41) |
| 51 | 維運與品質 | 效能 | 模擬全書學完與 2.6 萬筆複習紀錄時的速度 | 中 | 低 | 完成，主要畫面 30 毫秒內，搜尋最慢約 0.2 秒 | 不開 PR |
| 52 | 維運與品質 | 測試 | 第五輪模擬使用者測試（通勤的上班族） | 高 | 中 | 完成 | [回饋](user-feedback.md) |
| 53 | 手機與上線 | 修正 | 斷網做完一輪後正確顯示、連上後自動恢復、斷網也能查短文單字（使用者測試第 5 輪） | 高 | 中 | 完成 | [PR 42](https://github.com/Jyunlion/english_vocabulary/pull/42) |
| 54 | 手機與上線 | 功能 | 先存好隔天的份，沒訊號也能開始（使用者測試第 5 輪） | 高 | 中 | 完成 | [PR 43](https://github.com/Jyunlion/english_vocabulary/pull/43) |
| 55 | 學習體驗 | 改善 | 點開同字根單字、用拼法或意思搜尋字首字根、練習還剩幾個、記得提醒時間（使用者測試第 5 輪） | 中 | 中 | 完成 | [PR 44](https://github.com/Jyunlion/english_vocabulary/pull/44) |
| 56 | 學習體驗 | 功能 | 貼上自己找的英文文章，自動標出書裡的單字並可以點開查。驗收：貼上、命名、閱讀、刪除；標出的單字都查得到；包含在備份裡。不做：抓網址、翻譯 | 高 | 中 | 完成 | [PR 46](https://github.com/Jyunlion/english_vocabulary/pull/46) |
| 57 | 學習體驗 | 功能 | 替單字寫自己的記法，看答案時顯示，備份也包含 | 中 | 中 | 完成 | [PR 47](https://github.com/Jyunlion/english_vocabulary/pull/47) |
| 58 | 學習體驗 | 功能 | 看最近記得的比例與接下來 7 天的複習量 | 中 | 中 | 完成 | [PR 48](https://github.com/Jyunlion/english_vocabulary/pull/48) |
| 59 | 學習體驗 | 功能 | 單字卡可以看延伸短文裡用到這個單字的句子，並能打開那篇短文。驗收：只列已經寫好的短文；看答案後才出現；沒有短文的單字不顯示 | 高 | 中 | 完成 | [PR 49](https://github.com/Jyunlion/english_vocabulary/pull/49) |
| 60 | 維運與品質 | 測試 | 第六輪模擬使用者測試：第一次使用的人試自己的文章、記法與新的統計 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 61 | 書的內容 | 內容 | 延伸短文寫到書的最後一個單字（第 1,233 到 1,898 個） | 中 | 高 | 完成，共 80 篇 | 不開 PR |
| 62 | 維運與品質 | 測試 | 瀏覽器測試改用 Playwright 映像檔，不再卡在下載套件 | 中 | 低 | 完成 | [PR 50](https://github.com/Jyunlion/english_vocabulary/pull/50) |
| 63 | 學習體驗 | 修正 | 保留寫到一半的記法與文章，貼文章更順手（使用者測試第 6 輪） | 高 | 中 | 完成 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 64 | 學習體驗 | 改善 | 離開後仍能復原、新單字回上一個、搜尋記法、登出其他裝置先確認（使用者測試第 6 輪） | 中 | 中 | 完成 | [PR 52](https://github.com/Jyunlion/english_vocabulary/pull/52) |
| 65 | 書的內容 | 內容 | 逐頁核對全書，補上漏掉的兩篇書內短文（第 33、82 頁），並用書末索引比對單字 | 高 | 中 | 完成 | 不開 PR |
| 66 | 書的內容 | 功能 | 附錄的字首字根一覽表，可以遮住意思自己想 | 高 | 中 | 完成 | [PR 53](https://github.com/Jyunlion/english_vocabulary/pull/53) |
| 67 | 書的內容 | 功能 | 書裡的學習方法、同化作用、使用說明、廣讀與前言，共 5 篇 | 高 | 中 | 完成 | [PR 54](https://github.com/Jyunlion/english_vocabulary/pull/54) |
| 68 | 維運與品質 | 測試 | 第七輪模擬使用者測試（通勤的上班族） | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 69 | 學習體驗 | 修正 | 中途離開不再多補複習、今天提醒沒練完的短文單字、拼法建議更準（使用者測試第 7 輪） | 高 | 低 | 完成 | [PR 55](https://github.com/Jyunlion/english_vocabulary/pull/55) |
| 70 | 書的內容 | 改善 | 字首字根表只看學過的、中文意思、返回維持原樣，單字卡連到同字首的單字（使用者測試第 7 輪） | 高 | 中 | 完成 | [PR 56](https://github.com/Jyunlion/english_vocabulary/pull/56) |
| 71 | 學習體驗 | 功能 | 學到新的字首字根時，先介紹它。驗收：每章第一個新單字上方寫出拼法、中文意思與這章有幾個單字；其他單字不顯示；不增加步數 | 高 | 低 | 完成 | [PR 57](https://github.com/Jyunlion/english_vocabulary/pull/57) |
| 72 | 學習體驗 | 功能 | 連續播放學過的單字與例句，走路時也能聽。驗收：可以選哪一天或常忘記的；自動往下播，能暫停、跳下一個；不影響複習排程。不做：中文語音 | 中 | 中 | 完成，還沒用真的手機在鎖定畫面試過 | [PR 58](https://github.com/Jyunlion/english_vocabulary/pull/58) |
| 73 | 維運與品質 | 測試 | 用更新後的整包單字檔重新演練匯入與備份還原 | 中 | 低 | 完成 | 不開 PR |
| 74 | 學習體驗 | 功能 | 單字卡列出拼法很像、容易搞混的單字。驗收：看答案後才出現；同字根的衍生字不算；沒有就不顯示 | 高 | 低 | 完成 | [PR 59](https://github.com/Jyunlion/english_vocabulary/pull/59) |
| 75 | 維運與品質 | 測試 | 檢查新頁面的無障礙與大字級：字首字根表、說明文章、連續播放、字首字根介紹 | 中 | 低 | 完成 | [PR 59](https://github.com/Jyunlion/english_vocabulary/pull/59) |
| 76 | 學習體驗 | 功能 | 字首字根表標出常忘記的。驗收：依單字的忘記紀錄算出最常忘的字首字根；可以只看這些；紀錄不夠時不顯示 | 中 | 中 | 完成 | [PR 60](https://github.com/Jyunlion/english_vocabulary/pull/60) |
| 77 | 維運與品質 | 測試 | 第八輪模擬使用者測試：第一次使用的人從空的網站匯入內容，學完前三天，並試連續播放與容易搞混的單字 | 高 | 中 | 完成 | [回饋](user-feedback.md) |
| 78 | 維運與品質 | 維護 | 更新 Playwright 與 React 外掛到目前的版本，CI 映像檔一起換 | 低 | 低 | 不做：開發環境的瀏覽器只配得上現在的版本，效益低 | |
| 79 | 學習體驗 | 修正 | 可以往回退 10 步、短文返回學習、連續播放記得位置並可一次播最近學的（使用者測試第 8 輪） | 高 | 中 | 完成 | [PR 61](https://github.com/Jyunlion/english_vocabulary/pull/61) |
| 80 | 書的內容 | 改善 | 單字拆解與同字根清單加上中文意思，短文例句可以看中文（使用者測試第 8 輪） | 高 | 中 | 完成 | [PR 62](https://github.com/Jyunlion/english_vocabulary/pull/62) |
| 81 | 學習體驗 | 功能 | 學完整本書時有一個完成的畫面。驗收：寫出從哪天開始、來學幾天、記牢幾個；之後照常複習 | 高 | 低 | 完成 | [PR 63](https://github.com/Jyunlion/english_vocabulary/pull/63) |
| 82 | 學習體驗 | 功能 | 練習「看中文和構詞，想單字」。驗收：看答案前不露出拼法；不影響複習安排 | 高 | 低 | 完成 | [PR 63](https://github.com/Jyunlion/english_vocabulary/pull/63) |
| 83 | 維運與品質 | 測試 | 模擬學完整本書後的速度：1,898 個單字、16,602 筆複習 | 中 | 低 | 完成 | 不開 PR |
| 84 | 學習體驗 | 功能 | 練習容易搞混的單字。驗收：「學過的單字」列出兩個都學過、拼法很像的，可以一起練；沒有就不顯示 | 高 | 中 | 完成 | [PR 64](https://github.com/Jyunlion/english_vocabulary/pull/64) |
| 85 | 學習體驗 | 功能 | 學完一組字首字根時告訴使用者。驗收：那一輪的結束畫面寫出學完哪幾組；不多一個步驟 | 中 | 低 | 完成 | [PR 64](https://github.com/Jyunlion/english_vocabulary/pull/64) |
| 86 | 維運與品質 | 測試 | 第九輪模擬使用者測試（通勤的上班族），複測第 7 輪與第 8 輪的修正 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 87 | 學習體驗 | 修正 | 每組練習各自保留進度、可以換練法、離開後仍能復原，做完列出還不熟的（使用者測試第 9 輪） | 高 | 中 | 完成 | [PR 65](https://github.com/Jyunlion/english_vocabulary/pull/65) |
| 88 | 書的內容 | 修正 | 搜尋分得清同名字首、找得到整類；做完一輪後「今天」說明可以休息（使用者測試第 9 輪） | 中 | 低 | 完成 | [PR 66](https://github.com/Jyunlion/english_vocabulary/pull/66) |
| 89 | 學習體驗 | 功能 | 把自己老是搞混的單字放在一起。驗收：在單字卡上選一個字和它配成一對；出現在「容易搞混的」，可以拿掉；備份會帶著 | 中 | 中 | 完成 | [PR 67](https://github.com/Jyunlion/english_vocabulary/pull/67) |
| 90 | 維運與品質 | 測試 | 用目前的版本重新演練上線用的步驟：資料庫更新、整包匯入、備份還原 | 中 | 低 | 完成 | 不開 PR |
| 91 | 學習體驗 | 功能 | 看一眼這個月的學習：每天有沒有來、學了幾個。驗收：從「今天」的兩週紀錄點進去；沒有責備的字眼 | 中 | 中 | 完成 | [PR 68](https://github.com/Jyunlion/english_vocabulary/pull/68) |
| 92 | 維運與品質 | 測試 | 檢查新畫面的無障礙：練習、配對、月曆、搜尋結果。驗收：axe-core 沒有發現問題；鍵盤可以操作 | 中 | 低 | 完成 | [PR 69](https://github.com/Jyunlion/english_vocabulary/pull/69) |
| 93 | 書的內容 | 功能 | 看一個字首或字根時，可以一起練習這組學過的單字。驗收：章節頁有練習與連續播放；只包含學過的；不影響複習安排 | 高 | 低 | 完成 | [PR 69](https://github.com/Jyunlion/english_vocabulary/pull/69) |
| 94 | 手機與上線 | 改善 | 第一次用手機打開時，引導加到主畫面。驗收：只在還沒加過、學完第一輪後出現一次；可以關掉；iPhone 與 Android 各有步驟 | 中 | 中 | 完成，還沒用真的手機試過 | [PR 70](https://github.com/Jyunlion/english_vocabulary/pull/70) |
| 95 | 學習體驗 | 功能 | 學新單字前先看拆解猜意思 | 低 | 低 | 不做：研究結果不一致，外語單字先猜再看，之後回想意思沒有比較好（[2021 年實驗](https://pmc.ncbi.nlm.nih.gov/articles/PMC8673917)） | |
| 96 | 維運與品質 | 改善 | 手機第一次打開要下載多少、多久能用。驗收：量出模擬手機網路的時間；找到明顯可以減少的部分才改 | 中 | 低 | 不用改：模擬慢速 4G，登入頁約 1.8 秒可用、下載約 340 KB，第二次開啟約 0.9 秒 | |
| 97 | 學習體驗 | 功能 | 用沒讀過的新句子練習單字，短文、章節和「學過的單字」都能用。驗收：句子是自己寫的，不是書或短文裡的原句；不影響複習安排 | 中 | 高 | 完成 | [PR 71](https://github.com/Jyunlion/english_vocabulary/pull/71) |
| 98 | 維運與品質 | 測試 | 第十輪模擬使用者測試，複測第 8、9 輪的修正與新的配對、月曆、單組練習 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 99 | 書的內容 | 功能 | 把練習用的新句子補到全部單字。驗收：1,704 個不重複的單字都有一句，英文與中文都是自己寫的；重包單字檔 | 中 | 高 | 完成，1,704 句 | |
| 100 | 學習體驗 | 修正 | 句子練習分得出相近的單字、短文句子完整、搞混的單字更好加也能救回來（使用者測試第 10 輪） | 高 | 中 | 完成 | [PR 72](https://github.com/Jyunlion/english_vocabulary/pull/72) |
| 101 | 維運與品質 | 測試 | 新句子和短文的品質檢查。驗收：同一組練習裡沒有開頭、字數、中文都一樣的題目；短文挖出的句子單獨看得懂 | 中 | 低 | 完成，只剩幾組真正的同義字（例如 amiable 與 affable） | |
| 102 | 維運與品質 | 測試 | 用目前的整包單字檔與最新程式重新演練匯入、備份還原（新增了新句子與資料表） | 中 | 低 | 完成 | 不開 PR |
| 103 | 維運與品質 | 測試 | 相依套件的安全性檢查。驗收：npm audit 沒有高風險；Go 套件是最新的修補版 | 中 | 低 | 完成，npm audit 沒有發現問題；Go 的漏洞資料庫在這個環境連不上，由上線 PR 的 CI 檢查 | |
| 104 | 學習體驗 | 功能 | 練習時可以聽沒讀過的句子。驗收：看答案後可以按一下，用裝置的英文語音念；沒有英文語音的裝置不顯示 | 中 | 低 | 完成 | [PR 73](https://github.com/Jyunlion/english_vocabulary/pull/73) |
| 105 | 學習體驗 | 功能 | 複習時常忘記的單字，直接提供「用沒讀過的句子練」。驗收：從「今天」一步就能開始；不影響複習安排 | 中 | 中 | 完成 | [PR 73](https://github.com/Jyunlion/english_vocabulary/pull/73) |
| 106 | 維運與品質 | 測試 | 第十一輪模擬使用者測試（通勤的上班族） | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 107 | 學習體驗 | 修正 | 學完日期照最近的步調算、同一輪不重複同一句、幾句短文與新句子改寫（使用者測試第 11 輪） | 高 | 低 | 完成 | [PR 74](https://github.com/Jyunlion/english_vocabulary/pull/74) |
| 108 | 學習體驗 | 功能 | 書裡重複出現的單字（189 個），第二次不用從頭學。驗收：寫出在第幾頁學過；複習間隔接續第一次的進度；兩張卡不會同一天重複問 | 高 | 中 | 完成 | [PR 75](https://github.com/Jyunlion/english_vocabulary/pull/75) |
| 109 | 書的內容 | 改善 | 整理延伸短文裡單獨看不懂的句子。驗收：單字卡挖出的句子逐句檢查過 | 中 | 中 | 完成 | [PR 77](https://github.com/Jyunlion/english_vocabulary/pull/77) |
| 110 | 維運與品質 | 測試 | 模擬照最近步調學一年的複習量，看會不會越積越多 | 中 | 中 | 完成，發現每天 10 個時約五個月沒有新單字，改成 #111 | 不開 PR |
| 111 | 學習體驗 | 改善 | 累積越多新單字越少，不再整天停掉。驗收：從一天開始時的累積量決定；畫面寫出減為幾個；想多學仍可自己加 | 高 | 低 | 完成 | [PR 76](https://github.com/Jyunlion/english_vocabulary/pull/76) |
| 112 | 學習體驗 | 改善 | 學完日期把複習量算進去。驗收：用同一套排程往後推算；和模擬兩年的結果相近；不拖慢「今天」 | 高 | 中 | 完成 | [PR 78](https://github.com/Jyunlion/english_vocabulary/pull/78) |
| 113 | 維運與品質 | 測試 | 重新檢查 PR 71 之後改過的畫面：無障礙、大字級、窄螢幕，並在本機跑一次完整瀏覽器測試 | 中 | 低 | 完成，沒有發現問題 | 不開 PR |
| 114 | 學習體驗 | 功能 | 練習時可以打字拼出單字。先查研究是否真的幫助記憶、手機上會不會太麻煩，再決定做不做 | 中 | 中 | 不做：研究裡單字配對用打字和在心裡想的效果差不多，打字花的時間更多 | 不開 PR |
| 115 | 書的內容 | 改善 | 每個單字再多一句沒讀過的句子，隔天練習換一句 | 中 | 高 | 暫緩：每個字已有書裡、短文、新句子三種句子；換更多句子是否更有效，研究結果不一致 | 不開 PR |
| 116 | 維運與品質 | 改善 | 部署設定縮成一個腳本。驗收：可重複執行；輸入錯會說明；不留下密碼 | 高 | 中 | 完成 | [PR 79](https://github.com/Jyunlion/english_vocabulary/pull/79) |
| 117 | 學習體驗 | 測試 | 第 12 輪使用者測試：完全沒學過字首字根的新手，第一週 | 高 | 中 | 完成 | [回饋](user-feedback.md) |
| 118 | 書的內容 | 改善 | 請另一個沒寫過句子的 AI 逐句校對 1,704 句新句子的英文與中文 | 高 | 中 | 完成，改了 57 句；還沒有真人校對 | 不開 PR |
| 119 | 維運與品質 | 測試 | 檢查匯入整包單字檔（含 512 個音檔）在 Cloud Run 的大小與時間限制內 | 高 | 低 | 完成，都在限制內 | 不開 PR |
| 120 | 學習體驗 | 改善 | 說明字首字根字尾、顏色、拆解的拼法、學完日期為什麼比較晚（使用者測試第 12 輪） | 高 | 低 | 完成 | [PR 80](https://github.com/Jyunlion/english_vocabulary/pull/80) |
| 121 | 學習體驗 | 改善 | 同一天忘了三次的單字改到明天（使用者測試第 12 輪） | 中 | 低 | 完成 | [PR 81](https://github.com/Jyunlion/english_vocabulary/pull/81) |
| 122 | 學習體驗 | 改善 | 每一輪的複習上限可以自己選。驗收：先模擬 20、30、50 個時的學完日期；選項寫出大約幾分鐘、哪時學完 | 高 | 中 | 完成 | [PR 82](https://github.com/Jyunlion/english_vocabulary/pull/82) |
| 123 | 書的內容 | 改善 | 請另一個沒寫過短文的 AI 校對 80 篇延伸短文的英文與中文 | 高 | 中 | 完成，改了 83 處；還沒有真人校對 | 不開 PR |
| 124 | 維運與品質 | 測試 | 檢查可以安裝成 App 的設定、離線與更新後的行為，準備第一次上線 | 高 | 低 | 完成，換新版本沒有問題；離線時今天的畫面打不開，改成 #125 | 不開 PR |
| 125 | 學習體驗 | 效能 | 每天第一次打開不等伺服器醒來。驗收：請求慢 4 秒時仍立刻看到今天的份；做完後離線也打得開 | 高 | 中 | 完成 | [PR 83](https://github.com/Jyunlion/english_vocabulary/pull/83) |
| 126 | 學習體驗 | 測試 | 第 13 輪使用者測試：已經學了兩個月、有上千個單字要維持的人 | 高 | 中 | 完成 | [回饋](user-feedback.md) |
| 127 | 學習體驗 | 功能 | 每週一份小回顧：這週學了哪些字首字根、哪幾個字最常忘。驗收：從「今天」打得開；不增加每天的步數 | 中 | 中 | 完成，放在學習紀錄的月曆下面 | [PR 87](https://github.com/Jyunlion/english_vocabulary/pull/87) |
| 128 | 維運與品質 | 改善 | 上線前檢查：安全標頭、登入次數限制、相依套件、資料庫連線中斷後能自己恢復 | 高 | 中 | 完成 | [PR 84](https://github.com/Jyunlion/english_vocabulary/pull/84) |
| 129 | 學習體驗 | 修正 | 忘了的單字中途離開後仍留在同一輪；連續想起來時間隔一定拉長；每輪預設 40 個（使用者測試第 13 輪） | 高 | 中 | 完成 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 130 | 學習體驗 | 改善 | 每輪複習移到學完日期旁邊並寫出分鐘數；依來的天數推算學完日期；看得到比上個月進步多少（使用者測試第 13 輪） | 高 | 中 | 完成 | [PR 86](https://github.com/Jyunlion/english_vocabulary/pull/86) |
| 131 | 學習體驗 | 測試 | 第 14 輪使用者測試：快學完整本書的人，走到學完之後一週 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 132 | 書的內容 | 改善 | 用程式檢查新句子和短文裡用到的單字，有沒有比目前進度深很多、還沒學過的難字 | 中 | 中 | 完成，少見又還沒學到的字句子 41 個、短文 23 個，換掉 3 句太難的 | 不開 PR |
| 133 | 維運與品質 | 效能 | 量「今天」需要的伺服器時間，在 Cloud Run 最小規格下仍要夠快。驗收：學過 1,800 個字時摘要在 100 毫秒內算完 | 高 | 低 | 完成，最慢的情況從 260 毫秒降到約 100 毫秒（開發環境） | [PR 87](https://github.com/Jyunlion/english_vocabulary/pull/87) |
| 134 | 學習體驗 | 改善 | 複習安排在還記得 85% 的時候，更早學完整本書；學完日期的推算更穩定 | 高 | 中 | 完成 | [PR 88](https://github.com/Jyunlion/english_vocabulary/pull/88) |
| 135 | 學習體驗 | 改善 | 最後 100 個單字不被累積拖住、不熟的排進明天、明天的個數對得上、學完的畫面寫清楚（使用者測試第 14 輪） | 高 | 中 | 完成 | [PR 89](https://github.com/Jyunlion/english_vocabulary/pull/89) |
| 136 | 學習體驗 | 功能 | 新單字可以按「早就會了」，略過回想，半個月後確認 | 高 | 低 | 完成 | [PR 90](https://github.com/Jyunlion/english_vocabulary/pull/90) |
| 137 | 維運與品質 | 測試 | 檢查 PR 80 之後改過的畫面：無障礙、大字級、窄螢幕 | 中 | 低 | 完成，大字級時一顆按鈕超出畫面，已修正 | [PR 90](https://github.com/Jyunlion/english_vocabulary/pull/90) |
| 138 | 維運與品質 | 改善 | 「今天」頁的程式碼拆成幾個檔案，之後改起來不容易出錯。驗收：畫面和測試都不變 | 低 | 低 | 完成 | [PR 91](https://github.com/Jyunlion/english_vocabulary/pull/91) |
| 139 | 學習體驗 | 測試 | 模擬本來就會三成單字的人，看「早就會了」能提早多少學完 | 中 | 低 | 完成，每天 10 個時提早 1 到 5 週；每天改成 15 個、每輪 40 個時提早約 2 個月 | 不開 PR |
| 140 | 書的內容 | 改善 | 每組字首字根加一句「怎麼記」：把意思連到台灣人熟悉的外來語或商品名。先寫 20 組看效果 | 中 | 中 | 不做：每組已附一個常見單字幫忙記，再加一句會重複 | |
| 141 | 學習體驗 | 改善 | 選每天新單字和每輪複習時，先看到每個選項大約哪個月學完，不用一個一個試。驗收：選單旁或選項裡寫出月份；「今天」不變慢 | 中 | 中 | 完成 | [PR 92](https://github.com/Jyunlion/english_vocabulary/pull/92) |
| 142 | 書的內容 | 測試 | 抽查書上的音標與單字檔是否一致，常見的錯字（ɪ／i、ə／ʌ）用發音字典比對 | 中 | 中 | 完成，1,763 個有字典可比，94 個差異看過都是美式音標的不同寫法或書上原本的標法，抽 1 頁對照書頁相符；90 個字典裡沒有 | 不開 PR |
| 143 | 維運與品質 | 測試 | 用最新的 develop 重新演練上線：空資料庫更新、匯入整包、學一天、備份還原 | 高 | 低 | 完成，匯入整包、學一天、備份還原到另一個資料庫都正常；不含音檔，映像檔沒有重建 | 不開 PR |
| 144 | 學習體驗 | 測試 | 第 15 輪使用者測試：本來就會三成單字、想用「早就會了」快速往前的人 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 145 | 學習體驗 | 改善 | 按「早就會了」的單字不算進今天的新單字個數，補上真的不會的。驗收：先看第 15 輪測試的反應再決定 | 中 | 中 | 完成 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 146 | 維運與品質 | 測試 | 完整瀏覽器測試加上「早就會了」和一次學完剩下的單字 | 低 | 低 | 完成 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 147 | 學習體驗 | 改善 | 單字說明寫出幾天後再考，並可以直接按「其實不會」或「早就會了」；「其實不會」之後的間隔要變短（使用者測試第 15 輪） | 高 | 中 | 完成 | [PR 93](https://github.com/Jyunlion/english_vocabulary/pull/93) |
| 148 | 學習體驗 | 改善 | 今天頁推薦的短文可以換一篇（使用者測試第 15 輪） | 低 | 低 | 完成 | [PR 94](https://github.com/Jyunlion/english_vocabulary/pull/94) |
| 149 | 學習體驗 | 測試 | 第一次想起來後就隔一個月，會不會太久：用模擬比較把前兩次間隔縮短的代價（多幾次複習、晚幾天學完） | 中 | 中 | 完成，維持現狀：第二次間隔縮到 10 到 21 天，多複習、晚幾天到一個多月學完，記得的比例差不到 2 個百分點 | 不開 PR |
| 150 | 學習體驗 | 測試 | 學完日期隨著學習往後移的幅度：用模擬的一年紀錄逐週比較估計與實際 | 中 | 中 | 完成，維持現狀：模擬 24 種情況，開始三個月後誤差平均 2% 到 8%；前兩個月對常忘記的人偏樂觀 | 不開 PR |
| 151 | 維運與品質 | 測試 | 檢查 PR 89 之後改過的畫面：無障礙、大字級、窄螢幕、深色 | 中 | 低 | 完成，大字級時一顆按鈕超出畫面，已修正 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 152 | 書的內容 | 測試 | 第 16 輪使用者測試：只用短文和例句學的人，看 80 篇短文、點單字、練習是否接得起來 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 153 | 學習體驗 | 改善 | 累積再多每天仍有 3 個新單字，讓常忘記的人也學得完整本書 | 高 | 低 | 完成 | [PR 95](https://github.com/Jyunlion/english_vocabulary/pull/95) |
| 154 | 學習體驗 | 改善 | 推薦最近學完的單字用到的短文、讀完接下一篇、搜尋找得到短文、標出讀到一半（使用者測試第 16 輪） | 高 | 中 | 完成 | [PR 96](https://github.com/Jyunlion/english_vocabulary/pull/96) |
| 155 | 學習體驗 | 功能 | 複習時可以選擇附一句沒讀過的英文（使用者測試第 16 輪） | 中 | 低 | 完成 | [PR 97](https://github.com/Jyunlion/english_vocabulary/pull/97) |
| 156 | 學習體驗 | 功能 | 自己貼的文章裡用到某個單字的句子，也列在那個單字的說明裡。驗收：最多列 2 句，寫出文章名稱可以點開 | 中 | 中 | 完成 | [PR 98](https://github.com/Jyunlion/english_vocabulary/pull/98) |
| 157 | 學習體驗 | 改善 | 練習做完沒按「明天複習這幾個」就離開，當天再進來仍看得到那份名單 | 中 | 低 | 完成 | [PR 98](https://github.com/Jyunlion/english_vocabulary/pull/98) |
| 158 | 維運與品質 | 測試 | 完整瀏覽器測試加上短文推薦、搜尋短文和附句子複習 | 低 | 低 | 完成一部分：自己文章的句子 | [PR 98](https://github.com/Jyunlion/english_vocabulary/pull/98) |
| 159 | 學習體驗 | 測試 | 第 17 輪使用者測試：忘得比較快、每天只有 5 分鐘的人，看每天 3 個新單字和累積的說明是否讓人想放棄 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 160 | 每日學習 | 錯誤 | 按「明天複習這幾個」後，累積再多隔天都排在最前面；前幾天看過沒回想的新單字先回想（使用者測試第 17 輪） | 高 | 中 | 完成 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 161 | 學習體驗 | 改善 | 累積的說明不寫總數和還要幾輪；排進明天的名單當天找得回來；比較表說明該調哪一個（使用者測試第 17 輪） | 高 | 低 | 完成 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99) |
| 162 | 學習體驗 | 功能 | 「今天」和完成畫面寫出最近 7 天新學和記牢幾個（使用者測試第 17 輪） | 中 | 低 | 完成 | [PR 100](https://github.com/Jyunlion/english_vocabulary/pull/100) |
| 163 | 學習體驗 | 內容 | 重讀較硬的延伸短文，改掉硬湊單字的句子。驗收：每個單字仍至少出現在一篇，重包單字檔 | 中 | 中 | 完成，改寫 26 段最擠的，單字一個不少 | 不開 PR |
| 164 | 維運與品質 | 改善 | 三年份資料下，「今天」和開始學習的回應時間。驗收：本機都在 0.3 秒內 | 中 | 低 | 完成，不用改：複習 2 萬次後，「今天」0.09 秒、開始學習 0.06 秒 | 不開 PR |
| 165 | 學習體驗 | 測試 | 第 18 輪使用者測試：第一次使用的人，從登入到學完第三天 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 166 | 學習體驗 | 功能 | 短文裡沒有底線的字也能點開看簡單的意思（使用者測試第 18 輪） | 高 | 中 | 完成 | [PR 101](https://github.com/Jyunlion/english_vocabulary/pull/101) |
| 167 | 每日學習 | 改善 | 第一次使用看得懂：第一個新單字不被說明擠走、提醒的步驟、分鐘數的說法、離開練習回到今天（使用者測試第 18 輪） | 高 | 低 | 完成 | [PR 102](https://github.com/Jyunlion/english_vocabulary/pull/102) |
| 168 | 學習體驗 | 改善 | 單字卡裡的例句和新句子，也能點開看不懂的字。驗收：不影響評分按鈕和作答前的提示 | 中 | 中 | 完成 | [PR 103](https://github.com/Jyunlion/english_vocabulary/pull/103) |
| 169 | 學習體驗 | 測試 | 第 19 輪使用者測試：每天通勤、訊號不穩的人，看短文查字和離線學習 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 170 | 學習體驗 | 錯誤 | 斷網時寫的記法，關掉再開要馬上看得到（已存在裝置裡，連上並重新整理後會出現；使用者測試第 19 輪） | 高 | 低 | 完成 | [PR 105](https://github.com/Jyunlion/english_vocabulary/pull/105) |
| 171 | 學習體驗 | 改善 | 自己文章裡查不到意思的字，點了要有說明，不能沒反應；一併修正「其他的字也可以點」的說法（使用者測試第 19 輪） | 高 | 低 | 完成 | [PR 105](https://github.com/Jyunlion/english_vocabulary/pull/105)、[PR 108](https://github.com/Jyunlion/english_vocabulary/pull/108) |
| 172 | 手機與上線 | 功能 | 斷網時能打開最近讀過和推薦的短文，清單標出哪些離線能讀，練習也能開（使用者測試第 19 輪） | 高 | 中 | 完成 | [PR 106](https://github.com/Jyunlion/english_vocabulary/pull/106) |
| 173 | 手機與上線 | 改善 | 斷網時的說明：貼文章按下後的狀態、播不出發音的原因、做完一輪後重開不要顯示還剩 30 步（使用者測試第 19 輪） | 中 | 低 | 完成 | [PR 105](https://github.com/Jyunlion/english_vocabulary/pull/105) |
| 174 | 學習體驗 | 功能 | 斷網時能搜尋和看學過的單字（使用者測試第 19 輪） | 低 | 中 | 完成 | [PR 106](https://github.com/Jyunlion/english_vocabulary/pull/106)、[PR 107](https://github.com/Jyunlion/english_vocabulary/pull/107) |
| 175 | 學習體驗 | 測試 | 第 20 輪使用者測試：通勤的業務，複測斷網時的修正 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 176 | 手機與上線 | 修正 | 斷網時也能打開學過的單字、章節、字首字根表與學習紀錄，練習進度登出後還在，拼錯也查得到（使用者測試第 20 輪） | 高 | 中 | 完成 | [PR 107](https://github.com/Jyunlion/english_vocabulary/pull/107) |
| 177 | 書的內容 | 內容 | 自己文章裡中等難度的字也要有意思：再補約 4,700 個，比較級與 -ness 名詞沿用原字（使用者測試第 20 輪） | 高 | 高 | 完成 | [PR 108](https://github.com/Jyunlion/english_vocabulary/pull/108) |
| 178 | 學習體驗 | 功能 | 身為擔心漏掉書裡三千多個字的人，我想練習單字卡上的衍生字與同義字。驗收：從「學過的單字」開始；看中文想單字；只出學過的單字附的；不影響複習安排 | 高 | 中 | 完成 | [PR 109](https://github.com/Jyunlion/english_vocabulary/pull/109) |
| 179 | 維運與品質 | 改善 | 匯入頁寫出目前內容的個數與上次匯入的日期，看得出要不要重新匯入。驗收：匯入新版後數字與日期會變 | 中 | 低 | 完成 | [PR 110](https://github.com/Jyunlion/english_vocabulary/pull/110) |
| 180 | 手機與上線 | 測試 | 第 21 輪使用者測試：正式上線後第一週、每天用手機的人 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 181 | 學習體驗 | 功能 | 身為怕漏掉書裡三千多個字的人，我想知道哪些衍生字已經記得、整本書怎麼學完（使用者測試第 21 輪）。驗收：一次就記得的不再問；「全書」寫出各種字的個數與學法；備份包含；單字卡的同義字有中文 | 高 | 中 | 完成 | [PR 111](https://github.com/Jyunlion/english_vocabulary/pull/111) |
| 182 | 學習體驗 | 功能 | 同義字和反義字也能練習，書裡 3,160 個字都會考到。驗收：看中文與相關的單字想出這個字；記得的不再問；字首字根的頁面也能練 | 高 | 中 | 完成 | [PR 112](https://github.com/Jyunlion/english_vocabulary/pull/112) |
| 183 | 維運與品質 | 測試 | 第 22 輪使用者測試：學過 1,500 個字、複習累積很多的人 | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 184 | 學習體驗 | 改善 | 「今天」寫出衍生字和同義字記得幾個、還有幾個沒記得；記得的過一陣子再問；搜尋找得到片語中間的字；學完的畫面算進書裡重複出現的字（使用者測試第 22 輪）。驗收：不用打開說明就看得到；30 天後再問一次 | 高 | 中 | 完成 | [PR 113](https://github.com/Jyunlion/english_vocabulary/pull/113) |
| 185 | 學習體驗 | 功能 | 身為複習越積越多的人，我想知道還積著幾個、照現在的步調哪天清完。驗收：數字由模擬算出；清不完時照實說並給做法 | 高 | 中 | 完成 | [PR 114](https://github.com/Jyunlion/english_vocabulary/pull/114) |
| 186 | 學習體驗 | 功能 | 身為準備多益的人，我想用四選一練同義字。驗收：選項不會有兩個正確答案；選錯算不熟 | 高 | 中 | 完成 | [PR 115](https://github.com/Jyunlion/english_vocabulary/pull/115) |
| 187 | 維運與品質 | 測試 | 斷網時四選一的練習也要自動測試。驗收：斷網答完，連上後「今天」的個數會變 | 中 | 低 | 完成 | [PR 116](https://github.com/Jyunlion/english_vocabulary/pull/116) |
| 188 | 維運與品質 | 測試 | 第 23 輪使用者測試：不熟電腦、學了三個月的人，並複測第 22 輪 | 中 | 中 | 完成 | |
| 189 | 學習體驗 | 修正 | 第 23 輪測試的修正。驗收：四選一的「復原」不跳題、補完天數做完一輪前後一致、選項簡短、小螢幕看得到正確答案 | 高 | 中 | 完成 | [PR 117](https://github.com/Jyunlion/english_vocabulary/pull/117) |
| 190 | 維運與品質 | 修正 | WebKit 第一次播放發音偶爾整頁卡死。驗收：重複第一次播放不再卡死 | 高 | 中 | 完成 | [PR 117](https://github.com/Jyunlion/english_vocabulary/pull/117) |
| 191 | 維運與品質 | 測試 | 演練從正式站的版本升級：舊資料升級、舊版配新資料庫、重新匯入、還原舊備份 | 高 | 低 | 完成 | |
| 192 | 內容 | 校對 | 檢查同義字與反義字的中文意思和主單字是否相符 | 中 | 中 | 完成 | |
| 193 | 學習體驗 | 功能 | 身為讀完短文的人，我想用短文裡的句子做填空，以便在新的上下文用出單字 | 中 | 中 | 取消：和「看沒讀過的句子」重複 | |
| 194 | 維運與品質 | 測試 | 第 24 輪使用者測試：從正式站版本升級上來的每日使用者 | 中 | 中 | 完成 | |
| 195 | 學習體驗 | 修正 | 第 24 輪測試的修正。驗收：書裡沒有的常用字搜尋得到意思；橫放時不捲動就看得到中文 | 中 | 低 | 完成 | [PR 118](https://github.com/Jyunlion/english_vocabulary/pull/118) |
| 196 | 學習體驗 | 功能 | 身為在意發音的人，我第一次自己按播放發音時想知道可以自動播放，以便不用每個字都按。驗收：只提示一次，按一下就開 | 高 | 低 | 完成 | [PR 119](https://github.com/Jyunlion/english_vocabulary/pull/119) |
| 197 | 學習體驗 | 功能 | 身為隔了幾天才回來的人，我想先做五分鐘就好，以便不會因為量多而不開始。驗收：開始前看得到可以隨時停、先做哪些；不改變複習安排 | 高 | 中 | 完成 | [PR 119](https://github.com/Jyunlion/english_vocabulary/pull/119) |
| 198 | 維運與品質 | 測試 | 第 25 輪使用者測試：斷斷續續來的人，並複測第 24 輪 | 中 | 中 | 完成 | |
| 199 | 學習體驗 | 修正 | 第 25 輪測試的修正。驗收：寫「1 天後」的單字隔天先出現；未來 7 天每天最多一輪；「今天」的個數前後一致 | 高 | 中 | 完成 | [PR 120](https://github.com/Jyunlion/english_vocabulary/pull/120) |
| 200 | 學習體驗 | 功能 | 身為沒辦法每天來的人，我想知道一週來三天、五天各要多久學完，以便選做得到的量。驗收：比較表可以選一週來幾天 | 中 | 中 | 完成 | [PR 121](https://github.com/Jyunlion/english_vocabulary/pull/121) |
| 201 | 學習體驗 | 功能 | 身為只有幾天有空的人，我想選提醒在星期幾，以便不會天天跳出來。驗收：行事曆檔只在選的日子提醒 | 中 | 低 | 完成 | [PR 121](https://github.com/Jyunlion/english_vocabulary/pull/121) |
| 202 | 學習體驗 | 修正 | 昨天看過、今天才回想的新單字，做完的畫面要算進去。驗收：做完畫面和學過的總數對得上 | 低 | 低 | 取消：為了一行字要多記一種狀態，不划算 | |
| 203 | 維運與品質 | 測試 | 第 26 輪使用者測試：第一次使用、不熟電腦的人，用 WebKit 從匯入到第一週 | 中 | 中 | 完成 | |
| 204 | 內容 | 校對 | 抽查延伸短文與新句子的中文翻譯是否自然 | 中 | 中 | 完成：抽 14 段短文、60 句新句子，沒有發現錯誤；其餘未逐句看 | |
| 205 | 維運與品質 | 效能 | 量測「今天」與單字卡在慢速網路下多久可以按 | 中 | 低 | 完成：400 kbps、延遲 400 ms 下，全新裝置 6.3 秒看到登入，再次打開 0.1 秒可按開始、0.8 秒看到單字，不用改 | |
| 206 | 學習體驗 | 修正 | 身為第一次使用的人，我想在回想時看到要做什麼、按「忘了」時知道有按到，以便不會以為畫面壞了。驗收：單字下面寫「是什麼意思？」；忘了的單字寫明等一下會再問 | 高 | 低 | 完成 | [PR 122](https://github.com/Jyunlion/english_vocabulary/pull/122) |
| 207 | 維運與品質 | 安全 | 掃描前後端相依套件的已知漏洞。驗收：`govulncheck` 與 `npm audit` 沒有高風險項目，或已更新 | 中 | 低 | 完成：`npm audit` 沒有漏洞；開發環境連不到 Go 漏洞資料庫，`govulncheck` 由上線 PR 的 CI 執行 | |
| 208 | 學習體驗 | 無障礙 | 用 axe 檢查每一頁的標籤、對比與標題順序，淺色與深色都查。驗收：沒有嚴重項目 | 中 | 中 | 完成：全部頁面沒有違反項目，被固定按鈕蓋住的字工具無法判定對比 | |
| 209 | 維運與品質 | 文件 | 縮短這份檔案的循環紀錄，接續時讀得快。驗收：重大決策與需求結論都還在 | 低 | 低 | 完成 | |
| 210 | 維運與品質 | 功能 | 身為用手機的人，我想在畫面出錯時能重新打開，並把原因複製給維護的人，以便查得到問題。驗收：不留白頁；紀錄不含密碼、記法和文章 | 高 | 中 | 完成 | [PR 123](https://github.com/Jyunlion/english_vocabulary/pull/123) |
| 211 | 維運與品質 | 測試 | 演練手機端從正式版更新到新版：學到一半、有 3 筆沒送出。驗收：紀錄都送出、步數接得上 | 高 | 中 | 完成：WebKit 實跑，舊畫面先送出 3 筆，重新整理後換成新版並從同一個單字繼續 | |
| 212 | 維運與品質 | 功能 | 身為怕學習紀錄不見的人，我想讓手機自動留一份進度，以便資料庫出事時還能還原。驗收：每 7 天一份；伺服器進度變少時不覆蓋 | 高 | 中 | 完成 | [PR 124](https://github.com/Jyunlion/english_vocabulary/pull/124) |
| 213 | 維運與品質 | 測試 | 第 27 輪使用者測試：學了三個月、開始覺得膩的人 | 中 | 中 | 完成 | |
| 214 | 學習體驗 | 測試 | 手機和電腦同一天交替學，看步數、復原和沒送出的紀錄會不會互相蓋掉 | 中 | 中 | 完成：同一個單字只算先送到的那次；離開 10 分鐘以上回來會換成最新的一輪 | [PR 125](https://github.com/Jyunlion/english_vocabulary/pull/125) |
| 215 | 學習體驗 | 修正 | 身為有時只想練習或讀短文的人，我想那天也算有來，以便換口味時連續天數不會斷。驗收：練一題或讀完一篇就算；月曆寫出練習幾題、讀完幾篇 | 高 | 中 | 完成 | [PR 126](https://github.com/Jyunlion/english_vocabulary/pull/126) |
| 216 | 學習體驗 | 功能 | 身為每天做一樣的複習會膩的人，我想讓單字、句子、發音換著問。驗收：可以選；只混認出單字的問法 | 高 | 中 | 完成 | [PR 127](https://github.com/Jyunlion/english_vocabulary/pull/127) |
| 217 | 學習體驗 | 修正 | 身為學很久的人，我想看得出自己有進步。驗收：點名以前常忘、今天想起來的；近況寫 30 天；短期能補完時不寫天數 | 高 | 中 | 完成 | [PR 128](https://github.com/Jyunlion/english_vocabulary/pull/128) |
| 218 | 學習體驗 | 功能 | 身為想輕鬆練的人，我想用四選一練常忘和容易搞混的單字。驗收：錯的選項先放容易搞混的字 | 中 | 中 | 完成 | [PR 129](https://github.com/Jyunlion/english_vocabulary/pull/129) |
| 219 | 學習體驗 | 功能 | 身為讀自己找的新聞的人，我想把書裡沒有的生字收起來練。驗收：點字後可以收；有自己的一組練習；備份帶著 | 中 | 中 | 完成 | [PR 130](https://github.com/Jyunlion/english_vocabulary/pull/130) |
| 220 | 學習體驗 | 功能 | 身為讀自己找的新聞的人，我想看到這篇有幾個我學過的字，以便知道學的有用 | 中 | 低 | 完成 | [PR 130](https://github.com/Jyunlion/english_vocabulary/pull/130) |
| 221 | 維運與品質 | 測試 | 請第 27 輪的使用者複測 #215 到 #220 | 中 | 低 | 完成 | [回饋](user-feedback.md) |
| 222 | 學習體驗 | 改善 | 身為睡前複習的人，我按一次不方便聽，當天就不再出聽力題 | 高 | 低 | 完成 | [PR 131](https://github.com/Jyunlion/english_vocabulary/pull/131) |
| 223 | 學習體驗 | 改善 | 讀完文章的練習包含剛收的字、不問沒學過的；沒學到的用虛線 | 中 | 低 | 完成 | [PR 131](https://github.com/Jyunlion/english_vocabulary/pull/131) |
| 224 | 學習體驗 | 修正 | 容易搞混的四選一沒有放那個搞混的字 | 中 | 低 | 完成 | [PR 131](https://github.com/Jyunlion/english_vocabulary/pull/131) |
| 225 | 維運與品質 | 效能 | 量測學到後期、紀錄很多時，每天會打開的頁面要多久（1,898 個單字、27,252 筆複習，「今天」從 0.37 秒降到 0.05 秒，其他頁都在 0.2 秒內） | 中 | 低 | 完成 | [PR 132](https://github.com/Jyunlion/english_vocabulary/pull/132) |
| 226 | 手機與上線 | 測試 | 再演練一次升級：正式版學過一輪後套用新的資料表，新舊版都能用，紀錄不變 | 高 | 低 | 完成 | 不開 PR |
| 227 | 書的內容 | 校對 | 逐篇讀完 80 篇延伸短文，核對中英文（AI 讀完，只改一句中文；尚無真人校對） | 中 | 中 | 完成 | 不開 PR |
| 228 | 書的內容 | 內容 | 讀新聞時更多字點得出中文意思（補 2,837 個常見字，合計 11,987 個；AI 寫的，尚無真人校對） | 中 | 中 | 完成 | 不開 PR |
| 229 | 維運與品質 | 測試 | 上線前使用者測試：從正式版升級、學過一天的人 | 高 | 低 | 完成 | [回饋](user-feedback.md)、[PR 133](https://github.com/Jyunlion/english_vocabulary/pull/133) |
| 230 | 維運與品質 | 修正 | 上線前從頭檢查累積的改動；斷網時收的單字換頁後不再消失 | 中 | 低 | 完成 | [PR 134](https://github.com/Jyunlion/english_vocabulary/pull/134) |
| 231 | 書的內容 | 校對 | 逐個看過今天新加的 2,837 個字義。驗收：沒有簡體字、中國用語或錯的意思 | 中 | 低 | 完成，改了 3 個；還沒有真人校對 | 不開 PR |
| 232 | 學習體驗 | 功能 | 身為學字首字根的人，我想被考學過的字首字根，以便看到生字能拆解。驗收：看拼法想意思、四選一；記得的隔一陣子再問；不增加每天的複習 | 高 | 中 | 完成 | [PR 135](https://github.com/Jyunlion/english_vocabulary/pull/135) |
| 233 | 維運與品質 | 測試 | 使用者測試：學了一個月、喜歡練習的人，試字首字根練習與其他練習 | 中 | 中 | 完成 | [回饋](user-feedback.md)、[PR 136](https://github.com/Jyunlion/english_vocabulary/pull/136) |
| 234 | 學習體驗 | 功能 | 身為準備考試的人，我想從四個單字選一個填進沒讀過的句子，以便熟悉考試題型。驗收：不提示開頭字母；中文要按了才出現 | 高 | 中 | 完成 | [PR 137](https://github.com/Jyunlion/english_vocabulary/pull/137) |
| 235 | 手機與上線 | 測試 | 檢查 PR 134 到 136 改過的畫面：無障礙、大字級、深色 | 中 | 低 | 完成，修正一顆超出畫面的按鈕 | [PR 137](https://github.com/Jyunlion/english_vocabulary/pull/137) |
| 236 | 書的內容 | 測試 | 用填空的角度檢查新句子：書上學的意思和句子用的意思是否一致 | 中 | 中 | 完成，改寫 7 句 | 內容檔 |
| 237 | 維運與品質 | 維護 | 檢查前後端相依套件有沒有修補版 | 低 | 低 | 完成 | [PR 138](https://github.com/Jyunlion/english_vocabulary/pull/138) |
| 238 | 維運與品質 | 測試 | 第 31 輪模擬使用者測試（不熟手機的人試新練法） | 中 | 中 | 完成 | [回饋](user-feedback.md) |
| 239 | 學習體驗 | 修正 | 第 31 輪測試後的修正：練習做完的個數、忘過兩次以上的說明 | 低 | 低 | 完成 | [PR 139](https://github.com/Jyunlion/english_vocabulary/pull/139) |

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
| 2026-12-22 | 評分不等伺服器回應，紀錄先存在瀏覽器 | 斷網時不必停下來，重送也不會重複計算 | [PR 16](https://github.com/Jyunlion/english_vocabulary/pull/16) |
| 2026-12-22 | 前一天看過但沒回想的單字，佔掉今天的新單字名額 | 避免昨天沒做完的疊到今天 | [PR 19](https://github.com/Jyunlion/english_vocabulary/pull/19) |
| 2026-12-23 | 在書以外加入自己寫的延伸短文，用已經學過的單字，不算進每天的份 | 擁有者同意擴充；新單字在另一個情境再出現一次，比較容易記住 | [PR 33](https://github.com/Jyunlion/english_vocabulary/pull/33) |
| 2026-12-23 | 自己貼的文章用 Google 翻譯的網頁，按下才傳送那一段 | 不用付費，也不必把文章自動交給別的服務 | [PR 51](https://github.com/Jyunlion/english_vocabulary/pull/51) |
| 2026-12-23 | 書裡的說明放原書頁面的圖片，加上自己寫的重點 | 文字辨識的錯字太多，圖片保證完整 | [PR 54](https://github.com/Jyunlion/english_vocabulary/pull/54) |
| 2026-12-23 | 每輪複習預設從 30 個改成 40 個 | 模擬中，常忘的人每輪 30 個會一直追不上 | [PR 85](https://github.com/Jyunlion/english_vocabulary/pull/85) |
| 2026-12-23 | 複習從還記得 90% 時改成 85% 時 | 模擬中，常忘的人學完從 613 天降到 288 天；代價是每次複習會多忘一點 | [PR 88](https://github.com/Jyunlion/english_vocabulary/pull/88) |
| 2026-12-23 | 累積再多，每天仍有 3 個新單字 | 模擬中，常忘的人完全不排新單字就學不完整本書 | [PR 95](https://github.com/Jyunlion/english_vocabulary/pull/95) |
| 2026-12-23 | 「今天」不寫累積總數，改寫最近 7 天記牢幾個 | 每天做完數字卻不變，是測試裡最可能放棄的原因 | [PR 99](https://github.com/Jyunlion/english_vocabulary/pull/99)、[PR 100](https://github.com/Jyunlion/english_vocabulary/pull/100) |
| 2026-12-23 | 常用字的意思自己寫，不接外部字典 | 不用付費，斷網也能查；代價是只有常用意思，還沒有真人校對 | [PR 101](https://github.com/Jyunlion/english_vocabulary/pull/101)、[PR 103](https://github.com/Jyunlion/english_vocabulary/pull/103) |
| 2026-12-23 | 每天存一次整份離線內容，約 0.6 MB | 斷網時所有短文、章節和學過的單字都能看；每個月約 18 MB，在免費流量內 | [PR 106](https://github.com/Jyunlion/english_vocabulary/pull/106) |
| 2026-12-23 | 衍生字做成想練才練，不排進每天的複習；同義字不出題 | 避免複習量變多；書上的同義字沒有中文意思 | [PR 109](https://github.com/Jyunlion/english_vocabulary/pull/109) |

## 循環紀錄
2026-12-22 到 12-23 的第一次自主開發（PR 3 到 104）結果寫在上面的需求清單與最下面的執行摘要，逐筆紀錄見這份檔案的 git 歷史。

| 日期 | 需求 | PR | 結果 |
|------|------|----|------|
| 2026-12-23 | 第二次自主開發：#170 到 #174 斷網時的問題、#175 第 20 輪使用者測試、#176 測試後的修正 | [PR 105](https://github.com/Jyunlion/english_vocabulary/pull/105)、[PR 106](https://github.com/Jyunlion/english_vocabulary/pull/106)、[PR 107](https://github.com/Jyunlion/english_vocabulary/pull/107) | 已合併，尚未上線 |
| 2026-12-23 | #163 改寫短文、#177 常用字的意思補到 8,576 個、#178 練習衍生字 | [PR 108](https://github.com/Jyunlion/english_vocabulary/pull/108)、[PR 109](https://github.com/Jyunlion/english_vocabulary/pull/109) | 已合併，尚未上線；單字檔已重包，要重新匯入 |
| 2026-12-23 | #179 匯入紀錄、#180 第 21 輪使用者測試、#181 記住記得的衍生字 | [PR 110](https://github.com/Jyunlion/english_vocabulary/pull/110)、[PR 111](https://github.com/Jyunlion/english_vocabulary/pull/111) | 已合併，尚未上線；單字檔重包（9,150 個常用字與片語），已在測試資料庫匯入 9,027 個的版本 |
| 2026-12-23 | #182 練習同義字、#183 第 22 輪使用者測試 | [PR 112](https://github.com/Jyunlion/english_vocabulary/pull/112) | 已合併，尚未上線；9,150 個常用字與片語的單字檔已在測試資料庫匯入 |
| 2026-12-23 | #184 看得到進度與再問一次、#185 什麼時候補完、#186 四選一 | [PR 113](https://github.com/Jyunlion/english_vocabulary/pull/113)、[PR 114](https://github.com/Jyunlion/english_vocabulary/pull/114)、[PR 115](https://github.com/Jyunlion/english_vocabulary/pull/115) | 已合併，尚未上線；PR 115 的 WebKit 測試第一次等不到發音播完，重跑後通過，先視為偶發 |
| 2026-12-23 | #187 斷網答題的測試、#188 第 23 輪使用者測試、#189 測試後的修正、#190 第一次播放卡死、#191 演練升級、#192 校對同義字 | [PR 116](https://github.com/Jyunlion/english_vocabulary/pull/116)、[PR 117](https://github.com/Jyunlion/english_vocabulary/pull/117) | 已合併，尚未上線。PR 115 的 WebKit 失敗不是偶發，是換聲音來源時卡死，修正前 104 次有 5 次、修正後 218 次沒有。#192 補齊 19 個常用字缺少的詞義，單字檔已重包。升級演練：學習紀錄不變，舊版可在新資料庫上執行 |
| 2026-12-23 | #194 第 24 輪使用者測試、#195 測試後的修正 | [PR 118](https://github.com/Jyunlion/english_vocabulary/pull/118) | 已合併，尚未上線；第一次改用 WebKit 加 iPhone 尺寸測試 |
| 2026-12-23 | #196 提示自動播放、#197 隔幾天回來 | [PR 119](https://github.com/Jyunlion/english_vocabulary/pull/119) | 已合併，尚未上線 |
| 2026-12-23 | #198 第 25 輪使用者測試、#199 測試後的修正 | [PR 120](https://github.com/Jyunlion/english_vocabulary/pull/120) | 已合併，尚未上線；複習先出說好隔天再來的，模擬學完最多晚約一週 |
| 2026-12-23 | #200 一週來幾天、#201 提醒選星期幾 | [PR 121](https://github.com/Jyunlion/english_vocabulary/pull/121) | 已合併，尚未上線；取消 #202 |
| 2026-12-23 | #203 第 26 輪使用者測試、#204 抽查翻譯、#205 慢速網路、#206 測試後的修正 | [PR 122](https://github.com/Jyunlion/english_vocabulary/pull/122) | 已合併，尚未上線 |
| 2026-12-23 | #207 相依套件、#208 無障礙、#210 出錯可以重新打開、#211 演練手機更新、#212 自動留一份進度、#214 兩台裝置交替學 | [PR 123](https://github.com/Jyunlion/english_vocabulary/pull/123)、[PR 124](https://github.com/Jyunlion/english_vocabulary/pull/124)、[PR 125](https://github.com/Jyunlion/english_vocabulary/pull/125) | 已合併，尚未上線 |
| 2026-12-23 | #213 第 27 輪使用者測試、#215 到 #218 測試後的修正 | [PR 126](https://github.com/Jyunlion/english_vocabulary/pull/126)、[PR 127](https://github.com/Jyunlion/english_vocabulary/pull/127)、[PR 128](https://github.com/Jyunlion/english_vocabulary/pull/128)、[PR 129](https://github.com/Jyunlion/english_vocabulary/pull/129) | 已合併，尚未上線；多一張 `activities` 表 |
| 2026-12-23 | #219 到 #239：短文收字與練習、字首字根練習、四選一填句子、第 28 到 31 輪使用者測試 | PR 130 到 139 | 已合併，尚未上線；單字檔已重包，要重新匯入 |

## 需要你處理
- 在 GitHub 分支頁刪除已合併的 `chore/initial-project-setup`、`feat/daily-study`、`feat/browser-content-upload`、`feat/cloud-run-deploy`、`feat/undo-last-rating`、`feat/progress-backup`、`feat/word-search`、`feat/extra-new-words`、`fix/study-interruptions`、`feat/easier-lookup`、`feat/word-zip-upload`、`feat/typo-tolerant-search`、`feat/rating-next-review`、`feat/book-finish-date`、`feat/auto-play-pronunciation`、`feat/keep-learning-offline`、`perf/compress-responses`、`feat/content-security-policy`、`fix/steady-daily-round`、`fix/clearer-search-and-backup`、`feat/learned-words`、`feat/practice-forgotten-words`、`feat/extend-login` 、`perf/preload-pronunciation`、`feat/sentence-practice`、`feat/sign-out-everywhere`、`feat/book-readings`、`fix/resume-interrupted-rounds`、`fix/lookup-from-reading`、`feat/open-offline`、`feat/listening-practice`、`fix/first-pronunciation-play`、`feat/extra-readings`、`feat/backup-reminder`、`fix/large-text-layout`、`fix/user-test-round-four`、`feat/read-aloud`、`feat/practice-reading-words`、`feat/daily-reminder`、`test/browser-smoke`、`feat/word-family`、`fix/finish-round-offline`、`feat/keep-tomorrow-round`、`feat/connected-lookups`、`docs/research-vocabulary-learning`、`feat/own-articles`、`feat/word-notes`、`feat/recall-stats`、`feat/story-sentences`、`ci/browser-test-image` 與 `fix/keep-notes-and-articles`、`fix/easier-recovery`、`feat/affix-table`、`feat/book-guides`、`fix/round-refill`、`feat/affix-review`、`feat/affix-introduction`、`feat/listen-through`、`feat/lookalike-words`、`feat/forgotten-affixes`、`fix/undo-several-steps`、`feat/part-translations`、`feat/finish-book`、`feat/practice-lookalikes`、`fix/practice-progress`、`fix/clearer-search-and-rest`、`feat/own-word-pairs`、`feat/study-calendar`、`feat/practice-one-affix`、`feat/home-screen-hint`、`feat/practice-new-sentences`、`fix/clearer-practice-and-pairs`、`feat/practice-forgotten-from-today`、`fix/honest-finish-date`、`feat/repeated-words`、`feat/gentle-new-words`、`fix/story-sentence-context`、`feat/realistic-finish-date`、`feat/one-command-cloud-setup`、`feat/explain-word-parts`、`feat/stop-after-three-misses`、`feat/choose-review-round-size`、`feat/open-with-last-summary`、`fix/survive-sleeping-database`、`fix/missed-words-come-back`、`feat/round-size-by-finish-date`、`feat/last-seven-days`、`feat/finish-the-book-sooner`、`feat/last-words-of-the-book`、`feat/skip-words-already-known`、`refactor/split-today-page`、`feat/compare-finish-dates`、`feat/known-words-off-quota`、`feat/swap-suggested-story`、`feat/always-some-new-words`、`feat/stories-for-fresh-words`、`feat/review-in-sentences`、`feat/own-article-sentences`、`fix/keep-review-promise`、`feat/weekly-gains`、`feat/tap-any-story-word`、`fix/first-day-clarity`、`feat/tap-example-words`、`release/2026-12-23`（這個環境無法刪除遠端分支）

## 提案（未實作）
- 無

## 執行摘要
2026-12-22 到 12-23 做到 PR 139，都已合併，沒有開著的 PR。2026-12-23 第一次上線（[PR 104](https://github.com/Jyunlion/english_vocabulary/pull/104)），已部署到 Google Cloud Run；之後的 PR 105 到 139 還沒上線。

### 完成了什麼
- **每日學習**：先複習、再學新單字、最後回想。中途離開或斷網都能接著做，評分可以復原。
- **複習安排**：每個單字約在還記得 85% 時再考。累積變多時新單字會減少，但每天至少 3 個（設定更少時照設定），整本書才學得完。
- **書的內容**：1,898 個單字、發音、5 篇短文、242 個字首字根和 5 篇說明都整理成單字檔，目前沒有已知缺漏。
- **書以外的內容**：80 篇延伸短文、1,704 句練習用的新句子、11,987 個常用字與片語的意思，都是自己寫的。
- **練習與查閱**：七種練法（含考試那樣的四選一）、衍生字與同義字練習、字首字根練習、短文裡的字可以收起來練、常忘記和容易搞混的單字、搜尋、自己的記法、貼上自己找的文章。
- **維運**：備份與還原、每天提醒、登出其他裝置、部署流程與腳本。

各功能的規則寫在[設計](design.md)和[架構](architecture.md)，主要取捨在上面的「重大決策」。

### 已知的問題與限制
- 已部署到 Google Cloud Run，還沒有用真的手機測過。
- 自己寫的短文、句子和字義沒有真人校對；沒有人從頭聽過發音切段，只用語音辨識比對。

### 接下來
自主開發已停止。PR 105 到 139 等擁有者說「上線」再發布，上線後要重新匯入單字檔 zip（MP3 不用）。
