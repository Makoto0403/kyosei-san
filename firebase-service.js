/*
 * 強制さん — firebase-service.js（Phase 3）
 * 役割：Firebase の初期化、Authentication（Google ログイン）、Firestore（イベントの作成・読み込み・更新）。
 *   - DOM（画面）は操作しない。画面に出す日本語の文言は app.js が決める（ここではエラーの分類だけを返す）。
 *   - Firebase 公式 CDN（gstatic）からの SDK の読み込みは、このファイルの中だけで行う。
 *     app.js はこのファイルを動的 import() で読み込む（SDK を読み込めなくても app.js の画面は動く。Q7）。
 *
 * Firebase JavaScript SDK 13.4.0（PM 承認 2026-12-03）。
 * 下の3つの import の URL は、必ず同じバージョンにそろえる。
 * バージョンを変えるときは、PM の承認を得て、3つの URL と EXPECTED_SDK_VERSION を同時に変える。
 */
import { initializeApp, SDK_VERSION }
  from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged }
  from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, setDoc, updateDoc, getDocFromServer, serverTimestamp }
  from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js';

export const EXPECTED_SDK_VERSION = '13.4.0';
export const sdkVersion = SDK_VERSION;

if (SDK_VERSION !== EXPECTED_SDK_VERSION) {
  console.warn('[強制さん] Firebase SDK のバージョンが想定と違います（想定 ' + EXPECTED_SDK_VERSION + '、実際 ' + SDK_VERSION + '）。');
}

/*
 * Web アプリ用の Firebase 設定値。
 * これはブラウザに配信される公開前提の値で、秘密鍵ではない（GitHub に含めてよい。基本仕様書 §13）。
 * データの安全性は Firestore Security Rules（firestore.rules）と、Authentication の承認済みドメインで確保する。
 * 秘密鍵・サービスアカウント情報は、このアプリでは扱わない。
 */
const firebaseConfig = {
  apiKey: "AIzaSyAuKQNRMp_IHVhbwIJYtuGRA2X4ayVW18s",
  authDomain: "kyosei-san.firebaseapp.com",
  projectId: "kyosei-san",
  storageBucket: "kyosei-san.firebasestorage.app",
  messagingSenderId: "747747172773",
  appId: "1:747747172773:web:a7930875a1c1950d28484c"
};

// 初期化は1回だけ。オフライン永続化（IndexedDB キャッシュ）は有効にしない（既定のまま）。
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

/** イベントの内容7項目。これ以外の値は送らない。 */
const CONTENT_KEYS = ['title', 'date', 'time', 'place', 'organizer', 'target', 'messageId'];

function pickContent(content) {
  const out = {};
  CONTENT_KEYS.forEach(function (key) {
    out[key] = content[key];
  });
  return out;
}

/** 画面側には uid と表示名だけを渡す（メールアドレス・写真は渡さない。Q1）。 */
function toUser(user) {
  return user ? { uid: user.uid, displayName: user.displayName || '' } : null;
}

/* ------------------------------------------------------------
 * エラーの分類
 * kind: popup-blocked / cancelled / unauthorized-domain / network / permission /
 *       resource-exhausted / invalid-argument / not-signed-in / owner-mismatch / other
 * ------------------------------------------------------------ */
const KIND_BY_CODE = {
  'auth/popup-blocked': 'popup-blocked',
  'auth/popup-closed-by-user': 'cancelled',
  'auth/cancelled-popup-request': 'cancelled',
  'auth/user-cancelled': 'cancelled',
  'auth/unauthorized-domain': 'unauthorized-domain',
  'auth/network-request-failed': 'network',
  'unavailable': 'network',
  'deadline-exceeded': 'network',
  'permission-denied': 'permission',
  'resource-exhausted': 'resource-exhausted',
  'invalid-argument': 'invalid-argument',
  'unauthenticated': 'not-signed-in'
};

function makeError(kind, code) {
  const error = new Error(kind);
  error.kind = kind;
  error.code = code || kind;
  return error;
}

function classify(err) {
  const code = err && typeof err.code === 'string' ? err.code : '';
  return makeError(KIND_BY_CODE[code] || 'other', code || 'unknown');
}

function rethrow(err) {
  throw classify(err);
}

/**
 * 書き込みの前に、固定した ownerUid と現在のログインユーザーが一致するかを確かめる。
 * 一致しない場合は通信せずに失敗させる（所有者の変更・別アカウントでの再開を認めない）。
 */
function ownerError(ownerUid) {
  const user = auth.currentUser;
  if (!user) {
    return makeError('not-signed-in');
  }
  if (typeof ownerUid !== 'string' || ownerUid === '' || user.uid !== ownerUid) {
    return makeError('owner-mismatch');
  }
  return null;
}

/* ============================================================
 * Authentication
 * ============================================================ */

/** ログイン状態の監視。callback({ uid, displayName } | null)。戻り値は登録解除関数。 */
export function watchAuthState(callback) {
  return onAuthStateChanged(auth, function (user) {
    callback(toUser(user));
  });
}

/**
 * Google ログイン（Popup 方式のみ）。
 * ポップアップがブロックされないよう、クリック処理の中から同期的に呼ばれる前提。この中でも前に await を置かない。
 */
export function signInWithGoogle() {
  const provider = new GoogleAuthProvider();
  return signInWithPopup(auth, provider).then(function (result) {
    return toUser(result.user);
  }, rethrow);
}

export function signOutUser() {
  return signOut(auth).catch(rethrow);
}

export function getCurrentUser() {
  return toUser(auth.currentUser);
}

/* ============================================================
 * Firestore
 * ============================================================ */

/** 新しいイベント ID を通信せずに確保する（Q4）。 */
export function reserveEventId() {
  return doc(collection(db, 'events')).id;
}

/** 確保した ID でイベントを新規作成する。ownerUid は最初の保存時に固定した UID。 */
export function createEvent(eventId, content, ownerUid) {
  const invalid = ownerError(ownerUid);
  if (invalid) {
    return Promise.reject(invalid);
  }
  const data = pickContent(content);
  data.ownerUid = ownerUid;
  data.createdAt = serverTimestamp();
  data.updatedAt = serverTimestamp();
  data.v = 1;
  return setDoc(doc(db, 'events', eventId), data).catch(rethrow);
}

/** 内容7項目と updatedAt だけを更新する（ownerUid・createdAt・v は送らない）。 */
export function updateEvent(eventId, content, ownerUid) {
  const invalid = ownerError(ownerUid);
  if (invalid) {
    return Promise.reject(invalid);
  }
  const data = pickContent(content);
  data.updatedAt = serverTimestamp();
  return updateDoc(doc(db, 'events', eventId), data).catch(rethrow);
}

/**
 * イベントをサーバーから直接読む（SDK のメモリ上の未確定データは使わない）。
 * 戻り値：{ exists: false } または { exists: true, data }
 */
export function loadEvent(eventId) {
  return getDocFromServer(doc(db, 'events', eventId)).then(function (snap) {
    return snap.exists() ? { exists: true, data: snap.data() } : { exists: false };
  }, rethrow);
}

/**
 * 保存状態の確認（Q4）。読み込みだけで、書き込みはしない。
 * 戻り値：{ status: 'saved', data }（存在し、ownerUid が一致）／{ status: 'not-saved' }／{ status: 'not-mine' }
 */
export function checkEventSaved(eventId, ownerUid) {
  return loadEvent(eventId).then(function (result) {
    if (!result.exists) {
      return { status: 'not-saved' };
    }
    if (result.data && result.data.ownerUid === ownerUid) {
      return { status: 'saved', data: result.data };
    }
    return { status: 'not-mine' };
  });
}
