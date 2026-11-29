(function () {
  'use strict';
  var app = document.getElementById('app');
  if (typeof supabase === 'undefined') {
    app.innerHTML = '<main class="screen"><h2>Diciembre en familia</h2><p>No se pudo cargar la app. Revisa tu conexión y recarga.</p></main>';
    return;
  }

  var CFG = {
    url: 'https://nebmjtyhpklcuzifmvvv.supabase.co',
    key: 'sb_publishable_yrRUVC6T_ejIhyERSD1Zxw_HYTyiEIG',
    email: 'familia@diciembre.local'
  };
  var PIN_PREFIX = 'dic';
  var MIN = '2026-12-06', MAX = '2026-12-30';
  var PEOPLE = [
    ['Mateo', 'es', '#2F6FB3'], ['Sthephanie', 'es', '#B23A6B'], ['Maria Paz', 'es', '#7B4FB6'], ['Ludo', 'es', '#C2611A'],
    ['Lino', 'fr', '#2C8C86'], ['Rita', 'fr', '#8A7A1E'], ['Cristian', 'es', '#4A5FC1'], ['Alexandra', 'es', '#C23B3B'],
    ['Tomás', 'es', '#0F7B9E'], ['Salvis', 'es', '#A15C38']
  ];
  var ICON_CHECK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  var ICON_DASH = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" stroke-dasharray="3 3"/></svg>';
  var ICON_TR = '<svg viewBox="0 0 24 24"><path d="M4 5h9M8.5 3v2M6 5c.5 3 2.5 5.5 6 7M12 5c-.5 3-3 6-8 8M12 21l4.5-10L21 21M13.5 18h6"/></svg>';
  var ICON_BACK = '<svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg>';
  var NAV = [
    ['month', 'tabMonth', '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg>'],
    ['agenda', 'tabAgenda', '<svg viewBox="0 0 24 24"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>'],
    ['new', 'tabNew', '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'],
    ['plans', 'tabPlans', '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12.5l3 3 5-6"/></svg>'],
    ['me', 'tabMe', '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4.5 20c1-4 4-5.5 7.5-5.5s6.5 1.5 7.5 5.5"/></svg>']
  ];

  var sb = supabase.createClient(CFG.url, CFG.key, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
  });

  var LS = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem(k); } catch (e) {} }
  };

  var S = {
    lang: LS.get('def_lang') === 'fr' ? 'fr' : 'es',
    langTouched: !!LS.get('def_lang'),
    meName: LS.get('def_person'),
    session: null, people: [], acts: [], votes: [], att: [],
    tab: 'month', detail: null, day: null, editId: null, form: null,
    pick: null, pinTmp: '', busy: false, ready: false, ch: null
  };
  var TBL = { people: 'people', activities: 'acts', votes: 'votes', attendance: 'att' };

  /* ---------- utilidades ---------- */
  function t(k) {
    var v = I18N[S.lang][k];
    if (typeof v === 'function') return v.apply(null, Array.prototype.slice.call(arguments, 1));
    return v === undefined ? k : v;
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function $(s) { return document.querySelector(s); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function other(l) { return l === 'es' ? 'fr' : 'es'; }
  function locale() { return S.lang === 'fr' ? 'fr-FR' : 'es-CO'; }
  function dOf(i) { var p = i.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  var TODAY = iso(new Date());
  function longDay(i) {
    return cap(new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long' }).format(dOf(i)).replace(',', ''));
  }
  function shortDay(i) {
    return cap(new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short' }).format(dOf(i)).replace(/[.,]/g, ''));
  }
  function monthName() {
    return cap(new Intl.DateTimeFormat(locale(), { month: 'long' }).format(new Date(2026, 11, 1)));
  }
  function fmtTime(s) {
    if (!s) return '';
    var p = s.split(':'), h = +p[0], m = p[1];
    if (S.lang === 'fr') return h + ' h ' + m;
    return (h % 12 || 12) + ':' + m + ' ' + (h >= 12 ? 'p. m.' : 'a. m.');
  }
  function toast(m) {
    var el = $('#toast');
    el.textContent = m;
    el.className = 'show';
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { el.className = ''; }, 3200);
  }
  function initials(name) {
    var w = name.split(' ');
    if (w.length > 1) return (w[0][0] + w[1][0]).toUpperCase();
    var idx = -1, i;
    for (i = 0; i < PEOPLE.length; i++) if (PEOPLE[i][0] === name) idx = i;
    for (i = 0; i < idx; i++) if (PEOPLE[i][0][0] === name[0]) return name.slice(0, 2);
    return name[0];
  }
  function colorOf(name) {
    for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i][0] === name) return PEOPLE[i][2];
    return '#55655E';
  }
  function av(name, color, big) {
    return '<span class="av' + (big ? ' big' : '') + '" style="background:' + esc(color || colorOf(name)) + '" title="' + esc(name) + '" role="img" aria-label="' + esc(name) + '">' + esc(initials(name)) + '</span>';
  }
  function avs(list) {
    return '<span class="avs">' + list.map(function (p) { return av(p.name, p.avatar_color); }).join('') + '</span>';
  }

  /* ---------- datos ---------- */
  function pById(id) { for (var i = 0; i < S.people.length; i++) if (S.people[i].id === id) return S.people[i]; return null; }
  function me() { for (var i = 0; i < S.people.length; i++) if (S.people[i].name === S.meName) return S.people[i]; return null; }
  function actById(id) { for (var i = 0; i < S.acts.length; i++) if (S.acts[i].id === id) return S.acts[i]; return null; }
  function isMateo() { return S.meName === 'Mateo'; }
  function f(a, k) { return a[k + '_' + S.lang] || a[k + '_' + other(S.lang)] || ''; }
  function sortActs(arr) {
    return arr.sort(function (a, b) {
      if (a.day !== b.day) return a.day < b.day ? -1 : 1;
      var x = a.time || '99', y = b.time || '99';
      return x < y ? -1 : x > y ? 1 : 0;
    });
  }
  function endOf(a) { return a.end_day || a.day; }
  function actsOn(id) { return S.acts.filter(function (a) { return a.day <= id && id <= endOf(a); }); }
  function isRange(a) { return !!a.end_day && a.end_day > a.day; }
  function dmShort(i) { return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(dOf(i)).replace(/\./g, ''); }
  function endOpts(F) {
    var o = '<option value="">' + esc(t('sameDay')) + '</option>';
    for (var d = +F.day.slice(8) + 1; d <= 30; d++) {
      var id = '2026-12-' + pad(d);
      o += '<option value="' + id + '"' + (id === F.end ? ' selected' : '') + '>' + esc(shortDay(id)) + '</option>';
    }
    return o;
  }
  function count(list, aid, field, val) {
    return list.filter(function (x) { return x.activity_id === aid && x[field] === val; }).length;
  }
  function mine(list, aid, field) {
    var m = me();
    if (!m) return null;
    for (var i = 0; i < list.length; i++) if (list[i].activity_id === aid && list[i].person_id === m.id) return list[i][field];
    return null;
  }
  function peopleOf(list, aid, field, val) {
    return list.filter(function (x) { return x.activity_id === aid && x[field] === val; })
      .map(function (x) { return pById(x.person_id); }).filter(Boolean);
  }
  function fetchT(name) {
    var q = sb.from(name).select('*');
    if (name === 'people') q = q.order('id');
    return q.then(function (r) {
      if (r.error) throw r.error;
      S[TBL[name]] = r.data || [];
      if (name === 'activities') sortActs(S.acts);
    });
  }
  function loadAll() { return Promise.all(['people', 'activities', 'votes', 'attendance'].map(fetchT)); }

  /* ---------- tiempo real ---------- */
  var pendingT = {}, timer = null;
  function queue(name) {
    pendingT[name] = 1;
    clearTimeout(timer);
    timer = setTimeout(function () {
      var names = Object.keys(pendingT);
      pendingT = {};
      Promise.all(names.map(fetchT)).then(softRender).catch(function (e) { console.error(e); });
    }, 150);
  }
  function subscribe() {
    if (S.ch) return;
    S.ch = sb.channel('familia');
    ['people', 'activities', 'votes', 'attendance'].forEach(function (n) {
      S.ch.on('postgres_changes', { event: '*', schema: 'public', table: n }, function () { queue(n); });
    });
    S.ch.subscribe();
  }
  function unsubscribe() {
    if (S.ch) { sb.removeChannel(S.ch); S.ch = null; }
  }

  /* ---------- traducción ---------- */
  function decode(s) { var ta = document.createElement('textarea'); ta.innerHTML = s; return ta.value; }
  function translate(text, from, to) {
    if (!text) return Promise.resolve({ ok: true, text: '' });
    if (text.length > 480) return Promise.resolve({ ok: false });
    var ctl = window.AbortController ? new AbortController() : null;
    var to8 = setTimeout(function () { if (ctl) ctl.abort(); }, 8000);
    var url = 'https://api.mymemory.translated.net/get?q=' + encodeURIComponent(text) + '&langpair=' + from + '|' + to;
    return fetch(url, ctl ? { signal: ctl.signal } : {}).then(function (r) { return r.json(); }).then(function (j) {
      clearTimeout(to8);
      var out = j && j.responseData && j.responseData.translatedText;
      if (j && +j.responseStatus === 200 && out && !/MYMEMORY WARNING|INVALID LANGUAGE|QUERY LENGTH/i.test(out)) return { ok: true, text: decode(out) };
      return { ok: false };
    }).catch(function () { clearTimeout(to8); return { ok: false }; });
  }

  /* ---------- pantallas ---------- */
  function card(a) {
    var d = a.status === 'definitivo', meta = [], pl = f(a, 'place');
    if (isRange(a)) meta.push('<b class="rng">' + esc(t('rangeShort', +a.day.slice(8), dmShort(a.end_day))) + '</b>');
    if (a.time) meta.push(esc(fmtTime(a.time)));
    if (pl) meta.push(esc(pl));
    meta.push(esc(t('goCount', count(S.att, a.id, 'going', 'va'))));
    return '<div class="act ' + (d ? 'd' : 'p') + '" data-a="open" data-id="' + a.id + '" role="button" tabindex="0">' +
      '<div class="row"><h3>' + esc(f(a, 'title')) + '</h3><span class="tag">' + (d ? ICON_CHECK : ICON_DASH) + esc(t(d ? 'definitive' : 'proposal')) + '</span></div>' +
      '<div class="meta">' + meta.join(' · ') + '</div></div>';
  }
  function calHTML() {
    var dow = ['L', 'M', 'M', 'J', 'V', 'S', 'D'], h = '', i;
    for (i = 0; i < 7; i++) h += '<div class="dow" aria-hidden="true">' + dow[i] + '</div>';
    for (i = 0; i < 35; i++) {
      var d = new Date(2026, 10, 30 + i), id = iso(d), n = d.getDate();
      if (id < MIN || id > MAX) {
        h += '<div class="cell off" aria-hidden="true"><span>' + n + '</span><span class="dots"></span></div>';
        continue;
      }
      var list = actsOn(id), dots = '';
      for (var j = 0; j < list.length && j < 4; j++) dots += '<span class="dot ' + (list[j].status === 'definitivo' ? 'd' : 'p') + '"></span>';
      h += '<button class="cell' + (id === S.day ? ' sel' : '') + (id === TODAY ? ' today' : '') + '" data-a="day" data-d="' + id + '" aria-label="' +
        esc(longDay(id) + ', ' + list.length) + '"><span>' + n + '</span><span class="dots">' + dots + '</span></button>';
    }
    return h;
  }
  function meBadge() {
    var m = me();
    return m ? av(m.name, m.avatar_color, true) : '';
  }
  function screenMonth() {
    var planes = S.acts.filter(function (a) { return a.status === 'definitivo'; }).length;
    var props = S.acts.length - planes, list = actsOn(S.day);
    return '<div class="top"><div><h2>' + esc(monthName()) + '</h2><small>' + esc(t('summary', planes, props)) + '</small></div>' + meBadge() + '</div>' +
      '<div class="cal" role="group" aria-label="' + esc(monthName()) + ' 2026">' + calHTML() + '</div>' +
      '<h3 class="sec">' + esc(longDay(S.day)) + '</h3>' +
      '<div class="list">' + (list.length ? list.map(card).join('') : '<p class="empty">' + esc(t('noActs')) + '</p>') + '</div>';
  }
  function grouped(filter) {
    var arr = S.acts.filter(filter);
    if (!arr.length) return '<p class="empty">' + esc(t('noActs')) + '</p>';
    var h = '', cur = '';
    arr.forEach(function (a) {
      if (a.day !== cur) {
        if (cur) h += '</div></section>';
        cur = a.day;
        h += '<section class="grp"><h3 class="sec">' + esc(longDay(cur)) + '</h3><div class="list">';
      }
      h += card(a);
    });
    return h + '</div></section>';
  }
  function screenAgenda() {
    return '<div class="top"><div><h2>' + esc(t('tabAgenda')) + '</h2></div>' + meBadge() + '</div>' + grouped(function () { return true; });
  }
  function screenPlans() {
    return '<div class="top"><div><h2>' + esc(t('tabPlans')) + '</h2><small>' + esc(t('plansSub')) + '</small></div>' + meBadge() + '</div>' +
      grouped(function (a) { return a.status === 'definitivo'; });
  }
  function screenMe() {
    var m = me();
    return '<div class="top"><h2>' + esc(t('tabMe')) + '</h2></div>' +
      '<div class="mecard">' + meBadge() + '<div><h3>' + esc(S.meName) + '</h3><small>' + esc(t('langName')) + '</small></div></div>' +
      '<div class="field"><span class="lbl">' + esc(t('language')) + '</span>' + langSeg() + '</div>' +
      '<button class="btn ghost" data-a="switch">' + esc(t('changePerson')) + '</button>' +
      '<button class="btn ghost" data-a="logout">' + esc(t('logout')) + '</button>' +
      '<p class="hint" style="text-align:center">v7</p>';
  }
  function langSeg() {
    return '<div class="seg" role="group" aria-label="Idioma / Langue">' +
      '<button class="yes' + (S.lang === 'es' ? ' on' : '') + '" data-a="lang" data-v="es" aria-pressed="' + (S.lang === 'es') + '">Español</button>' +
      '<button class="yes' + (S.lang === 'fr' ? ' on' : '') + '" data-a="lang" data-v="fr" aria-pressed="' + (S.lang === 'fr') + '">Français</button></div>';
  }
  function initForm() {
    S.editId = null;
    S.form = { title: '', day: (S.day && S.day >= MIN && S.day <= MAX) ? S.day : MIN, end: '', time: '', place: '', notes: '', status: 'propuesta' };
  }
  function screenForm() {
    var F = S.form, opts = '', d;
    for (d = 6; d <= 30; d++) {
      var id = '2026-12-' + pad(d);
      opts += '<option value="' + id + '"' + (id === F.day ? ' selected' : '') + '>' + esc(shortDay(id)) + '</option>';
    }
    return '<div class="top"><h2>' + esc(t(S.editId ? 'editTitle' : 'newTitle')) + '</h2></div>' +
      '<div class="field"><label for="f-title">' + esc(t('fTitle')) + '</label><input class="input" id="f-title" data-f="title" maxlength="140" autocomplete="off" value="' + esc(F.title) + '"></div>' +
      '<div class="two"><div class="field"><label for="f-day">' + esc(t('fDay')) + '</label><select class="input" id="f-day" data-f="day">' + opts + '</select></div>' +
      '<div class="field"><label for="f-end">' + esc(t('fEnd')) + '</label><select class="input" id="f-end" data-f="end">' + endOpts(F) + '</select></div></div>' +
      '<div class="field"><label for="f-time">' + esc(t('fTime')) + '</label><input class="input" type="time" id="f-time" data-f="time" value="' + esc(F.time) + '"></div>' +
      '<div class="field"><label for="f-place">' + esc(t('fPlace')) + '</label><input class="input" id="f-place" data-f="place" maxlength="140" autocomplete="off" value="' + esc(F.place) + '"></div>' +
      '<div class="field"><label for="f-notes">' + esc(t('fNotes')) + '</label><textarea class="input" id="f-notes" data-f="notes" maxlength="450">' + esc(F.notes) + '</textarea></div>' +
      '<div class="field"><span class="lbl">' + esc(t('fStatus')) + '</span><div class="seg" role="group">' +
      '<button class="p' + (F.status === 'propuesta' ? ' on' : '') + '" data-a="status" data-v="propuesta" aria-pressed="' + (F.status === 'propuesta') + '">' + esc(t('proposal')) + '</button>' +
      '<button class="d' + (F.status === 'definitivo' ? ' on' : '') + '" data-a="status" data-v="definitivo" aria-pressed="' + (F.status === 'definitivo') + '">' + esc(t('definitive')) + '</button></div></div>' +
      '<div class="stack"><button class="btn" id="save-btn" data-a="save">' + esc(t('save')) + '</button></div>';
  }
  function screenDetail(a) {
    var id = a.id, d = a.status === 'definitivo', cr = pById(a.created_by);
    var myV = mine(S.votes, id, 'vote'), myA = mine(S.att, id, 'going');
    var yes = peopleOf(S.votes, id, 'vote', 'si'), no = peopleOf(S.votes, id, 'vote', 'no');
    var goers = peopleOf(S.att, id, 'going', 'va'), nogo = peopleOf(S.att, id, 'going', 'no_va');
    var replied = {};
    S.att.forEach(function (x) { if (x.activity_id === id) replied[x.person_id] = 1; });
    var none = S.people.filter(function (p) { return !replied[p.id]; });
    var note = '';
    if (a.translation_pending) {
      note = '<div class="auto warn">' + ICON_TR + '<span>' + esc(t('pending')) + '</span><button class="link" data-a="retry" data-id="' + id + '">' + esc(t('retry')) + '</button></div>';
    } else if (a.source_lang !== S.lang) {
      note = '<div class="auto">' + ICON_TR + '<span>' + esc(t('translatedFrom', a.source_lang)) + '</span></div>';
    }
    var place = f(a, 'place'), notes = f(a, 'notes');
    var when = (isRange(a) ? t('rangeLong', longDay(a.day), longDay(a.end_day)) : longDay(a.day)) + (a.time ? ' · ' + fmtTime(a.time) : '');
    var h = '<div class="top"><button class="ibtn" data-a="back" aria-label="' + esc(t('back')) + '">' + ICON_BACK + '</button>' +
      '<span class="chip ' + (d ? 'd' : 'p') + '">' + (d ? ICON_CHECK : ICON_DASH) + esc(t(d ? 'definitive' : 'proposal')) + '</span></div>' +
      '<div><h2 class="dtitle">' + esc(f(a, 'title')) + '</h2><p class="dwhen">' + esc(when) + '</p></div>' + note;
    if (place || notes) {
      h += '<div class="list">' + (place ? '<div class="input ro">' + esc(place) + '</div>' : '') + (notes ? '<div class="input ro">' + esc(notes) + '</div>' : '') + '</div>';
    }
    h += '<div class="field"><span class="lbl">' + esc(t('voteLabel', cr ? cr.name : '')) + '</span><div class="seg">' +
      '<button class="yes' + (myV === 'si' ? ' on' : '') + '" data-a="vote" data-v="si" aria-pressed="' + (myV === 'si') + '">' + esc(t('like')) + '</button>' +
      '<button class="no' + (myV === 'no' ? ' on' : '') + '" data-a="vote" data-v="no" aria-pressed="' + (myV === 'no') + '">' + esc(t('dislike')) + '</button></div>' +
      '<div class="votes">' + avs(yes) + '<span>' + esc(t('yesOf', yes.length, S.people.length)) + '</span>' + (no.length ? '<span>· ' + esc(t('noN', no.length)) + '</span>' : '') + '</div>' +
      (d ? '' : '<p class="hint">' + esc(t('autoHint', Math.floor(S.people.length * 0.6) + 1, S.people.length)) + '</p>') + '</div>';
    h += '<div class="field"><span class="lbl">' + esc(t('attendLabel')) + '</span><div class="seg">' +
      '<button class="yes' + (myA === 'va' ? ' on' : '') + '" data-a="going" data-v="va" aria-pressed="' + (myA === 'va') + '">' + esc(t('go')) + '</button>' +
      '<button class="no' + (myA === 'no_va' ? ' on' : '') + '" data-a="going" data-v="no_va" aria-pressed="' + (myA === 'no_va') + '">' + esc(t('noGo')) + '</button></div>' +
      '<div class="att"><div><b>' + esc(t('listGo', goers.length)) + '</b>' + avs(goers) + '</div>' +
      '<div><b>' + esc(t('listNoGo', nogo.length)) + '</b>' + avs(nogo) + '</div>' +
      '<div><b>' + esc(t('listNone', none.length)) + '</b>' + avs(none) + '</div></div></div>';
    h += '<div class="stack"><button class="btn ghost" data-a="edit" data-id="' + id + '">' + esc(t('edit')) + '</button>';
    if (isMateo()) {
      if (!d) h += '<button class="btn" data-a="confirm" data-id="' + id + '">' + esc(t('confirmPlan')) + '</button>';
      h += '<button class="btn danger" data-a="del" data-id="' + id + '">' + esc(t('del')) + '</button><p class="hint" style="text-align:center">' + esc(t('onlyMateo')) + '</p>';
    }
    return h + '</div>';
  }
  function navHTML() {
    var h = '<nav class="nav" aria-label="Principal">';
    NAV.forEach(function (n) {
      var cur = S.tab === n[0] ? ' aria-current="page"' : '';
      if (n[0] === 'new') h += '<button class="add" data-a="tab" data-v="new"' + cur + '><span class="b">' + n[2] + '</span>' + esc(t(n[1])) + '</button>';
      else h += '<button data-a="tab" data-v="' + n[0] + '"' + cur + '>' + n[2] + esc(t(n[1])) + '</button>';
    });
    return h + '</nav>';
  }
  function appHTML() {
    var body;
    if (S.detail && actById(S.detail)) body = screenDetail(actById(S.detail));
    else {
      S.detail = null;
      if (S.tab === 'new') { if (!S.form) initForm(); body = screenForm(); }
      else if (S.tab === 'agenda') body = screenAgenda();
      else if (S.tab === 'plans') body = screenPlans();
      else if (S.tab === 'me') body = screenMe();
      else body = screenMonth();
    }
    return '<main class="screen" id="screen">' + body + '</main>' + navHTML();
  }
  function render(keep) {
    var sc = $('#screen'), top = keep && sc ? sc.scrollTop : 0;
    app.innerHTML = appHTML();
    var n = $('#screen');
    if (n) n.scrollTop = top;
  }
  function softRender() {
    if (!S.ready) return;
    if (S.tab === 'new' && !S.detail) return;
    render(true);
  }

  /* ---------- entrada ---------- */
  function loginHTML() {
    var h = '<main class="screen login"><div><h2>Diciembre<br>en familia</h2><p style="margin-top:10px">' + esc(t('loginSub')) + '</p></div>' + langSeg() +
      '<div class="who" role="group">';
    PEOPLE.forEach(function (p) {
      h += '<button data-a="pick" data-n="' + esc(p[0]) + '"' + (S.pick === p[0] ? ' class="on"' : '') + '>' + av(p[0], p[2]) + esc(p[0]) + '</button>';
    });
    h += '</div>';
    if (!S.session) {
      h += '<div class="pin" aria-label="PIN"><i></i><i></i><i></i><i></i>' +
        '<input id="pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="4" autocomplete="off" aria-label="PIN" value="' + esc(S.pinTmp) + '"></div>';
    }
    h += '<button class="btn" data-a="enter" id="enter-btn">' + esc(t('enter')) + '</button><p class="hint">' + esc(t('sessionHint')) + '</p></main>';
    return h;
  }
  function renderLogin() {
    S.ready = false;
    document.documentElement.lang = S.lang;
    app.innerHTML = loginHTML();
    updatePin();
  }
  function updatePin() {
    var inp = $('#pin');
    if (!inp) return;
    var v = inp.value.replace(/\D/g, '').slice(0, 4);
    inp.value = v;
    S.pinTmp = v;
    var boxes = document.querySelectorAll('.pin i');
    for (var i = 0; i < boxes.length; i++) boxes[i].className = i < v.length ? 'f' : (i === v.length ? 'cur' : '');
  }
  function startApp() {
    S.ready = true;
    S.pinTmp = '';
    S.tab = 'month';
    S.detail = null;
    S.form = null;
    S.day = (TODAY >= MIN && TODAY <= MAX) ? TODAY : MIN;
    document.documentElement.lang = S.lang;
    subscribe();
    render(false);
  }
  function doLogin() {
    if (S.busy) return;
    if (!S.pick) { toast(t('pickFirst')); return; }
    var btn = $('#enter-btn');
    var finish = function () {
      S.meName = S.pick;
      LS.set('def_person', S.meName);
      LS.set('def_lang', S.lang);
      return loadAll().then(function () {
        if (!me()) throw new Error('persona no encontrada');
        S.busy = false;
        startApp();
      });
    };
    S.busy = true;
    if (btn) btn.disabled = true;
    var go;
    if (S.session) go = finish();
    else {
      updatePin();
      if (S.pinTmp.length !== 4) { S.busy = false; if (btn) btn.disabled = false; toast(t('pinSix')); return; }
      go = sb.auth.signInWithPassword({ email: CFG.email, password: PIN_PREFIX + S.pinTmp }).then(function (r) {
        if (r.error) { var e = new Error('pin'); e.pin = true; throw e; }
        S.session = r.data.session;
        return finish();
      });
    }
    go.catch(function (e) {
      console.error(e);
      S.busy = false;
      var b = $('#enter-btn');
      if (b) b.disabled = false;
      toast(e && e.pin ? t('wrongPin') : t('error'));
    });
  }
  function resetToLogin() {
    unsubscribe();
    S.meName = null;
    S.pick = null;
    S.pinTmp = '';
    LS.del('def_person');
    renderLogin();
  }

  /* ---------- acciones sobre datos ---------- */
  function setVote(aid, v) {
    var m = me(), q;
    if (!m) return;
    if (mine(S.votes, aid, 'vote') === v) q = sb.from('votes').delete().eq('activity_id', aid).eq('person_id', m.id);
    else q = sb.from('votes').upsert({ activity_id: aid, person_id: m.id, vote: v }, { onConflict: 'activity_id,person_id' });
    var before = actById(aid) ? actById(aid).status : null;
    q.then(function (r) { if (r.error) throw r.error; return fetchT('votes'); }).then(function () { return fetchT('activities'); }).then(function () {
      var a = actById(aid);
      if (before === 'propuesta' && a && a.status === 'definitivo') toast(t('autoConfirmed'));
      render(true);
    }).catch(function (e) { console.error(e); toast(t('error')); });
  }
  function setGoing(aid, v) {
    var m = me(), q;
    if (!m) return;
    if (mine(S.att, aid, 'going') === v) q = sb.from('attendance').delete().eq('activity_id', aid).eq('person_id', m.id);
    else q = sb.from('attendance').upsert({ activity_id: aid, person_id: m.id, going: v }, { onConflict: 'activity_id,person_id' });
    q.then(function (r) { if (r.error) throw r.error; return fetchT('attendance'); }).then(function () { render(true); })
      .catch(function (e) { console.error(e); toast(t('error')); });
  }
  function confirmPlan(aid) {
    if (!isMateo()) return;
    sb.from('activities').update({ status: 'definitivo' }).eq('id', aid)
      .then(function (r) { if (r.error) throw r.error; return fetchT('activities'); }).then(function () { render(true); })
      .catch(function (e) { console.error(e); toast(t('error')); });
  }
  function deleteAct(aid) {
    if (!isMateo()) return;
    if (!window.confirm(t('confirmDel'))) return;
    sb.from('activities').delete().eq('id', aid)
      .then(function (r) { if (r.error) throw r.error; return loadAll(); })
      .then(function () { S.detail = null; render(false); })
      .catch(function (e) { console.error(e); toast(t('error')); });
  }
  function startEdit(aid) {
    var a = actById(aid);
    if (!a) return;
    S.editId = aid;
    S.form = { title: f(a, 'title'), day: a.day, end: a.end_day || '', time: a.time ? a.time.slice(0, 5) : '', place: f(a, 'place'), notes: f(a, 'notes'), status: a.status };
    S.tab = 'new';
    S.detail = null;
    render(false);
  }
  function setSaveBtn(txt, dis) {
    var b = $('#save-btn');
    if (b) { b.textContent = txt; b.disabled = dis; }
  }
  function saveActivity() {
    if (S.busy) return;
    var F = S.form, title = (F.title || '').trim();
    if (!title) { toast(t('needTitle')); return; }
    S.busy = true;
    setSaveBtn(t('translating'), true);
    var src = S.lang, dst = other(src), fields = ['title', 'place', 'notes'];
    var vals = { title: title, place: (F.place || '').trim(), notes: (F.notes || '').trim() };
    Promise.all(fields.map(function (k) { return translate(vals[k], src, dst); })).then(function (res) {
      var row = { day: F.day, end_day: (F.end && F.end > F.day) ? F.end : null, time: F.time || null, status: F.status, source_lang: src, translation_pending: false };
      fields.forEach(function (k, i) {
        row[k + '_' + src] = vals[k] || null;
        row[k + '_' + dst] = vals[k] ? (res[i].ok ? res[i].text : vals[k]) : null;
        if (vals[k] && !res[i].ok) row.translation_pending = true;
      });
      var q;
      if (S.editId) q = sb.from('activities').update(row).eq('id', S.editId).select().single();
      else { row.created_by = me().id; q = sb.from('activities').insert(row).select().single(); }
      return q.then(function (r) { if (r.error) throw r.error; return r.data; });
    }).then(function (a) {
      return fetchT('activities').then(function () {
        S.busy = false;
        S.editId = null;
        S.form = null;
        S.tab = 'month';
        S.day = a.day;
        S.detail = a.id;
        toast(t(a.translation_pending ? 'savedPending' : 'saved'));
        render(false);
      });
    }).catch(function (e) {
      console.error(e);
      S.busy = false;
      toast(t('error'));
      setSaveBtn(t('save'), false);
    });
  }
  function retryTranslation(aid) {
    var a = actById(aid);
    if (!a) return;
    var src = a.source_lang, dst = other(src), fields = ['title', 'place', 'notes'];
    Promise.all(fields.map(function (k) { return translate(a[k + '_' + src], src, dst); })).then(function (res) {
      var row = { translation_pending: false };
      fields.forEach(function (k, i) {
        var orig = a[k + '_' + src];
        if (orig && res[i].ok) row[k + '_' + dst] = res[i].text;
        if (orig && !res[i].ok) row.translation_pending = true;
      });
      return sb.from('activities').update(row).eq('id', aid).then(function (r) {
        if (r.error) throw r.error;
        return fetchT('activities').then(function () { toast(row.translation_pending ? t('error') : t('retryOk')); render(true); });
      });
    }).catch(function (e) { console.error(e); toast(t('error')); });
  }

  /* ---------- eventos ---------- */
  var A = {
    lang: function (el) {
      S.lang = el.getAttribute('data-v');
      S.langTouched = true;
      LS.set('def_lang', S.lang);
      document.documentElement.lang = S.lang;
      if (S.ready) render(true); else renderLogin();
    },
    pick: function (el) {
      S.pick = el.getAttribute('data-n');
      if (!S.langTouched) {
        for (var i = 0; i < PEOPLE.length; i++) if (PEOPLE[i][0] === S.pick) S.lang = PEOPLE[i][1];
        renderLogin();
        return;
      }
      var bs = document.querySelectorAll('.who button');
      for (var j = 0; j < bs.length; j++) bs[j].className = bs[j].getAttribute('data-n') === S.pick ? 'on' : '';
    },
    enter: function () { doLogin(); },
    tab: function (el) {
      var v = el.getAttribute('data-v');
      S.tab = v;
      S.detail = null;
      if (v === 'new') initForm(); else { S.editId = null; S.form = null; }
      render(false);
    },
    day: function (el) { S.day = el.getAttribute('data-d'); render(true); },
    open: function (el) { S.detail = el.getAttribute('data-id'); render(false); },
    back: function () { S.detail = null; render(false); },
    vote: function (el) { if (S.detail) setVote(S.detail, el.getAttribute('data-v')); },
    going: function (el) { if (S.detail) setGoing(S.detail, el.getAttribute('data-v')); },
    confirm: function (el) { confirmPlan(el.getAttribute('data-id')); },
    del: function (el) { deleteAct(el.getAttribute('data-id')); },
    edit: function (el) { startEdit(el.getAttribute('data-id')); },
    retry: function (el) { retryTranslation(el.getAttribute('data-id')); },
    status: function (el) {
      S.form.status = el.getAttribute('data-v');
      var bs = document.querySelectorAll('[data-a="status"]');
      for (var i = 0; i < bs.length; i++) {
        var on = bs[i].getAttribute('data-v') === S.form.status;
        bs[i].classList.toggle('on', on);
        bs[i].setAttribute('aria-pressed', on);
      }
    },
    save: function () { saveActivity(); },
    switch: function () {
      unsubscribe();
      S.meName = null;
      S.pick = null;
      LS.del('def_person');
      renderLogin();
    },
    logout: function () {
      S.ready = false;
      unsubscribe();
      sb.auth.signOut().catch(function () {}).then(function () {
        S.session = null;
        resetToLogin();
      });
    }
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('[data-a]') : null;
    if (!el) return;
    var fn = A[el.getAttribute('data-a')];
    if (fn) fn(el);
  });
  document.addEventListener('keydown', function (e) {
    var el = e.target;
    if ((e.key === 'Enter' || e.key === ' ') && el.getAttribute && el.getAttribute('role') === 'button' && el.getAttribute('data-a')) {
      e.preventDefault();
      el.click();
    } else if (e.key === 'Enter' && el.id === 'pin') {
      doLogin();
    }
  });
  function onField(e) {
    var el = e.target;
    if (el.id === 'pin') { updatePin(); return; }
    var k = el.getAttribute && el.getAttribute('data-f');
    if (k && S.form) {
      S.form[k] = el.value;
      if (k === 'day') {
        if (S.form.end && S.form.end <= S.form.day) S.form.end = '';
        var en = $('#f-end');
        if (en) en.innerHTML = endOpts(S.form);
      }
    }
  }
  document.addEventListener('input', onField);
  document.addEventListener('change', onField);

  /* ---------- arranque ---------- */
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        if (window.__rl) return;
        window.__rl = 1;
        location.reload();
      });
    }
  }
  sb.auth.onAuthStateChange(function (ev, sess) {
    S.session = sess;
    if (ev === 'SIGNED_OUT' && S.ready) setTimeout(resetToLogin, 0);
  });
  sb.auth.getSession().then(function (r) {
    S.session = r.data.session;
    if (S.session && S.meName) {
      return loadAll().then(function () {
        if (me()) startApp();
        else { S.meName = null; LS.del('def_person'); renderLogin(); }
      });
    }
    renderLogin();
  }).catch(function (e) { console.error(e); renderLogin(); });
})();
