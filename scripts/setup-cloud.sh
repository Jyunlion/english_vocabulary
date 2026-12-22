#!/usr/bin/env bash
set -euo pipefail

region=asia-east1
repository=Jyunlion/english_vocabulary
shortest_password=12

say() { printf '\n%s\n' "$1"; }
stop() { printf '\n%s\n' "$1" >&2; exit 1; }
quietly() { "$@" >/dev/null 2>&1; }

retry() {
  local attempt
  for attempt in 1 2 3 4 5 6; do
    if quietly "$@"; then return 0; fi
    sleep "${RETRY_SECONDS:-10}"
  done
  "$@" >/dev/null
}

ask_hidden() {
  local value
  read -rsp "$1" value </dev/tty || exit 1
  printf '\n' >/dev/tty
  printf %s "$value"
}

ask_connection() {
  local value
  while true; do
    value=$(ask_hidden '貼上 Neon 的連線字串（畫面不會顯示），再按 Enter：') || exit 1
    case "$value" in
      *-pooler.*) echo '這是 Connection pooling 的連線字串，請在 Neon 關掉它再複製一次。' >&2 ;;
      postgresql://*@*/* | postgres://*@*/*) printf %s "$value"; return ;;
      *) echo '連線字串要以 postgresql:// 開頭，請再貼一次。' >&2 ;;
    esac
  done
}

ask_password() {
  local value again
  while true; do
    value=$(ask_hidden "設定登入網站的密碼，至少 ${shortest_password} 個字元：") || exit 1
    if [ "${#value}" -lt "$shortest_password" ]; then echo '太短了，請再試一次。' >&2; continue; fi
    again=$(ask_hidden '再輸入一次同樣的密碼：') || exit 1
    if [ "$value" = "$again" ]; then printf %s "$value"; return; fi
    echo '兩次不一樣，請再試一次。' >&2
  done
}

store_secret() {
  local name=$1 ask=$2 value
  if [ -n "$(gcloud secrets versions list "$name" --filter='state=ENABLED' --format='value(name)' --limit=1 2>/dev/null)" ]; then
    echo "已經有 ${name}，保留原本的值。"
    return
  fi
  value=$($ask) || stop '已取消，重新執行同一行指令會從這裡繼續。'
  quietly gcloud secrets describe "$name" || gcloud secrets create "$name" --replication-policy=automatic --quiet >/dev/null
  printf %s "$value" | gcloud secrets versions add "$name" --data-file=- --quiet >/dev/null
}

project=${1:-$(gcloud config get-value project 2>/dev/null || true)}
[ -n "$project" ] && [ "$project" != '(unset)' ] || stop '請在指令最後加上專案 ID，例如：bash setup-cloud.sh my-vocab-123'
number=$(gcloud projects describe "$project" --format='value(projectNumber)' 2>/dev/null) || stop "找不到專案 ${project}，或目前登入的帳號沒有權限。請確認專案 ID。"
gcloud config set project "$project" --quiet >/dev/null 2>&1

say "[1/5] 確認專案 ${project} 已綁定付款帳戶"
billing=$(gcloud billing projects describe "$project" --format='value(billingEnabled)' 2>/dev/null || true)
[ "$billing" != False ] || stop "還沒綁定付款帳戶。請先到這裡綁定，再執行一次：https://console.cloud.google.com/billing/linkedaccount?project=${project}"

say '[2/5] 開啟需要的服務，約一分鐘'
gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com iam.googleapis.com iamcredentials.googleapis.com sts.googleapis.com --quiet

say '[3/5] 建立映像檔存放區與服務帳號'
quietly gcloud artifacts repositories describe vocab --location="$region" ||
  gcloud artifacts repositories create vocab --repository-format=docker --location="$region" --quiet
cleanup=$(mktemp)
trap 'rm -f "$cleanup"' EXIT
cat >"$cleanup" <<'JSON'
[
  {"name": "keep-recent", "action": {"type": "Keep"}, "mostRecentVersions": {"keepCount": 3}},
  {"name": "delete-old", "action": {"type": "Delete"}, "condition": {"olderThan": "1d"}}
]
JSON
gcloud artifacts repositories set-cleanup-policies vocab --location="$region" --policy="$cleanup" --quiet >/dev/null
app="vocab-app@${project}.iam.gserviceaccount.com"
deployer="deployer@${project}.iam.gserviceaccount.com"
quietly gcloud iam service-accounts describe "$app" || gcloud iam service-accounts create vocab-app --quiet
quietly gcloud iam service-accounts describe "$deployer" || gcloud iam service-accounts create deployer --quiet

say '[4/5] 存入連線字串與登入密碼'
store_secret database-url ask_connection
store_secret owner-password ask_password

say '[5/5] 允許這個 repo 的 main 部署'
for secret in database-url owner-password; do
  retry gcloud secrets add-iam-policy-binding "$secret" --member="serviceAccount:${app}" --role=roles/secretmanager.secretAccessor --quiet
done
retry gcloud projects add-iam-policy-binding "$project" --member="serviceAccount:${deployer}" --role=roles/run.admin --condition=None --quiet
retry gcloud artifacts repositories add-iam-policy-binding vocab --location="$region" --member="serviceAccount:${deployer}" --role=roles/artifactregistry.writer --quiet
retry gcloud iam service-accounts add-iam-policy-binding "$app" --member="serviceAccount:${deployer}" --role=roles/iam.serviceAccountUser --quiet
quietly gcloud iam workload-identity-pools describe github --location=global ||
  gcloud iam workload-identity-pools create github --location=global --quiet
quietly gcloud iam workload-identity-pools providers describe english-vocabulary --location=global --workload-identity-pool=github ||
  retry gcloud iam workload-identity-pools providers create-oidc english-vocabulary \
    --location=global --workload-identity-pool=github \
    --issuer-uri=https://token.actions.githubusercontent.com \
    --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
    --attribute-condition="assertion.repository == '${repository}' && assertion.ref == 'refs/heads/main'" --quiet
retry gcloud iam service-accounts add-iam-policy-binding "$deployer" --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/${number}/locations/global/workloadIdentityPools/github/attribute.repository/${repository}" --quiet

cat <<DONE

完成。最後到 GitHub 新增兩個 repository variables：
https://github.com/${repository}/settings/variables/actions

  GCP_PROJECT_ID      ${project}
  GCP_PROJECT_NUMBER  ${number}
DONE
