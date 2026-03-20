# Suno Prompt 錬成所

Sunoプロンプトを分解・分析し、対立と共通から新しい音楽プロンプトを錬り出すAIツール。

## 仕組み

1. **STEP 01 — 核の抽出**: 各プロンプトの核となるポイントを分析
2. **STEP 02 — 対立と共通**: プロンプト間の対立ポイント3つ・共通ポイント3つを発見
3. **STEP 03 — 錬成プロンプト**: 分析をもとに新しいプロンプトを生成（方向性指定可能）
4. **STEP 04 — 別角度からの再構成**: さらに別の角度からプロンプトを再構成（方向性指定可能）

## デプロイ手順

### 1. GitHubにpush

```bash
git init
git add .
git commit -m "initial commit"
git remote add origin https://github.com/yomako2662okamoy-wq/suno-prompt-alchemist.git
git push -u origin main
```

### 2. Vercelにデプロイ

1. [vercel.com](https://vercel.com) でGitHubリポジトリをインポート
2. Environment Variables に以下を追加:
   - `ANTHROPIC_API_KEY` = あなたのAnthropic APIキー
3. Deploy!

### 3. 公開設定

デプロイ後、Settings > General > **Vercel Authentication** を **OFF** にする（公開する場合）

## ローカル開発

```bash
npm install
npm run dev
```

ローカルでAPI機能を使うには `.env` ファイルを作成:

```
ANTHROPIC_API_KEY=sk-ant-xxxxx
```

## Tech Stack

- Vite + React
- Vercel Serverless Functions (API proxy)
- Claude API (claude-sonnet-4-20250514)
