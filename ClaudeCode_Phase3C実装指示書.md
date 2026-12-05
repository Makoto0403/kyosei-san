# 強制さん — Claude Code向け Phase 3-C 実装指示書

更新日：2026-12-05（§0 のゲート実績の記入のみ）  
対象Phase：Phase 3-C「Firebase導入・イベント保存・共有（イベントID方式）の実装・テスト」  
対象リポジトリ：`https://github.com/Makoto0403/kyosei-san`  
仕様の基準：`基本仕様書.md` v0.6（PM承認済み13項目、Q1〜Q8、G1・G2の承認事項を反映）

関連資料：
- `Firebase設定手順書.md`：Firebase Consoleの設定（ユーザーが操作する）
- `Phase3テストチェックリスト.md`：実装・テストの確認項目

---

## 0. この指示書の使い方・進め方

この文書は、Phase 3-Cの作業範囲・実装条件・完了条件を定めるものです。実装担当は、この指示書と基本仕様書 v0.6 に書かれていない仕様を独自に判断して追加・変更しないでください。不明点・矛盾・技術的な懸念は、実装を止めてPMに報告してください。

作業は次の**承認ゲート**で区切ります。各ゲートでは停止し、PMとユーザーの承認を待ってください。

| 段階 | 内容 | 状況・終了時 |
|---|---|---|
| G0 | 開始前の確認：Git状態、PM決定事項（§14 Q1〜Q8）を理解しているか、Firebase Consoleの事前設定（手順書 第1部）が完了しているか | **合格**（PM承認 2026-12-03） |
| G1 | Firebase SDKの安定版の確認 | **完了**：13.4.0 を採用（PM承認 2026-12-03） |
| G2 | 実装計画の提示（変更ファイル、関数の分担、画面状態の遷移、Security Rulesの確定版、Q4の状態管理、残りの細部） | **承認**（PM承認 2026-12-03）。本指示書はG2の承認内容を反映済み |
| G3 | 実装：本指示書に沿って実装し、`firestore.rules` を作成。ユーザーがConsoleにRulesを反映（手順書 第2部）。正規表現の動作は、Rules 検証方法の PM 判断（案A）により、確定版 Rules を Console に公開し（2026-12-03 16:35）、実環境での書き込みテストで確認（37件すべて合格、実行ID 20261203134541。Rules Playground は実施せず） | 実装結果を報告して停止。**完了**：実装・PMレビュー完了（2026-12-03、修正必須事項なし）。コミット `aeb6b66`（2026-12-05、push 済み） |
| G4 | テスト（PC）：`Phase3テストチェックリスト.md` に沿ってPCのブラウザで確認 | 結果を報告して停止。**条件付き合格**（PM 判定 2026-12-04。第1〜第6領域110項目、不合格0件） |
| G4-i | iPhone Safariの確認：**G4の結果についてPMの承認を得たうえで、別途push の承認を得て GitHub Pages へ push** し、ユーザーが公開URLで確認する | 結果を報告して停止。**実施済み**（2026-12-05、公開URL・`aeb6b66`。I-00〜I-10 合格、I-11 観察事項あり（動作未確定））。G4 全体（PC テスト・G4-i・U-03）は**条件付き合格**（PM 判定 2026-12-05） |
| G5 | Phase 3-C の完了：iPhone確認の結果を踏まえた修正（必要な場合は、PM承認後に追加のコミット・push）と記録の更新 | PMの承認後のみ。**完了（PM 正式承認済み、PM 判定 2026-12-05）**。これにより Phase 3-C は正式完了（PM承認 2026-12-05）、Phase 3 全体も正式完了（PM承認 2026-12-05）。G4 全体の判定は条件付き合格のまま。実施内容：資料の最終整理（基本仕様書 v0.7 など）。G4-i の観察事項は修正しない（PM 判断 2026-12-05）ため、アプリのコードの修正・追加のコミットはなし。資料更新のコミット・push は、現時点では実施していない（実施する場合は別途 PM 承認） |

**PMの承認なしに、コミット・pushを行わないでください。**Firebase ConsoleのRules変更・プロジェクト設定はユーザーが行います。実装担当はConsoleを操作しません。

---

## 1. 前提

- HTML / CSS / Vanilla JavaScript。フレームワーク・npm・ビルドツールは導入しない。
- 外部CDNはFirebase公式CDN（`https://www.gstatic.com/firebasejs/13.4.0/…`）のみ使う。その他の外部API・外部CDN・外部フォント・外部画像・URL短縮サービスは使わない。
- Firebase：開発用プロジェクト1つ（Sparkプラン、projectId `kyosei-san`、Firestoreロケーション `asia-northeast1`）。Emulatorは使わず、実際のFirebase環境で確認する。
- GitHub Pagesのサブパス（`/kyosei-san/`）配下で動作させる。
- ローカル確認は `python3 -m http.server 8000` 等で `http://localhost:8000/` を開く（ES Modulesのため `file://` では動かない。`127.0.0.1` ではなく `localhost` を使う。承認済みドメインの登録と合わせるため）。
- Phase 4の出欠回答に関する画面・項目・データ・Rulesは追加しない。
- 削除機能・有効期限は実装しない。

---

## 2. 対象ファイル

| ファイル | 種別 | 内容 |
|---|---|---|
| `firebase-service.js` | **新規** | Firebase初期化、Authentication、Firestore（作成・読み込み・更新）、通信処理。DOMは操作しない |
| `firestore.rules` | **新規**（リポジトリ直下） | Security Rules（§10の確定版）。**Git上のこのファイルを正本とする**（Q8）。ユーザーがFirebase Consoleに貼り付けて公開し、Consoleの内容を常にこのファイルと一致させる（アプリからは読み込まない） |
| `app.js` | 変更 | ES Modules化、`firebase-service.js` の動的読み込み（Q7）、ログイン状態の反映、発令（保存・更新）とQ4の状態管理、URL生成・解析、hashの制御（Q3）、読み込み、編集、状態・エラー表示、コピー・共有 |
| `index.html` | 変更 | `<script type="module">` 化、ログイン画面、ヘッダーのログイン状態表示、状態・エラー表示領域、コピー・共有ボタンのid付与、画面文言の更新（§11）、Phaseバッジ |
| `styles.css` | 変更 | 追加要素のスタイル（ログイン画面、状態表示、ヘッダーのアカウント表示）。既存スタイルは壊さない |
| `README.md` | 変更 | Phase 3の動作、ローカル確認方法、Firebase SDKの記録（§3）、Firebase設定値の扱い、`firestore.rules` の運用、ファイル構成 |
| `PROJECT_STATUS.md` | 変更 | 進捗・テスト結果の記録 |

変更しないファイル：`基本仕様書.md`（仕様変更が必要ならPMに報告）、既存の指示書類。  
Git管理に含めないもの：秘密鍵、サービスアカウントのJSON鍵、`.env` 等の機密情報（そもそも本アプリでは不要）。

---

## 3. Firebase SDK（13.4.0）

- 採用バージョン：**Firebase JavaScript SDK 13.4.0**（G1で確認、PM承認 2026-12-03）。
- 読み込み方式：公式CDNのES Modules。`firebase-service.js` から次のとおりimportする（G2で確定した一覧）。
  ```js
  // Firebase JavaScript SDK 13.4.0（PM承認 2026-12-03）。3つの URL は必ず同じバージョンにそろえる。
  import { initializeApp, SDK_VERSION }
    from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
  import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
    from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
  import { getFirestore, collection, doc, setDoc, updateDoc, getDocFromServer, serverTimestamp }
    from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';
  ```
- `addDoc`・`getDoc` は使わない（新規保存はIDを先に確保して `setDoc`、読み込みは `getDocFromServer`。理由は §8）。
- 3つのimportは**同じバージョン**にそろえる。import文のURLには定数を使えないため、`EXPECTED_SDK_VERSION = '13.4.0'` を定数とコメントで明示し、起動時に `SDK_VERSION` と比べて違えば `console.warn` を出す。
- バージョンを変更する場合は、PMの承認を得て、3つのURLと `EXPECTED_SDK_VERSION` を同時に変える。
- Analytics（`firebase-analytics.js`）は読み込まない。
- CDNからのSDKの読み込みは `firebase-service.js` の中だけで行う。`app.js` はCDNを直接importしない（Q7）。
- **記録（G3の実装時に行う）**：
  - `README.md`：Firebase JavaScript SDK 13.4.0 を使用すること、公式CDNのES Modules方式であること、使用モジュール（`firebase-app.js`・`firebase-auth.js`・`firebase-firestore.js`、3モジュール同一バージョン固定）、バージョン変更の手順を記載する。
  - `PROJECT_STATUS.md`：採用バージョン 13.4.0、PM承認日 2026-12-03、読み込み方式、導入状況、実機動作確認の状況を記載する。
  - `firebaseConfig` の個別の値は、README・PROJECT_STATUSには記載しない（実体は `firebase-service.js` に置く）。

---

## 4. Firebase初期化と公開関数（`firebase-service.js`）

- Firebase設定値（`firebaseConfig`）は `firebase-service.js` の先頭に定数として記載する。値はユーザーが手順書 第1部で取得し、実装担当に渡す。
  - 必要な項目：`apiKey`、`authDomain`、`projectId`、`storageBucket`、`messagingSenderId`、`appId`（`measurementId` は不要）。
  - これらは公開前提の値であり、GitHubに含めてよい（基本仕様書 §13）。設定値の近くに、その旨と「安全性はSecurity Rulesで確保する」旨をコメントで書く。
  - 秘密鍵・サービスアカウント情報は扱わない。
- モジュールの読み込み時に `initializeApp` → `getAuth` → `getFirestore` を1回だけ行う。初期化に失敗した場合は `import()` が失敗し、「Firebaseを利用できない」扱いになる（Q7）。
- Firestoreのオフライン永続化（IndexedDBキャッシュ）は有効にしない（既定のまま）。

### 公開する関数（G2で確定）

| 関数 | 内容 | 戻り値・例外 |
|---|---|---|
| `watchAuthState(callback)` | `onAuthStateChanged` を登録。`callback({ uid, displayName } または null)`（メールアドレス・写真は渡さない。Q1） | 登録解除関数 |
| `signInWithGoogle()` | `signInWithPopup(auth, new GoogleAuthProvider())`。クリック処理の中から同期的に呼ばれる前提で、関数内でも前に `await` を置かない | `{ uid, displayName }`／分類付きエラー |
| `signOutUser()` | `signOut(auth)` | Promise／分類付きエラー |
| `getCurrentUser()` | `auth.currentUser` を `{ uid, displayName }` または `null` で返す | 同左 |
| `reserveEventId()` | `doc(collection(db,'events')).id` で新しいイベントIDを**通信せずに**確保する（Q4） | 20文字の英数字のID |
| `createEvent(eventId, content, ownerUid)` | `setDoc(doc(db,'events',eventId), {7項目, ownerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), v: 1})`。`ownerUid` が現在のログインユーザーのUIDと一致しない場合は送信せず `owner-mismatch` で失敗する | Promise／分類付きエラー。未ログインは `not-signed-in` |
| `updateEvent(eventId, content, ownerUid)` | `updateDoc(doc(db,'events',eventId), {7項目, updatedAt: serverTimestamp()})`。`ownerUid`・`createdAt`・`v` は送らない。`ownerUid`（固定したUID）が現在のログインユーザーのUIDと一致しない場合は送信せず `owner-mismatch` で失敗する | Promise／分類付きエラー |
| `loadEvent(eventId)` | `getDocFromServer(doc(db,'events',eventId))` | `{ exists: false }` または `{ exists: true, data }`／分類付きエラー |
| `checkEventSaved(eventId, ownerUid)` | `loadEvent` と同じ読み込みで、保存状態を判定する（Q4） | `{ status: 'saved', data }`（存在し `ownerUid` が一致）／`{ status: 'not-saved' }`／`{ status: 'not-mine' }`（存在するが `ownerUid` が違う）／分類付きエラー |

- `content` から取り出すのは7項目（`title, date, time, place, organizer, target, messageId`）だけ。ほかの値が混ざっても送らない。
- `ownerUid` は画面側で決めない。`app.js` は「最初の保存を始めたときのUID」（§8 `saveSession.ownerUid`、または読み込んだイベントの `ownerUid`）を渡し、`firebase-service.js` は現在のログインユーザーのUIDと一致する場合だけ送信する。**別のUIDで作成・更新を送ることはない**（所有者の変更を認めない）。
- エラーは `{ kind, code }` の形で返す。`kind` は `popup-blocked`、`cancelled`、`unauthorized-domain`、`network`、`permission`、`resource-exhausted`、`invalid-argument`、`not-signed-in`、`owner-mismatch`、`other` のいずれか。日本語の文言は `app.js` 側で決める。`code` は `console` への出力にだけ使う。
- `firebase-service.js` はDOMを操作しない。

---

## 5. app.js の構成変更

- `index.html` の読み込みを `<script type="module" src="app.js"></script>` に変える（`defer` は不要。モジュールは既定で遅延実行される）。
- **`firebase-service.js` は動的に読み込む（Q7）。**`app.js` の先頭では静的にimportせず、`init()` の中で `import('./firebase-service.js')` を呼ぶ。
  - 静的なimportにすると、SDKの読み込み失敗で `app.js` 全体が実行されなくなるため、静的importは使わない。
  - 読み込みに成功したら、モジュールを変数 `fb` に保持して使う。
  - 読み込みに失敗した場合（CDNに到達できない等）も、トップ画面・作成画面・確認画面の表示と入力検証はそのまま動くようにする。`firebaseAvailable = false` とし、Firebaseを必要とする機能（ログイン、発令、共有URLからの閲覧、編集）では §9 の「Firebaseを利用できない」メッセージと「ページを再読み込みする」ボタンを表示する。
  - 読み込みが終わるまでの間に、Firebaseを必要とする操作が行われた場合は、「準備しています…」と表示し、ボタンを無効にして読み込みの完了を待つ。**待つのは最長30秒**とし、超えた場合は読み込み失敗と同じ扱いにする（G2承認）。
  - 読み込みに一度失敗した後は、アプリ内で `import()` を再試行しない（ブラウザが失敗したモジュールを記憶し、URLを変えても内部のCDNのimportは失敗のまま残るため）。「ページを再読み込みする」ボタン（`location.reload()`）を表示し、「再読み込みすると入力内容は消えます」と添える。入力内容の一時保存（`sessionStorage` 等）は行わない（G2承認）。
- 既存のIIFEは外してよい（モジュールは独自のスコープを持つ）。既存の関数（`showScreen`、`readForm`、`validate`、`renderEvent`、`fillForm`、`startNewEvent`、`startEdit`、`goToConfirm` 等）と、その動作は維持する。

### 追加する状態（app.js 内）
| 変数 | 内容 |
|---|---|
| `currentEvent` | 既存。7項目の表示用モデル（変更しない） |
| `currentEventId` | 保存済みイベントのID。新規作成中は `null` |
| `currentOwnerUid` | 読み込んだ・保存したイベントの `ownerUid` |
| `currentUser` | ログイン中のユーザー（`{ uid, displayName }`）。未確定（初期化中）は `undefined`、未ログインは `null` |
| `firebaseAvailable` | `firebase-service.js` の読み込み結果（Q7）。読み込み中は `undefined`、成功は `true`、失敗は `false` |
| `fb` | 読み込んだ `firebase-service.js` のモジュール。失敗時は `null` |
| `firebaseReady` | `import()` のPromise。読み込み中の操作はこれを最長30秒待つ |
| `saveSession` | 新規発令1件の保存状態（§8）。新規保存中・結果不明のときだけ存在し、それ以外は `null` |
| `updateAttempt` | 編集（更新）の送信回数。古い更新結果を画面に反映しないために使う（§8） |

※ 指示書の旧版にあった `isSaving`・`pendingEventId` は、`saveSession`（`state`・`eventId`）に統合する。

### 追加する主な処理
| 処理 | 内容 |
|---|---|
| `init()` | ファイル末尾で1回呼ぶ。`hashchange` の登録、`firebaseReady = import('./firebase-service.js')` の開始、成功後に `watchAuthState` の登録、初期URLの解析（`handleHash()`） |
| `withFirebase()` | `firebaseReady` を最長30秒待つ。超えたら利用不可として扱う |
| `withTimeout(promise, ms)` | `Promise.race` で30秒のタイムアウトを判定する。元の処理は止めない（Firestoreに中断のAPIはない）。結果が出たらタイマーを `clearTimeout` する |
| `handleHash()` | §7 のとおりhashを解析し、閲覧画面へ |
| `isValidEventId(id)` | `/^[A-Za-z0-9]{20}$/`（13.4.0 の自動IDの生成処理が英数字62種から20文字を作ることをG2で確認済み） |
| `issueEvent()` | 「発令する」の処理（§6・§8）。新規は `issueNew()`、編集は `issueUpdate()` |
| `sendCreate()` / `checkState()` / `sendUpdateToLatest()` / `finish()` | Q4の状態管理（§8） |
| `showEventFromStore(id)` | 読み込み中の表示 → `loadEvent`（30秒） → データ検証 → `renderEvent` → 閲覧画面 |
| `validateStoredEvent(data)` | Firestoreから読んだデータの検証。フォームに依存しない（既存の `isValidDate`／`isValidTime`／`isValidMessageId` と `TEXT_FIELDS` の上限を再利用）。フィールドの過不足、型、文字数、`title` が空白だけでないこと、`ownerUid` が文字列であること、`v === 1` を確認 |
| `renderAuthState()` | ヘッダーのアカウント表示、ログアウトボタン、閲覧画面の「主催者の方へ」カード（所有者本人のときだけカード全体を表示）を、`currentUser` に合わせて更新 |
| `setStatus(screenId, kind, text, actions)` | 各画面の状態表示を更新する。通常は `aria-live="polite"`、エラーは `role="alert"`。`textContent` だけを使う |
| `buildShareUrl(id)` | §7 の形式でURLを作る |
| `updateHashForScreen(id)` | 画面切替のたびに呼ぶ。閲覧画面以外ならhashを削除、閲覧画面なら `#event=<eventId>` を設定（Q3、§7） |
| `copyShareUrl()` / `openShareSheet()` | §7 のとおり |
| `messageFor(error)` | エラーの分類を §9 の日本語メッセージに変換する |

### 既存処理の変更点
- `#btn-issue` から `data-goto="screen-done"` を外し、`issueEvent()` を呼ぶ専用のclickハンドラにする（現在は汎用遷移で完了画面へ直行し、保存処理を差し込めないため）。
- `startNewEvent()`：`currentEventId = null`、`currentOwnerUid = null`、`saveSession = null` も行う。
- `showScreen()`：画面を切り替えたら `updateHashForScreen()` を呼ぶ（Q3）。
- `startEdit()`：本人確認（`currentUser && currentUser.uid === currentOwnerUid`）が取れない場合は編集画面に進まない。
- 表示はすべて `textContent`。`innerHTML` は使わない（既存の方針どおり）。

---

## 6. Authentication とログイン画面

### ログイン方式
- Googleアカウント、**Popup方式**（`signInWithPopup`）のみ。
- `signInWithPopup` は、ログイン画面の「Googleでログイン」ボタンのclickハンドラから**直接**呼ぶ（ポップアップがブロックされないよう、クリック操作の中で同期的に呼び出す。前に `await` を挟まない）。ログイン画面へは `firebase-service.js` の読み込み完了後にしか移らないため、この時点で `fb` は使える。
- **iOS Safariで問題があった場合、Redirect方式（`signInWithRedirect`）へ勝手に変更しない。**問題点と代替案をPMに報告する。

### ログイン画面（画面6）
- `index.html` に `<section id="screen-login" class="screen" aria-labelledby="h-login" hidden>` を追加する。既存の `showScreen()` で切り替える。
- 内容（文言はG2で承認済み。G2補足報告3章の説明を採用）：
  - 見出し：「発令にはログインが必要です」
  - 「イベントを発令するには、Googleアカウントでのログインが必要です。イベントを見るだけならログインは不要です。」
  - 「発令すると、イベントの内容（イベント名・日時・場所・主催者名・対象者・メッセージの番号）と、発令した人を識別する番号（Firebase UID）が、Google が提供する Firebase のデータベース（Firestore）に保存されます。」
  - 「Googleログインで取得した表示名は、画面上部の表示にだけ使います。Firestore のイベントデータには、メールアドレス・表示名・写真を保存しません。」
  - 「共有URLを知っている人は、イベントの内容に加えて、この識別番号（Firebase UID）もデータとして取得できます（画面には表示しません）。識別番号はパスワードではなく、これだけであなたのアカウントにログインしたり、イベントを編集したりすることはできません。」
  - ボタン：「Googleでログイン」「確認画面に戻る」
  - 状態・エラー表示（`aria-live`）

### 発令時のログイン要求の流れ
1. 確認画面で安全確認3項目をチェックし「発令する」を押す。
2. `firebase-service.js` の読み込み中なら「準備しています…」と表示して最長30秒待つ。読み込めない場合は「Firebaseを利用できない」を表示する（Q7）。
3. `currentUser === undefined`（初期化中）なら、「ログイン状態を確認しています」と表示して待つ（ボタンは押せない状態にする）。
4. `currentUser === null` なら、ログイン画面へ移る（保存はしない）。
5. ログイン成功 → 確認画面に戻し、「ログインしました。内容を確認して、もう一度『発令する』を押してください。」と表示する。**自動で発令しない。**
6. 利用者がもう一度「発令する」を押すと保存する。

- **ログイン成功後に確認画面へ戻る際は、安全確認3項目をすべて未チェックにリセットする**（既存の `resetSafetyChecks()` を使う）。イベントの入力内容（`currentEvent` と作成フォーム）は保持する（Q2）。
- **ログインせずに「確認画面に戻る」を押した場合も、安全確認3項目をすべて未チェックにリセットする**（G2承認。「確認画面に来るたびに確認し直す」規則に統一）。入力内容は保持する。
- **ヘッダーにログインボタンは設置しない**（Q5）。ログイン画面は、この「発令する」の流れ以外から開かない。
- 保存の途中（§8 の `saveSession` がある状態）で、最初に保存を始めたアカウントと**別のアカウント**でログインした場合は、同じイベントIDの作成・更新を再開しない（§8「ownerUidの固定」）。

### ログイン状態の表示・ログアウト
- `onAuthStateChanged` で `currentUser` を更新し、`renderAuthState()` で画面に反映する。
- ヘッダーの表示（Q1・Q5）：
  - ログイン中：Googleアカウントの**表示名のみ**（`displayName`）とログアウトボタン。表示名が空・未設定の場合は「Googleアカウントでログイン中」と表示する。
  - メールアドレス・プロフィール写真は**表示しない**（画面にも `title` 属性などにも出さない）。
  - 未ログイン時・未確定時：ログイン関連の表示をしない（ログインボタンも置かない）。
  - 表示名は `textContent` で表示する。
- 閲覧画面の「主催者の方へ」カード（編集ボタンを含む）は、`currentUser.uid === currentOwnerUid` のときだけ**カード全体**を表示する（G2承認）。
- ログアウト後の表示：
  - 「主催者の方へ」カードを隠す。
  - 現在の画面にとどまる（作成フォームの入力内容は消さない）。
- Googleアカウントの情報（表示名・メール・写真）はFirestoreに保存しない。

---

## 7. URL生成・解析

### 生成
```js
location.origin + location.pathname + '#event=' + eventId
```
- `location.pathname` を使うため、GitHub Pagesのサブパス（`/kyosei-san/`）や `index.html` 付きのURLでも動く。
- 発令完了画面の `#share-url` に表示する。

### 解析（`handleHash()`）
| hash | 動作 |
|---|---|
| なし／`#` のみ／`#event=` で始まらない | 従来どおりトップ画面（初期表示時）。表示中の画面は変えない（hashchange時） |
| `#event=` で始まり、IDが `/^[A-Za-z0-9]{20}$/` に一致 | `showEventFromStore(id)` |
| `#event=` で始まり、IDが空または形式不一致 | Firestoreにアクセスせず、閲覧画面で「URLまたはIDが不正」のエラーを表示 |

- `hashchange` でも `handleHash()` を呼ぶ。同じIDなら再読み込みとして扱ってよい。
- Firestoreの自動生成IDが20文字の英数字であることは、G2で 13.4.0 の生成処理を確認済み。

### 画面遷移とhash（Q3）
- 閲覧画面を表示しているときは、URLのhashを `#event=<eventId>` にする。共有URLから開いた場合はそのまま、アプリ内（発令完了画面の「イベントを表示する」など）で閲覧画面へ移った場合は `currentEventId` から設定する。
- **設定方法（G2承認）**：`history.replaceState(null, '', location.pathname + location.search + '#event=' + id)`。`replaceState` は `hashchange` を発生させないので二重の読み込みが起きず、履歴も増えない。
- 閲覧画面以外の画面へ移るときは、`history.replaceState(null, '', location.pathname + location.search)` でhashを削除する。
- 共有URLから開いた閲覧画面でエラー（IDが不正・存在しない等）を表示している間は、開いたURLのhashを残す（`updateHashForScreen` が書き換えない）。
- アプリ内では履歴を増やさないため、ブラウザの「戻る」はアプリの外へ移る（Phase 2と同じ）。
- 例：共有URLから閲覧 → ヘッダーの「強制さん」でトップへ → hashが消える → ページを再読み込みするとトップ画面が表示される。

### コピー・共有ボタン（画面4）
- 既存の「URLをコピー」「共有メニューを開く」に `id` を付けて有効にする（基本仕様書 §10 画面4）。
- コピー：`navigator.clipboard.writeText()`。失敗時は「コピーできませんでした。URLを長押しして手動でコピーしてください。」等を表示し、URL欄を選択状態にする。
- 共有：`navigator.share` がある場合のみボタンを表示する。ない場合は隠す。共有シートのキャンセルはエラー扱いにしない。

---

## 8. Firestore（保存・読み込み・更新）とQ4の状態管理

### 8-1. 前提となるSDKの動き
- タイムアウトになっても、`setDoc`／`updateDoc` はSDKの中で送信を続ける（オフライン永続化なしでも、ページを開いている間は成功するか確定的なエラーになるまで再送する）。`withTimeout` は画面の表示を切り替えるだけで、元の書き込みは止めない。そのため、**遅れて保存が完了する**ことがある。
- 同じIDにもう一度 `setDoc` すると、1回目が先に届いていた場合、2回目は「更新」としてRulesで判定され、`createdAt` が変わるため拒否される（上書き・二重作成は起きないが、画面ではエラーになる）。
- 読み込み・状態確認には `getDocFromServer` を使う。`getDoc` は、自分が送信中のドキュメントについてSDKのメモリ上の未確定のデータ（`createdAt` が `null`）を返すことがあり、保存状態の判定やデータ検証を誤るため使わない。

### 8-2. 守ること（不変条件）

> **同じイベントIDへの新規作成（`createEvent`）は、「そのIDのドキュメントがサーバーに存在しない」ことが分かっていて、かつ送信中の新規作成がないときにしか送らない。タイムアウトは「結果不明」として扱い、結果不明の間は新規作成を重ねない。**
>
> **最初の保存を始めたユーザーのUIDを `ownerUid` として固定する。別のUIDで、同じイベントIDの作成・更新を送らない（所有者の変更を認めない）。**
>
> **古い処理（前のイベント、または同じイベントの前の送信・確認）の結果で、新しいイベントの状態や画面を変更しない。**

### 8-3. 保存の記録 `saveSession`（新規発令1件につき1つ）

```
saveSession = {
  sid,            // 記録の番号（作るたびに1増える）。古いPromiseを見分ける
  eventId,        // reserveEventId() で確保したID。記録を作ったときに1回だけ決める
  ownerUid,       // 最初の保存を始めたときのユーザーのUID。以後変更しない
  state,          // 8-4 の状態
  inflight,       // 送信中の createEvent のPromise、または null（タイムアウトしても null にしない）
  knownAbsent,    // 「このIDのドキュメントはサーバーにない」ことが分かっているか
  attempt,        // 送信・確認の回数。結果が返るたびに今の回と同じかを確かめる
  sentContent     // 最後に送った7項目
}
```

- 作るのは、`currentEventId === null` で初めて「発令する」が押され、ログインが確認できたとき。`ownerUid` にはそのときの `currentUser.uid` を入れる。
- 破棄して `null` に戻すのは次の場合だけ：保存が完了した（`finish()`）、`startNewEvent()`、`not-mine` の判定。
- タイムアウト後に作成画面に戻って内容を直しても、**同じ `saveSession`（同じID・同じ `ownerUid`）を使い続ける**。新しいIDは確保しない。
- `knownAbsent` の変化：
  - IDを確保した直後は `true`。
  - `createEvent` を送った瞬間に `false`。
  - `true` に戻るのは、(a) 送信中の作成が「書き込まれていないことが確実なエラー」（8-7で「確定」としたもの）で終わったとき、(b) 送信中の作成がない状態で、サーバーを読んで「ない」ことを確かめたとき、の2つだけ。
- **`createEvent` を送る条件：`inflight === null` かつ `knownAbsent === true` かつ `currentUser.uid === saveSession.ownerUid`。**この確認は `sendCreate()` の1か所だけで行い、ほかの場所から `createEvent` を直接呼ばない。

### 8-4. 状態

| 状態 | 意味 | 確認画面の表示とボタン |
|---|---|---|
| `IDLE` | まだ一度も送っていない（`knownAbsent = true`） | 「発令する」 |
| `CREATING` | 作成を送信中で、30秒以内 | 「保存しています…」。「発令する」「戻って修正する」は無効 |
| `UNKNOWN` | 結果不明（タイムアウト、または不確定なエラー） | 「通信に時間がかかっています。『状態を確認する』を押してください。」。「状態を確認する」「戻って修正する」が押せる |
| `CHECKING` | サーバーから直接読んで確認中（30秒以内） | 「状態を確認しています…」。ボタンは無効 |
| `UPDATING` | 保存済みのドキュメントを修正後の内容に更新中（30秒以内） | 「保存しています…」。ボタンは無効 |
| `ABSENT_FAILED` | 送った作成が書き込まれていないことが確実（`knownAbsent = true`、送信中なし） | エラーを表示。「発令する」を押すと、同じIDでもう一度作成を送る |
| `DONE` | 保存完了 | 完了画面へ移り、`saveSession` を破棄する |

- **初回と再試行の区別**：初回は `IDLE` からの流れで、そのまま作成を送る。再試行は `UNKNOWN`／`ABSENT_FAILED` からの流れで、`UNKNOWN` からは**必ず先に状態確認**を行う。`ABSENT_FAILED` からは、サーバーにないことが分かっているので確認せずに同じIDで送る。どちらかの判断は `state` だけで行う。

### 8-5. 処理の流れ

**`issueNew()`（「発令する」、`currentEventId === null`）**
```
SDKの読み込み・ログインの確認（§6。未ログインならログイン画面へ）
saveSession がなければ作る（eventId を確保、ownerUid = currentUser.uid、state = IDLE、knownAbsent = true）
saveSession があり、currentUser.uid !== saveSession.ownerUid なら → 8-6 の「別アカウント」の表示をして終わる
state に応じて：
  IDLE, ABSENT_FAILED → sendCreate()
  UNKNOWN             → checkState()
  CREATING, CHECKING, UPDATING → 何もしない（ボタンは無効）
```

**`sendCreate()`**
```
inflight !== null または knownAbsent !== true なら → checkState() に切り替える（8-3 の条件を満たさないので送らない）
currentUser.uid !== s.ownerUid なら → 送らない（8-6）
navigator.onLine === false なら → 送らずに通信エラー（state は変えない）
s = saveSession、a = ++s.attempt
s.inflight = fb.createEvent(s.eventId, currentEvent, s.ownerUid)、s.knownAbsent = false、s.sentContent = currentEvent の写し
s.state = CREATING
s.inflight が終わったら（成功・失敗に関係なく）：
    その Promise がまだ s.inflight なら s.inflight = null
    「確定」のエラーなら s.knownAbsent = true
    （サーバーの状態の記録なので sid・attempt を確かめずに行う。画面は変えない）
    s が今の saveSession で state が UNKNOWN、かつ成功なら、表示を
    「保存が完了したようです。『状態を確認する』を押してください。」に変える（自動で画面は移らない。PM承認）
withTimeout(s.inflight, 30秒) の結果：
  s !== saveSession または a !== s.attempt なら何もしない（8-8）
  成功 → finish(s)
  タイムアウト → s.state = UNKNOWN
  エラー → 8-7 の表のとおり
```

**`checkState()`（「状態を確認する」、またはUNKNOWNで「発令する」）**
```
s = saveSession、a = ++s.attempt、s.state = CHECKING
r = withTimeout(fb.checkEventSaved(s.eventId, s.ownerUid), 30秒)
  s・a が古ければ何もしない
  'saved'（ownerUid === s.ownerUid）
       サーバーの7項目が currentEvent と同じ → finish(s)（書き込まない）
       違う → sendUpdateToLatest(s)
  'not-saved'
       s.inflight !== null → まだ送信中。state = UNKNOWN のまま
                             「まだ保存を確認できません。しばらくしてから『状態を確認する』を押してください。」
       s.inflight === null → s.knownAbsent = true → sendCreate()（同じIDで再送）
  'not-mine' → 「その他」のエラー。saveSession を破棄する（次の発令で新しいIDを確保する）
  タイムアウト・通信エラー → state = UNKNOWN（もう一度確認できる）
  その他のエラー → state = UNKNOWN。「その他」のメッセージ
```
- `not-saved` で `knownAbsent = true` にするのは、送信中の作成がないときだけ。送信中の作成がある間は「後で届くかもしれない」ので作成を送らない。

**`sendUpdateToLatest(s)`（保存済みで、タイムアウト後に内容が修正された場合）**
```
currentUser.uid !== s.ownerUid なら → 送らない（8-6）
s.state = UPDATING、a = ++s.attempt
withTimeout(fb.updateEvent(s.eventId, currentEvent, s.ownerUid), 30秒)
  s・a が古ければ何もしない
  成功 → finish(s)
  タイムアウト・通信エラー → state = UNKNOWN（次の確認で内容をもう一度比べる。updateDoc は何回送っても結果は同じ）
  permission → 権限エラー。state = UNKNOWN
```

**`finish(s)`**（完了画面へ移る処理はこの1か所だけ）
```
s !== saveSession なら何もしない
currentEventId = s.eventId、currentOwnerUid = s.ownerUid
#share-url に buildShareUrl(s.eventId) を入れる
saveSession = null、完了画面へ
```

**更新（編集の再発令）`issueUpdate()`（`currentEventId !== null`）**
- `saveSession` は使わない。`ownerUid` は読み込んだイベントの `currentOwnerUid`（固定）。
- `currentUser.uid !== currentOwnerUid` なら送らない（ログアウト後はログイン画面へ。別アカウントなら 8-6 の表示）。
- `a = ++updateAttempt` として、`withTimeout(fb.updateEvent(currentEventId, currentEvent, currentOwnerUid), 30秒)` を待つ。結果が返ったとき `a !== updateAttempt` なら画面に反映しない。
- 同じIDへの `updateDoc` は冪等で、同じクライアントからの書き込みは送った順にサーバーに届くため、二重作成も古い内容による上書きも起きない。
- 成功時、共有URLは変わらない（同じ `eventId`）。完了画面へ。
- タイムアウト後は「状態を確認する」を表示し、押されたらサーバーの内容（`getDocFromServer`）と比べて、同じなら完了、違えば同じ内容で `updateDoc` を送り直す。
- 権限エラー（他人のイベント、ログアウト後等）は §9 の「権限がない」メッセージを表示する。

### 8-6. ownerUid の固定と別アカウント（PM決定）
- 新規保存では、最初の保存を始めたときのUIDを `saveSession.ownerUid` に固定する。編集では、読み込んだイベントの `ownerUid`（`currentOwnerUid`）を固定値とする。
- 現在のログインユーザーのUIDが固定値と違う場合（ログアウトして別のアカウントでログインした場合など）は、**同じイベントIDの作成・更新を送らない**。`firebase-service.js` 側でも、UIDが一致しない送信は `owner-mismatch` として拒否する（二重の確認）。
- このとき表示する文言：「最初に発令を始めたGoogleアカウントでログインしてください。別のアカウントでは、このイベントの発令を続けられません。」。ヘッダーのログアウトボタンからログアウトでき、確認画面の「発令する」から元のアカウントでログインし直せる。
- 状態確認（`checkEventSaved`）は読み込みだけなので、ログアウト中・別アカウントでも行ってよい（`get` は公開）。保存済みで内容が同じなら、書き込みをせずに `finish()` してよい（共有URLを表示するだけで、所有者は変わらない）。書き込みが必要な場合（再送・修正内容の更新）は、上の文言を表示して送らない。
- 別アカウントで作り直したい場合は、利用者がトップの「イベントを作成する」から新規作成をやり直す（`startNewEvent()` で `saveSession` を破棄し、新しいIDと新しい `ownerUid` で始まる）。前のIDに遅れて保存されたものは、既知の制約（孤立データ）になる。
- Security Rulesでも、作成は `ownerUid == request.auth.uid`、更新は所有者のみ・`ownerUid` 変更不可で拒否される（§10）。

### 8-7. エラー別の処理

**新規作成（`createEvent`）の失敗**

| 分類 | 例（コード） | 書き込まれていないか | 次の状態 | 表示 |
|---|---|---|---|---|
| タイムアウト（30秒） | — | **不明**（SDKが送信を続けている） | `UNKNOWN` | 通信に時間がかかっています。「状態を確認する」を押してください。 |
| 通信エラー（送信前） | `navigator.onLine === false` | 確定（送っていない） | 変えない | 通信できませんでした。接続を確認して、もう一度お試しください。 |
| 通信エラー（送信後） | `unavailable`、`deadline-exceeded` | **不明**（応答が届かなかっただけの可能性） | `UNKNOWN` | 同上＋「状態を確認する」 |
| 権限エラー | `permission-denied` | 確定（Rulesが拒否） | `ABSENT_FAILED`。念のため状態確認を1回自動で行い、結果に応じて8-5の流れへ | この操作を行う権限がありません。 |
| 未ログイン | `not-signed-in`（送信前） | 確定（送っていない） | 変えない → ログイン画面へ | （ログイン画面の案内） |
| 別アカウント | `owner-mismatch`（送信前） | 確定（送っていない） | 変えない | 8-6 の文言 |
| 無料枠の上限 | `resource-exhausted` | 確定 | `ABSENT_FAILED` | 現在混み合っているため利用できません。時間をおいてお試しください。 |
| 入力の不正 | `invalid-argument` | 確定 | `ABSENT_FAILED` | 問題が発生しました。時間をおいてもう一度お試しください。 |
| その他 | 上記以外 | **不明**として扱う（安全側） | `UNKNOWN` | 同上＋「状態を確認する」 |

**状態確認・更新・読み込み・ログイン・SDKの失敗**

| 処理 | タイムアウト | 通信エラー | 権限エラー | その他 |
|---|---|---|---|---|
| 状態確認（`checkEventSaved`） | `UNKNOWN`（もう一度確認できる） | 同左 | 起きない（`get` は公開）。起きたら「その他」 | `UNKNOWN`＋「その他」 |
| 修正内容での更新（`sendUpdateToLatest`） | `UNKNOWN` | `UNKNOWN` | 権限エラー（`UNKNOWN`） | `UNKNOWN`＋「その他」 |
| 編集の更新（`issueUpdate`） | 「状態を確認する」 | 通信エラー＋もう一度押せる | 権限エラー | 「その他」 |
| 閲覧の読み込み（`loadEvent`） | 通信エラー＋「再試行」 | 同左 | 「その他」 | 「その他」＋「再試行」 |
| ログイン | — | 通信エラー | — | ポップアップのブロック／キャンセル／ドメイン未承認／その他 |
| SDKの読み込み（30秒） | 「Firebaseを利用できない」＋「ページを再読み込みする」 | 同左 | — | 同左 |

### 8-8. 古いPromiseによる誤った変更の防止
| 仕組み | 防ぐもの |
|---|---|
| `sid` の確認：結果を受け取るたびに `s === saveSession` を確かめる | 新規作成をやり直した後に、前のイベントの遅れた結果が、新しいイベントの状態・画面を書き換えること |
| `attempt`（編集は `updateAttempt`）の確認：結果を受け取るたびに今の回と同じかを確かめる | 同じイベントで、前の送信・確認の遅れた結果が今の表示を上書きすること |
| 画面を変えるのは「今の記録・今の回」の結果だけ | 古い結果は、`inflight` の解除と `knownAbsent` の更新（サーバーの状態の記録）にだけ使う |
| タイマーの解除 | `withTimeout` のタイマーは結果が出たら `clearTimeout` する。古いタイマーで後から「タイムアウト」が表示されることをなくす |
| 画面遷移は `finish()` だけ | 完了画面へ移る処理を1か所にまとめ、その中でも `s === saveSession` を確かめる |

### 8-9. 既知の制約（PM承認）
- タイムアウト後に新規作成をやり直した場合（`startNewEvent()`）、またはページを再読み込み・終了した場合、送信中の書き込みと `saveSession` は破棄される。サーバーに遅れて届いた場合は、共有URLがどこにも表示されない**孤立データ**になる（`list` 禁止のため他人には見つけられない。削除機能がないためPhase 3では削除しない）。
- 遅れて保存が完了した場合も、自動では画面を移らず、状態表示だけを更新する。

### 8-10. 読み込み（`showEventFromStore(id)`）
1. 閲覧画面に「読み込んでいます…」を表示し、イベント表示部分は隠す。
2. `withTimeout(loadEvent(id), 30秒)`。
3. 存在しない → 「イベントが見つかりません」。
4. 取得成功 → `validateStoredEvent(data)`。
   - 不正 → 「保存データが不正」。
   - 正常 → `currentEvent`（7項目）、`currentEventId`、`currentOwnerUid` を設定し、`renderEvent()`、`renderAuthState()`、閲覧画面を表示。
5. 通信エラー・タイムアウト → 「通信エラー」と「再試行」ボタン（同じIDを読み直す）。

- 保存の前に `navigator.onLine === false` なら保存せず、通信エラーを表示する。

---

## 9. エラー処理・状態表示

### 状態（基本仕様書 §11-4）
| 場面 | 状態 | 表示場所 |
|---|---|---|
| 発令 | 準備中／ログイン要求 | 確認画面の状態表示／ログイン画面 |
| 発令 | 保存中／状態確認中／結果不明／保存失敗 | 確認画面の状態表示（`aria-live="polite"`、エラーは `role="alert"`） |
| 発令 | 保存成功 | 完了画面 |
| 閲覧 | 読み込み中／存在しない／IDが不正／データが不正／通信エラー＋再試行 | 閲覧画面内の状態表示（新しい画面は作らない） |
| ログイン | 失敗・キャンセル | ログイン画面の状態表示 |

### メッセージ
| 分類 | 主なエラーコード（参考） | 表示例 |
|---|---|---|
| ポップアップがブロックされた | `auth/popup-blocked` | ログイン画面を開けませんでした。ポップアップを許可して、もう一度お試しください。 |
| ログインのキャンセル | `auth/popup-closed-by-user`、`auth/cancelled-popup-request` | ログインはキャンセルされました。 |
| ドメインが許可されていない | `auth/unauthorized-domain` | このページからはログインできません。（開発者向け：承認済みドメインの設定を確認） |
| 通信エラー | `auth/network-request-failed`、`unavailable`、`deadline-exceeded`、オフライン | 通信できませんでした。接続を確認して、もう一度お試しください。 |
| 権限がない | `permission-denied` | この操作を行う権限がありません。 |
| 別アカウント | `owner-mismatch` | 最初に発令を始めたGoogleアカウントでログインしてください。別のアカウントでは、このイベントの発令を続けられません。 |
| 存在しない | 読み込み結果が存在しない | イベントが見つかりません。URLが正しいか確認してください。 |
| IDが不正 | 形式チェック不合格 | URLが正しくありません。共有されたURLをもう一度確認してください。 |
| データが不正 | `validateStoredEvent` 不合格 | イベントのデータを正しく読み込めませんでした。 |
| Firebaseを利用できない | `firebase-service.js` の動的読み込みの失敗、または30秒の超過（Q7） | 現在、ログイン・発令・イベントの表示が利用できません。通信環境を確認して、ページを再読み込みしてください。（ボタン「ページを再読み込みする」と「再読み込みすると入力内容は消えます」） |
| タイムアウト | 30秒を超えた（Q4） | 通信に時間がかかっています。「状態を確認する」を押してください。 |
| 保存の確認待ち | 状態確認で未保存・送信中 | まだ保存を確認できません。しばらくしてから「状態を確認する」を押してください。 |
| 遅延完了 | 結果不明の後に送信が成功 | 保存が完了したようです。「状態を確認する」を押してください。 |
| 無料枠の上限 | `resource-exhausted` | 現在混み合っているため利用できません。時間をおいてお試しください。 |
| その他 | 上記以外 | 問題が発生しました。時間をおいてもう一度お試しください。 |

- 画面にはエラーコード・スタックトレース・UID・設定値を表示しない。開発時の確認用に `console` へ出すのは、コードと概要だけにする（ユーザー情報やトークンは出さない）。
- どのエラーでも、画面が無反応にならないこと（ボタンが押せる状態に戻る、戻る・再試行の導線がある）。

---

## 10. Security Rules（`firestore.rules`、G2確定版）

次の内容で、リポジトリ直下に `firestore.rules` を作成する。**Git上のこのファイルを正本とする**（Q8）。Consoleへの反映はユーザーが手順書 第2部で行い、Consoleの内容を常にこのファイルと一致させる。Rulesを修正する場合は、まず `firestore.rules` を修正してPMの承認を得てから、Consoleに反映する（Consoleだけを直接修正しない）。

```
rules_version = '2';

// 強制さん Firestore Security Rules
// 正本：リポジトリ直下のこのファイル（Q8）。Firebase Console の Rules は常にこのファイルと一致させる。
// 変更するときは、このファイルを直して PM の承認を得てから Console に反映する。
service cloud.firestore {
  match /databases/{database}/documents {

    function fieldNames() {
      return ['title', 'date', 'time', 'place', 'organizer', 'target',
              'messageId', 'ownerUid', 'createdAt', 'updatedAt', 'v'];
    }

    function isText(value, maxLen, required) {
      return value is string
        && value.size() <= maxLen
        && (!required || value.size() > 0);
    }

    // JavaScript の trim() が取り除く文字（空白・改行・全角スペース・NBSP・BOM など）だけでできた文字列なら true
    function isBlank(s) {
      return s.matches('^[\\s\\x{000B}\\x{FEFF}\\p{Z}]*$');
    }

    function isValidEvent(d) {
      return d.keys().hasOnly(fieldNames())
        && d.keys().hasAll(fieldNames())
        && isText(d.title, 50, true)
        && !isBlank(d.title)
        && d.date is string
        && d.date.matches('^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$')
        && d.time is string
        && d.time.matches('^([01][0-9]|2[0-3]):[0-5][0-9]$')
        && isText(d.place, 100, false)
        && isText(d.organizer, 30, false)
        && isText(d.target, 50, false)
        && d.messageId is int
        && d.messageId >= 1 && d.messageId <= 6
        && d.ownerUid is string
        && d.createdAt is timestamp
        && d.updatedAt is timestamp
        && d.v == 1;
    }

    match /events/{eventId} {
      // 個別の get は公開。一覧（list）は禁止。
      allow get: if true;
      allow list: if false;

      // 新規作成：ログイン済み・本人の UID・サーバー時刻・スキーマ・ID の形式
      allow create: if request.auth != null
        && eventId.matches('^[A-Za-z0-9]{20}$')
        && request.resource.data.ownerUid == request.auth.uid
        && request.resource.data.createdAt == request.time
        && request.resource.data.updatedAt == request.time
        && isValidEvent(request.resource.data);

      // 更新：所有者のみ。ownerUid・createdAt は変更不可。更新後もスキーマを検証。
      allow update: if request.auth != null
        && resource.data.ownerUid == request.auth.uid
        && request.resource.data.ownerUid == resource.data.ownerUid
        && request.resource.data.createdAt == resource.data.createdAt
        && request.resource.data.updatedAt == request.time
        && isValidEvent(request.resource.data);

      // 削除：Phase 3 では許可しない。
      allow delete: if false;
    }

    // 上記以外のパスにはルールがないため、すべて拒否される。
  }
}
```

### 要点
- **イベントIDの形式チェック（G2承認）**：作成時に `eventId` が20文字の英数字であることを確認する（§11-1の形式と同じ）。
- **空白だけのタイトル（G2補足 案A、PM承認）**：`isBlank` で、JavaScriptの `trim()` が取り除く文字（RE2の `\s`、垂直タブ `\x{000B}`、BOM `\x{FEFF}`、Unicodeの区切り文字 `\p{Z}`＝全角スペース・NBSP・行区切り・段落区切り等）だけでできたタイトルを拒否する。画面の判定（`trim()` して空ならエラー）とそろう。
- **正規表現の検証（必須）**：Rules文字列の中のバックスラッシュ（`\\s`・`\\x{...}`・`\\p{Z}`）が意図どおり解釈され、正規表現が動作するかを確認する。当初は G3 で Rules Playground を使って確認する予定だったが、Rules 検証方法の PM 判断（案A）により、確定版 Rules を Console に公開し（2026-12-03 16:35、ユーザーが操作、手順書 第2部）、実環境での書き込みテストで確認した（37件すべて合格、実行ID 20261203134541）。Rules Playground での確認は実施していない。確認項目：`" "`・`"　"`（全角スペース）・`"\t"`・`" 　 "` の `title` は拒否、`"a"`・`" a "` は許可。**意図どおり動作しない場合は、独断で書き換えずにPMに報告する**（代わりの案：記号を直接書いた文字クラス `'^[ 　\t]*$'`）。
- `serverTimestamp()` はサーバー上で `request.time` と同じ値になるため、`createdAt == request.time` で作成時刻の偽装を防げる。
- `updateDoc` の判定は、マージ後の内容（`request.resource.data`）に対して行われる。7項目と `updatedAt` だけを送っても、`ownerUid`・`createdAt`・`v` が保たれていれば合格する。
- 作成済みのIDに再度 `setDoc` すると「更新」として判定され、`createdAt` 不変の条件で拒否される（Q4。上書き・二重作成は起きない。§8で再送の前に状態を確認する）。
- `ownerUid` は作成時に `request.auth.uid` と一致し、更新で変えられない。別アカウントによる所有者の変更はRulesでも拒否される（§8-6）。

### 実装・テスト時に確認すること
- **文字数の整合性：** JSの `.length`（UTF-16の単位数）とRulesの `string.size()` が、全角文字・絵文字・結合文字で一致するかを実データで確認する。差がある場合は、どちらに合わせるかを独断で決めず、結果をPMに報告する。
- **日付：** Rulesは形式と月日の範囲のみを確認する（2月30日などの暦の正しさはJS側で確認）。
- **前後の空白：** JSが空白を除いてから保存する（既存の `readForm()` のとおり）。Rulesは空白だけのタイトルを拒否する（前後の空白自体は拒否しない）。
- **messageIdの型：** JSの数値 `1` が整数としてFirestoreに保存され、`is int` に合格することを確認する。
- **ownerUidの公開：** `get` が公開のため、`ownerUid` は共有URLを知っている人が取得できる。基本仕様書 §13 のとおり、ログイン画面・確認画面・トップで説明する。

### Rulesのテスト方法（G4）
1. アプリでの操作：作成、本人による更新、他人のイベントの更新（2つ目のGoogleアカウントで）。
2. 開発者ツールのコンソール：アプリを開いた状態で `await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js')` を実行する（モジュールは共有されるため、初期化済みのFirestoreを使える）。次の不正な書き込み・読み込みがすべて `permission-denied` になることを確認する：余分なフィールド、他人の `ownerUid`、`messageId` が7・文字列、`title` が51文字・空白だけ、不正な日付・時刻、`createdAt` を変える更新、`ownerUid` を変える更新、一覧取得、削除、20文字でないIDでの作成。
3. Rules Playground：実施していない。Rules 検証方法の PM 判断（案A）により、確定版 Rules を Console に公開し、2. の方法による実環境での書き込みテスト（37件すべて合格、実行ID 20261203134541）で確認した。

---

## 11. 画面文言の更新（基本仕様書 §10「画面文言」、G2承認）

既存の次の箇所を修正する（G2の文言案を基本承認。保存内容とFirebase UIDの説明はG2補足報告3章の案を採用）。

| 箇所 | 新しい文言 |
|---|---|
| `index.html` ヘッダーのバッジ | Phase 3 開発版 |
| トップ「どんなアプリ？」2行目 | 日程調整はしません。日時は主催者が決めます。 |
| トップ「どんなアプリ？」3行目 | 受け取った人はURLを開いて見るだけ。ログインやアプリのインストールは不要です（発令する人は Google アカウントでのログインが必要です）。 |
| トップ「利用上の注意」4行目 | イベントの内容は Firebase（Google 提供のサービス）に保存され、URL にはイベントの番号（ID）だけが入ります。URL を知っている人は誰でも、内容と、発令した人の識別番号（Firebase UID）を見られますが、編集はできません。 |
| トップ「利用上の注意」5行目 | 発令したイベントは、現時点ではあとから削除・無効化できません。有効期限もありません。 |
| 作成画面の注意 | 個人情報（本名・住所・電話番号など）、機微な情報、パスワードなどの認証情報、秘密情報は入力しないでください。入力内容は Firebase に保存され、URL を知っている人は誰でも見られます。 |
| 確認画面「URLについての注意」 | 見出し「保存と共有URLについて」。項目：①URL を知っている人は誰でも、イベントの内容を見ることができます。②イベントの内容は Firebase（Google 提供のサービス）の Firestore に保存されます。保存するのは、上の内容と、発令した人を識別する番号（Firebase UID）です。メールアドレス・表示名・写真は保存しません。③識別番号（Firebase UID）も、URL を知っている人がデータとして取得できます（画面には表示しません）。④現時点では、発令したイベントを削除・無効化できません。有効期限もありません。⑤個人情報・機微な情報・認証情報・秘密情報は入れないでください。（Base64の行は削除） |
| 完了画面 | Phase 3予定の注記、仮のURL・説明文を削除。注意書き：「現時点ではこのURLを削除・無効化できません。内容を変えたいときは、閲覧画面の『このイベントを編集する』から編集できます（URLは変わりません）。」 |
| 閲覧画面「主催者の方へ」 | 「編集しても URL は変わりません。このカードは、発令した本人がログインしているときだけ表示されます。」（カード全体を所有者本人にだけ表示） |
| ログイン画面 | §6 のとおり |
| `index.html`・`app.js` 冒頭のコメント | Phase 3に更新 |

- 出欠回答について「回答機能はありません」と言い切る表現は使わない（基本仕様書 §10）。

---

## 12. 既存機能を壊さないための注意点

- 既存の入力検証（必須・文字数・日付・時刻・messageId）、エラー表示（欄ごと＋概要、`aria-invalid`、最初のエラー欄へフォーカス）、メッセージ選択、安全確認3項目の制御、`showScreen()` のフォーカス・タイトル更新を維持する。
- ログイン前でも作成フォームの入力・確認画面への遷移ができること。
- `data-goto` による既存の画面遷移（トップへ戻る、戻って修正する、イベントを表示する）を維持する。
- メッセージ文面の元データは `index.html` のradioのまま（`MESSAGES`）。Firestoreには文面を保存しない。
- スマートフォン幅（320px／375px）での表示崩れ・横はみ出しを起こさない。
- ES Modules化により、`file://` では動かなくなる。READMEの確認手順を更新する。
- Firebase SDKの読み込みに失敗した場合（CDNに到達できない、30秒以内に読み込めない等）でも、**トップ画面・作成画面（入力検証を含む）・確認画面**の表示・操作が止まらないこと（Q7）。テストでは、`firebase-service.js` やCDNへの通信を開発者ツールで遮断して確認する。
- 画面切替で既存の `showScreen()` の動作（フォーカス・タイトル更新・スクロール）を保ったまま、hashの処理（Q3）を加える。

---

## 13. テストとPMへの報告

### 実装後のテスト（G4、PC）
- `Phase3テストチェックリスト.md` の全項目（iPhone Safari欄を除く）を確認し、結果（合格／不合格／未実施と理由）を記入して報告する。
- Security Rulesのテストは §10「Rulesのテスト方法」で行う。
- 別ユーザーでの編集拒否・別アカウントでの発令再開の拒否のテストには、Googleアカウントが2つ必要（ユーザーが用意する）。

### iPhone Safariでの確認（G4-i、ユーザーが実機で行う）
- **進め方（G2承認）**：G4（PC）の結果についてPMの承認を得た後、**別途push の承認**を得て GitHub Pages（`https://makoto0403.github.io/kyosei-san/`）へ push し、ユーザーが公開URLで確認する。
  - 同じネットワーク上のMacのIPアドレス（`http://192.168.x.x:8000/`）では、承認済みドメインに含まれずGoogleログインができず、HTTPSでもないため、確認に使わない。
- 確認項目はチェックリストの「iPhone Safari」欄。特にGoogleログインのPopup（開く・ログイン・閉じる・確認画面に戻る）。
- Popupに問題があった場合、Redirect方式へ勝手に変更せず、現象・再現手順・代替案をPMに報告する。修正が必要な場合は、PMの承認を得て追加のコミット・pushを行う（G5）。

### PMへの報告項目
1. Firebase SDKの採用バージョン（13.4.0、G1で報告済み）
2. 変更・追加したファイルと主な変更内容
3. `firestore.rules` の確定版と、Consoleへの反映状況（ユーザーが反映した日時）、正規表現の検証結果（Rules Playground は実施せず、実環境での書き込みテストで検証）
4. テストチェックリストの結果（不合格・未実施は理由と影響）
5. 文字数判定（`.length` と `size()`）の検証結果
6. iPhone Safari実機確認の結果（ユーザーからの報告）
7. 仕様との差異・未決事項・技術的な懸念
8. Gitの状態（ブランチ、HEAD、変更ファイル、未コミット）

---

## 14. PMが決定した事項

### Q1〜Q8（Phase 3-B、2026-12-03 決定済み）

Phase 3-BのPMレビューで、次のとおり決定しました（基本仕様書 §16）。実装担当はこの決定を変更しないでください。実現できない点や矛盾が見つかった場合は、独断で変えずにPMに報告してください。

| No. | 事項 | 決定内容 | 本指示書の反映先 |
|---|---|---|---|
| Q1 | ログイン中に表示するアカウント情報 | Googleの表示名のみ表示。メールアドレス・プロフィール写真は表示しない。表示名がない場合は「Googleアカウントでログイン中」と表示 | §6 |
| Q2 | ログイン成功後に確認画面へ戻る際の安全確認 | 3項目すべてを未チェックにリセット。イベントの入力内容は保持 | §6 |
| Q3 | URLのhash | 閲覧画面以外ではhashを削除（`history.replaceState`）。閲覧画面では `#event=<eventId>` を設定 | §7 |
| Q4 | タイムアウトと二重作成 | 保存・読み込みのタイムアウト表示は30秒。保存時はイベントIDを最初に確保し、タイムアウト後の状態確認・再試行でも同じIDを使用して、新しいIDによる二重作成を防止。API構成はG2で確定（§8） | §4、§8 |
| Q5 | ヘッダーのログインボタン | 設置しない。ログインは「発令する」操作時のみ要求。ログイン中は表示名とログアウトボタンを表示 | §6 |
| Q6 | Firestoreのロケーション | `asia-northeast1`（東京） | 手順書 第1部 |
| Q7 | Firebase SDKの読み込み失敗時 | トップ・作成・確認画面は表示・操作可能。Firebaseを必要とする機能は利用不可とし、日本語エラーを表示。`app.js` から `firebase-service.js` を動的に読み込む | §5、§9、§12 |
| Q8 | Security Rulesの管理 | `firestore.rules` をリポジトリ直下で管理し、Git上のファイルを正本とする。Firebase ConsoleのRulesと一致させる | §2、§10 |

### G1・G2（Phase 3-C、PM承認 2026-12-03）

| 項目 | 決定内容 | 反映先 |
|---|---|---|
| SDKバージョン（G1） | Firebase JavaScript SDK 13.4.0。公式CDNのES Modules、3モジュール同一バージョン固定 | §3 |
| Rulesのイベント ID 形式チェック | 作成時に `^[A-Za-z0-9]{20}$` を確認 | §10 |
| タイトルの空白チェック（案A） | 空白だけのタイトルをRulesでも拒否。正規表現の動作は、確定版 Rules を Console に公開して実環境での書き込みテストで検証済み（Rules 検証方法の PM 判断（案A）。Rules Playground は実施せず） | §10 |
| Q4の状態管理 | 同じIDへの新規作成は、サーバーに存在しないことを確認でき、かつ送信中の作成がない場合だけ許可。タイムアウトは結果不明として扱い、結果不明の間は新規作成を重ねない。古い処理結果で新しいイベントの状態・画面を変えない | §8 |
| ownerUidの固定 | 最初の保存時のUIDを固定。別UIDでの再送・更新・所有者変更は禁止 | §4、§8-6 |
| 孤立データ・遅延完了 | 孤立データが残りうる制約を受け入れる。遅延完了時は自動で画面を移らず、状態表示だけを更新 | §8-9 |
| SDK読み込み待ち | 最長30秒。超えたら読み込み失敗と同じ扱い | §5、§9 |
| SDK読み込み失敗後 | ページの再読み込みを案内。`sessionStorage` での一時保存はしない | §5、§9 |
| ログインせずに確認画面へ戻る場合 | 安全確認3項目をリセット | §6 |
| 閲覧画面のhash設定 | `history.replaceState` で設定 | §7 |
| 「主催者の方へ」カード | 所有者本人にだけカード全体を表示 | §6、§11 |
| 文言 | G2の文言案を基本承認。保存内容とFirebase UIDの説明はG2補足報告3章の案 | §6、§11 |
| iPhone Safariの確認 | G4のPCテスト後、別途PMの承認を得てGitHub Pagesへpushし、公開URLで確認 | §0、§13 |
| 資料の統一 | G3開始前に修正し、PMが確認 | 本版 |
