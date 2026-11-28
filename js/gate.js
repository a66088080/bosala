/* شاشة كلمة المرور — حماية بسيطة لإبعاد الزوار العاديين.
 * لا تُخزَّن كلمة المرور نفسها، بل بصمتها (SHA-256) فقط.
 * تنبيه: هذه حماية خفيفة؛ الموقع ثابت وملفاته عامة، فلا تعتمد عليها لحماية أسرار.
 * لتغيير كلمة المرور شغّل:  node tools/set-password.mjs
 */
(function () {
  'use strict';
  const PASSWORD_HASH = '668319114eee466ca2272b52142b5620bf95c41cd289d7ed322372c39db9c3eb'; // تُكتب تلقائياً بواسطة tools/set-password.mjs — فارغة = بدون كلمة مرور
  const SALT = 'bosala-gate-v1:';
  const OK_KEY = 'bosala_gate_ok_v1';

  if (!PASSWORD_HASH) return;
  try { if (localStorage.getItem(OK_KEY) === PASSWORD_HASH) return; } catch (e) { }

  const root = document.documentElement;
  root.classList.add('gated');
  const style = document.createElement('style');
  style.textContent = `
    html.gated body > *:not(.gate) { visibility: hidden !important; }
    html.gated body { overflow: hidden !important; }
    .gate { position: fixed; inset: 0; z-index: 9999; display: grid; place-items: center; padding: 1rem;
      font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; color: #f4f2ff; direction: rtl;
      background: radial-gradient(900px 600px at 80% -10%, rgba(167,139,250,.25), transparent 60%),
                  linear-gradient(160deg, #0b1026, #1a1145 55%, #070b1d); }
    .gate-card { width: min(420px, 100%); padding: 1.8rem 1.5rem; border-radius: 22px; text-align: center;
      background: rgba(255,255,255,.06); border: 1px solid rgba(255,255,255,.12); box-shadow: 0 18px 50px rgba(0,0,0,.45); }
    .gate-logo { width: 4rem; height: 4rem; margin: 0 auto .6rem; }
    .gate-card h1 { margin: 0; font-size: 1.6rem; font-weight: 900;
      background: linear-gradient(90deg, #ffdf7e, #f5c542, #2dd4bf); -webkit-background-clip: text; background-clip: text; color: transparent; }
    .gate-card p { margin: .3rem 0 1.2rem; color: #b7b3d6; }
    .gate-card input { width: 100%; box-sizing: border-box; padding: .8rem 1rem; border-radius: 12px; font: inherit; font-size: 1.05rem;
      color: #f4f2ff; background: rgba(0,0,0,.3); border: 1px solid rgba(255,255,255,.18); text-align: center; }
    .gate-card input:focus { outline: 3px solid #2dd4bf; outline-offset: 2px; }
    .gate-card label.remember input { width: auto; padding: 0; margin: 0; }
    .gate-card label.remember { display: flex; align-items: center; justify-content: center; gap: .4rem; margin: .8rem 0; color: #b7b3d6; font-size: .9rem; }
    .gate-card button { width: 100%; min-height: 48px; border: 0; border-radius: 999px; font: inherit; font-weight: 800; font-size: 1.1rem; cursor: pointer;
      color: #1d1400; background: linear-gradient(135deg, #ffdf7e, #f5c542 50%, #e8a91c); box-shadow: 0 8px 26px rgba(245,197,66,.35); }
    .gate-err { min-height: 1.4rem; margin-top: .6rem; color: #ff8da0; font-weight: 700; font-size: .9rem; }
    .gate-card.shake { animation: gate-shake .45s ease both; }
    @keyframes gate-shake { 20%,60% { transform: translateX(-8px); } 40%,80% { transform: translateX(8px); } }
    .gate-credit { margin-top: 1.2rem; font-size: .8rem; color: #8c88ad; }`;
  document.head.appendChild(style);

  async function sha256(text) {
    const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
  }

  function mount() {
    const gate = document.createElement('div');
    gate.className = 'gate';
    gate.innerHTML = `
      <form class="gate-card" autocomplete="off">
        <div class="gate-logo" aria-hidden="true">${window.LOGO_SVG || ''}</div>
        <h1>بوصلة المعرفة</h1>
        <p>هذه اللعبة خاصة — أدخل كلمة المرور للدخول</p>
        <input type="password" id="gate-pass" aria-label="كلمة المرور" placeholder="كلمة المرور" required autofocus />
        <label class="remember"><input type="checkbox" id="gate-remember" checked /> تذكّرني على هذا الجهاز</label>
        <button type="submit">دخول</button>
        <div class="gate-err" id="gate-err" role="alert"></div>
        <div class="gate-credit">تصميم أحمد الصيفي (أبو عبدالعزيز)</div>
      </form>`;
    document.body.appendChild(gate);
    const form = gate.querySelector('form');
    const input = gate.querySelector('#gate-pass');
    input.focus();
    form.addEventListener('submit', async e => {
      e.preventDefault();
      if (!window.crypto || !crypto.subtle) { gate.querySelector('#gate-err').textContent = 'المتصفح لا يدعم التحقق — افتح الموقع عبر https'; return; }
      const h = await sha256(SALT + input.value);
      if (h === PASSWORD_HASH) {
        try {
          if (gate.querySelector('#gate-remember').checked) localStorage.setItem(OK_KEY, h);
        } catch (er) { }
        gate.remove();
        root.classList.remove('gated');
      } else {
        gate.querySelector('#gate-err').textContent = 'كلمة المرور غير صحيحة';
        form.classList.remove('shake'); void form.offsetWidth; form.classList.add('shake');
        input.select();
      }
    });
  }

  if (document.body) mount();
  else document.addEventListener('DOMContentLoaded', mount);
})();
