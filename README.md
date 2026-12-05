# 強制さん

主催者が日時を決めてイベントを共有する、ジョーク版のWebアプリです。日程調整は行いません。
**欠席は自由で、欠席による不利益や参加の強制は認めません。**

今後、参加／欠席の2択回答（Phase 4）や、主催者向けの回答確認（Phase 5）を追加する予定です。詳しくは [基本仕様書.md](基本仕様書.md)（v0.7）を参照してください。

> **Phase 3（Firebase導入・イベント保存・共有）** は正式完了しました（PM承認 2026-12-05。Phase 3-C も正式完了（PM承認 2026-12-05）、G5 は完了（PM判定 2026-12-05））。G4 PCテストは条件付き合格（PM 判定 2026-12-04）、G4-i（iPhone Safari での確認）は 2026-12-05 に実施済み、G4 全体は PM 判定で条件付き合格（2026-12-05）です。Phase 4 は開始していません。
> 発令時に Google アカウントでログインし、イベントを Cloud Firestore に保存して、共有URL（`#event=<イベントID>`）を発行します。
> 共有URLを開くとイベントを閲覧できます。発令者本人は、ログイン中に同じURLのまま編集できます。
> 出欠回答・主催者向け管理画面は、まだ実装していません。

## 確認方法

ビルドや依存パッケージのインストールは不要です。

Phase 3 から JavaScript を ES Modules で読み込むため、**`index.html` をファイルとして直接開く方法（`file://`）では動きません。** 必ずローカルサーバーで開いてください。

```bash
python3 -m http.server 8000
```

ブラウザで <http://localhost:8000/> を開きます（`localhost` は Firebase Authentication の承認済みドメインに既定で含まれます）。終了するときはターミナルで `Ctrl + C` を押します。

スマートフォン幅の確認は、ブラウザの開発者ツール（Chrome なら `F12` → デバイスツールバー）で幅 320px / 375px / 768px / PC幅 を切り替えて行います。

テスト項目は [Phase3テストチェックリスト.md](Phase3テストチェックリスト.md) を参照してください。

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

- **リポジトリ直下の `firestore.rules` が正本です。** Firebase Console の Rules は、常にこのファイルと同じ内容にします。
- Rules を変えるときは、`firestore.rules` を直して PM の承認を得てから Console に反映します（手順は [Firebase設定手順書.md](Firebase設定手順書.md) 第2部）。
- 内容：イベントの個別読み込み（get）は公開、一覧（list）と削除は禁止。作成はログイン済みの本人UIDでのみ、更新は所有者のみ。項目・型・長さを検証します。

## Phase 3 の主な動作

| 操作 | 結果 |
|---|---|
| トップ「イベントを作成する」 | 作成画面へ。フォームは空に戻る（新規作成） |
| 作成「次へ（内容を確認）」 | 入力内容を検証する。問題がなければ確認画面へ（ログイン不要） |
| 確認画面のチェック | 確認画面に来るたびに未チェックに戻る。3項目すべてチェックするまで「発令する」は押せない |
| 確認「発令する」（未ログイン） | ログイン画面へ。ログインに成功すると確認画面に戻る（安全確認はやり直し。自動では発令しない） |
| 確認「発令する」（ログイン中） | イベントを保存し、完了画面に共有URLを表示する |
| 完了「URLをコピー」「共有する」 | 共有URLをコピー／端末の共有機能で共有する（共有は対応ブラウザのみ表示） |
| 共有URLを開く | イベント閲覧画面に、保存されたイベントを表示する |
| 閲覧「このイベントを編集する」 | 発令者本人がログイン中のときだけ表示。保存すると同じURLのまま内容が更新される |
| ヘッダー「ログアウト」 | ログイン中だけ表示（ヘッダーにログインボタンはない） |

- 保存・読み込みが30秒以内に終わらないときは「結果不明」として扱い、サーバー上の状態を確認してから再試行します。同じイベントを二重に作らないため、新規作成では最初に確保したイベントIDを使い続けます。
- Firebase SDK を読み込めない場合（30秒待っても読み込めない場合を含む）も、トップ・作成・確認画面は使えます。ページの再読み込みを案内します（入力内容は一時保存しません）。

## ファイル構成

```
kyosei-san/
├── index.html            6画面（<section class="screen">）をまとめた1ページ
├── styles.css            スタイル（モバイルファースト、外部フォント・画像なし）
├── app.js                画面制御（ES Module）。画面切替、入力検証、保存の状態管理、共有URL、閲覧
├── firebase-service.js   Firebase の初期化・Google ログイン・Firestore の読み書き（DOM は操作しない）
├── firestore.rules       Firestore Security Rules（正本）
├── assets/               画像などの置き場（現在は空。.gitkeep のみ）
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
- `app.js` は `firebase-service.js` を動的 `import()` で読み込みます。SDK の読み込みに失敗しても `app.js` の画面は動きます。
- 画面切替は `data-goto="screen-xxx"` 属性を持つボタンで行います。URL のハッシュは閲覧画面でだけ `#event=<イベントID>` を設定し、それ以外の画面では削除します（`history.replaceState`）。イベントIDは20文字の英数字のみ受け付け、それ以外は Firestore にアクセスせずにエラーを表示します。
- 表示は `textContent` で行い、`innerHTML` は使いません。Firestore から読んだデータも、項目・型・長さを検証してから表示します。
- メッセージの画面表示名称は**未決定**です。仮に「【名称未定】」と表示しています。該当箇所には `data-label="message"` を付けています。
- メッセージの文面は、作成画面の radio ボタンの文言を `app.js` が読み取って使います。文面を変えるときは `index.html` の1か所だけを直します。

## GitHub Pages 公開時の注意

- パスはすべて相対パスのため、`https://<ユーザー名>.github.io/kyosei-san/` のようなサブパスでも動きます。
- 公開URLのドメインを Firebase Authentication の承認済みドメインに登録しておく必要があります。
- 公開（push）は PM の承認を得てから行います。
- ファビコンは未設定のため、ブラウザのコンソールに favicon の 404 が出ることがありますが、動作に影響はありません。
