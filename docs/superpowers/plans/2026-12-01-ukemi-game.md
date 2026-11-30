# 前回り受け身マン 実装計画

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 高いところから落ちる前回り受け身マンを、着地の瞬間と床を打つ瞬間の2回のタップで受け身させ、2階から月まで高さを上げていくスマホ縦画面の3Dブラウザゲームを作る。

**Architecture:** ゲームの判定・進行・記録・リプレイの割り当ては three.js に依存しない純粋なJSモジュールにして Vitest でテストする。描画（three.js）と音はその状態を読むだけの薄い層にする。BGMはMIDIを書き出してサウンドフォントで音声ファイルにし、`public/audio/` に入れる。

**Tech Stack:** Vite, three.js（GLTFLoader）, Vitest, Node 22。音楽は `midi-writer-js` でMIDI生成 → `fluidsynth` + GMサウンドフォントで wav → `ffmpeg` で ogg/m4a。

**Spec:** `docs/superpowers/specs/2026-11-30-ukemi-game-design.md`

## Global Constraints

- スマホブラウザの縦画面。GitHub Pages で公開（`vite.config.js` の `base: './'`）
- 操作はタップだけ。1回目＝着地の瞬間、2回目＝床を手で打つ瞬間（PCではクリック・スペースキーも同じ扱い）
- 流血表現なし
- 高さの段階は固定：2階 → 学校の屋上 → ビル → 東京タワー → スカイツリー → 富士山 → 飛行機 → 宇宙ステーション → 月
- 失敗したら2階からやり直し。記録は「最高到達地点」
- 判定は 完璧 / 成功 / 失敗 の3段階。1回目を外すと失敗、1回目が合って2回目もぴったりなら完璧、2回目を外すと成功
- リプレイは毎回の着地後、横 → 上 → 頭側 → 脚側 の4カット。タップでスキップ
- 主人公は本人提供の `.glb`（Mixamo骨）。BGMは戦隊モノ風のオリジナル曲を楽器音源で鳴らす（既存曲に似せない）
- 画面の文言はすべて日本語

## Review Focus

1. **画面のカクつき・低性能端末**：判定はフレームではなくタップイベントの `event.timeStamp` と落下開始時刻（`performance.now()` 基準）で行う。フレームが落ちても判定は同じになる（Task 2 のテスト）
2. **連打・早すぎるタップ**：落下中の最初の1タップだけが判定に使われる。落下前・判定後のタップは無視、リプレイ中のタップはスキップ（Task 3 のテスト）
3. **途中でアプリを切り替える**：`visibilitychange` で落下を一時停止し、戻ったら落下の残り時間から再開する。停止中の時間は判定に入れない（Task 3 のテスト）
4. **保存ができない環境（プライベートブラウズ等）**：`localStorage` が例外を投げても遊べ、最高記録だけが保存されない（Task 4 のテスト）
5. **音が自動再生できない**：最初のタップで AudioContext を開始する。音が出なくてもゲームは進む（Task 8 で手動確認）

---

### Task 1: プロジェクトの土台

**Files:**
- Create: `package.json`, `vite.config.js`, `index.html`, `src/main.js`, `public/models/hero.glb`（アップロードされた `.glb` をコピー）, `.gitignore`

- [ ] **Step 1:** `git init`、`npm i three` / `npm i -D vite vitest`
- [ ] **Step 2:** `index.html` は縦画面用の viewport、`<canvas id="game">`、`<div id="ui">`
- [ ] **Step 3:** `src/main.js` で three.js の空シーンと `hero.glb` を読み込んで表示（真横カメラ）
- [ ] **Step 4:** 確認：`npx vite build` が通ること。`npx vite` を開いて主人公が表示されること
- [ ] **Step 5:** Commit `chore: scaffold ukemi game`

### Task 2: 高さの段階と判定

**Files:**
- Create: `src/levels.js`, `src/judge.js`
- Test: `tests/levels.test.js`, `tests/judge.test.js`

**Interfaces:**
- Produces:
  - `LEVELS: Array<{ id: string, name: string, heightLabel: string, fallSec: number }>`（9個、上の順）
  - `judgeLanding(tapMs: number, impactMs: number, levelIndex: number): 'hit' | 'miss'`（1回目）
  - `judgeSlam(tapMs: number, slamMs: number, levelIndex: number): 'perfect' | 'good'`（2回目）
  - `windowFor(levelIndex: number): { landingMs: number, slamMs: number }`
  - `slamGapMs(levelIndex: number): number`（着地から床を打つまでの間隔）

値（設計書の「高くなるほど速く・狭く」を数値にしたもの。遊んで調整してよい）：

| index | id | name | heightLabel | fallSec |
|---|---|---|---|---|
| 0 | floor2 | 2階 | 約6m | 1.6 |
| 1 | school | 学校の屋上 | 約15m | 1.9 |
| 2 | building | ビル | 約60m | 2.2 |
| 3 | tokyotower | 東京タワー | 333m | 2.5 |
| 4 | skytree | スカイツリー | 634m | 2.8 |
| 5 | fuji | 富士山 | 3776m | 3.0 |
| 6 | airplane | 飛行機 | 約10000m | 3.2 |
| 7 | iss | 宇宙ステーション | 約400km | 3.4 |
| 8 | moon | 月 | 約38万km | 3.8 |

判定の幅は index 0 で `landingMs=180, slamMs=80`、index 8 で `landingMs=70, slamMs=35`。床を打つまでの間隔は index 0 で 720ms、index 8 で 500ms。どれも間は直線で補間し、整数に丸める。

- [ ] **Step 1: テストを書く**

```js
test('9段階で月が最後', () => {
  expect(LEVELS).toHaveLength(9);
  expect(LEVELS[0].name).toBe('2階');
  expect(LEVELS[8].name).toBe('月');
});
test('幅と間隔は高くなるほど狭い', () => {
  expect(windowFor(0)).toEqual({ landingMs: 180, slamMs: 80 });
  expect(windowFor(8)).toEqual({ landingMs: 70, slamMs: 35 });
  expect(slamGapMs(0)).toBe(720);
  expect(slamGapMs(8)).toBe(500);
});
test('1回目：幅の中なら受け身に入れる', () => {
  expect(judgeLanding(1000, 1000, 0)).toBe('hit');
  expect(judgeLanding(820, 1000, 0)).toBe('hit');   // 早い側も同じ幅、境界は含む
  expect(judgeLanding(1181, 1000, 0)).toBe('miss');
  expect(judgeLanding(1100, 1000, 8)).toBe('miss');
});
test('2回目：ぴったりなら完璧、外れたら成功', () => {
  expect(judgeSlam(1720, 1720, 0)).toBe('perfect');
  expect(judgeSlam(1800, 1720, 0)).toBe('perfect');
  expect(judgeSlam(1801, 1720, 0)).toBe('good');
});
```

- [ ] **Step 2:** `npx vitest run` で失敗を確認
- [ ] **Step 3:** `src/levels.js` と `src/judge.js` を実装（差の絶対値で比較、境界値は内側に含める）
- [ ] **Step 4:** `npx vitest run` が通ること
- [ ] **Step 5:** Commit `feat: levels and timing judge`

### Task 3: ゲームの進行（状態）

**Files:**
- Create: `src/game.js`
- Test: `tests/game.test.js`

**Interfaces:**
- Consumes: `LEVELS`, `judgeLanding`, `judgeSlam`, `windowFor`, `slamGapMs`
- Produces: `createGame({ now: () => number })` が返すオブジェクト
  - `state: 'title' | 'falling' | 'rolling' | 'landed' | 'replay' | 'result' | 'clear'`
  - `slamMs(): number`（床を打つべき時刻 = `impactMs + slamGapMs`）
  - `levelIndex: number`, `lastJudge: 'perfect'|'good'|'miss'|null`, `bestIndex: number`
  - `start()`, `tap(timeMs)`, `update()`, `pause()`, `resume()`, `finishReplay()`
  - `fallProgress(): number`（0〜1。描画が主人公の高さに使う）
  - `impactMs(): number`

進行：`title` → `start()` → `falling`（落下開始時刻を記録、`impactMs = 開始 + fallSec*1000`）→ 落下中の最初の `tap` を `judgeLanding`。`miss`、または `update()` で `impactMs + landingMs` を過ぎたら `lastJudge='miss'` で `landed` / `hit` なら `rolling` → 受け身中の最初の `tap` を `judgeSlam` して `perfect` か `good`。`update()` で `slamMs + 窓` を過ぎたら `good` → `landed` → 描画側が着地演出を終えたら `replay` → `finishReplay()` で、成功なら次の段階の `falling`（月で成功なら `clear`）、失敗なら `result` → `start()` で index 0 から。

- [ ] **Step 1: テストを書く**（`now` を偽の時計にする）

```js
test('2回ともぴったりで完璧、次の段階へ', () => { /* start → tap(impactMs) → state 'rolling' → tap(slamMs) → 'perfect' → finishReplay → levelIndex 1, state 'falling' */ });
test('2回目を押さないと成功', () => { /* tap(impactMs) → 時計を slamMs+窓+1 に進めて update → 'good' */ });
test('2回目がずれると成功', () => { /* tap(impactMs) → tap(slamMs+200) → 'good' */ });
test('1回目を押さないと失敗', () => { /* 時計を impact+landingMs+1 に進めて update → 'miss' */ });
test('1回目を外すと、そのあとのタップでは取り返せない', () => { /* tap(impact-500) → 'miss'、tap(slamMs) しても 'miss' のまま */ });
test('受け身中の2回目のあとのタップは判定を変えない', () => { /* tap(impact) → tap(slamMs) → tap(slamMs+300) → 'perfect' のまま */ });
test('落下前のタップは無視', () => { /* title で tap → state 'title' のまま */ });
test('リプレイ中のタップでスキップ', () => { /* state 'replay' で tap → finishReplay と同じ結果 */ });
test('失敗したら結果画面、次は2階から', () => { /* miss → finishReplay → 'result' → start → levelIndex 0 */ });
test('一時停止した時間は判定に入らない', () => { /* 500ms で pause、10秒進めて resume、残り時間後に tap → 'perfect' */ });
test('月で成功するとクリア', () => { /* levelIndex 8 で perfect → finishReplay → 'clear' */ });
test('最高到達地点を覚える', () => { /* index 3 で miss → bestIndex 3 */ });
```

- [ ] **Step 2:** 失敗を確認
- [ ] **Step 3:** `src/game.js` を実装
- [ ] **Step 4:** 通ることを確認
- [ ] **Step 5:** Commit `feat: game state machine`

### Task 4: 記録の保存

**Files:**
- Create: `src/record.js`
- Test: `tests/record.test.js`

**Interfaces:**
- Produces: `loadBest(storage): number`（なければ -1）、`saveBest(storage, index): void`（今より大きいときだけ保存）。キーは `ukemi.best`

- [ ] **Step 1: テスト**：保存→読み込み、小さい値で上書きしない、`getItem`/`setItem` が例外を投げても `loadBest` は -1 を返し `saveBest` は例外を投げない
- [ ] **Step 2〜4:** 失敗確認 → 実装 → 通過確認
- [ ] **Step 5:** Commit `feat: best record storage`

### Task 5: リプレイのカット割り

**Files:**
- Create: `src/replay.js`
- Test: `tests/replay.test.js`

**Interfaces:**
- Produces:
  - `REPLAY_CUTS = ['side', 'top', 'head', 'feet']`
  - `replayPlan(judge): { cutSec: number, timeScale: number, totalSec: number }`。完璧は `cutSec 0.8, timeScale 0.5`、それ以外は `cutSec 0.6, timeScale 1`。`totalSec = cutSec * 4`
  - `cutAt(elapsedSec, plan): { cut: string, sceneTimeSec: number } | null`。各カットは着地の 0.5秒前から同じ瞬間を見せ直す（`sceneTimeSec = -0.5 + (カット内の経過) * timeScale * (1.0 / cutSec)` で着地前後の約1秒を再生）。`totalSec` を過ぎたら `null`

- [ ] **Step 1: テスト**：`cutAt(0)` は `side`、`cutAt(0.61, 通常)` は `top`、`cutAt(1.85, 通常)` は `feet`、`cutAt(2.41, 通常)` は `null`、完璧は `totalSec 3.2`
- [ ] **Step 2〜4:** 失敗確認 → 実装 → 通過確認
- [ ] **Step 5:** Commit `feat: replay cut plan`

### Task 6: 主人公の動き

**Files:**
- Create: `src/scene/hero.js`, `src/scene/ukemi-roll.js`（`rollKeys(t)` と斜めの回転軸。three.js の骨に依存しない数値データ）
- Test: `tests/ukemi-roll.test.js`、残りは手動確認（`?pose=` で各ポーズを表示するデバッグ用URL）

**Interfaces:**
- Produces: `loadHero(scene, url): Promise<Hero>`、`Hero.setPose(name: 'fall'|'roll'|'heroPose'|'stagger'|'splat', t: number)`（t は 0〜1 の進み具合）、`Hero.root: THREE.Object3D`

骨の名前は `mixamorig:Hips`, `mixamorig:Spine`, `mixamorig:LeftUpLeg` など（Mixamo標準）。各ポーズは骨の回転のキーをコードで持ち、t で補間する。
- `fall`：手足を広げてばたつく
- `roll`：**右前回り受け身**。下の「前回り受け身の動き」に厳密に従う

#### 前回り受け身の動き（調べた内容）

柔道の前回り受け身（鹿屋体育大学紀要 第61号「前回り受身シート」）と、パルクールのショルダーロールの解説から、共通する要点：
- 体の中心をまっすぐ転がる前転ではなく、**片方の肩から反対側の腰へ、背中を斜めに転がる**。背骨と首には体重をのせない
- 接地する順番（右前回り）：**右手小指 → 右肘の外側 → 右肩 → 背中 → 左腰**。首と肩を左斜めにひねりながら回り、**顎は左肩につける**（頭は床につかない）
- 右腕は手刀のように指先を自分のおなかの方へ向け、腕で輪を作る。左手は床につく
- 最後は**左手で床を打って**衝撃を逃がす
- 高い所から落ちた場合はその前に、**つま先から着地 → 膝と股関節を深く曲げて沈み込む → 前に倒れ込んで回転へ**つなぐ
- 回転の途中で左足を尻の下へ折りたたみ、足は片方ずつ接地する。そのまま片膝立ちから立ち上がる

`roll` のキー（t は受け身全体を 0〜1 にしたもの。着地の瞬間（1回目のタップ）が t=0、床を打つ瞬間（2回目のタップ）が t=0.8。受け身全体の長さは `slamGapMs / 0.8`（2階で0.9秒、月で0.625秒））：

| t | 姿勢 |
|---|---|
| 0.00 | つま先から接地。膝と股関節を深く曲げて沈み込み始める |
| 0.15 | 前傾。左手を床へ、右腕は手刀で輪を作り右手小指から接地。顎を左肩へ、頭を左に向ける |
| 0.30 | 右肘の外側 → 右肩が接地。体は右肩の方向へ斜めに倒れる |
| 0.50 | 背中を右肩 → 左腰の対角線にそって転がる。背中は丸く、脚は抱え込む |
| 0.70 | 左腰が接地。左脚を尻の下へ折りたたみ、右足は膝を立てる |
| 0.80 | 左手で床を打つ（ここで衝撃波のエフェクト） |
| 1.00 | 左膝と右足裏で片膝立ち → 立ち上がる（完璧なら `heroPose` へ） |

回転は Hips を中心にした「右肩 → 左腰」の斜めの軸で行い、同時に前へ進める。

**テスト**（`tests/ukemi-roll.test.js`。three.js の行列計算は WebGL なしで Node で動くので、骨の位置を数値で確かめる）：
- `rollKeys(t)` が t=0, 0.15, 0.3, 0.5, 0.7, 0.8, 1 で上の表のキーを返す
- t=0.3〜0.6 の間、`mixamorig:Head` は右肩より高い位置にある（頭が床につかない）
- 回転軸が体の左右軸ではなく、右肩から左腰の向きに傾いている（左右軸との角度が 25° 以上）
- 接地点（いちばん低い骨）が、右手 → 右前腕 → 右肩 → 背中（Spine）→ 左腰（LeftUpLeg）の順に移っていく
- `heroPose`：戦隊の名乗り風（片腕を斜め上、片腕を胸、足を開く）
- `stagger`：前転後に2歩よろける
- `splat`：うつ伏せで大の字に潰れる。Hips のY方向の縮みを少し入れる

`.glb` に `Falling`、`Roll` などのアニメーションが後から追加されていたら、名前で探してそちらを優先する。

- [ ] **Step 1:** `tests/ukemi-roll.test.js` を書き、`npx vitest run` で失敗を確認
- [ ] **Step 2:** `src/scene/ukemi-roll.js` を実装し、テストが通ること
- [ ] **Step 3:** `src/scene/hero.js` で残りのポーズを実装
- [ ] **Step 4:** 確認：`?pose=roll&t=0.3` のように t を変えて、表の7つの瞬間を横・上・頭側から撮り、接地の順番と顎の位置が表どおりか目で確かめる。ほかの4ポーズも破綻がないこと
- [ ] **Step 5:** Commit `feat: hero poses with researched forward roll`

### Task 7: 舞台・カメラ・演出

**Files:**
- Create: `src/scene/stage.js`, `src/scene/camera.js`, `src/scene/effects.js`
- Modify: `src/main.js`（ゲームの状態とつなぐ）

**Interfaces:**
- Consumes: `createGame`, `LEVELS`, `cutAt`, `replayPlan`, `Hero`
- Produces: `buildStage(scene, levelIndex)`、`sideCamera(camera, heroY)`、`replayCamera(camera, cut, heroPos)`、`shake(camera, strength)`、`dust(scene, pos)`、`burn(hero, on)`

- 段階ごとの背景は単純な形で作る（ビル群、赤白の電波塔、細長い白い塔、雪をかぶった山、雲と飛行機の翼、青い地球、月面）。実在の建物は形と色で「それっぽく」すればよく、ロゴ等は入れない
- 落下中は真横のカメラが主人公を追い、地面が画面下から近づいて見える
- 2回目のタップがぴったりなら、その瞬間に左手から地面へ衝撃波（輪が広がる・地面が光る）と「バンッ」の音
- 完璧：0.3秒スロー、強めの揺れ、決めポーズ、「完璧！」の大きな文字
- 成功：よろけ、「成功」
- 失敗：べちゃっ、揺れ、土煙（高いほど大きく）、0.4秒静止
- 月：落下の途中から主人公が炎（オレンジの光と粒）をまとう
- 結果画面：「〇〇まで到達」、最高記録、「もう一度」
- 画面の向きやサイズが変わったらカメラの比率を直す。落下中に `visibilitychange` で `game.pause()` と `game.resume()` を呼ぶ

- [ ] **Step 1:** 実装
- [ ] **Step 2:** 確認：スマホ幅（390×844）で2階から月まで通して遊べ、各カットが横・上・頭側・脚側に見えること（スクリーンショットで確認）
- [ ] **Step 3:** Commit `feat: stage, cameras and effects`

### Task 8: BGMと効果音

**Files:**
- Create: `music/compose.mjs`, `music/render.sh`, `public/audio/*.ogg` と `*.m4a`, `src/audio.js`

**Interfaces:**
- Produces: `initAudio()`（最初のタップで呼ぶ）、`playBgm(name: 'title'|'fall'|'clear', { rate?: number })`、`playJingle(name: 'perfect'|'good'|'miss')`

- `music/compose.mjs`：`midi-writer-js` で5曲のMIDIを書く。戦隊モノ風の**オリジナル**（4つ打ち寄りの速いドラム、ブラスのメロディ、歪んだギターのリフ、ベース）。テンポ：タイトル 150、落下中 160（ループ）、クリア 140。完璧は短いブラスのファンファーレ、失敗は下がっていく短い音
- `music/render.sh`：まず `apt-get install -y fluidsynth fluid-soundfont-gm` を試し、入れば `FluidR3_GM.sf2` を使う。入らなければ `/usr/share/sounds/sf2/default-GM.sf2` と npm の `spessasynth_core` で書き出す。wav → `ffmpeg` で ogg と m4a（iPhone用）
- 落下中の曲は、高い段階ほど `playbackRate` を上げる（index 0 で 1.0、index 8 で 1.15）
- 音が出なくてもゲームが止まらないこと

- [ ] **Step 1:** 作曲スクリプトを書いて書き出す
- [ ] **Step 2:** 確認：5ファイル＋効果音ができ、それぞれ聞ける長さがあること（`ffprobe` で長さを確認）。ゲーム中、場面に合わせて切り替わること
- [ ] **Step 3:** Commit `feat: sentai-style music`

### Task 9: 仕上げと公開準備

- [ ] **Step 1:** `npx vitest run` がすべて通ること
- [ ] **Step 2:** `npx vite build` が通り、`dist/` をローカルで開いて通しで遊べること
- [ ] **Step 3:** `README.md` に遊び方と GitHub Pages への公開手順
- [ ] **Step 4:** Commit `chore: ready for pages`
