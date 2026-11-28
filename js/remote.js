/* ربط الجوالات — جهة المضيف (شاشة اللعبة)
 * يستخدم PeerJS (اتصال مباشر بين المتصفحات عبر WebRTC) مع خادم الربط المجاني 0.peerjs.com،
 * فلا تحتاج اللعبة خادماً خاصاً بها. المكتبة تُحمَّل فقط عند فتح "ربط الجوالات"،
 * لذلك تبقى اللعبة تعمل بلا إنترنت إن لم تُستخدم هذه الميزة.
 *
 * الرسائل: المضيف ← الجوال: {type:'state', ...} | الجوال ← المضيف: {type:'hello', team, name} / {type:'buzz'} / {type:'answer', pos}
 */
window.Remote = (function () {
  const PEER_SRC = 'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js';
  const QR_SRC = 'https://unpkg.com/qrcode-generator@1.4.4/qrcode.js';
  const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // بلا أحرف ملتبسة مثل O/0 و I/1
  const ROOM_KEY = 'bosala_room_v1';

  let peer = null;
  let code = null;
  let status = 'off'; // off | connecting | ok | err
  let error = '';
  const players = []; // { id, conn, team, name }
  let onMessage = () => {};
  let onConnect = () => {};
  let onChange = () => {};
  const loaded = {};

  function load(src) {
    if (loaded[src]) return loaded[src];
    loaded[src] = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src; s.async = true; s.crossOrigin = 'anonymous';
      s.onload = resolve;
      s.onerror = () => { delete loaded[src]; reject(new Error('load failed')); };
      document.head.appendChild(s);
    });
    return loaded[src];
  }
  function newCode() {
    let c = '';
    for (let i = 0; i < 4; i++) c += ALPHABET[(Math.random() * ALPHABET.length) | 0];
    return c;
  }
  function changed() { try { onChange(); } catch (e) { /* واجهة المضيف غير جاهزة */ } }

  async function start() {
    if (peer && status !== 'err') return;
    status = 'connecting'; error = ''; changed();
    try {
      await load(PEER_SRC);
    } catch (e) {
      status = 'err'; error = 'تعذّر تحميل مكتبة الاتصال — تأكد من اتصال الجهاز بالإنترنت'; changed();
      return;
    }
    code = code || sessionStorage.getItem(ROOM_KEY) || newCode();
    open();
  }

  function open() {
    if (peer) { try { peer.destroy(); } catch (e) { } }
    peer = new window.Peer('bosala-' + code.toLowerCase(), { debug: 0 });
    peer.on('open', () => { status = 'ok'; sessionStorage.setItem(ROOM_KEY, code); changed(); });
    peer.on('error', err => {
      if (err && err.type === 'unavailable-id') { code = newCode(); open(); return; } // الرمز مستخدم: نولّد غيره
      if (err && err.type === 'peer-unavailable') return; // جوال انقطع
      status = 'err'; error = 'تعذّر الاتصال بخادم الربط (' + ((err && err.type) || 'خطأ') + ')'; changed();
    });
    peer.on('disconnected', () => { status = 'connecting'; changed(); try { peer.reconnect(); } catch (e) { } });
    peer.on('connection', conn => {
      const p = { id: conn.peer, conn, team: null, name: '' };
      conn.on('open', () => { players.push(p); try { onConnect(p); } catch (e) { } changed(); });
      conn.on('data', d => { if (d && typeof d === 'object') { try { onMessage(d, p); } catch (e) { } } });
      conn.on('close', () => { const i = players.indexOf(p); if (i >= 0) players.splice(i, 1); changed(); });
      conn.on('error', () => { });
    });
  }

  function send(p, msg) { try { if (p.conn && p.conn.open) p.conn.send(msg); } catch (e) { } }
  function broadcast(msg) { players.forEach(p => send(p, msg)); }

  async function qrSvg(text) {
    await load(QR_SRC);
    const qr = window.qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 0, scalable: true });
  }

  return {
    start, send, broadcast, qrSvg,
    status: () => status,
    error: () => error,
    code: () => code,
    isOn: () => status === 'ok' || status === 'connecting',
    players: () => players.slice(),
    playerCount: () => players.length,
    set onMessage(f) { onMessage = f; },
    set onConnect(f) { onConnect = f; },
    set onChange(f) { onChange = f; },
  };
})();
