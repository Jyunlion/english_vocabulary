# 部署到 Google Cloud Run

網站跑在 Google Cloud Run（台灣 `asia-east1`），資料庫用 Neon 免費版。設定只要做一次，之後每次合併進 `main` 都會自動部署：建置映像檔、更新資料庫結構、換上新版本、檢查網站有回應。

這裡的步驟會建立帳號、金鑰與付款設定，所以要由擁有者執行。全部約 20 到 30 分鐘（估計）。

## 1. 建立資料庫

1. 在 [Neon](https://neon.com) 註冊，建立專案，地區選 **Singapore**。
2. 在專案頁按 **Connect**，關掉 **Connection pooling**，複製以 `postgresql://` 開頭的連線字串。它等同密碼，不要貼到聊天或 GitHub。

## 2. 建立 Google Cloud 專案

1. 在 [Google Cloud](https://console.cloud.google.com/projectcreate) 建立專案，並依畫面綁定付款帳戶（需要信用卡）。
2. 在 [預算與快訊](https://console.cloud.google.com/billing/budgets) 建立每月預算，例如 100 元。超過時會寄信提醒，**不會自動停止服務**。
3. 打開 [Cloud Shell](https://shell.cloud.google.com)，把下面的 `你的專案ID` 換掉後執行。之後的步驟都在同一個視窗執行，視窗重開時要再執行一次這段。

```bash
export PROJECT_ID=你的專案ID
gcloud config set project "$PROJECT_ID"
export PROJECT_NUMBER=$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')
echo "$PROJECT_ID $PROJECT_NUMBER"
```

## 3. 建立映像檔存放區與服務帳號

存放區只留最近 3 個版本，避免超過免費空間。

```bash
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iamcredentials.googleapis.com sts.googleapis.com
gcloud artifacts repositories create vocab --repository-format=docker --location=asia-east1
cat > cleanup.json <<'JSON'
[
  {"name": "keep-recent", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 3}},
  {"name": "delete-old", "action": {"type": "Delete"}, "condition": {"olderThan": "1d"}}
]
JSON
gcloud artifacts repositories set-cleanup-policies vocab --location=asia-east1 --policy=cleanup.json
gcloud iam service-accounts create vocab-app
gcloud iam service-accounts create deployer
```

## 4. 存入連線字串與登入密碼

執行後貼上 Neon 的連線字串，再按 Enter。畫面不會顯示你貼的內容。

```bash
read -rsp '連線字串：' VALUE && printf %s "$VALUE" | gcloud secrets create database-url --data-file=-; unset VALUE
```

再設定登入網站的密碼，至少 12 個字元：

```bash
read -rsp '登入密碼：' VALUE && printf %s "$VALUE" | gcloud secrets create owner-password --data-file=-; unset VALUE
```

## 5. 允許 GitHub 部署

只有這個 repo 的 `main` 可以部署，GitHub 裡不存放任何 Google 金鑰。

```bash
APP="serviceAccount:vocab-app@$PROJECT_ID.iam.gserviceaccount.com"
DEPLOYER="serviceAccount:deployer@$PROJECT_ID.iam.gserviceaccount.com"
for SECRET in database-url owner-password; do
  gcloud secrets add-iam-policy-binding "$SECRET" --member="$APP" --role=roles/secretmanager.secretAccessor
done
gcloud projects add-iam-policy-binding "$PROJECT_ID" --member="$DEPLOYER" --role=roles/run.admin --condition=None
gcloud artifacts repositories add-iam-policy-binding vocab --location=asia-east1 --member="$DEPLOYER" --role=roles/artifactregistry.writer
gcloud iam service-accounts add-iam-policy-binding "vocab-app@$PROJECT_ID.iam.gserviceaccount.com" --member="$DEPLOYER" --role=roles/iam.serviceAccountUser
gcloud iam workload-identity-pools create github --location=global
gcloud iam workload-identity-pools providers create-oidc english-vocabulary \
  --location=global --workload-identity-pool=github \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
  --attribute-condition="assertion.repository == 'Jyunlion/english_vocabulary' && assertion.ref == 'refs/heads/main'"
gcloud iam service-accounts add-iam-policy-binding "deployer@$PROJECT_ID.iam.gserviceaccount.com" \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/$PROJECT_NUMBER/locations/global/workloadIdentityPools/github/attribute.repository/Jyunlion/english_vocabulary"
```

## 6. 告訴 GitHub 要部署到哪裡

在 [Actions variables](https://github.com/Jyunlion/english_vocabulary/settings/variables/actions) 新增兩個 repository variables，值是步驟 2 最後印出的兩個值：

| 名稱 | 值 |
|------|----|
| `GCP_PROJECT_ID` | 專案 ID |
| `GCP_PROJECT_NUMBER` | 專案編號（一串數字） |

## 7. 上線

1. 在專案裡說「上線」，AI 會開出合併進 `main` 的 PR，由你合併。
2. 到 [deploy-production](https://github.com/Jyunlion/english_vocabulary/actions/workflows/deploy-production.yml) 等部署完成，摘要裡有網址。
3. 用電腦打開網址登入，在「匯入內容」選好所有單字檔與音檔。
4. 用手機打開同一個網址，登入後加到主畫面：iPhone 用 Safari 的分享選單，Android 用 Chrome 的選單。

## 平常維護

- 換登入密碼：在 [Secret Manager](https://console.cloud.google.com/security/secret-manager) 的 `owner-password` 新增版本，停用舊版本，再到 deploy-production 按 **Run workflow**。已登入的裝置不會因此登出，要在網站首頁最下面按「登出其他裝置」。手機遺失時也這樣處理。
- 備份進度：在網站「匯入與備份」下載備份檔，換資料庫時先匯入單字檔，再從備份還原。
- 回到前一版：在 [Cloud Run](https://console.cloud.google.com/run) 的 `vocab` 服務，把流量切到前一個修訂版本。資料庫結構不會跟著還原。

## 費用

一個人每天使用，預期落在 Cloud Run 的每月免費額度內，主要可能的花費是音檔流量（每月幾元到十幾元，估計值，還沒實際量過）。設定限制最多一個執行個體，沒人用時會縮到零。
