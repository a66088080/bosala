/* جوال اللاعب: ينضم لغرفة اللعبة برمز، يختار فريقه، ثم يضغط الجرس أو يجيب عندما يأتي دور فريقه.
 * يتصل مباشرة بشاشة اللعبة عبر PeerJS — الإجابة الصحيحة لا تصل للجوال قبل كشفها على الشاشة.
 */
(function () {
  'use strict';
  const PEER_SRC = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const LETTERS = ['أ', 'ب', 'ج', 'د'];
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n).toLocaleString('en-US');

  const params = new URLSearchParams(location.search);
  let code = (params.get('room') || localStorage.getItem('bosala_play_room') || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  let myName = localStorage.getItem('bosala_play_name') || '';
  let myTeam = null;
  let peer = null, conn = null;
  let status = 'idle'; // idle | connecting | ok | reconnecting | err
  let errMsg = '';
  let st = null;
  let sentKey = ''; // يمنع الإرسال المكرر لنفس السؤال
  let attempt = 0; // محاولات إعادة الاتصال المتتالية
  let retryTimer = null;
  let lastHeard = 0; // آخر رسالة وصلت من شاشة اللعبة
  let wakeLock = null;
  const DEAD_MS = 12000; // شاشة اللعبة ترسل نبضة كل 4 ثوانٍ؛ غيابها 12 ثانية = اتصال ميت

  $('#play-logo').innerHTML = window.LOGO_SVG || '';
  const teamKey = () => 'bosala_play_team_' + code;
  const savedTeam = Number(localStorage.getItem(teamKey()));
  if (code && Number.isInteger(savedTeam) && localStorage.getItem(teamKey()) !== null) myTeam = savedTeam;

  function load(src) {
    return new Promise((res, rej) => {
      if (window.Peer) return res();
      const s = document.createElement('script');
      s.src = src; s.async = true; s.onload = res; s.onerror = rej;
      document.head.appendChild(s);
    });
  }

  /* الاتصال بشاشة اللعبة — مع إعادة اتصال تلقائية بلا حد (بتأخير متزايد حتى 10 ثوانٍ) */
  async function connect() {
    clearTimeout(retryTimer);
    if (!code) { status = 'idle'; return render(); }
    if (status !== 'reconnecting') { status = 'connecting'; errMsg = ''; }
    render();
    try { await load(PEER_SRC); } catch (e) { return scheduleRetry('تعذّر تحميل مكتبة الاتصال — تأكد من الإنترنت.'); }
    teardown();
    const p = peer = new window.Peer({ debug: 0 });
    p.on('open', () => {
      if (p !== peer) return;
      const c = conn = p.connect('bosala-' + code.toLowerCase(), { reliable: true });
      const openTimer = setTimeout(() => { if (c === conn && !c.open) scheduleRetry('تأخر الرد من شاشة اللعبة'); }, 10000);
      c.on('open', () => {
        if (c !== conn) return;
        clearTimeout(openTimer);
        status = 'ok'; attempt = 0; errMsg = ''; lastHeard = Date.now();
        localStorage.setItem('bosala_play_room', code);
        if (myTeam != null) c.send({ type: 'hello', team: myTeam, name: myName });
        keepAwake();
        render();
      });
      c.on('data', d => {
        if (c !== conn || !d) return;
        lastHeard = Date.now();
        if (d.type === 'ping') { try { c.send({ type: 'pong' }); } catch (e) { } }
        else if (d.type === 'state') onState(d);
      });
      c.on('close', () => { if (c === conn) scheduleRetry('انقطع الاتصال بشاشة اللعبة'); });
      c.on('error', () => { if (c === conn) scheduleRetry('انقطع الاتصال بشاشة اللعبة'); });
    });
    // انقطاع خادم الربط فقط: قناة البيانات مع شاشة اللعبة قد تبقى سليمة، فنعيد ربط الخادم بهدوء
    p.on('disconnected', () => { if (p === peer && !p.destroyed) { try { p.reconnect(); } catch (e) { } } });
    p.on('error', e => {
      if (p !== peer) return;
      const t = e && e.type;
      // رمز خاطئ من البداية: نتوقف بعد عدة محاولات ونعرض الخطأ. أما إن كنا متصلين سابقاً فالمقدّم غالباً يحدّث صفحته، فنواصل المحاولة
      if (t === 'peer-unavailable' && !st && attempt >= 4) {
        teardown(); status = 'err';
        errMsg = 'لم أجد غرفة بهذا الرمز. تأكد من الرمز وأن المقدّم فتح «ربط الجوالات» على شاشة اللعبة.';
        return render();
      }
      scheduleRetry(t === 'peer-unavailable' ? 'شاشة اللعبة غير متاحة الآن — نعيد المحاولة' : 'ضعف في الاتصال — نعيد المحاولة');
    });
  }

  function teardown() {
    const c = conn, p = peer;
    conn = null; peer = null;
    try { if (c) c.close(); } catch (e) { }
    try { if (p) p.destroy(); } catch (e) { }
  }

  function scheduleRetry(msg) {
    clearTimeout(retryTimer);
    teardown();
    status = 'reconnecting'; errMsg = msg;
    render();
    const delay = Math.min(10000, Math.round(1000 * Math.pow(1.6, attempt++)));
    retryTimer = setTimeout(connect, delay);
  }

  function reconnectNow() { attempt = 0; connect(); }

  // إبقاء شاشة الجوال مضاءة أثناء اللعب: إطفاء الشاشة يوقف المتصفح ويقطع الاتصال
  async function keepAwake() {
    try {
      if ('wakeLock' in navigator && !wakeLock && document.visibilityState === 'visible') {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { wakeLock = null; }
  }

  // نبض: الجوال يرسل ping كل 4 ثوانٍ وشاشة اللعبة ترد فوراً؛ إن لم يصلنا شيء لفترة نعتبر الاتصال ميتاً ونعيده
  setInterval(() => {
    if (status !== 'ok') return;
    if (Date.now() - lastHeard > DEAD_MS) return scheduleRetry('انقطع الاتصال بشاشة اللعبة');
    send({ type: 'ping' });
  }, 4000);
  // عند العودة للصفحة (بعد قفل الشاشة أو التبديل لتطبيق آخر) أو عودة الإنترنت: نعيد الاتصال فوراً
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || !code || status === 'idle' || status === 'err') return;
    keepAwake();
    if (status !== 'ok' || Date.now() - lastHeard > DEAD_MS) reconnectNow();
  });
  addEventListener('online', () => { if (code && (status === 'reconnecting' || status === 'connecting')) reconnectNow(); });
  addEventListener('pageshow', e => { if (e.persisted && code) reconnectNow(); });

  function send(msg) { if (conn && conn.open) { try { conn.send(msg); } catch (e) { } } }

  function onState(d) {
    const prev = st;
    st = d;
    if (myTeam != null && !st.teams[myTeam]) myTeam = null; // تغيّرت الفرق
    const q = st.q;
    // اهتزاز عندما يحين دور فريقنا للإجابة
    if (q && q.answering === myTeam && myTeam != null && !(prev && prev.q && prev.q.answering === myTeam && prev.q.text === q.text)) {
      if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
    }
    if (!q || q.phase === 'buzzing' && prev && prev.q && prev.q.text !== q.text) sentKey = '';
    render();
  }

  function chooseTeam(i) {
    myTeam = i;
    localStorage.setItem(teamKey(), String(i));
    send({ type: 'hello', team: i, name: myName });
    if (navigator.vibrate) navigator.vibrate(40);
    render();
  }

  function render() {
    const connEl = $('#play-conn');
    connEl.textContent = { idle: 'غير متصل', connecting: 'جارٍ الاتصال…', ok: 'متصل', reconnecting: 'إعادة الاتصال…', err: 'غير متصل' }[status];
    connEl.className = 'remote-status ' + (status === 'ok' ? 'ok' : status === 'err' ? 'err' : '');
    const root = $('#play');

    if (status === 'idle' || (status === 'err' && !code)) {
      root.innerHTML = `
        <section class="p-card">
          <h1 class="p-title">${Icon('phone')}انضم للعبة</h1>
          <label class="hint" for="p-code">رمز الغرفة (يظهر على شاشة اللعبة)</label>
          <input id="p-code" class="p-code" maxlength="6" autocomplete="off" inputmode="latin" value="${esc(code)}" placeholder="ABCD" />
          <label class="hint" for="p-name">اسمك (اختياري)</label>
          <input id="p-name" maxlength="20" value="${esc(myName)}" placeholder="مثلاً: أبو محمد" />
          <button class="btn btn-primary btn-lg p-wide" data-act="join">${Icon('play')}انضم</button>
        </section>`;
      return;
    }
    if (status === 'connecting' || (status === 'reconnecting' && !st)) {
      root.innerHTML = `<section class="p-card p-center"><div class="p-spinner" aria-hidden="true"></div><p>${status === 'reconnecting' ? esc(errMsg) + ' — ' : ''}جارٍ الاتصال بالغرفة <strong dir="ltr">${esc(code)}</strong>…</p>
        ${status === 'reconnecting' ? '<button class="btn btn-ghost p-wide" data-act="change-room">تغيير الرمز</button>' : ''}</section>`;
      return;
    }
    if (status === 'err') {
      root.innerHTML = `<section class="p-card p-center"><p class="p-err">${esc(errMsg)}</p>
        <button class="btn btn-primary p-wide" data-act="retry">${Icon('reset')}أعد المحاولة</button>
        <button class="btn btn-ghost p-wide" data-act="change-room">تغيير الرمز</button></section>`;
      return;
    }
    if (!st) { root.innerHTML = '<section class="p-card p-center"><p>بانتظار بيانات اللعبة…</p></section>'; return; }

    if (myTeam == null) {
      root.innerHTML = `
        <section class="p-card">
          <h1 class="p-title">${Icon('users')}اختر فريقك</h1>
          <div class="p-teams">
            ${st.teams.map((t, i) => `<button class="p-team" style="--team-color:${t.color}" data-act="team" data-i="${i}"><span class="p-team-icon">${t.icon}</span>${esc(t.name)}</button>`).join('')}
          </div>
        </section>`;
      return;
    }

    const me = st.teams[myTeam];
    const q = st.q;
    let body = '';
    if (st.phase !== 'game' || !q) {
      body = `<section class="p-card p-center"><p class="p-wait">${st.phase === 'victory' ? 'انتهت الجولة! شوفوا منصة التتويج على الشاشة' : st.mode === 'buzz' ? 'استعدوا… السؤال القادم قريباً' : (st.turn === myTeam ? 'دوركم! اختاروا بطاقة على الشاشة' : `الدور على ${esc(st.teams[st.turn] ? st.teams[st.turn].name : '')}`)}</p></section>`;
    } else {
      const qKey = q.text + '|' + q.phase + '|' + q.answering;
      const locked = (q.lockedOut || []).includes(myTeam);
      let action = '';
      if (q.phase === 'buzzing') {
        action = locked
          ? '<p class="p-wait">خرجتم من هذا السؤال — انتظروا السؤال القادم</p>'
          : `<button class="p-buzz" data-act="buzz" ${sentKey === qKey ? 'disabled' : ''} aria-label="اضغط الجرس">${Icon('bell')}<span>${sentKey === qKey ? 'تم الضغط!' : 'اضغط الجرس'}</span></button>`;
      } else if ((q.phase === 'answer' || q.phase === 'steal') && q.answering === myTeam) {
        const done = sentKey === qKey;
        action = `<p class="p-turn">${done ? 'تم إرسال إجابتكم' : 'دوركم! اختاروا الإجابة'}</p>
          <div class="p-options">
            ${q.options.map((o, i) => `<button class="option p-opt" data-act="answer" data-pos="${i}" ${done || q.disabled.includes(i) ? 'disabled' : ''} style="--i:${i}"><span class="opt-letter">${LETTERS[i]}</span><span class="opt-text">${esc(o)}</span></button>`).join('')}
          </div>`;
      } else if (q.answering != null && st.teams[q.answering]) {
        action = `<p class="p-wait">${st.teams[q.answering].icon} ${esc(st.teams[q.answering].name)} يجيبون الآن…</p>`;
      } else if (q.phase === 'stealOffer') {
        action = '<p class="p-wait">فرصة للسرقة — القرار بيد المقدّم على الشاشة</p>';
      } else if (q.phase === 'reveal') {
        const win = q.awardedTo === myTeam;
        action = `<p class="p-result ${win ? 'ok' : ''}">${win ? `${Icon('check')}أحسنتم! +${fmt(q.points)} نقطة` : (q.awardedTo != null ? `أجاب ${esc(st.teams[q.awardedTo].name)}` : 'لم يُجب أحد')}</p>
          ${q.correct != null ? `<div class="option correct p-opt"><span class="opt-letter">${LETTERS[q.correct]}</span><span class="opt-text">${esc(q.options[q.correct])}</span></div>` : ''}`;
      }
      body = `<section class="p-card">
          <div class="p-q-meta"><span class="chip gold">${fmt(q.points)} نقطة</span></div>
          <p class="p-q">${esc(q.text)}</p>
          ${action}
        </section>`;
    }

    root.innerHTML = `
      ${status === 'reconnecting' ? `<div class="p-reconnect" role="status"><span class="p-spinner small" aria-hidden="true"></span>${esc(errMsg)}… <button class="p-link" data-act="retry">أعد الآن</button></div>` : ''}
      <section class="p-me" style="--team-color:${me.color}">
        <span class="p-team-icon">${me.icon}</span>
        <div><strong>${esc(me.name)}</strong><small>${myName ? esc(myName) + ' • ' : ''}<button class="p-link" data-act="change-team">تغيير الفريق</button></small></div>
        <span class="p-score">${fmt(me.score)}</span>
      </section>
      ${body}
      <section class="p-scores">
        ${st.teams.map((t, i) => `<div style="--team-color:${t.color}" class="${i === myTeam ? 'me' : ''}"><span>${t.icon} ${esc(t.name)}</span><strong>${fmt(t.score)}</strong></div>`).join('')}
      </section>`;
  }

  // pointerdown للجرس: أسرع استجابة على شاشات اللمس
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-act="buzz"]');
    if (!b || b.disabled || !st || !st.q) return;
    e.preventDefault();
    sentKey = st.q.text + '|' + st.q.phase + '|' + st.q.answering;
    send({ type: 'buzz' });
    if (navigator.vibrate) navigator.vibrate(120);
    render();
  });

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    const a = el.dataset.act;
    if (a === 'join') {
      code = ($('#p-code').value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      myName = ($('#p-name').value || '').trim().slice(0, 20);
      localStorage.setItem('bosala_play_name', myName);
      const t = Number(localStorage.getItem(teamKey()));
      myTeam = localStorage.getItem(teamKey()) !== null && Number.isInteger(t) ? t : null;
      st = null;
      reconnectNow();
    } else if (a === 'retry') reconnectNow();
    else if (a === 'change-room') { clearTimeout(retryTimer); teardown(); st = null; status = 'idle'; render(); }
    else if (a === 'team') chooseTeam(Number(el.dataset.i));
    else if (a === 'change-team') { myTeam = null; localStorage.removeItem(teamKey()); render(); }
    else if (a === 'answer' && st && st.q) {
      sentKey = st.q.text + '|' + st.q.phase + '|' + st.q.answering;
      send({ type: 'answer', pos: Number(el.dataset.pos) });
      if (navigator.vibrate) navigator.vibrate(50);
      render();
    }
  });

  render();
  if (code) connect();
})();
