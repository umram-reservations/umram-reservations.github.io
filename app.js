/*
 * UMRAM room reservations: the review page (assistants) and the cancel page (requesters).
 *
 * The pages only show what the reservation system returns and send button presses back
 * to it. The system is a Google Apps Script web app; these pages call it without Google
 * cookies, so they work even when the browser is signed in to several Google accounts.
 *
 * The reference, token and code are read from the part of the address after "#",
 * which the browser never sends to this website. Opening a page changes nothing;
 * only pressing a button does, and the system checks the token or code every time.
 */
(function () {
  'use strict';

  var API = 'https://script.google.com/macros/s/AKfycbwGXktVgxmtIDqHEjjqi04kNCsk3Ul0lNk8hOzWTFUE2WeqKspkOHqReehjutC24mhaeQ/exec';

  var app = document.getElementById('app');
  var page = document.body.getAttribute('data-page');

  // ---------- Talking to the reservation system ----------

  function hashParams() {
    var out = {};
    location.hash.replace(/^#/, '').split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = i < 0 ? kv : kv.slice(0, i);
      var v = i < 0 ? '' : kv.slice(i + 1);
      try { out[decodeURIComponent(k)] = decodeURIComponent(v); } catch (e) { /* skip a malformed part */ }
    });
    return out;
  }

  // text/plain keeps this a "simple" request (no CORS preflight); the body is JSON.
  function call(payload) {
    return fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow'
    }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (text) {
      try { return JSON.parse(text); } catch (e) { throw new Error('unexpected reply'); }
    });
  }

  // ---------- Small DOM helpers (text only, never HTML) ----------

  function el(tag, attrs) {
    var node = document.createElement(tag);
    attrs = attrs || {};
    Object.keys(attrs).forEach(function (k) {
      if (k === 'text') node.textContent = attrs[k];
      else if (k === 'cls') node.className = attrs[k];
      else node.setAttribute(k, attrs[k]);
    });
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c === null || c === undefined || c === false) continue;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    }
    return node;
  }
  function table(rows) {
    var t = el('table');
    (rows || []).forEach(function (r) {
      t.appendChild(el('tr', {}, el('td', { cls: 'k', text: String(r[0]) }), el('td', { text: r[1] ? String(r[1]) : '–' })));
    });
    return t;
  }
  function note(text, tone) { return el('div', { cls: 'note ' + tone, text: text }); }
  function show(node) { app.textContent = ''; app.appendChild(node); }

  function showLoading() {
    show(el('div', { cls: 'card' }, el('p', { cls: 'small', text: 'Loading… / Yükleniyor…' })));
  }

  function showUnreachable(err) {
    var retry = el('button', { cls: 'secondary', type: 'button' }, 'Try again / Tekrar dene');
    retry.addEventListener('click', start);
    show(el('div', { cls: 'card' },
      el('h1', { text: 'Could not reach the reservation system' }),
      el('p', { cls: 'sub', text: 'Rezervasyon sistemine ulaşılamadı' }),
      note('Check your internet connection and try again in a minute. / İnternet bağlantınızı kontrol edip bir dakika sonra tekrar deneyin.', 'bad'),
      el('p', { cls: 'small', text: 'Details: ' + ((err && err.message) || err) }),
      retry));
  }

  function showMessage(view) {
    document.title = view.title || 'UMRAM room reservations';
    show(el('div', { cls: 'card' }, el('h1', { text: view.title || '' }), el('p', { text: view.message || '' })));
  }

  // Runs an action; on success the buttons stay disabled and the answer is shown.
  function runAction(payload, buttons, resultBox) {
    buttons.forEach(function (b) { b.disabled = true; });
    resultBox.textContent = '';
    resultBox.appendChild(note('Working… / İşleniyor…', 'info'));
    call(payload).then(function (r) {
      resultBox.textContent = '';
      resultBox.appendChild(note(r.message || (r.ok ? 'Done.' : 'Something went wrong.'), r.ok ? 'ok' : 'bad'));
      if (!r.ok) buttons.forEach(function (b) { b.disabled = false; });
    }, function (err) {
      resultBox.textContent = '';
      resultBox.appendChild(note('Could not reach the reservation system: ' + ((err && err.message) || err) +
        '. Nothing was changed; try again. / Sisteme ulaşılamadı, hiçbir şey değişmedi; tekrar deneyin.', 'bad'));
      buttons.forEach(function (b) { b.disabled = false; });
    });
  }

  // ---------- The cancel page (requesters, bilingual) ----------

  function renderCancel(view) {
    document.title = 'Cancel reservation / Rezervasyonu iptal et';
    var result = el('div');
    var btn = el('button', { cls: 'danger', type: 'button' }, 'Yes, cancel it / Evet, iptal et');
    btn.addEventListener('click', function () { runAction({ action: 'cancel', code: view.code }, [btn], result); });
    show(el('div', { cls: 'card' },
      el('h1', { text: 'Cancel this reservation?' }),
      el('p', { cls: 'sub', text: 'Bu rezervasyonu iptal etmek istiyor musunuz?' }),
      table(view.rows),
      btn, result,
      el('p', { cls: 'small', text: 'Cancelling frees the room for others and cannot be undone. / İptal, salonu başkalarına açar ve geri alınamaz.' })));
  }

  // ---------- The review page (assistants) ----------

  function renderReview(view) {
    document.title = 'Review ' + view.ref + ' · UMRAM rooms';
    var card = el('div', { cls: 'card' },
      el('h1', { text: 'Request ' + view.ref }),
      el('p', {}, el('span', { cls: 'pill ' + String(view.status || '').replace(/[^A-Z]/g, ''), text: view.status || '' })));
    if (view.attention) card.appendChild(note('Needs attention: ' + view.attention, 'warn'));
    (view.warnings || []).forEach(function (w) { card.appendChild(note(String(w), 'warn')); });
    if (view.slot) card.appendChild(note(view.slot.text, view.slot.ok ? 'ok' : 'bad'));
    if (view.ended) card.appendChild(note('This booking has already ended.', 'info'));
    if (view.note) card.appendChild(note('Note: ' + view.note, 'info'));
    card.appendChild(table(view.rows));

    var result = el('div');
    var buttons = [];
    var reason = el('textarea', { placeholder: 'Reason, sent to the requester (optional)', maxlength: '1000' });
    var a = view.actions || [];
    var base = { ref: view.ref, token: view.token };
    function button(label, cls, action, withReason, ask) {
      var b = el('button', { cls: cls, type: 'button' }, label);
      b.addEventListener('click', function () {
        if (ask && !window.confirm(ask)) return;
        var payload = { action: action, ref: base.ref, token: base.token };
        if (withReason) payload.reason = reason.value;
        runAction(payload, buttons, result);
      });
      buttons.push(b);
    }
    if (a.indexOf('approve') !== -1) button('Approve', 'good', 'approve', false);
    if (a.indexOf('decline') !== -1) button('Decline', 'danger', 'decline', true);
    if (a.indexOf('staffCancel') !== -1) {
      button('Cancel this reservation', 'secondary', 'staffCancel', true, 'Cancel ' + view.ref + '? The requester will be emailed.');
    }
    if (buttons.length) {
      if (a.indexOf('decline') !== -1 || a.indexOf('staffCancel') !== -1) card.appendChild(reason);
      buttons.forEach(function (b) { card.appendChild(b); });
    } else {
      card.appendChild(note('No action is available for a ' + String(view.status || '').toLowerCase() + ' reservation.', 'info'));
    }
    card.appendChild(result);
    card.appendChild(el('p', { cls: 'small', text: 'To change the date, time or room, edit the event in Google Calendar; the requester is emailed automatically within 10 minutes.' }));
    show(card);
  }

  // ---------- Start ----------

  function start() {
    var p = hashParams();
    var request;
    if (page === 'review') request = { view: 'review', ref: p.r || '', token: p.t || '' };
    else if (page === 'cancel') request = { view: 'cancel', code: p.code || '' };
    else return;
    showLoading();
    call(request).then(function (view) {
      if (view && view.kind === 'review') renderReview(view);
      else if (view && view.kind === 'cancel') renderCancel(view);
      else if (view && view.kind === 'message') showMessage(view);
      else showMessage({ title: 'Something went wrong / Bir hata oluştu', message: (view && view.message) || 'Unexpected reply.' });
    }, showUnreachable);
  }

  start();
})();
