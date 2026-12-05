/* قراءة الأسئلة بصوت عربي — عبر Web Speech API المدمجة في المتصفح (بلا إنترنت ولا مكتبات).
 * الجودة تعتمد على الأصوات المثبتة في الجهاز: Windows (صوت "Hoda"/"Naayf")، أندرويد وiOS (أصوات Google/Apple العربية).
 */
window.Speech = (function () {
  const KEY = 'bosala_speech_v1';
  const RATE_KEY = 'bosala_speech_rate_v1';
  const synth = window.speechSynthesis;
  const supported = !!(synth && window.SpeechSynthesisUtterance);
  let enabled = supported && localStorage.getItem(KEY) !== '0'; // مفعّلة افتراضياً
  let rate = Number(localStorage.getItem(RATE_KEY)) || 0.95;
  let voice = null;
  let token = 0; // يلغي الاستدعاءات القديمة عند بدء قراءة جديدة أو الإيقاف

  function pickVoice() {
    if (!supported) return;
    const voices = synth.getVoices().filter(v => /^ar(-|_|$)/i.test(v.lang));
    // نفضّل الأصوات الخليجية ثم الأصوات عالية الجودة (Google/Microsoft Online/Natural)
    const score = v => (/SA|AE|KW|QA|BH|OM/i.test(v.lang) ? 4 : 0) + (/natural|online|neural|google|premium|enhanced/i.test(v.name) ? 2 : 0) + (v.localService ? 0 : 1);
    voice = voices.sort((a, b) => score(b) - score(a))[0] || null;
  }
  if (supported) {
    pickVoice();
    synth.addEventListener ? synth.addEventListener('voiceschanged', pickVoice) : (synth.onvoiceschanged = pickVoice);
  }

  function stop() {
    token++;
    if (supported) { try { synth.cancel(); } catch (e) { } }
  }

  /* يقرأ مقاطع متتالية؛ onDone يُستدعى مرة واحدة عند الانتهاء أو بعد مهلة أمان (بعض المتصفحات لا تطلق onend أحياناً) */
  function say(parts, onDone) {
    const list = (Array.isArray(parts) ? parts : [parts]).map(s => String(s || '').trim()).filter(Boolean);
    let done = false;
    const finish = () => { if (done) return; done = true; if (onDone) onDone(); };
    if (!supported || !enabled || !list.length) { finish(); return; }
    stop();
    const my = ++token;
    if (!voice) pickVoice();
    const totalChars = list.join(' ').length;
    const safety = setTimeout(finish, Math.min(30000, 2500 + totalChars * 95 / rate));
    list.forEach((text, i) => {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = voice ? voice.lang : 'ar-SA';
      if (voice) u.voice = voice;
      u.rate = rate;
      u.pitch = 1;
      if (i === list.length - 1) {
        u.onend = () => { if (my === token) { clearTimeout(safety); finish(); } };
        u.onerror = () => { clearTimeout(safety); finish(); };
      }
      synth.speak(u);
    });
    // Chrome يتوقف أحياناً عن القراءة بعد فترة — "نوقظه"
    const kick = setInterval(() => { if (my !== token || done) return clearInterval(kick); if (synth.paused) synth.resume(); }, 1000);
  }

  return {
    supported,
    hasArabicVoice: () => !!voice,
    voiceName: () => (voice ? `${voice.name} (${voice.lang})` : ''),
    enabled: () => enabled,
    setEnabled(v) { enabled = supported && !!v; localStorage.setItem(KEY, enabled ? '1' : '0'); if (!enabled) stop(); },
    rate: () => rate,
    setRate(r) { rate = Math.max(0.6, Math.min(1.4, Number(r) || 1)); localStorage.setItem(RATE_KEY, String(rate)); },
    say,
    stop,
  };
})();
