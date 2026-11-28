/* مؤثرات صوتية مولّدة بالكامل عبر Web Audio API — لا ملفات خارجية */
window.Sound = (function () {
  const MUTE_KEY = 'bosala_mute_v1';
  let ctx = null;
  let muted = localStorage.getItem(MUTE_KEY) === '1';

  function ac() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* نغمة واحدة مع غلاف صوتي ناعم */
  function tone(freq, start, dur, { type = 'sine', vol = 0.18, slideTo = null } = {}) {
    const c = ac();
    if (!c) return;
    const t0 = c.currentTime + start;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  const sounds = {
    click() { tone(660, 0, 0.08, { type: 'triangle', vol: 0.1 }); },
    open() {
      tone(392, 0, 0.12, { type: 'triangle' });
      tone(523, 0.08, 0.16, { type: 'triangle' });
    },
    correct() {
      [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, { type: 'triangle', vol: 0.2 }));
    },
    wrong() {
      tone(220, 0, 0.35, { type: 'sawtooth', vol: 0.12, slideTo: 110 });
      tone(165, 0.05, 0.35, { type: 'square', vol: 0.05, slideTo: 90 });
    },
    tick() { tone(1000, 0, 0.05, { type: 'square', vol: 0.06 }); },
    timeout() {
      tone(440, 0, 0.18, { type: 'square', vol: 0.1 });
      tone(330, 0.2, 0.18, { type: 'square', vol: 0.1 });
      tone(220, 0.4, 0.35, { type: 'square', vol: 0.1 });
    },
    power() {
      tone(300, 0, 0.25, { type: 'sine', vol: 0.15, slideTo: 1200 });
      tone(900, 0.12, 0.2, { type: 'triangle', vol: 0.08 });
    },
    freeze() {
      [1568, 1319, 1175, 988].forEach((f, i) => tone(f, i * 0.06, 0.3, { type: 'sine', vol: 0.09 }));
    },
    treasure() {
      [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, i * 0.07, 0.3, { type: 'triangle', vol: 0.14 }));
    },
    steal() {
      tone(200, 0, 0.15, { type: 'sawtooth', vol: 0.1, slideTo: 800 });
      tone(800, 0.15, 0.12, { type: 'square', vol: 0.06 });
    },
    buzz() {
      tone(880, 0, 0.18, { type: 'square', vol: 0.16 });
      tone(1320, 0, 0.18, { type: 'square', vol: 0.08 });
      tone(660, 0.16, 0.3, { type: 'sawtooth', vol: 0.12 });
    },
    victory() {
      const notes = [523, 523, 523, 659, 784, 659, 784, 1047];
      const times = [0, 0.15, 0.3, 0.45, 0.75, 1.0, 1.15, 1.35];
      notes.forEach((f, i) => tone(f, times[i], i === notes.length - 1 ? 0.8 : 0.22, { type: 'triangle', vol: 0.18 }));
    },
  };

  return {
    play(name) {
      if (muted || !sounds[name]) return;
      try { sounds[name](); } catch (e) { /* تجاهل أخطاء الصوت */ }
    },
    isMuted() { return muted; },
    toggle() {
      muted = !muted;
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
      if (!muted) ac();
      return muted;
    },
  };
})();
