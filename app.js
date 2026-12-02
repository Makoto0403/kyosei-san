/*
 * 強制さん — app.js（Phase 1）
 * 役割：画面切替と、安全確認3項目に連動した「発令する」ボタンの有効化のみ。
 * URLデータのエンコード／デコード、入力検証、共有処理は Phase 2 以降で実装する。
 * URLのハッシュは画面切替に使わない（将来の共有形式 #data= と衝突させないため）。
 */
(function () {
  'use strict';

  var screens = Array.prototype.slice.call(document.querySelectorAll('.screen'));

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
      document.title = heading.textContent.trim() === '強制さん'
        ? '強制さん'
        : heading.textContent.trim() + ' | 強制さん';
    }
  }

  // data-goto 属性を持つボタンで画面遷移
  document.addEventListener('click', function (event) {
    var trigger = event.target.closest('[data-goto]');
    if (!trigger || trigger.disabled) {
      return;
    }
    event.preventDefault();
    showScreen(trigger.getAttribute('data-goto'));
  });

  // 作成フォームで Enter キーを押しても送信（ページ再読み込み）しない
  var form = document.getElementById('event-form');
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
    });
  }

  // 安全確認3項目がすべてチェックされるまで「発令する」を無効にする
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

  if (issueButton && status && checks.length) {
    checks.forEach(function (c) {
      c.addEventListener('change', updateIssueButton);
    });
    updateIssueButton();
  }
})();
