# 部署到 Google Cloud Run

網站跑在 Google Cloud Run（台灣 `asia-east1`），資料庫用 Neon 免費版。設定只要做一次，之後每次合併進 `main` 都會自動部署（只改文件時不會）：建置映像檔、更新資料庫結構、換上新版本、檢查網站有回應。

這裡的步驟會建立帳號、金鑰與付款設定，所以要由擁有者執行。全部約 15 到 20 分鐘（估計）。

步驟 1 到 4 已在 2026-12-23 完成，平常只需要看[上線](#5-上線)和[平常維護](#平常維護)；換帳號或重建時才從頭做。

## 1. 建立資料庫

1. 在 [Neon](https://neon.com) 註冊，建立專案，地區選 **Singapore**。
2. 在專案頁按 **Connect**，關掉 **Connection pooling**，複製以 `postgresql://` 開頭的連線字串。它等同密碼，不要貼到聊天或 GitHub。

## 2. 建立 Google Cloud 專案

1. 在 [Google Cloud](https://console.cloud.google.com/projectcreate) 建立專案，並依畫面綁定付款帳戶（需要信用卡）。
2. 在 [預算與快訊](https://console.cloud.google.com/billing/budgets) 建立每月預算，例如 100 元。超過時會寄信提醒，**不會自動停止服務**。

## 3. 執行設定腳本

1. 打開 [Cloud Shell](https://shell.cloud.google.com)，把 `你的專案ID` 換掉後執行：

   ```bash
   curl -fsSL https://raw.githubusercontent.com/Jyunlion/english_vocabulary/develop/scripts/setup-cloud.sh -o setup-cloud.sh
   bash setup-cloud.sh 你的專案ID
   ```

2. 照畫面貼上步驟 1 的連線字串，再設定登入網站的密碼（至少 12 個字元）。輸入時畫面不會顯示。
3. 看到「完成」和兩個值就好了。中途失敗或關掉視窗時，重新執行同一行會從沒做完的地方繼續。

[這個腳本](../scripts/setup-cloud.sh)會開啟 Cloud Run 等服務、建立映像檔存放區（只留最近 3 個版本，避免超過免費空間）與兩個服務帳號、把連線字串與密碼存進 Secret Manager，並只允許這個 repo 的 `main` 部署。GitHub 裡不存放任何 Google 金鑰。

## 4. 告訴 GitHub 要部署到哪裡

在 [Actions variables](https://github.com/Jyunlion/english_vocabulary/settings/variables/actions) 新增兩個 repository variables，值是步驟 3 最後印出的兩個值：

| 名稱 | 值 |
|------|----|
| `GCP_PROJECT_ID` | 專案 ID |
| `GCP_PROJECT_NUMBER` | 專案編號（一串數字） |

## 5. 上線

1. 在專案裡說「上線」，AI 會開出合併進 `main` 的 PR，檢查全部通過後直接合併。開 PR 前先改 `frontend/src/lib/site-news.ts` 的日期和說明，更新後第一次打開會看到。
2. 到 [deploy-production](https://github.com/Jyunlion/english_vocabulary/actions/workflows/deploy-production.yml) 等部署完成，摘要裡有網址。
3. 第一次上線要用電腦登入，在「匯入內容」選好所有單字檔與音檔。之後只有單字檔更新時才要在「匯入與備份」重新匯入，學習進度會保留。
4. 第一次上線後，用手機打開同一個網址，登入後加到主畫面：iPhone 用 Safari 的分享選單，Android 用 Chrome 的選單。

## 平常維護

- 換登入密碼：在 [Secret Manager](https://console.cloud.google.com/security/secret-manager) 的 `owner-password` 新增版本，停用舊版本，再到 deploy-production 按 **Run workflow**。已登入的裝置不會因此登出，要到網站「今天」最下面打開「字的大小與設定」，按「登出其他裝置」。手機遺失時也這樣處理。
- 備份進度：在網站「匯入與備份」下載備份檔，換資料庫時先匯入單字檔，再到「換回以前的進度」選備份檔。
- 回到前一版：在 [Cloud Run](https://console.cloud.google.com/run) 的 `vocab` 服務，把流量切到前一個修訂版本。手機下次打開就是前一版，資料庫結構不會跟著還原。切回舊版後，之後的部署不會自動接手流量（[Google 的說明](https://docs.cloud.google.com/run/docs/rollouts-rollbacks-traffic-migration)），修好後要把流量改回最新的修訂版本。

## 費用

一個人每天使用，預期落在 Cloud Run 的每月免費額度內，主要可能的花費是音檔流量（每月幾元到十幾元，估計值，還沒實際量過）。設定限制最多一個執行個體，沒人用時會縮到零。
