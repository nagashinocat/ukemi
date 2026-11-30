# 回れ！前回り受け身マン！

![回れ！前回り受け身マン！](public/logo.webp)

高いところから落ちて、前回り受け身で衝撃を殺すゲーム。2階から始まって、学校の屋上、ビル、東京タワー、スカイツリー、富士山、飛行機、宇宙ステーション、そして月まで。

スマホのブラウザ（縦画面）で遊べます。

## 遊び方

1. 地面につく瞬間に **タップ** → 受け身に入る（外すと、べちゃっ）
2. 床を手で打つ瞬間に **もう一度タップ** → ぴったりなら「完璧！」

高くなるほど落ちるのが速くなり、タイミングの幅も狭くなります。失敗したら2階からやり直し。記録は「最高到達地点」です。
着地のたびに、横 → 上 → 頭側 → 脚側 の4カットでリプレイが流れます（タップでスキップ）。

PC ではクリックかスペースキーでも遊べます。

## 開発

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 判定・進行・記録・リプレイ・受け身の動きのテスト
npm run build    # dist/ に書き出し
```

- `?debugLevel=3` をつけると東京タワーから始まります（0〜8）
- `debug.html?pose=roll&t=0.3&cam=quad` で主人公のポーズを4方向から確認できます（開発サーバーのみ）

### 主な中身

| ファイル | 役割 |
|---|---|
| `src/levels.js` / `src/judge.js` | 高さの段階と、2回のタップの判定 |
| `src/game.js` | ゲームの進行（タイトル → 落下 → 受け身 → リプレイ → 結果） |
| `src/scene/ukemi-roll.js` | 右前回り受け身の動き（右手小指 → 右肘外側 → 右肩 → 背中 → 左腰、顎は左肩、左手で床を打つ） |
| `src/scene/timeline.js` | ある瞬間の主人公の高さとポーズ（プレイとリプレイで共通） |
| `src/scene/stage.js` | 段階ごとの舞台 |
| `music/` | BGM の楽譜（MIDI）と書き出し |

### BGM を作り直す

```bash
bash music/render.sh   # fluidsynth + FluidR3_GM で public/audio/ に ogg と mp3 を書き出す
```

## 公開（GitHub Pages）

1. GitHub に `ukemi` などの名前でリポジトリを作って push する
2. リポジトリの Settings → Pages → Source を **GitHub Actions** にする
3. `main` に push すると `.github/workflows/pages.yml` がテスト・ビルドして公開します

## 素材

- タイトルロゴ：nagashinocat
- 主人公の3Dモデル：Meshy で作成し Mixamo で骨入れしたもの
- 見出しの書体：Dela Gothic One（SIL Open Font License）。`scripts/font-subset.mjs` で使う文字の分だけ同梱
- BGM：このリポジトリの `music/compose.mjs` で作曲したオリジナル。FluidR3_GM サウンドフォントで書き出し
