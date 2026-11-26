# 日常誌｜Daily Planner

個人行程與待辦管理網站，支援 Google 登入、Firestore 個人資料保存、行事曆與今日時間線，以及 Gemini 規劃功能。

## 正式網站

https://saintlin1116.github.io/daily-planner/

## 專案內容

- `web/`：GitHub Pages 發布的靜態網站原始碼。
- `.github/workflows/deploy-pages.yml`：從 `web/` 發布 GitHub Pages。

網站使用 Firebase Authentication、Cloud Firestore 和 Firebase AI Logic。Firebase 網頁設定中的識別值會出現在公開前端；資料保護依賴 Firebase Authentication 與 Firestore Security Rules。不要把私人 API Key、服務帳戶憑證或其他秘密放入前端或版本庫。

## GitHub Pages 設定

此 repo 使用 GitHub Actions 發布。於 repo 的 **Settings → Pages → Build and deployment** 將來源設為 **GitHub Actions**。推送到 `main` 或在 Actions 手動執行 workflow 後，網站會從 `web/` 發布。

## 本機預覽

在 repo 根目錄執行：

```sh
python3 -m http.server 8000 --directory web
```

再開啟 <http://localhost:8000/>。Google 登入、Firestore 與 Gemini 能否使用，仍取決於 Firebase 專案的授權網域、App Check 和安全規則設定。
