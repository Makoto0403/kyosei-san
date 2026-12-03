# 強制さん — Claude Code向け Phase 3-C 実装指示書

更新日：2026-12-03  
対象Phase：Phase 3-C「Firebase導入・イベント保存・共有（イベントID方式）の実装・テスト」  
対象リポジトリ：`https://github.com/Makoto0403/kyosei-san`  
仕様の基準：`基本仕様書.md` v0.5（PM承認済み13項目を反映）

関連資料：
- `Firebase設定手順書.md`：Firebase Consoleの設定（ユーザーが操作する）
- `Phase3テストチェックリスト.md`：実装・テストの確認項目

---

## 0. この指示書の使い方・進め方

この文書は、Phase 3-Cの作業範囲・実装条件・完了条件を定めるものです。実装担当は、この指示書と基本仕様書 v0.5 に書かれていない仕様を独自に判断して追加・変更しないでください。不明点・矛盾・技術的な懸念は、実装を止めてPMに報告してください。

作業は次の**承認ゲート**で区切ります。各ゲートでは停止し、PMとユーザーの承認を待ってください。

| 段階 | 内容 | 終了時 |
|---|---|---|
| G0 | 開始前の確認：Git状態、PM決定事項（§14 Q1〜Q8）を理解しているか、Firebase Consoleの事前設定（手順書 第1部）が完了しているか | 確認結果を報告して停止 |
| G1 | Firebase SDKの安定版の確認：採用候補のバージョンと確認日（確認した情報源を含む）を報告 | PMの承認を待つ。承認前にバージョンを固定しない |
| G2 | 実装計画の提示：変更ファイル、関数の分担、画面状態の遷移、Security Rules案の確定版、Q4の保存・状態確認・再試行のAPI構成、§14「G2で確認する残りの細部」の案 | 承認を待つ。承認前にファイルを変更しない |
| G3 | 実装：承認された計画に沿って実装し、`firestore.rules` を作成。ユーザーがConsoleにRulesを反映（手順書 第2部） | — |
| G4 | テスト：`Phase3テストチェックリスト.md` に沿ってブラウザ確認。iPhone Safari実機確認はユーザーが行う | 結果を報告して停止 |
| G5 | コミット・push | PMの承認後のみ |

**承認前に、コミット・pushを行わないでください。**Firebase ConsoleのRules変更・プロジェクト設定はユーザーが行います。実装担当はConsoleを操作しません。

---

## 1. 前提

- HTML / CSS / Vanilla JavaScript。フレームワーク・npm・ビルドツールは導入しない。
- 外部CDNはFirebase公式CDN（`https://www.gstatic.com/firebasejs/<バージョン>/…`）のみ使う。その他の外部API・外部CDN・外部フォント・外部画像・URL短縮サービスは使わない。
- Firebase：開発用プロジェクト1つ（Sparkプラン）。Emulatorは使わず、実際のFirebase環境で確認する。
- GitHub Pagesのサブパス（`/kyosei-san/`）配下で動作させる。
- ローカル確認は `python3 -m http.server 8000` 等で `http://localhost:8000/` を開く（ES Modulesのため `file://` では動かない。`127.0.0.1` ではなく `localhost` を使う。承認済みドメインの登録と合わせるため）。
- Phase 4の出欠回答に関する画面・項目・データ・Rulesは追加しない。
- 削除機能・有効期限は実装しない。

---

## 2. 対象ファイル

| ファイル | 種別 | 内容 |
|---|---|---|
| `firebase-service.js` | **新規** | Firebase初期化、Authentication、Firestore（作成・読み込み・更新）、通信処理。DOMは操作しない |
| `firestore.rules` | **新規**（リポジトリ直下） | Security Rules。**Git上のこのファイルを正本とする**（Q8）。ユーザーがFirebase Consoleに貼り付けて公開し、Consoleの内容を常にこのファイルと一致させる（アプリからは読み込まない） |
| `app.js` | 変更 | ES Modules化、`firebase-service.js` の動的読み込み（Q7）、ログイン状態の反映、発令（保存）、URL生成・解析、読み込み、編集、状態・エラー表示 |
| `index.html` | 変更 | `<script type="module">` 化、ログイン画面、ヘッダーのログイン状態表示、状態・エラー表示領域、コピー・共有ボタンのid付与、画面文言の更新、Phaseバッジ |
| `styles.css` | 変更 | 追加要素のスタイル（ログイン画面、状態表示、ヘッダーのアカウント表示）。既存スタイルは壊さない |
| `README.md` | 変更 | Phase 3の動作、ローカル確認方法、Firebase設定値の扱い、ファイル構成 |
| `PROJECT_STATUS.md` | 変更 | 進捗・テスト結果の記録 |

変更しないファイル：`基本仕様書.md`（仕様変更が必要ならPMに報告）、既存の指示書類。  
Git管理に含めないもの：秘密鍵、サービスアカウントのJSON鍵、`.env` 等の機密情報（そもそも本アプリでは不要）。

---

## 3. Firebase SDK

- 読み込み方式：公式CDNのES Modules。`firebase-service.js` から次のようにimportする（`<バージョン>` はG1で承認されたもの）。
  ```js
  import { initializeApp } from 'https://www.gstatic.com/firebasejs/<バージョン>/firebase-app.js';
  import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
    from 'https://www.gstatic.com/firebasejs/<バージョン>/firebase-auth.js';
  import { getFirestore, doc, getDoc, addDoc, updateDoc, collection, serverTimestamp }
    from 'https://www.gstatic.com/firebasejs/<バージョン>/firebase-firestore.js';
  ```
- 3つのimportは**同じバージョン**にそろえる。バージョンは1か所（定数やコメント）で分かるようにし、README・PROJECT_STATUSにも記録する。
- G1で、Firebase公式のリリースノート等で安定版を確認し、「採用候補バージョン・確認日・確認した情報源」をPMに報告する。**承認後にバージョンを変更する場合も、PMの承認を得る。**
- Analytics（`firebase-analytics.js`）は読み込まない。
- `firebase-service.js` のimport文に、上記の関数のほか、Q4のために `setDoc`、`getDocFromServer` 等が必要になる見込み。最終的なimportの一覧はG2で示す。
- CDNからのSDKの読み込みは `firebase-service.js` の中だけで行う。`app.js` はCDNを直接importしない（Q7）。

---

## 4. Firebase初期化（`firebase-service.js`）

- Firebase設定値（`firebaseConfig`）は `firebase-service.js` の先頭に定数として記載する。値はユーザーが手順書 第1部で取得し、実装担当に渡す。
  - 必要な項目：`apiKey`、`authDomain`、`projectId`、`storageBucket`、`messagingSenderId`、`appId`（`measurementId` は不要）。
  - これらは公開前提の値であり、GitHubに含めてよい（基本仕様書 §13）。設定値の近くに、その旨と「安全性はSecurity Rulesで確保する」旨をコメントで書く。
  - 秘密鍵・サービスアカウント情報は扱わない。
- `initializeApp` → `getAuth` → `getFirestore` を1回だけ行う。
- Firestoreのオフライン永続化（IndexedDBキャッシュ）は有効にしない（既定のまま）。

### 公開する関数（案。名前はG2で確定してよいが、責任分担は変えない）

| 関数 | 内容 | 戻り値・例外 |
|---|---|---|
| `watchAuthState(callback)` | `onAuthStateChanged` を登録。`callback(ユーザーまたは null)` | 登録解除関数 |
| `signInWithGoogle()` | `signInWithPopup(auth, new GoogleAuthProvider())` | 成功時にユーザー。失敗時は §9 の分類付きエラー |
| `signOutUser()` | `signOut(auth)` | Promise |
| `getCurrentUser()` | `auth.currentUser` | ユーザーまたは null |
| `reserveEventId()` | `doc(collection(db,'events'))` で新しいイベントIDを**通信せずに**確保する（Q4） | `eventId` |
| `createEvent(eventId, content)` | 確保したIDで `setDoc(doc(db,'events',eventId), {...content, ownerUid, createdAt: serverTimestamp(), updatedAt: serverTimestamp(), v: 1})` | Promise |
| `checkEventSaved(eventId)` | タイムアウト後の状態確認。サーバーから直接読み（`getDocFromServer` 等）、ドキュメントが存在し `ownerUid` がログイン中のUIDと一致するかを返す（Q4） | `saved`／`not-saved`／エラー |
| `updateEvent(eventId, content)` | `updateDoc(doc(db,'events',eventId), {...content, updatedAt: serverTimestamp()})`。`ownerUid`・`createdAt`・`v` は送らない | Promise |
| `loadEvent(eventId)` | `getDoc(doc(db,'events',eventId))` | `{ id, data }`。存在しない場合は「not-found」分類のエラー |

- 上の関数の名前・分け方は案です。Q4の「IDを最初に確保し、同じIDで状態確認・再試行する」という方針は変えずに、最終的なAPI構成をG2でPMに提示してください。
- `content` は既存の7項目（`title, date, time, place, organizer, target, messageId`）だけ。`ownerUid` は `firebase-service.js` 側でログイン中のユーザーのUIDを入れる（画面側から受け取らない）。
- `firebase-service.js` はDOMを操作しない。画面表示用の日本語メッセージは `app.js` 側で決める（`firebase-service.js` はエラーの分類だけ返す）。

---

## 5. app.js の構成変更

- `index.html` の読み込みを `<script type="module" src="app.js"></script>` に変える（`defer` は不要。モジュールは既定で遅延実行される）。
- **`firebase-service.js` は動的に読み込む（Q7）。**`app.js` の先頭では静的にimportせず、`init()` の中で `import('./firebase-service.js')` を呼ぶ。
  - 読み込みに成功したら、関数を変数に保持して使う。
  - 読み込みに失敗した場合（CDNに到達できない等）も、トップ画面・作成画面・確認画面の表示と入力検証はそのまま動くようにする。`firebaseAvailable = false` とし、Firebaseを必要とする機能（ログイン、発令、共有URLからの閲覧、編集）では §9 の「Firebaseを利用できない」メッセージを表示する。
  - 読み込みが終わるまでの間に、Firebaseを必要とする操作が行われた場合は、「準備中」の表示で待たせるか、読み込み完了後に処理する（方法はG2で示す）。
  - 静的なimportにすると、SDKの読み込み失敗で `app.js` 全体が実行されなくなるため、静的importは使わない。
- 既存のIIFEは外してよい（モジュールは独自のスコープを持つ）。既存の関数（`showScreen`、`readForm`、`validate`、`renderEvent`、`fillForm`、`startNewEvent`、`startEdit`、`goToConfirm` 等）と、その動作は維持する。

### 追加する状態（app.js 内）
| 変数 | 内容 |
|---|---|
| `currentEvent` | 既存。7項目の表示用モデル（変更しない） |
| `currentEventId` | 保存済みイベントのID。新規作成中は `null` |
| `currentOwnerUid` | 読み込んだ・保存したイベントの `ownerUid` |
| `currentUser` | ログイン中のユーザー。未確定（初期化中）は `undefined`、未ログインは `null` |
| `isSaving` | 保存中フラグ（二重送信防止） |
| `pendingEventId` | 新規保存のために確保したイベントID（Q4）。保存が成功するまで同じIDを使い続ける |
| `firebaseAvailable` | `firebase-service.js` の読み込み結果（Q7）。読み込み中は `undefined`、成功は `true`、失敗は `false` |

### 追加する主な処理（関数名は案）
| 処理 | 内容 |
|---|---|
| `init()` | ファイル末尾で1回呼ぶ。`hashchange` の登録、`firebase-service.js` の動的読み込み（Q7）、読み込み成功後に `watchAuthState` の登録、初期URLの解析（`handleHash()`） |
| `handleHash()` | §7 のとおりhashを解析し、閲覧画面へ |
| `issueEvent()` | 「発令する」の処理（§6・§8） |
| `showEventFromStore(id)` | 読み込み中の表示 → `loadEvent` → データ検証 → `renderEvent` → 閲覧画面 |
| `validateStoredEvent(data)` | Firestoreから読んだデータの検証。フォームに依存しない（既存の `isValidDate`／`isValidTime`／`isValidMessageId` と `TEXT_FIELDS` の上限を再利用）。フィールドの過不足、型、文字数、`v === 1` を確認 |
| `renderAuthState()` | ヘッダーのアカウント表示、ログアウトボタン、閲覧画面の編集ボタンの表示を、`currentUser` に合わせて更新 |
| `buildShareUrl(id)` | §7 の形式でURLを作る |
| `updateHashForScreen(id)` | 画面切替のたびに呼ぶ。閲覧画面以外ならhashを削除、閲覧画面なら `#event=<eventId>` を設定（Q3、§7） |

### 既存処理の変更点
- `#btn-issue` から `data-goto="screen-done"` を外し、`issueEvent()` を呼ぶ専用のclickハンドラにする（現在は汎用遷移で完了画面へ直行し、保存処理を差し込めないため）。
- `startNewEvent()`：`currentEventId = null`、`currentOwnerUid = null`、`pendingEventId = null` も行う。
- `showScreen()`：画面を切り替えたら `updateHashForScreen()` を呼ぶ（Q3）。
- `startEdit()`：本人確認（`currentUser && currentUser.uid === currentOwnerUid`）が取れない場合は編集画面に進まない。
- 表示はすべて `textContent`。`innerHTML` は使わない（既存の方針どおり）。

---

## 6. Authentication とログイン画面

### ログイン方式
- Googleアカウント、**Popup方式**（`signInWithPopup`）のみ。
- `signInWithPopup` は、ログイン画面の「Googleでログイン」ボタンのclickハンドラから**直接**呼ぶ（ポップアップがブロックされないよう、クリック操作の中で同期的に呼び出す。前に `await` を挟まない）。
- **iOS Safariで問題があった場合、Redirect方式（`signInWithRedirect`）へ勝手に変更しない。**問題点と代替案をPMに報告する。

### ログイン画面（画面6）
- `index.html` に `<section id="screen-login" class="screen" aria-labelledby="h-login" hidden>` を追加する。既存の `showScreen()` で切り替える。
- 内容（文言はG2で提示）：
  - 発令にはGoogleログインが必要なこと（閲覧はログイン不要）
  - Firebase（Google提供）に保存される情報の説明
  - 「Googleでログイン」ボタン
  - 「確認画面に戻る」ボタン
  - 状態・エラー表示（`aria-live`）

### 発令時のログイン要求の流れ
1. 確認画面で安全確認3項目をチェックし「発令する」を押す。
2. `currentUser === undefined`（初期化中）なら、「ログイン状態を確認しています」と表示して待つ（ボタンは押せない状態にする）。
3. `currentUser === null` なら、ログイン画面へ移る（保存はしない）。
4. ログイン成功 → 確認画面に戻し、「ログインしました。内容を確認して、もう一度『発令する』を押してください。」と表示する。**自動で発令しない。**
5. 利用者がもう一度「発令する」を押すと保存する。

- **ログイン成功後に確認画面へ戻る際は、安全確認3項目をすべて未チェックにリセットする**（既存の `resetSafetyChecks()` を使う）。イベントの入力内容（`currentEvent` と作成フォーム）は保持する（Q2）。そのため、手順5の前に利用者は3項目を再度チェックする。
- ログインせずに「確認画面に戻る」を押した場合のチェックの扱いは、§14「G2で確認する残りの細部」。
- **ヘッダーにログインボタンは設置しない**（Q5）。ログイン画面は、この「発令する」の流れ以外から開かない。

### ログイン状態の表示・ログアウト
- `onAuthStateChanged` で `currentUser` を更新し、`renderAuthState()` で画面に反映する。
- ヘッダーの表示（Q1・Q5）：
  - ログイン中：Googleアカウントの**表示名のみ**（`user.displayName`）とログアウトボタン。表示名が空・未設定の場合は「Googleアカウントでログイン中」と表示する。
  - メールアドレス（`user.email`）・プロフィール写真（`user.photoURL`）は**表示しない**（画面にも `title` 属性などにも出さない）。
  - 未ログイン時：ログイン関連の表示をしない（ログインボタンも置かない）。
  - 表示名は `textContent` で表示する。
- ログアウト後の表示：
  - 編集ボタンを隠す。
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
- Firestoreの自動生成IDは20文字の英数字である。IDの形式チェックの根拠として、G2でこの前提を再確認する。
### 画面遷移とhash（Q3）
- 閲覧画面を表示しているときは、URLのhashを `#event=<eventId>` にする。共有URLから開いた場合はそのまま、アプリ内（発令完了画面の「イベントを表示する」など）で閲覧画面へ移った場合は `currentEventId` から設定する。設定方法は §14「G2で確認する残りの細部」（案：`history.replaceState`）。
- 閲覧画面以外の画面へ移るときは、`history.replaceState(null, '', location.pathname + location.search)` のようにしてhashを削除する。`replaceState` は `hashchange` を発生させず、履歴も増やさない。
- 共有URLから開いた閲覧画面でエラー（IDが不正・存在しない等）を表示している間は、開いたURLのhashを残す（再試行・再読み込みのため）。
- 例：共有URLから閲覧 → ヘッダーの「強制さん」でトップへ → hashが消える → ページを再読み込みするとトップ画面が表示される。

### コピー・共有ボタン（画面4）
- 既存の「URLをコピー」「共有メニューを開く」に `id` を付けて有効にする（基本仕様書 §10 画面4）。
- コピー：`navigator.clipboard.writeText()`。失敗時は「コピーできませんでした。URLを長押しして手動でコピーしてください。」等を表示し、URL欄を選択状態にする。
- 共有：`navigator.share` がある場合のみボタンを表示する。ない場合は隠す。共有シートのキャンセルはエラー扱いにしない。

---

## 8. Firestore（保存・読み込み・更新）

### 新規保存（`issueEvent()`、`currentEventId === null`）
1. `isSaving` なら何もしない。`isSaving = true`、「発令する」を無効化、「保存しています…」を表示。
2. `pendingEventId` が `null` なら `reserveEventId()` でIDを確保して保存する（Q4）。すでにある場合（前回タイムアウトした場合など）は、そのIDを使い続ける。
3. `createEvent(pendingEventId, currentEvent)`。
4. 成功：`currentEventId = pendingEventId`、`pendingEventId = null`、`currentOwnerUid = currentUser.uid`。`#share-url` にURLを入れ、完了画面へ。
5. 失敗：確認画面にとどまり、§9 の日本語メッセージを表示。「発令する」を再度押せる状態に戻す（`pendingEventId` は保持する）。
6. 最後に `isSaving = false`。

### 更新（`issueEvent()`、`currentEventId !== null`）
- 手順は新規保存と同じ。`updateEvent(currentEventId, currentEvent)` を呼ぶ。
- 成功時、共有URLは変わらない（同じ `eventId`）。
- 権限エラー（他人のイベント、ログアウト後等）は §9 の「権限がない」メッセージを表示する。

### 読み込み（`showEventFromStore(id)`）
1. 閲覧画面に「読み込んでいます…」を表示し、イベント表示部分は隠す。
2. `loadEvent(id)`。
3. 存在しない → 「イベントが見つかりません」。
4. 取得成功 → `validateStoredEvent(data)`。
   - 不正 → 「保存データが不正」。
   - 正常 → `currentEvent`（7項目）、`currentEventId`、`currentOwnerUid` を設定し、`renderEvent()`、`renderAuthState()`、閲覧画面を表示。
5. 通信エラー → 「通信エラー」と「再試行」ボタン。

### 応答がない場合
### タイムアウトと二重作成の防止（Q4）
- Firestoreの書き込みは、オフラインのときにPromiseが完了しないことがある。画面が無反応にならないよう、次を行う。
  - 保存の前に `navigator.onLine === false` なら保存せず、通信エラーを表示する。
  - 保存・読み込みが**30秒**を超えたら、タイムアウトとして「通信に時間がかかっています」等を表示し、「状態を確認する／もう一度試す」操作ができるようにする。
- **新規保存のタイムアウト後の扱い（案。最終的なAPI構成はG2でPMに提示）**：
  1. 利用者が「状態を確認する／もう一度試す」を押す。
  2. `checkEventSaved(pendingEventId)` で、サーバー上に同じIDのドキュメントがあるかを確認する。
  3. 存在し、`ownerUid` が本人 → 保存済みとして完了画面へ（再保存しない）。
  4. 存在しない → **同じ `pendingEventId` で** `createEvent` を再実行する。新しいIDは確保しない。
- この方式では、同じIDに対する2回目の書き込みは「新規作成」ではなく「更新」としてRulesで判定される。`createdAt` が変わるため、Rulesにより拒否される（`permission-denied`）。二重作成は起きないが、画面ではエラーになるため、再試行の前に必ず状態確認を行う。再試行で `permission-denied` になった場合も、もう一度状態確認をしてから結果を表示する。
- タイムアウト後に利用者が作成画面に戻って内容を修正した場合、遅れて保存された旧内容のドキュメントと、修正後の内容をどう扱うか（同じIDで更新するか等）は、G2の計画で案を示す。
- 読み込み（`loadEvent`）のタイムアウト後は、「再試行」で同じIDを読み直す。
- 更新（編集）は同じ `eventId` への書き込みなので、二重作成は起きない。タイムアウト後は「状態を確認する／もう一度試す」で、同じ内容の更新を再実行してよい。

---

## 9. エラー処理・状態表示

### 状態（基本仕様書 §11-4）
| 場面 | 状態 | 表示場所 |
|---|---|---|
| 発令 | ログイン要求 | ログイン画面 |
| 発令 | 保存中／保存失敗 | 確認画面の状態表示（`aria-live="polite"`、エラーは `role="alert"`） |
| 発令 | 保存成功 | 完了画面 |
| 閲覧 | 読み込み中／存在しない／IDが不正／データが不正／通信エラー＋再試行 | 閲覧画面内の状態表示（新しい画面は作らない） |
| ログイン | 失敗・キャンセル | ログイン画面の状態表示 |

### メッセージ（案。文言はG2で提示してよい）
| 分類 | 主なエラーコード（参考） | 表示例 |
|---|---|---|
| ポップアップがブロックされた | `auth/popup-blocked` | ログイン画面を開けませんでした。ポップアップを許可して、もう一度お試しください。 |
| ログインのキャンセル | `auth/popup-closed-by-user`、`auth/cancelled-popup-request` | ログインはキャンセルされました。 |
| ドメインが許可されていない | `auth/unauthorized-domain` | このページからはログインできません。（開発者向け：承認済みドメインの設定を確認） |
| 通信エラー | `auth/network-request-failed`、`unavailable`、`deadline-exceeded`、オフライン | 通信できませんでした。接続を確認して、もう一度お試しください。 |
| 権限がない | `permission-denied` | この操作を行う権限がありません。 |
| 存在しない | 読み込み結果が存在しない | イベントが見つかりません。URLが正しいか確認してください。 |
| IDが不正 | 形式チェック不合格 | URLが正しくありません。共有されたURLをもう一度確認してください。 |
| データが不正 | `validateStoredEvent` 不合格 | イベントのデータを正しく読み込めませんでした。 |
| Firebaseを利用できない | `firebase-service.js` の動的読み込みの失敗（Q7） | 現在、ログイン・発令・イベントの表示が利用できません。通信環境を確認して、ページを再読み込みしてください。 |
| タイムアウト | 30秒を超えた（Q4） | 通信に時間がかかっています。「状態を確認する」を押してください。 |
| 無料枠の上限 | `resource-exhausted` | 現在混み合っているため利用できません。時間をおいてお試しください。 |
| その他 | 上記以外 | 問題が発生しました。時間をおいてもう一度お試しください。 |

- 画面にはエラーコード・スタックトレース・UID・設定値を表示しない。開発時の確認用に `console` へ出すのは、コードと概要だけにする（ユーザー情報やトークンは出さない）。
- どのエラーでも、画面が無反応にならないこと（ボタンが押せる状態に戻る、戻る・再試行の導線がある）。

---

## 10. Security Rules（`firestore.rules`）

次の案をもとに、リポジトリ直下の `firestore.rules` を作成し、G2で確定版を提示する。**Git上のこのファイルを正本とする**（Q8）。Consoleへの反映はユーザーが手順書 第2部で行い、Consoleの内容を常にこのファイルと一致させる。Rulesを修正する場合は、まず `firestore.rules` を修正してPMの承認を得てから、Consoleに反映する（Consoleだけを直接修正しない）。

```
rules_version = '2';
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

    function isValidEvent(d) {
      return d.keys().hasOnly(fieldNames())
        && d.keys().hasAll(fieldNames())
        && isText(d.title, 50, true)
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
      allow get: if true;
      allow list: if false;

      allow create: if request.auth != null
        && request.resource.data.ownerUid == request.auth.uid
        && request.resource.data.createdAt == request.time
        && request.resource.data.updatedAt == request.time
        && isValidEvent(request.resource.data);

      allow update: if request.auth != null
        && resource.data.ownerUid == request.auth.uid
        && request.resource.data.ownerUid == resource.data.ownerUid
        && request.resource.data.createdAt == resource.data.createdAt
        && request.resource.data.updatedAt == request.time
        && isValidEvent(request.resource.data);

      allow delete: if false;
    }

    // 上記以外のパスにはルールがないため、すべて拒否される。
  }
}
```

実装・テスト時に確認すること：
- **文字数の整合性：** JSの `.length`（UTF-16の単位数）とRulesの `string.size()` が、全角文字・絵文字・結合文字で一致するかを実データで確認する。差がある場合は、どちらに合わせるかを独断で決めず、結果をPMに報告する。
- **日付：** Rulesは形式と月日の範囲のみを確認する（2月30日などの暦の正しさはJS側で確認）。この役割分担でよいかをG2で確認する。
- **前後の空白：** Rulesは前後の空白の除去を確認できない。JSが空白を除いてから保存する（既存の `readForm()` のとおり）。
- **messageIdの型：** JSの数値 `1` が整数としてFirestoreに保存され、`is int` に合格することを確認する。
- **ownerUidの公開：** `get` が公開のため、`ownerUid` は閲覧者も取得できる。基本仕様書 §13 のとおり、利用者への説明に含める。

---

## 11. 画面文言の更新（基本仕様書 §10「画面文言」）

既存の次の箇所を、基本仕様書の方針に合わせて修正する。新しい文言はG2の計画で提示する。

| 箇所（現状の行は目安） | 現在の要旨 | 方針 |
|---|---|---|
| `index.html` ヘッダーのバッジ | 「Phase 2 開発版」 | 「Phase 3 開発版」 |
| トップ「どんなアプリ？」 | 「日程調整・出欠回答・回答の集計はしません」 | 日程調整はしない。出欠回答はPhase 4と矛盾しない表現 |
| トップ「どんなアプリ？」 | 「アカウント登録やアプリのインストールは不要」 | 閲覧はログイン不要、発令にはGoogleログインが必要 |
| トップ「利用上の注意」 | 「イベント内容はURLに含まれます」 | URLにはイベントIDのみ。内容はFirebaseに保存。URLを知る人は閲覧可、編集は不可 |
| トップ・確認・完了 | 「削除・無効化できません。有効期限もありません」 | 現時点で削除機能・有効期限がないことを説明（表現は維持してよい） |
| 作成画面の注意 | 「入力内容はURLに含まれ…」 | Firebaseに保存される旨 |
| 確認画面「URLについての注意」 | 「Base64という形式でURLに入ります…」 | 削除。イベントID方式・保存先・保存内容の説明に置き換え |
| 完了画面 | Phase 3予定の注記、仮のURL、無効なボタン | 削除・実装 |
| 閲覧画面「主催者の方へ」 | 「編集すると新しいURLが発令されます」 | 編集しても同じURLのまま。本人のみ表示 |
| `index.html`・`app.js` 冒頭のコメント | Phase 2の説明 | Phase 3に更新 |

---

## 12. 既存機能を壊さないための注意点

- 既存の入力検証（必須・文字数・日付・時刻・messageId）、エラー表示（欄ごと＋概要、`aria-invalid`、最初のエラー欄へフォーカス）、メッセージ選択、安全確認3項目の制御、`showScreen()` のフォーカス・タイトル更新を維持する。
- ログイン前でも作成フォームの入力・確認画面への遷移ができること。
- `data-goto` による既存の画面遷移（トップへ戻る、戻って修正する、イベントを表示する）を維持する。
- メッセージ文面の元データは `index.html` のradioのまま（`MESSAGES`）。Firestoreには文面を保存しない。
- スマートフォン幅（320px／375px）での表示崩れ・横はみ出しを起こさない。
- ES Modules化により、`file://` では動かなくなる。READMEの確認手順を更新する。
- Firebase SDKの読み込みに失敗した場合（CDNに到達できない等）でも、トップ画面・作成画面（入力検証を含む）・確認画面の表示が止まらないこと（Q7）。テストでは、`firebase-service.js` やCDNへの通信を開発者ツールで遮断して確認する。
- 画面切替で既存の `showScreen()` の動作（フォーカス・タイトル更新・スクロール）を保ったまま、hashの処理（Q3）を加える。

---

## 13. テストとPMへの報告

### 実装後のテスト
- `Phase3テストチェックリスト.md` の全項目を確認し、結果（合格／不合格／未実施と理由）を記入して報告する。
- Security Rulesのテストは、アプリ経由の操作に加え、Firebase ConsoleのRules Playground（ユーザーが操作）または、ブラウザの開発者ツールから意図的に不正な書き込みを試す方法で行う。方法はG2で提示する。
- 別ユーザーでの編集拒否のテストには、Googleアカウントが2つ必要（ユーザーが用意する）。

### iPhone Safariでの確認（ユーザーが実機で行う）
- 公開URL（GitHub Pages）またはローカル（同じネットワーク上での確認方法はG2で提示）で確認する。
- 確認項目はチェックリストの「iPhone Safari」欄。特にGoogleログインのPopup（開く・ログイン・閉じる・確認画面に戻る）。
- Popupに問題があった場合、Redirect方式へ勝手に変更せず、現象・再現手順・代替案をPMに報告する。

### PMへの報告項目
1. Firebase SDKの採用バージョンと確認日・情報源（G1）
2. 変更・追加したファイルと主な変更内容
3. `firestore.rules` の確定版と、Consoleへの反映状況（ユーザーが反映した日時）
4. テストチェックリストの結果（不合格・未実施は理由と影響）
5. 文字数判定（`.length` と `size()`）の検証結果
6. iPhone Safari実機確認の結果（ユーザーからの報告）
7. 仕様との差異・未決事項・技術的な懸念
8. Gitの状態（ブランチ、HEAD、変更ファイル、未コミット）

---

## 14. PMが決定した事項（Q1〜Q8、2026-12-03 決定済み）

Phase 3-BのPMレビューで、次のとおり決定しました（基本仕様書 v0.5 §16）。実装担当はこの決定を変更しないでください。実現できない点や矛盾が見つかった場合は、独断で変えずにPMに報告してください。

| No. | 事項 | 決定内容 | 本指示書の反映先 |
|---|---|---|---|
| Q1 | ログイン中に表示するアカウント情報 | Googleの表示名のみ表示。メールアドレス・プロフィール写真は表示しない。表示名がない場合は「Googleアカウントでログイン中」と表示 | §6 |
| Q2 | ログイン成功後に確認画面へ戻る際の安全確認 | 3項目すべてを未チェックにリセット。イベントの入力内容は保持 | §6 |
| Q3 | URLのhash | 閲覧画面以外ではhashを削除（`history.replaceState`）。閲覧画面では `#event=<eventId>` を設定 | §7 |
| Q4 | タイムアウトと二重作成 | 保存・読み込みのタイムアウト表示は30秒。保存時はイベントIDを最初に確保し、タイムアウト後の状態確認・再試行でも同じIDを使用して、新しいIDによる二重作成を防止。具体的なAPI構成はG2でPMに提示 | §4、§8 |
| Q5 | ヘッダーのログインボタン | 設置しない。ログインは「発令する」操作時のみ要求。ログイン中は表示名とログアウトボタンを表示 | §6 |
| Q6 | Firestoreのロケーション | `asia-northeast1`（東京） | 手順書 第1部 |
| Q7 | Firebase SDKの読み込み失敗時 | トップ・作成画面は表示可能。Firebaseを必要とする機能は利用不可とし、日本語エラーを表示。`app.js` から `firebase-service.js` を動的に読み込む方式を第一候補とする | §5、§9、§12 |
| Q8 | Security Rulesの管理 | `firestore.rules` をリポジトリ直下で管理し、Git上のファイルを正本とする。Firebase ConsoleのRulesと一致させる | §2、§10 |

### G2で確認する残りの細部
次の点はQ1〜Q8の決定に含まれていない細部です。実装担当は独断で決めず、G2の実装計画で案を示してPMの承認を得てください。

- ログインせずに「確認画面に戻る」を押した場合の安全確認チェックの扱い（Q2はログイン成功時のみを定めている）。
- 閲覧画面で `#event=<eventId>` を設定する方法（案：削除と同じく `history.replaceState` を使い、`hashchange` による再読み込みと履歴の追加を起こさない）。
- Q4の状態確認・再試行の具体的な手順とAPI構成（§8 の案を参照）。
- Q7で、SDKの読み込みに一度失敗した後の再試行方法（ブラウザによっては、同じモジュールの動的読み込みの失敗が記憶され、ページを再読み込みしないと再試行できない場合がある）。
