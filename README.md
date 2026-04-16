# CodeReviewBot 🤖

**GitHubのPRを開くと、AIが自動でコードレビューしてくれるSaaS**

Claude Opus 4.6 が Pull Request の diff を読んで、品質・セキュリティ・パフォーマンス・保守性の4軸で**日本語レビュー**を自動投稿します。

```
PR を open → Webhook → FastAPI → Claude API → PR にコメント投稿
```

---

## デモ

PRを開くと、このようなコメントが自動で届きます：

```
## 🤖 CodeReviewBot - 自動コードレビュー

🟡 品質スコア: 72/100

### 概要
認証ミドルウェアにJWTトークンの検証処理を追加するPRです。
基本的な実装はできていますが、有効期限チェックの漏れとエラーハンドリングの
不足が見受けられます。

---

### コード品質
- [ ] `verify_token()` が None を返す場合の処理が未実装
- [ ] 関数が25行を超えており、責務の分割を推奨

### セキュリティ
- ⚠️ JWTのアルゴリズムが `none` を許容している可能性があります

### パフォーマンス
- 問題なし

### 保守性
- テストケースが追加されていません
```

---

## 技術スタック

| レイヤー | 使用技術 |
|---|---|
| API | FastAPI + Uvicorn |
| AI | Claude Opus 4.6（プロンプトキャッシュ対応） |
| 課金 | Stripe Checkout + Webhook |
| DB | SQLAlchemy + SQLite（本番はPostgreSQL推奨） |
| デプロイ | Render（`render.yaml` 同梱） |

---

## アーキテクチャ

```
GitHub PR open
      │
      ▼
GitHub Webhook (POST /webhook/github)
      │
      ├─ 署名検証 (HMAC-SHA256)
      ├─ 課金チェック (トライアル or サブスク)
      │
      ▼
Background Task
      │
      ├─ PR diff 取得 (GitHub API)
      ├─ Claude Opus 4.6 でレビュー生成
      │   └─ システムプロンプトをキャッシュ（API費用約90%削減）
      ├─ JSON パース → ReviewResult
      │
      ▼
GitHub PR コメント投稿
```

---

## セットアップ

### 1. リポジトリをクローン

```bash
git clone https://github.com/taku629/claude-review-saas.git
cd claude-review-saas
python -m venv venv && source venv/bin/activate
pip install -r requirements.txt
```

### 2. 環境変数を設定

```bash
cp .env.example .env
# .env を編集（下記「必要なキーの取得方法」参照）
```

### 3. ローカルで起動

```bash
uvicorn app.main:app --reload
# → http://localhost:8000
# → http://localhost:8000/docs  (Swagger UI)
```

### 4. Render にデプロイ

```bash
# render.yaml が同梱されているため、GitHubと連携するだけで自動デプロイ
# 環境変数は Render Dashboard > Environment で設定
```

---

## 必要なキーの取得方法

### Anthropic API キー
1. [console.anthropic.com](https://console.anthropic.com) でアカウント作成
2. API Keys → Create Key

### GitHub Token
1. GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens
2. 対象リポジトリへの `pull_requests: write` 権限を付与

### GitHub Webhook Secret
```bash
python -c "import secrets; print(secrets.token_hex(32))"
```
生成した値を `.env` の `GITHUB_WEBHOOK_SECRET` に設定。
GitHubリポジトリの Settings → Webhooks → Add webhook で同じ値を入力。

### Stripe キー
1. [dashboard.stripe.com](https://dashboard.stripe.com) でアカウント作成
2. 開発者 → APIキー で `sk_test_...` を取得
3. 商品 → 料金 で月額プランを作成し `price_...` を取得
4. Webhook → エンドポイントを追加 → `https://your-app.onrender.com/webhook/stripe`

---

## GitHub Webhook の設定

1. GitHubリポジトリ → Settings → Webhooks → Add webhook
2. **Payload URL**: `https://your-app.onrender.com/webhook/github`
3. **Content type**: `application/json`
4. **Secret**: `.env` の `GITHUB_WEBHOOK_SECRET` と同じ値
5. **Events**: `Pull requests` にチェック

---

## 料金モデル（実装済み）

| 状態 | 挙動 |
|---|---|
| 新規ユーザー | 3回まで無料レビュー |
| トライアル終了 | PRコメントで課金ページURLを案内 |
| サブスク契約 | 無制限レビュー |

Stripe Checkout での支払い完了 → Webhook → DBの `is_subscribed` が自動で `True` に更新されます。

---

## APIエンドポイント

| Method | Path | 説明 |
|---|---|---|
| GET | `/health` | ヘルスチェック |
| GET | `/api/status` | サービス情報・価格確認 |
| POST | `/webhook/github` | GitHub PR Webhook 受信 |
| POST | `/webhook/stripe` | Stripe イベント受信 |
| POST | `/api/review` | 手動レビューAPI |
| POST | `/api/subscribe` | Stripe Checkout セッション作成 |
| GET | `/api/billing/status` | 課金状態確認 |

---

## コスト試算

Claude Opus 4.6 の料金：$5/100万inputトークン、$25/100万outputトークン

| PRの規模 | API費用の目安 |
|---|---|
| 小（diff 500行以下） | 約 ¥8〜15/回 |
| 中（diff 500〜2000行） | 約 ¥15〜30/回 |
| 大（diff 2000行以上） | 約 ¥30〜60/回 |

システムプロンプトのキャッシュが効いた場合は**約60〜80%コスト削減**。

---

## ライセンス

MIT License

---

## 詳細な実装解説

→ **[Zenn有料記事「GitHubのPRを自動AIレビューするbotを30分で作る」](https://zenn.dev/taku629)** で全コードの解説・Stripe設定のコツ・本番運用のポイントを解説しています。
