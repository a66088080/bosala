/* شاشة المقدّم: نافذة منفصلة على جهاز المقدّم تعرض الإجابة الصحيحة والمعلومة قبل كشفها للجمهور.
 * تقرأ حالة اللعبة من localStorage وتتحدّث تلقائياً عبر حدث storage (نفس المتصفح ونفس الموقع).
 */
(function () {
  'use strict';
  const KEY = 'bosala_state_v1';
  const LETTERS = ['أ', 'ب', 'ج', 'د'];
  const MODE_NAMES = { board: 'لوحة البوصلة', boxes: 'صناديق الحظ', buzz: 'جولة الجرس' };
  const PHASES = { answer: 'يجيب الآن', steal: 'محاولة سرقة', stealOffer: 'عرض السرقة', buzzing: 'الجرس مفتوح', reveal: 'تم كشف الإجابة' };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => Number(n).toLocaleString('en-US');

  function read() {
    try { return JSON.parse(localStorage.getItem(KEY)); } catch (e) { return null; }
  }

  function render() {
    const st = read();
    const root = document.getElementById('presenter');
    const head = `<div class="presenter-head">
        <h1>${Icon('monitor')}شاشة المقدّم</h1>
        <span class="chip">لا تعرض هذه النافذة على الجمهور</span>
      </div>`;
    if (!st) { root.innerHTML = head + '<div class="presenter-card presenter-empty">افتح اللعبة في النافذة الأخرى.</div>'; return; }

    const c = st.current;
    let qCard;
    if (st.phase !== 'game') {
      qCard = `<div class="presenter-card presenter-empty">${st.phase === 'victory' ? 'انتهت الجولة — منصة التتويج معروضة.' : 'لم تبدأ الجولة بعد.'}</div>`;
    } else if (!c) {
      const sur = st.surprise;
      qCard = `<div class="presenter-card presenter-empty">${sur ? 'صندوق مفاجأة مفتوح على الشاشة.' : `لا يوجد سؤال مفتوح — ${st.mode === 'buzz' ? 'السؤال التالي قادم' : 'الدور على ' + esc(st.teams[st.turn] ? st.teams[st.turn].name : '')}`}</div>`;
    } else {
      const team = c.answeringIdx != null ? st.teams[c.answeringIdx] : null;
      const opts = c.order.map((oi, pos) => `<div class="${oi === c.q.answer ? 'is-answer' : ''}">${LETTERS[pos]}) ${esc(c.q.options[oi])}${c.removed && c.removed.includes(oi) ? ' <small>(محذوف)</small>' : ''}${c.wrongPicks && c.wrongPicks.includes(oi) ? ' <small>(اختير خطأً)</small>' : ''}</div>`).join('');
      qCard = `<div class="presenter-card">
          <div class="chips">
            <span class="chip">${esc(MODE_NAMES[st.mode] || '')}</span>
            <span class="chip gold">${fmt(c.level)} نقطة${c.treasure ? ' ×2' : ''}${c.doubled ? ' ×2' : ''}</span>
            <span class="chip">${esc(PHASES[c.phase] || c.phase)}${team ? ' — ' + esc(team.name) : ''}</span>
            ${c.phase !== 'reveal' ? `<span class="chip">${Icon('clock')} ${fmt(Math.ceil(c.timeLeft || 0))} ث</span>` : ''}
          </div>
          <p class="presenter-q">${esc(c.q.q)}</p>
          <p class="hint">الإجابة الصحيحة:</p>
          <div class="presenter-answer">${LETTERS[c.order.indexOf(c.q.answer)]}) ${esc(c.q.options[c.q.answer])}</div>
          <div class="presenter-opts" style="margin-top:.8rem">${opts}</div>
          ${c.q.info ? `<div class="info-box" style="margin-top:1rem"><span class="info-icon">${Icon('bulb')}</span><div><strong>معلومة إثرائية:</strong> ${esc(c.q.info)}</div></div>` : (c.q.source ? `<p class="hint" style="margin-top:.8rem">المصدر: ${esc(c.q.source)}</p>` : '')}
        </div>`;
    }
    const ranked = st.teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.score - a.t.score);
    root.innerHTML = head + qCard + `
      <div class="presenter-card">
        <p class="hint" style="margin-top:0">النقاط</p>
        <div class="presenter-scores">${ranked.map(({ t }) => `<div style="--team-color:${t.color}"><span>${t.icon} ${esc(t.name)}</span><span>${fmt(t.score)}</span></div>`).join('')}</div>
      </div>`;
  }

  addEventListener('storage', e => { if (e.key === KEY) render(); });
  setInterval(render, 1000); // احتياط إن فات حدث
  render();
})();
