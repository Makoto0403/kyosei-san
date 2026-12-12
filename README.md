# 強制さん

主催者が日時を決めてイベントを共有する、ジョーク版のWebアプリです。日程調整は行いません。
**欠席は自由で、欠席による不利益や参加の強制は認めません。**

共有URLを受け取った人は、「参加する／参加しない／未定」の3択で出欠を回答できます（Phase 4-B で実装済み。GitHub Pages への公開は 2026-12-11 時点で未実施。下記「現在の状態」）。回答一覧は、URLを知っている人が見られます。主催者向けの管理画面（Phase 5）は初期リリースの対象外（将来課題）です。詳しくは [基本仕様書.md](基本仕様書.md)（v0.9）を参照してください。

> **Phase 3（Firebase導入・イベント保存・共有）** は正式完了しました（PM承認 2026-12-05。Phase 3-C も正式完了（PM承認 2026-12-05）、G5 は完了（PM判定 2026-12-05））。G4 PCテストは条件付き合格（PM 判定 2026-12-04）、G4-i（iPhone Safari での確認）は 2026-12-05 に実施済み、G4 全体は PM 判定で条件付き合格（2026-12-05）です。
> 発令時に Google アカウントでログインし、イベントを Cloud Firestore に保存して、共有URL（`#event=<イベントID>`）を発行します。
> 共有URLを開くとイベントを閲覧できます。発令者本人は、ログイン中に同じURLのまま編集できます。
>
> **Phase 4-B（出欠回答）** は、実装と Emulator でのブラウザ確認が PM 判定で条件付き合格（2026-12-11）です。本番の Firebase の設定（Firestore Rules の公開、匿名認証の有効化）は済んでいます。GitHub への Push と GitHub Pages の公開は 2026-12-11 時点で未実施のため、公開中のページ（Phase 3）には回答機能はありません。
> 回答者は Google ログイン不要で、「回答する」を押したときに匿名認証を行います。回答は `events/{eventId}/responses/{匿名UID}` に保存し、同じブラウザなら自分の回答を変更できます。
> **UI 実装B案**（水色系の配色・ロゴ）は、静的モックでの確認を経て実装し、PM 判定で条件付き合格（2026-12-11）です。iPhone のホーム画面用アイコン（apple-touch-icon）は C案（四隅まで水色で塗った 180×180 PNG）を採用しました。いずれもコミット済み（`db8ab23`）で、GitHub Pages には未公開です（2026-12-11 時点）。

## 現在の状態（2026-12-11 時点）

| 項目 | 状態 |
|---|---|
| Phase 3（イベントの作成・保存・共有・本人による編集） | 実装済み・公開済み（GitHub Pages） |
| Phase 4-B（出欠回答・回答一覧・UI 実装B案・apple-touch-icon） | 実装済み・コミット済み。GitHub Pages には未公開 |
| Phase 4-B の確認結果 | Rules のテスト（Emulator）29/29、UI 検査 44/44、回帰 17/19（T9a・T9b は既知の現象 E-1 による失敗） |
| Firestore Rules（本番） | Phase 4-B の内容を公開済み（2026-12-11公開・時刻未確認） |
| Authentication（本番） | Google・匿名（Anonymous）とも有効 |
| GitHub への Push・GitHub Pages の公開 | 未実施（2026-12-11 時点。PM の承認後に行う） |
| 公開後の確認（[Firebase設定手順書.md](Firebase設定手順書.md) 第4部 手順 12） | GitHub Pages の公開後に行う |

本番反映の順序は、Rules の公開 → 匿名認証の有効化 → `firestore.rules` への同期 → コミット → Push（GitHub Pages の公開）→ 本番での確認です。

## 確認方法

ビルドや依存パッケージのインストールは不要です。

Phase 3 から JavaScript を ES Modules で読み込むため、**`index.html` をファイルとして直接開く方法（`file://`）では動きません。** 必ずローカルサーバーで開いてください。

```bash
python3 -m http.server 8000
```

ブラウザで <http://localhost:8000/> を開きます（`localhost` は Firebase Authentication の承認済みドメインに既定で含まれます）。終了するときはターミナルで `Ctrl + C` を押します。

スマートフォン幅の確認は、ブラウザの開発者ツール（Chrome なら `F12` → デバイスツールバー）で幅 320px / 375px / 768px / PC幅 を切り替えて行います。

Phase 3 のテスト項目は [Phase3テストチェックリスト.md](Phase3テストチェックリスト.md) を参照してください。Phase 4-B の確認（Rules のテスト・UI 検査・回帰）は、リポジトリ外の Emulator 環境で行いました（結果は上記「現在の状態」と [PROJECT_STATUS.md](PROJECT_STATUS.md)）。

## Firebase

### SDK

- **Firebase JavaScript SDK 13.4.0**（PM承認 2026-12-03）
- Firebase 公式CDN（`https://www.gstatic.com/firebasejs/13.4.0/`）の ES Modules を使います。npm・ビルドツールは使いません。
- 使用モジュール：`firebase-app.js`、`firebase-auth.js`、`firebase-firestore.js` の3つ。**3つとも同じバージョンに固定します。**
- 起動時に SDK の `SDK_VERSION` と `firebase-service.js` の `EXPECTED_SDK_VERSION` を照合し、違う場合はブラウザのコンソールに警告を出します。

**バージョンを変えるとき**：PM の承認を得てから、`firebase-service.js` 冒頭の import の URL 3か所と `EXPECTED_SDK_VERSION` を同時に変更し、本ファイルと `PROJECT_STATUS.md` の記載を更新します。

### 設定値

- Web アプリ用の Firebase 設定値（firebaseConfig）は **`firebase-service.js` の中だけ**に書いています。他のファイルには書きません。
- この値はブラウザに配信される公開前提の値で、秘密鍵ではありません。データの安全性は Firestore Security Rules と Authentication の承認済みドメインで確保します。秘密鍵・サービスアカウント情報は扱いません。

### Security Rules

- **リポジトリ直下の `firestore.rules` が正本です。** Firebase Console の Rules は、常にこのファイルとルールの内容を同じにします（先頭のコメントの違いだけを理由に再公開はしません。PM 決定 2026-12-11）。
- Rules を変えるときは、`firestore.rules` を直して PM の承認を得てから Console に反映します（手順は [Firebase設定手順書.md](Firebase設定手順書.md) 第2部）。
- 内容（Phase 4-B）：イベントの個別読み込み（get）は公開、一覧（list）と削除は禁止。作成・更新は Google の ID を持つアカウントだけ（作成は本人UID、更新は所有者のみ）。項目・型・長さを検証します。
- 回答 `events/{eventId}/responses/{uid}`：一覧（list）は親イベントがあればだれでも可、個別の読み込み（get）・登録・変更は匿名認証の本人のみ、削除は不可。
- **公開状況：Console に公開済み（2026-12-11公開・時刻未確認）。** 手順は [Firebase設定手順書.md](Firebase設定手順書.md) 第4部 手順 9。公開後に `firestore.rules` へ同期して先頭のコメントを直したため、Console とはコメントだけが違います（ルールの内容は同じ）。
- `firestore.phase4b-candidate.rules` は、Phase 4-B の検証に使った候補ファイルで、`firestore.rules` と完全に同じ内容です。

## Phase 3 の主な動作

| 操作 | 結果 |
|---|---|
| トップ「イベントを作成する」 | 作成画面へ。フォームは空に戻る（新規作成） |
| 作成「次へ（内容を確認）」 | 入力内容を検証する。問題がなければ確認画面へ（ログイン不要） |
| 確認画面のチェック | 確認画面に来るたびに未チェックに戻る。3項目すべてチェックするまで「発令する」は押せない（例外：未ログインで3項目確認後にログインへ進み、ログインに成功した場合は確認をやり直さずに発令へ進む。2026-12-12 改善01） |
| 確認「発令する」（未ログイン） | ログイン画面へ。ログインに成功すると確認画面に戻る（安全確認はやり直し。自動では発令しない） |
| 確認「発令する」（ログイン中） | イベントを保存し、完了画面に共有URLを表示する |
| 完了「URLをコピー」「共有する」 | 共有URLをコピー／端末の共有機能で共有する（共有は対応ブラウザのみ表示） |
| 共有URLを開く | イベント閲覧画面に、保存されたイベントを表示する |
| 閲覧「このイベントを編集する」 | 発令者本人がログイン中のときだけ表示。保存すると同じURLのまま内容が更新される |
| ヘッダー「ログアウト」 | ログイン中だけ表示（ヘッダーにログインボタンはない） |

- 保存・読み込みが30秒以内に終わらないときは「結果不明」として扱い、サーバー上の状態を確認してから再試行します。同じイベントを二重に作らないため、新規作成では最初に確保したイベントIDを使い続けます。
- Firebase SDK を読み込めない場合（30秒待っても読み込めない場合を含む）も、トップ・作成・確認画面は使えます。ページの再読み込みを案内します（入力内容は一時保存しません）。

## Phase 4-B の主な動作（実装済み。GitHub Pages には 2026-12-11 時点で未公開）

| 操作 | 結果 |
|---|---|
| 共有URLを開く | 閲覧画面に、出欠の回答フォーム・回答一覧・回答の公開範囲の説明を表示する。開いただけでは匿名アカウントを作らない |
| 閲覧「回答する」 | 入力を検証し、匿名認証（Google ログイン不要）を行ってから、回答を保存する。回答：参加する／参加しない／未定（必須）、お名前（必須・20文字以内）、コメント（任意・100文字以内） |
| 閲覧「回答を変更する」 | 同じブラウザに匿名の識別番号が残っているときに表示。自分の回答を上書きする（件数は増えない） |
| 閲覧「一覧を更新」 | 回答一覧を読み込み直す。回答の種類ごとの人数と、名前・回答・コメントを表示する（自分の回答には「あなた」） |

- 回答は削除できません（本人も不可）。別の端末・ブラウザでは、以前の回答を変更できません。
- 既知の現象 E-1：Emulator 環境では、同じブラウザで複数のタブを開いていると、保存が30秒のタイムアウト表示になった後に遅れて反映されることがありました。本番では公開後に確認します（基本仕様書 §11-5）。

## ファイル構成

```
kyosei-san/
├── index.html            6画面（<section class="screen">）をまとめた1ページ
├── styles.css            スタイル（モバイルファースト、UI B案の水色系配色。外部フォント・外部画像なし）
├── app.js                画面制御（ES Module）。画面切替、入力検証、保存の状態管理、共有URL、閲覧
├── firebase-service.js   Firebase の初期化・Google ログイン・回答者の匿名認証・Firestore の読み書き（DOM は操作しない）
├── firestore.rules       Firestore Security Rules（正本。Phase 4-B の内容で Console に公開中）
├── firestore.phase4b-candidate.rules  Phase 4-B の検証に使った候補 Rules（firestore.rules と同じ内容）
├── assets/               画像（UI B案。外部画像は使わない）
│   ├── logo-header.svg   ヘッダーのロゴ
│   ├── logo-top.svg      トップの見出しのロゴ
│   ├── favicon.svg       ファビコン
│   ├── icon-app.svg      正方形のアプリアイコン（apple-touch-icon の元画像）
│   └── icon-180.png      apple-touch-icon（180×180、四隅まで塗った不透明 PNG）
├── README.md
├── .gitignore
├── 基本仕様書.md
├── PROJECT_STATUS.md
├── ClaudeCode_Phase1初期指示書.md
├── ClaudeCode_Phase2初期指示書.md
├── ClaudeCode_Phase3C実装指示書.md
├── Firebase設定手順書.md
└── Phase3テストチェックリスト.md
```

## 実装メモ

- HTML / CSS / Vanilla JavaScript のみ。外部への通信は Firebase（公式CDN・Authentication・Firestore）だけです。
- 画面の見た目は UI 実装B案（水色系配色・ロゴ）です。ロゴとアイコンの SVG 4種は承認済みのため変更しません。詳しくは [基本仕様書.md](基本仕様書.md) §10「UI 実装B案」を参照してください。
- 認証は2系統です。イベントの作成・編集は既定の Firebase App の Google 認証、回答は別名の Firebase App `respondent` の匿名認証（localStorage に保存）を使います。
- `app.js` は `firebase-service.js` を動的 `import()` で読み込みます。SDK の読み込みに失敗しても `app.js` の画面は動きます。
- 画面切替は `data-goto="screen-xxx"` 属性を持つボタンで行います。URL のハッシュは閲覧画面でだけ `#event=<イベントID>` を設定し、それ以外の画面では削除します（`history.replaceState`）。イベントIDは20文字の英数字のみ受け付け、それ以外は Firestore にアクセスせずにエラーを表示します。
- 表示は `textContent` で行い、`innerHTML` は使いません。Firestore から読んだデータも、項目・型・長さを検証してから表示します。
- メッセージの画面表示名称は「主催者からのお言葉」です（2026-12-12 改善01-A で決定。それまでは仮に「【名称未定】」と表示）。該当箇所には `data-label="message"` を付けています。
- メッセージの文面は、作成画面の radio ボタンの文言を `app.js` が読み取って使います。文面を変えるときは `index.html` の1か所だけを直します。

## GitHub Pages 公開時の注意

- パスはすべて相対パスのため、`https://<ユーザー名>.github.io/kyosei-san/` のようなサブパスでも動きます。
- 公開URLのドメインを Firebase Authentication の承認済みドメインに登録しておく必要があります。
- 公開（push）は PM の承認を得てから行います。
- ファビコンは `assets/favicon.svg`（SVG）、iPhone のホーム画面用アイコン（apple-touch-icon）は `assets/icon-180.png`（180×180、四隅まで水色で塗った不透明 PNG。角丸は iOS 側で付く）を `index.html` で指定しています。Web App Manifest は使いません。ホーム画面に追加したときの見え方は、公開後に iPhone の実機で確認します。
