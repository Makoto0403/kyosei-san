/*
 * 強制さん — firebase-service.js（Phase 3、Phase 4-B で回答機能を追加）
 * 役割：Firebase の初期化、Authentication（Google ログイン）、Firestore（イベントの作成・読み込み・更新）。
 *   - Phase 4-B：回答者用の匿名認証と、回答（events/{eventId}/responses/{uid}）の保存・一覧の読み込み。
 *     回答者用は、別名の Firebase App（'respondent'）と、それ専用の Auth・Firestore を使う。
 *     イベント管理用（既定の App の Google 認証）とは状態を共有しない。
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
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged,
  initializeAuth, browserLocalPersistence, signInAnonymously }
  from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';
import { getFirestore, collection, doc, setDoc, updateDoc, getDocFromServer, getDocsFromServer, serverTimestamp }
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

/*
 * 回答者用（Phase 4-B）：別名の App と、独立した Auth・Firestore。
 * Auth は initializeAuth で最初から LOCAL（localStorage）を指定して作る。
 * getAuth＋setPersistence の組み合わせは、複数タブの同期が壊れたため使わない（2026-12-08 の検証結果）。
 */
const respondentApp = initializeApp(firebaseConfig, 'respondent');
const respondentAuth = initializeAuth(respondentApp, { persistence: browserLocalPersistence });
const respondentDb = getFirestore(respondentApp);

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

/** makeError で作ったエラー（kind あり）はそのまま、それ以外は分類してから投げ直す。 */
function rethrowKeepKind(err) {
  if (err && typeof err.kind === 'string') {
    throw err;
  }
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

/* ============================================================
 * 回答（Phase 4-B）：回答者用の匿名認証と、回答の保存・一覧
 * ------------------------------------------------------------
 * 回答の保存は、次の手順で本人確認をしてから行う（2026-12-08 の検証で採用候補とした手順を、必要最小限にしたもの）。
 *   1. Web Locks で、同じブラウザのタブ間で1つずつ処理する（使えない場合は保存しない）
 *   2. localStorage の読み書きテスト（使えない場合は保存しない）
 *   3. 回答者用 Auth の初期化（保存済みの匿名ユーザーの復元）を待つ
 *   4. このブラウザで以前に使った UID の目印があり、現在のユーザーと違う場合は、
 *      ほかのタブからの同期を最長5秒待つ（そろわなければ保存しない）
 *   5. ユーザーがいなければ匿名でサインインする（エラーなら保存しない。エラー後にメモリに残ったユーザーは使わない）
 *   6. 目印（UID だけ）を書く
 *   7. 書き込みの直前に、回答者用 Auth の現在の UID と書き込み先の UID が一致することを確かめる
 * ブラウザの強制終了の直後など、ブラウザ側で保存内容が失われる場合は、アプリでは検出・防止できない（仕様上の制約）。
 * ============================================================ */

/** 回答値（画面の「参加する／参加しない／未定」） */
export const ANSWERS = ['attending', 'not_attending', 'undecided'];

const RESPONDENT_LOCK = 'kyosei-respondent-auth';
const RESPONDENT_MARKER_KEY = 'kyosei:respondentUid:v1';
const RESPONDENT_PROBE_KEY = 'kyosei:storageProbe';
const RESPONDENT_SYNC_WAIT_MS = 5000;

/** 匿名サインインでエラーになった後、メモリ上だけのユーザーが残った場合に true（再読み込みまで保存しない） */
let respondentBroken = false;

function storageWorks() {
  try {
    localStorage.setItem(RESPONDENT_PROBE_KEY, '1');
    const ok = localStorage.getItem(RESPONDENT_PROBE_KEY) === '1';
    localStorage.removeItem(RESPONDENT_PROBE_KEY);
    return ok;
  } catch (e) {
    return false;
  }
}

function readMarker() {
  try {
    return localStorage.getItem(RESPONDENT_MARKER_KEY);
  } catch (e) {
    return null;
  }
}

/** 回答者用 Auth の現在のユーザーが uid になるまで、最長 ms ミリ秒待つ。 */
function waitForRespondentUid(uid, ms) {
  return new Promise(function (resolve) {
    let done = false;
    let unsubscribe = null;
    const finish = function (ok) {
      if (done) {
        return;
      }
      done = true;
      clearTimeout(timer);
      if (unsubscribe) {
        unsubscribe();
      }
      resolve(ok);
    };
    const timer = setTimeout(function () {
      finish(false);
    }, ms);
    unsubscribe = onAuthStateChanged(respondentAuth, function (user) {
      if (user && user.uid === uid) {
        finish(true);
      }
    });
    if (done && unsubscribe) {
      unsubscribe();
    }
  });
}

/** 上の手順 2〜6。ロックを持った状態で呼ぶ。戻り値は回答者の UID。 */
async function ensureRespondent() {
  if (respondentBroken || !storageWorks()) {
    throw makeError('respondent-storage');
  }
  await respondentAuth.authStateReady();

  const marker = readMarker();
  let user = respondentAuth.currentUser;
  if (marker && (!user || user.uid !== marker)) {
    const synced = await waitForRespondentUid(marker, RESPONDENT_SYNC_WAIT_MS);
    if (!synced) {
      throw makeError('respondent-lost');
    }
    user = respondentAuth.currentUser;
  }

  if (!user) {
    try {
      const credential = await signInAnonymously(respondentAuth);
      user = credential.user;
    } catch (err) {
      if (respondentAuth.currentUser) {
        // 保存に失敗したユーザーがメモリにだけ残っている。再読み込みで消えるため、このページでは使わない
        respondentBroken = true;
        throw makeError('respondent-storage', err && err.code);
      }
      throw classify(err);
    }
  }
  if (!user || !user.isAnonymous) {
    throw makeError('respondent-mismatch');
  }

  if (marker !== user.uid) {
    try {
      localStorage.setItem(RESPONDENT_MARKER_KEY, user.uid);
    } catch (e) {
      throw makeError('respondent-storage');
    }
    if (readMarker() !== user.uid) {
      throw makeError('respondent-storage');
    }
  }
  return user.uid;
}

/**
 * このブラウザの回答者 UID の変化を監視する。callback(uid | null)。
 * 匿名ユーザー以外は回答者として扱わない。サインインはしない（閲覧だけの人に匿名アカウントを作らない）。
 */
export function watchRespondent(callback) {
  return onAuthStateChanged(respondentAuth, function (user) {
    callback(user && user.isAnonymous ? user.uid : null);
  });
}

/**
 * 回答一覧をサーバーから読む（URL を知っている人なら、ログインなしで読める）。
 * 戻り値：[{ uid, name, answer, comment, createdAt, updatedAt }]（形式が正しくないものは除く）
 */
export function loadResponses(eventId) {
  return getDocsFromServer(collection(respondentDb, 'events', eventId, 'responses')).then(function (snap) {
    const list = [];
    snap.forEach(function (d) {
      const data = d.data();
      if (!data || typeof data.name !== 'string' || ANSWERS.indexOf(data.answer) === -1) {
        return;
      }
      list.push({
        uid: d.id,
        name: data.name,
        answer: data.answer,
        comment: typeof data.comment === 'string' ? data.comment : '',
        createdAt: data.createdAt && typeof data.createdAt.toMillis === 'function' ? data.createdAt.toMillis() : 0,
        updatedAt: data.updatedAt && typeof data.updatedAt.toMillis === 'function' ? data.updatedAt.toMillis() : 0
      });
    });
    return list;
  }, rethrow);
}

/**
 * 自分の回答を保存する（なければ新規登録、あれば変更）。
 * input：{ name, answer, comment }（画面側で検証済みの値）
 * 戻り値：{ uid, created }
 */
export function saveResponse(eventId, input) {
  if (typeof navigator === 'undefined' || !navigator.locks || typeof navigator.locks.request !== 'function') {
    return Promise.reject(makeError('respondent-unsupported'));
  }
  return navigator.locks.request(RESPONDENT_LOCK, async function () {
    const uid = await ensureRespondent();
    const ref = doc(respondentDb, 'events', eventId, 'responses', uid);
    const snap = await getDocFromServer(ref);

    // 書き込みの直前に、回答者用 Auth の現在の UID と書き込み先が一致することを確かめる
    const user = respondentAuth.currentUser;
    if (!user || !user.isAnonymous || user.uid !== uid) {
      throw makeError('respondent-mismatch');
    }

    const data = {
      name: input.name,
      answer: input.answer,
      comment: input.comment,
      updatedAt: serverTimestamp()
    };
    if (snap.exists()) {
      await updateDoc(ref, data);
      return { uid: uid, created: false };
    }
    data.createdAt = serverTimestamp();
    await setDoc(ref, data);
    return { uid: uid, created: true };
  }).catch(rethrowKeepKind);
}
