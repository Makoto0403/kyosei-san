/*
 * 強制さん — app.js（Phase 2）
 * 役割：
 *   - 画面切替（data-goto / showScreen）
 *   - 安全確認3項目に連動した「発令する」ボタンの制御
 *   - イベント作成フォームの入力取得・検証・エラー表示
 *   - イベントデータのメモリ保持と、確認・完了・閲覧画面への反映
 *   - 新規作成時のフォーム初期化／編集時のフォーム復元
 *
 * Phase 2 では、Firebase・出欠回答・URL生成／共有・永続保存は実装しない。外部通信もしない。
 * URLのハッシュは画面切替に使わない（将来の共有URL形式と衝突させないため）。
 * 画面に表示する文字列はすべて textContent で入れる（innerHTML は使わない）。
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------
   * イベントデータ（Phase 2 暫定モデル）
   * このデータ構造はPhase 2の画面間の受け渡しに限定した暫定モデルである。
   * Firestoreの保存形式、イベントID、共有URLの形式を確定するものではない。
   * Phase 3でバックエンドのデータ設計に合わせて必要な変更を行う（id、v 等の追加を想定）。
   *
   * { title, date: "YYYY-MM-DD", time: "HH:mm", place, organizer, target, messageId }
   *   - 文字列と数値のみ（JSONにそのまま変換できる形）
   *   - 任意項目（place / organizer / target）の未入力は "" に統一
   *   - messageId は 1〜6 の整数（欠席者向けメッセージの定型文ID。出欠回答とは別物）
   * ------------------------------------------------------------ */
  var currentEvent = null;

  /** 入力項目の定義（基本仕様書 §6） */
  var TEXT_FIELDS = [
    { key: 'title', label: 'イベント名', required: true, max: 50 },
    { key: 'place', label: '場所', required: false, max: 100 },
    { key: 'organizer', label: '主催者名／ニックネーム', required: false, max: 30 },
    { key: 'target', label: '対象者', required: false, max: 50 }
  ];
  var FIELD_ORDER = ['title', 'date', 'time', 'place', 'organizer', 'target', 'messageId'];
  var WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

  var screens = Array.prototype.slice.call(document.querySelectorAll('.screen'));
  var form = document.getElementById('event-form');
  var errorSummary = document.getElementById('form-error-summary');
  var messageRadios = Array.prototype.slice.call(form.querySelectorAll('input[name="messageId"]'));

  /** messageId → 定型文の対応表。作成画面の radio を唯一の元データとして生成する。 */
  var MESSAGES = {};
  messageRadios.forEach(function (radio) {
    var label = radio.closest('label');
    MESSAGES[radio.value] = label ? label.textContent.trim() : '';
  });

  /* ============================================================
   * 画面切替
   * ============================================================ */

  /**
   * 指定IDの画面だけを表示し、見出しへフォーカスを移す。
   * @param {string} id 表示する section の id
   */
  function showScreen(id) {
    var target = document.getElementById(id);
    if (!target || !target.classList.contains('screen')) {
      return;
    }

    screens.forEach(function (screen) {
      screen.hidden = screen !== target;
    });

    window.scrollTo(0, 0);

    // 画面が切り替わったことを、キーボード・読み上げ利用者にも伝える
    var heading = target.querySelector('h1');
    if (heading) {
      heading.focus({ preventScroll: true });
      var text = heading.textContent.trim();
      document.title = text === '強制さん' || text === '' ? '強制さん' : text + ' | 強制さん';
    }
  }

  /* ============================================================
   * 入力の取得・検証
   * ============================================================ */

  function getInput(key) {
    return form.elements.namedItem(key);
  }

  /** フォームから値を読み取る（文字列は前後の空白を除去）。 */
  function readForm() {
    var values = {};
    TEXT_FIELDS.forEach(function (f) {
      values[f.key] = String(getInput(f.key).value || '').trim();
    });
    values.date = String(getInput('date').value || '').trim();
    values.time = normalizeTime(String(getInput('time').value || '').trim());
    var checked = messageRadios.filter(function (r) { return r.checked; })[0];
    values.messageId = checked ? checked.value : '';
    return values;
  }

  /** "HH:mm" / "HH:mm:ss" を "HH:mm" にそろえる。形式外はそのまま返す（検証でエラーにする）。 */
  function normalizeTime(value) {
    var m = /^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d(\.\d+)?)?$/.exec(value);
    return m ? m[1] + ':' + m[2] : value;
  }

  /** "YYYY-MM-DD" が実在する日付か（ローカル日付として判定）。 */
  function isValidDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) {
      return false;
    }
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var dt = new Date(y, mo - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
  }

  function isValidTime(value) {
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }

  function isValidMessageId(value) {
    return /^[1-9]\d*$/.test(String(value)) && Object.prototype.hasOwnProperty.call(MESSAGES, String(value));
  }

  /**
   * 1項目を検証し、エラー文（問題なければ ""）を返す。
   * 文字数は HTML の maxlength と同じ数え方（String.length）にそろえる。
   */
  function validateField(key, values) {
    var value = values[key];

    if (key === 'date') {
      if (getInput('date').validity && getInput('date').validity.badInput) {
        return '開催日を正しく選択してください。';
      }
      if (value === '') {
        return '開催日を選択してください。';
      }
      return isValidDate(value) ? '' : '開催日を正しく選択してください。';
    }

    if (key === 'time') {
      if (getInput('time').validity && getInput('time').validity.badInput) {
        return '開催時刻を正しく選択してください。';
      }
      if (value === '') {
        return '開催時刻を選択してください。';
      }
      return isValidTime(value) ? '' : '開催時刻を正しく選択してください。';
    }

    if (key === 'messageId') {
      return isValidMessageId(value) ? '' : 'メッセージを選択肢から1つ選んでください。';
    }

    var def = TEXT_FIELDS.filter(function (f) { return f.key === key; })[0];
    if (!def) {
      return '';
    }
    if (def.required && value === '') {
      return def.label + 'を入力してください。';
    }
    if (value.length > def.max) {
      return def.label + 'は' + def.max + '文字以内で入力してください（現在' + value.length + '文字）。';
    }
    return '';
  }

  /** 全項目を検証し、[{ key, message }] を表示順で返す。 */
  function validate(values) {
    var errors = [];
    FIELD_ORDER.forEach(function (key) {
      var message = validateField(key, values);
      if (message) {
        errors.push({ key: key, message: message });
      }
    });
    return errors;
  }

  /* ============================================================
   * エラー表示
   * ============================================================ */

  /** エラー表示の対象となる入力要素（messageId は radio 全部）。 */
  function controlsFor(key) {
    return key === 'messageId' ? messageRadios : [getInput(key)];
  }

  /** 各入力欄の元の aria-describedby を覚えておく（エラー解除時に戻すため）。 */
  FIELD_ORDER.forEach(function (key) {
    controlsFor(key).forEach(function (el) {
      el.setAttribute('data-describedby', el.getAttribute('aria-describedby') || '');
    });
  });

  function setFieldError(key, message) {
    var errorEl = document.getElementById('f-' + key + '-error');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.hidden = !message;
    }
    controlsFor(key).forEach(function (el) {
      var base = el.getAttribute('data-describedby');
      if (message) {
        el.setAttribute('aria-invalid', 'true');
        el.setAttribute('aria-describedby', (base ? base + ' ' : '') + 'f-' + key + '-error');
      } else {
        el.removeAttribute('aria-invalid');
        if (base) {
          el.setAttribute('aria-describedby', base);
        } else {
          el.removeAttribute('aria-describedby');
        }
      }
    });
  }

  function renderErrorSummary(errors) {
    while (errorSummary.firstChild) {
      errorSummary.removeChild(errorSummary.firstChild);
    }
    if (!errors.length) {
      errorSummary.hidden = true;
      return;
    }
    var title = document.createElement('p');
    title.className = 'error-summary-title';
    title.textContent = '入力内容を確認してください（' + errors.length + '件）。';
    var list = document.createElement('ul');
    errors.forEach(function (e) {
      var li = document.createElement('li');
      li.textContent = e.message;
      list.appendChild(li);
    });
    errorSummary.appendChild(title);
    errorSummary.appendChild(list);
    errorSummary.hidden = false;
  }

  function showErrors(errors) {
    FIELD_ORDER.forEach(function (key) {
      var hit = errors.filter(function (e) { return e.key === key; })[0];
      setFieldError(key, hit ? hit.message : '');
    });
    renderErrorSummary(errors);
  }

  function clearErrors() {
    showErrors([]);
  }

  /** 最初のエラー項目へフォーカスを移す。 */
  function focusFirstError(errors) {
    if (!errors.length) {
      return;
    }
    var key = errors[0].key;
    var target;
    if (key === 'messageId') {
      target = messageRadios.filter(function (r) { return r.checked; })[0] || messageRadios[0];
    } else {
      target = getInput(key);
    }
    if (target) {
      target.focus();
    }
  }

  // 「次へ」を一度押した後は、入力のたびに該当項目を検証し直してエラー表示を更新する
  var hasTriedSubmit = false;

  function onFieldEdited(event) {
    if (!hasTriedSubmit || !event.target || !event.target.name) {
      return;
    }
    var key = event.target.name;
    if (FIELD_ORDER.indexOf(key) === -1) {
      return;
    }
    var values = readForm();
    setFieldError(key, validateField(key, values));
    // 概要は、まだエラーが残っている項目だけで作り直す
    var remaining = validate(values).filter(function (e) {
      var el = document.getElementById('f-' + e.key + '-error');
      return el && !el.hidden;
    });
    renderErrorSummary(remaining);
  }

  form.addEventListener('input', onFieldEdited);
  form.addEventListener('change', onFieldEdited);

  // Enter キーでフォームが送信（ページ再読み込み）されないようにする
  form.addEventListener('submit', function (event) {
    event.preventDefault();
  });

  /* ============================================================
   * イベントデータの生成・表示
   * ============================================================ */

  /** 検証済みの値からイベントデータを作る（データを作るのはこの関数だけ）。 */
  function buildEventFromForm(values) {
    return {
      title: values.title,
      date: values.date,
      time: values.time,
      place: values.place,
      organizer: values.organizer,
      target: values.target,
      messageId: Number(values.messageId)
    };
  }

  /** "2026-12-20" → "2026年12月20日（日）"（UTCではなくローカル日付として扱う） */
  function formatDate(value) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (!m) {
      return value;
    }
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var dt = new Date(y, mo - 1, d);
    return y + '年' + mo + '月' + d + '日（' + WEEKDAYS[dt.getDay()] + '）';
  }

  /** 確認・完了・閲覧画面の data-field / data-row にイベントデータを反映する。 */
  function renderEvent(ev) {
    var display = {
      title: ev.title,
      date: formatDate(ev.date),
      time: ev.time,
      datetime: formatDate(ev.date) + ' ' + ev.time,
      place: ev.place,
      organizer: ev.organizer,
      target: ev.target,
      message: MESSAGES[String(ev.messageId)] || ''
    };

    Array.prototype.forEach.call(document.querySelectorAll('[data-field]'), function (el) {
      var key = el.getAttribute('data-field');
      el.textContent = Object.prototype.hasOwnProperty.call(display, key) ? display[key] : '';
    });

    // 任意項目が未入力（空文字）の行は表示しない
    Array.prototype.forEach.call(document.querySelectorAll('[data-row]'), function (row) {
      var key = row.getAttribute('data-row');
      row.hidden = !ev[key];
    });
  }

  /** イベントデータをフォームに戻す（編集時）。 */
  function fillForm(ev) {
    form.reset();
    TEXT_FIELDS.forEach(function (f) {
      getInput(f.key).value = ev[f.key] || '';
    });
    getInput('date').value = ev.date || '';
    getInput('time').value = ev.time || '';
    messageRadios.forEach(function (r) {
      r.checked = r.value === String(ev.messageId);
    });
    hasTriedSubmit = false;
    clearErrors();
  }

  /* ============================================================
   * 安全確認3項目
   * ============================================================ */
  var checks = Array.prototype.slice.call(document.querySelectorAll('.safety-check'));
  var issueButton = document.getElementById('btn-issue');
  var status = document.getElementById('safety-status');

  function updateIssueButton() {
    var remaining = checks.filter(function (c) { return !c.checked; }).length;
    var ready = remaining === 0;

    issueButton.disabled = !ready;
    status.textContent = ready
      ? '3項目すべて確認済みです。発令できます。'
      : 'あと' + remaining + '項目の確認が必要です。';
    status.classList.toggle('is-ready', ready);
  }

  /** 確認画面へ移るたびに、安全確認をすべて未チェックに戻す。 */
  function resetSafetyChecks() {
    checks.forEach(function (c) {
      c.checked = false;
    });
    updateIssueButton();
  }

  checks.forEach(function (c) {
    c.addEventListener('change', updateIssueButton);
  });
  updateIssueButton();

  /* ============================================================
   * 画面遷移の操作
   * ============================================================ */

  /** トップ「イベントを作成する」：新規作成としてフォームを初期化する。 */
  function startNewEvent() {
    currentEvent = null;
    form.reset(); // HTMLの初期値（メッセージID 1 が選択）に戻る
    hasTriedSubmit = false;
    clearErrors();
    showScreen('screen-create');
  }

  /** 閲覧「このイベントを編集する」：保持中のイベントデータをフォームに復元する。 */
  function startEdit() {
    if (!currentEvent) {
      startNewEvent();
      return;
    }
    fillForm(currentEvent);
    showScreen('screen-create');
  }

  /** 作成「次へ（内容を確認）」：検証 → 保持 → 反映 → 安全確認リセット → 確認画面。 */
  function goToConfirm() {
    var values = readForm();
    var errors = validate(values);
    hasTriedSubmit = true;

    if (errors.length) {
      showErrors(errors);
      focusFirstError(errors);
      return;
    }

    clearErrors();
    currentEvent = buildEventFromForm(values);
    renderEvent(currentEvent);
    resetSafetyChecks();
    showScreen('screen-confirm');
  }

  document.getElementById('btn-to-confirm').addEventListener('click', goToConfirm);
  document.getElementById('btn-edit').addEventListener('click', startEdit);

  document.addEventListener('click', function (event) {
    var actionEl = event.target.closest('[data-action]');
    if (actionEl && actionEl.getAttribute('data-action') === 'new-event') {
      event.preventDefault();
      startNewEvent();
      return;
    }

    // data-goto 属性を持つボタンで画面遷移
    var trigger = event.target.closest('[data-goto]');
    if (!trigger || trigger.disabled) {
      return;
    }
    event.preventDefault();
    showScreen(trigger.getAttribute('data-goto'));
  });
})();
