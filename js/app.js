/* بوصلة المعرفة — منطق اللعبة
 * المراحل: lobby (الإعداد) ← game (اللوحة والأسئلة) ← victory (التتويج)
 * تُحفظ الحالة كاملة في localStorage بعد كل تغيير.
 */
(function () {
  'use strict';

  /* ---------------- الثوابت ---------------- */
  const STATE_KEY = 'bosala_state_v1';
  const CUSTOM_KEY = 'bosala_custom_v1';
  const MAX_TEAMS = 6;
  const KIDS_MAX_TEAMS = 3; // مسابقة الصغار: 3 فرق كحد أقصى
  const KIDS_CARD_OPTIONS = [16, 32];
  const MIN_TEAMS = 2;
  const CARDS_PER_LEVEL = 2;
  const TIMER_OPTIONS = [20, 30, 45, 60];

  const CATS = [
    { id: 'islamic', name: 'ثقافة إسلامية', icon: Icon('mosque'), desc: 'القرآن • السيرة • التاريخ • الفقه' },
    { id: 'geo', name: 'جغرافيا وعالم', icon: Icon('globe'), desc: 'عواصم • معالم • بحار وأنهار • دول' },
    { id: 'general', name: 'ثقافة عامة', icon: Icon('bulb'), desc: 'علوم • تاريخ • أدب • اختراعات' },
  ];
  // مواد الصغار (أقل من 12 سنة) وربطها بأعمدة اللوحة
  const KID_SUBJECTS = [
    { id: 'k_math', name: 'رياضيات', icon: Icon('math') },
    { id: 'k_physics', name: 'فيزياء وعلوم', icon: Icon('atom') },
    { id: 'k_bio', name: 'أحياء', icon: Icon('leaf') },
    { id: 'k_sharia', name: 'تربية إسلامية', icon: Icon('quran') },
  ];
  const BOARD_TO_KIDS = {
    islamic: ['k_sharia'],
    geo: ['k_physics', 'k_bio'],
    general: ['k_math', 'k_physics', 'k_bio'],
  };
  const isKidCat = c => typeof c === 'string' && c.startsWith('k_');
  // أعمدة لوحة مسابقة الصغار
  const KID_COLUMNS = [
    { id: 'k_math', name: 'رياضيات', icon: Icon('math'), desc: 'جمع وضرب • أنماط • ألغاز' },
    { id: 'k_physics', name: 'علوم وفيزياء', icon: Icon('atom'), desc: 'ضوء • حرارة • مغناطيس • فضاء' },
    { id: 'k_bio', name: 'أحياء', icon: Icon('leaf'), desc: 'حيوانات • نباتات • جسم الإنسان' },
    { id: 'k_sharia', name: 'تربية إسلامية', icon: Icon('quran'), desc: 'أنبياء • عبادات • آداب' },
  ];
  const DEFAULT_KID_NAMES = ['فريق البراعم', 'فريق الأشبال', 'فريق العباقرة الصغار', 'فريق المكتشفين', 'فريق النجوم الصغيرة', 'فريق الفراشات'];
  const SEEN_KEY = 'bosala_seen_v1';
  const LEVELS = [
    { points: 100, label: 'سهل' },
    { points: 200, label: 'متوسط' },
    { points: 300, label: 'صعب' },
    { points: 500, label: 'تحدي النخبة' },
  ];
  const COLORS = ['#f5c542', '#2dd4bf', '#a78bfa', '#f472b6', '#60a5fa', '#fb923c', '#4ade80', '#f87171'];
  const ICONS = ['🦅', '🐪', '🦁', '🐎', '🌙', '⭐', '🚀', '🧭', '🔥', '🌊', '🦉', '💎', '🏹', '🌴', '⚡', '🐬'];
  const DEFAULT_NAMES = ['فريق الصقور', 'فريق النجوم', 'فريق البوصلة', 'فريق الأمواج', 'فريق القمر', 'فريق الرواد'];
  const LETTERS = ['أ', 'ب', 'ج', 'د'];
  const POWERS = {
    double: { icon: Icon('flame'), name: 'مضاعفة x2', hint: 'تضاعف نقاط السؤال الحالي — فعّلها قبل اختيار الإجابة' },
    fifty: { icon: Icon('scissors'), name: 'حذف إجابتين', hint: 'تحذف خيارين خاطئين (أو خياراً واحداً في الأسئلة ثلاثية الخيارات)' },
    swap: { icon: Icon('swap'), name: 'تبديل السؤال', hint: 'تستبدل السؤال الحالي بسؤال احتياطي من نفس الفئة' },
    freeze: { icon: Icon('snow'), name: 'تجميد الوقت', hint: 'استخدمها على اللوحة قبل أن يفتح الخصم سؤاله لتقليص وقته إلى النصف' },
    steal: { icon: Icon('bolt'), name: 'سرقة السؤال', hint: 'إذا أخطأ صاحب الدور أو انتهى وقته، اخطف السؤال وحاول الإجابة' },
  };
  const POWER_KEYS = Object.keys(POWERS);
  const RING_C = 2 * Math.PI * 26; // محيط دائرة المؤقت

  /* ---------------- أوضاع اللعب ---------------- */
  const MODES = {
    board: {
      name: 'لوحة البوصلة', icon: 'grid',
      desc: 'لوحة أسئلة بثلاث فئات وأربعة مستويات صعوبة، مع أدوات خاصة لكل فريق وبطاقة كنز مخفية.',
      meta: ['2–6 فرق', '24 بطاقة', 'أدوات خاصة', 'بالدور'],
    },
    boxes: {
      name: 'صناديق الحظ', icon: 'gift',
      desc: 'صناديق مرقّمة أغلبها أسئلة، وبينها مفاجآت: هدية وقنبلة وسرقة ودور إضافي وسؤال مضاعف وعجلة حظ.',
      meta: ['2–6 فرق', '24–48 صندوقاً', 'مفاجآت', 'بالدور'],
    },
    kids: {
      name: 'مسابقة الصغار', icon: 'kid',
      desc: 'لوحة خاصة بالصغار أقل من 12 سنة: رياضيات وعلوم وأحياء وتربية إسلامية، بأسئلة تناسب أعمارهم، وحتى 3 فرق.',
      meta: ['2–3 فرق', '16 أو 32 بطاقة', 'أسئلة الصغار', 'بالدور'],
    },
    buzz: {
      name: 'جولة الجرس', icon: 'bell',
      desc: 'سؤال واحد للجميع، وأسرع فريق يضغط الجرس يجيب: من لوحة المفاتيح أو الشاشة أو الجوال.',
      meta: ['2–6 فرق', '10–20 سؤالاً', 'سرعة', 'الجوالات'],
    },
  };
  // أزرار الجرس على لوحة المفاتيح: مفاتيح متباعدة، تُقرأ بالرمز الفيزيائي فتعمل مع أي تخطيط (عربي/إنجليزي)
  const BUZZ_KEYS = [
    { code: 'KeyA', label: 'A' }, { code: 'KeyL', label: 'L' }, { code: 'KeyQ', label: 'Q' },
    { code: 'KeyP', label: 'P' }, { code: 'KeyZ', label: 'Z' }, { code: 'KeyM', label: 'M' },
  ];
  const BOX_SURPRISES = {
    gift: { icon: 'gift', title: 'هدية!', text: 'صندوق هدايا: نقاط مجانية لفريقكم.', good: true },
    bomb: { icon: 'bomb', title: 'قنبلة!', text: 'انفجر الصندوق وخسرتم بعض النقاط.', good: false },
    thief: { icon: 'mask', title: 'لص الصناديق!', text: 'تسرقون نقاطاً من الفريق المتصدر.', good: true },
    extra: { icon: 'repeat', title: 'دور إضافي!', text: 'تلعبون مرة أخرى بعد هذا الصندوق.', good: true },
    double: { icon: 'flame', title: 'سؤال مضاعف!', text: 'سؤال قادم بنقاط مضاعفة.', good: true },
    wheel: { icon: 'spin', title: 'عجلة الحظ!', text: 'دوّروا العجلة لتعرفوا كم تربحون.', good: true },
  };
  const BOX_COUNTS = [24, 36, 48];
  const BUZZ_COUNTS = [10, 15, 20];

  /* ---------------- أدوات مساعدة ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const shuffle = arr => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const uid = () => Math.random().toString(36).slice(2, 10);
  const catOf = id => CATS.find(c => c.id === id) || KID_SUBJECTS.find(c => c.id === id) || CATS[0];
  const levelOf = p => LEVELS.find(l => l.points === p) || LEVELS[0];
  // أرقام غربية (0-9): أوضح من بعيد على شاشات العرض، والصفر العربي (٠) يبدو كنقطة بالخط العريض
  const fmt = n => Number(n).toLocaleString('en-US');

  function loadJSON(key, fallback) {
    try { const v = JSON.parse(localStorage.getItem(key)); return v ?? fallback; } catch (e) { return fallback; }
  }
  function save() {
    try { localStorage.setItem(STATE_KEY, JSON.stringify(state)); } catch (e) { /* التخزين ممتلئ أو معطّل */ }
    scheduleSync();
  }
  // مزامنة الحالة العامة (دون الإجابة الصحيحة قبل كشفها) مع الجوالات المرتبطة
  let syncTimer = null;
  function scheduleSync() {
    if (!window.Remote || !Remote.playerCount()) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => Remote.broadcast(publicState()), 120);
  }
  function saveCustom() {
    try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(customQuestions)); } catch (e) { }
  }

  /* ---------------- الحالة ---------------- */
  function freshProgress() {
    return {
      score: 0,
      powers: { double: true, fifty: true, swap: true, freeze: true, steal: true },
      stats: { correct: 0, wrong: 0, correctTime: 0, powersUsed: 0, steals: 0 },
    };
  }
  function defaultName(existing, kids) {
    const usedNames = existing.map(t => t.name);
    return (kids ? DEFAULT_KID_NAMES : DEFAULT_NAMES).find(n => !usedNames.includes(n)) || `فريق ${existing.length + 1}`;
  }
  function makeTeam(existing = [], kids = false) {
    const i = existing.length;
    const usedColors = existing.map(t => t.color);
    const usedIcons = existing.map(t => t.icon);
    return {
      id: uid(),
      kids,
      name: defaultName(existing, kids),
      color: COLORS.find(c => !usedColors.includes(c)) || COLORS[i % COLORS.length],
      icon: ICONS.find(c => !usedIcons.includes(c)) || ICONS[i % ICONS.length],
      ...freshProgress(),
    };
  }
  function freshState() {
    const teams = [];
    teams.push(makeTeam(teams));
    teams.push(makeTeam(teams));
    return {
      version: 1,
      phase: 'home',
      mode: 'board',
      settings: { timer: 30, customEnabled: false, stealMode: 'half', boxesCount: 36, buzzCount: 15 },
      teams,
      board: [],
      boxes: [],
      buzz: null,
      extraTurn: false,
      surprise: null,
      usedQids: [],
      turn: 0,
      freeze: null, // { target, by }
      current: null,
      startedAt: null,
    };
  }

  let customQuestions = loadJSON(CUSTOM_KEY, []);
  if (!Array.isArray(customQuestions)) customQuestions = [];
  let state = loadJSON(STATE_KEY, null);
  if (!state || state.version !== 1 || !Array.isArray(state.teams) || state.teams.length < MIN_TEAMS) state = freshState();
  // ترحيل الحالات المحفوظة قبل إضافة الأوضاع
  if (!MODES[state.mode]) state.mode = 'board';
  state.settings = { boxesCount: 36, buzzCount: 15, ...state.settings };
  if (!Array.isArray(state.boxes)) state.boxes = [];
  state.settings = { kidsCards: 16, ...state.settings };
  const gameBroken = ((state.mode === 'board' || state.mode === 'kids') && !(state.board && state.board.length))
    || (state.mode === 'boxes' && !state.boxes.length)
    || (state.mode === 'buzz' && !state.buzz);
  if (state.phase === 'game' && gameBroken) state.phase = 'lobby';
  if (state.current && !state.current.source) { // سؤال مفتوح محفوظ بصيغة ما قبل الأوضاع
    const card = (state.board || []).find(b => b.id === state.current.cardId);
    if (card) Object.assign(state.current, { source: 'board', refId: card.id, cat: card.cat, level: card.level, treasure: card.treasure });
    else state.current = null;
  }
  // إعادة ألوان الفرق المحفوظة بلوحة "ورق وحبر" المؤقتة إلى لوحة الهوية الأصلية
  const PAPER_COLORS = ['#ffb800', '#1f9d6b', '#4a82ff', '#ff5a36', '#9b5de5', '#00b4c6', '#f15bb5', '#8ac926'];
  state.teams.forEach(t => { const k = PAPER_COLORS.indexOf(String(t.color).toLowerCase()); if (k >= 0) t.color = COLORS[k]; });

  // الحقول المؤقتة لنموذج السؤال المخصص (لا تحتاج للحفظ)
  const draft = { cat: 'islamic', level: 100 };

  /* ---------------- بنك الأسئلة ---------------- */
  const KIDS_BANK = () => window.KIDS_QUESTIONS || [];

  /* ---------- مصادر الأسئلة الخارجية (مضمّنة كملفات محلية) ---------- */
  const SOURCES = {
    mmlu: { name: 'ArabicMMLU', desc: 'اختبارات مدرسية حقيقية من دول عربية — كل الفئات + أسئلة الصغار', license: 'CC BY-NC 4.0', url: 'https://huggingface.co/datasets/MBZUAI/ArabicMMLU' },
    islamicquiz: { name: 'IslamicQuizAPI', desc: 'أسئلة شرعية (عقيدة، فقه، حديث، تفسير، سيرة) — إجاباتها من الدرر السنية', license: 'MIT', url: 'https://github.com/rn0x/IslamicQuizAPI' },
  };
  function expandBank(arr, origin) {
    return (arr || []).map(([id, cat, level, q, options, answer, source]) => ({ id, cat, level, q, options, answer, info: '', source, origin }));
  }
  const EXTERNAL = {
    mmlu: expandBank(window.MMLU_QUESTIONS, 'mmlu'),
    islamicquiz: expandBank(window.ISLAMICQUIZ_QUESTIONS, 'islamicquiz'),
  };
  const BANNED_KEY = 'bosala_banned_v1';
  let banned = new Set(loadJSON(BANNED_KEY, []));
  function banQuestion(id) {
    banned.add(id);
    try { localStorage.setItem(BANNED_KEY, JSON.stringify([...banned])); } catch (e) { }
  }
  function sourceOn(key) { return !state.settings.sources || state.settings.sources[key] !== false; }
  function externalFor(kids) {
    return Object.keys(EXTERNAL).filter(sourceOn).flatMap(k => EXTERNAL[k].filter(q => isKidCat(q.cat) === kids));
  }
  function customFor(kids) {
    if (!state.settings.customEnabled) return [];
    return customQuestions.filter(q => isKidCat(q.cat) === kids).map(q => ({ ...q, custom: true }));
  }
  const notBanned = q => !banned.has(q.id);
  /* أسئلة الكبار (تُبنى منها اللوحة) */
  function allQuestions() { return [...window.BUILTIN_QUESTIONS, ...externalFor(false), ...customFor(false)].filter(notBanned); }
  /* أسئلة الصغار (تُعرض لفرق الصغار) */
  function kidsQuestions() { return [...KIDS_BANK(), ...externalFor(true), ...customFor(true)].filter(notBanned); }
  function findQuestion(id) {
    return window.BUILTIN_QUESTIONS.find(q => q.id === id) || KIDS_BANK().find(q => q.id === id)
      || EXTERNAL.mmlu.find(q => q.id === id) || EXTERNAL.islamicquiz.find(q => q.id === id)
      || customQuestions.find(q => q.id === id) || null;
  }
  const optionIndexes = q => q.options.map((_, i) => i);

  /* ---------- سجل الأسئلة المطروحة: لا تكرار بين الجولات ---------- */
  let seen = loadJSON(SEEN_KEY, {});
  if (!seen || typeof seen !== 'object' || Array.isArray(seen)) seen = {};
  function markSeen(id) {
    seen[id] = Date.now();
    try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (e) { }
  }
  function resetSeen() {
    seen = {};
    try { localStorage.removeItem(SEEN_KEY); } catch (e) { }
  }
  /* يختار n أسئلة: غير المطروحة أولاً، ثم الأقدم طرحاً.
   * بين غير المطروحة: المخصصة أولاً، ثم مزج بين المنتقاة (بوصلة + المجالس) والمصادر الخارجية
   * بنسبة 50٪ تقريباً، حتى لا تغرق آلاف الأسئلة الخارجية الأسئلة المنتقاة ذات المعلومات الإثرائية. */
  const PREFERRED_SHARE = 0.5;
  const isPreferred = q => !q.origin || q.origin === 'majlis';
  function pickFresh(list, n) {
    const unseen = list.filter(q => !seen[q.id]);
    const old = list.filter(q => seen[q.id]).sort((a, b) => seen[a.id] - seen[b.id]);
    const custom = shuffle(unseen.filter(q => q.custom));
    const preferred = shuffle(unseen.filter(q => !q.custom && isPreferred(q)));
    const external = shuffle(unseen.filter(q => !q.custom && !isPreferred(q)));
    const mixed = [];
    while (preferred.length || external.length) {
      const fromPreferred = preferred.length && (!external.length || Math.random() < PREFERRED_SHARE);
      mixed.push(fromPreferred ? preferred.shift() : external.shift());
      if (custom.length + mixed.length >= n) break;
    }
    return [...custom, ...mixed, ...old].slice(0, n);
  }
  function freshCount(list) { return list.filter(q => !seen[q.id]).length; }

  /* سؤال للصغار يناسب عمود اللوحة ومستواها */
  function pickKidsQuestion(boardCat, level) {
    const all = kidsQuestions();
    const pool = all.filter(q => !state.usedQids.includes(q.id));
    const subs = isKidCat(boardCat) ? [boardCat] : (BOARD_TO_KIDS[boardCat] || []);
    const tiers = [
      q => subs.includes(q.cat) && q.level === level,
      q => q.level === level,
      q => subs.includes(q.cat),
      () => true,
    ];
    for (const t of tiers) {
      const list = pool.filter(t);
      if (list.length) return pickFresh(list, 1)[0];
    }
    return all.length ? pickFresh(all, 1)[0] : null;
  }

  function boardCats() { return state.mode === 'kids' ? KID_COLUMNS : CATS; }
  function maxTeams() { return state.mode === 'kids' ? KIDS_MAX_TEAMS : MAX_TEAMS; }

  function buildBoard() {
    const kidsMode = state.mode === 'kids';
    const pool = kidsMode ? kidsQuestions() : allQuestions();
    const perLevel = kidsMode ? (state.settings.kidsCards === 32 ? 2 : 1) : CARDS_PER_LEVEL;
    const board = [];
    const taken = [];
    boardCats().forEach(cat => LEVELS.forEach(lv => {
      const cands = pool.filter(q => q.cat === cat.id && q.level === lv.points);
      const picks = pickFresh(cands, perLevel);
      picks.forEach(q => {
        taken.push(q.id);
        board.push({ id: uid(), cat: cat.id, level: lv.points, qid: q.id, opened: false, treasure: false, winner: null });
      });
    }));
    if (board.length) board[(Math.random() * board.length) | 0].treasure = true;
    state.board = board;
    state.usedQids = taken;
  }

  /* سؤال احتياطي: نفس الفئة والمستوى أولاً، ثم أي مستوى من نفس الفئة */
  function findReplacement(cat, level) {
    const pool = allQuestions().filter(q => q.cat === cat && !state.usedQids.includes(q.id));
    const same = pool.filter(q => q.level === level);
    const list = same.length ? same : pool;
    return list.length ? pickFresh(list, 1)[0] : null;
  }

  /* ---------------- واجهة عامة: تنبيهات وتأكيد ---------------- */
  function toast(msg, type = 'info') {
    const root = $('#toast-root');
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => el.classList.add('out'), 2600);
    setTimeout(() => el.remove(), 3100);
  }

  function confirmDialog(message, onYes, yesLabel = 'نعم، تأكيد') {
    const wrap = document.createElement('div');
    wrap.className = 'modal-backdrop confirm-backdrop';
    wrap.innerHTML = `
      <div class="modal confirm-modal" role="dialog" aria-modal="true">
        <p class="confirm-text">${esc(message)}</p>
        <div class="confirm-actions">
          <button class="btn btn-danger" data-yes>${esc(yesLabel)}</button>
          <button class="btn btn-ghost" data-no>تراجع</button>
        </div>
      </div>`;
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.querySelector('[data-yes]').onclick = () => { close(); onYes(); };
    wrap.querySelector('[data-no]').onclick = close;
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    wrap.querySelector('[data-yes]').focus();
  }

  /* ---------------- الشريط العلوي ---------------- */
  function renderTopbar() {
    const muted = Sound.isMuted();
    const phones = window.Remote ? Remote.playerCount() : 0;
    let html = '';
    if (state.phase === 'game') {
      html += `<button class="btn btn-ghost btn-sm" data-action="end-early" title="إنهاء اللعبة الآن وعرض النتائج">${Icon('flag')}<span class="hide-sm">إنهاء مبكراً</span></button>`;
      html += `<button class="btn btn-ghost btn-sm" data-action="to-lobby-confirm" title="العودة لإعداد الفرق">${Icon('sliders')}<span class="hide-sm">الإعداد</span></button>`;
    }
    html += `<button class="icon-btn" data-action="open-wheel" title="عجلة القرعة" aria-label="عجلة القرعة">${Icon('spin')}</button>`;
    html += `<button class="icon-btn" data-action="open-presenter" title="شاشة المقدّم: نافذة منفصلة تُظهر الإجابة للمقدّم فقط" aria-label="شاشة المقدّم">${Icon('monitor')}</button>`;
    html += `<button class="icon-btn ${phones ? 'on' : ''}" data-action="open-remote" title="ربط الجوالات${phones ? ` (${phones} متصل)` : ''}" aria-label="ربط الجوالات">${Icon('phone')}</button>`;
    if (Speech.supported) html += `<button class="icon-btn ${Speech.enabled() ? 'on' : ''}" data-action="toggle-speech" aria-pressed="${Speech.enabled()}" title="${Speech.enabled() ? 'إيقاف قراءة الأسئلة بصوت' : 'تشغيل قراءة الأسئلة بصوت'}" aria-label="قراءة الأسئلة بصوت">${Icon(Speech.enabled() ? 'speak' : 'speakOff')}</button>`;
    html += `<button class="icon-btn" data-action="toggle-fullscreen" title="ملء الشاشة" aria-label="ملء الشاشة">${Icon('expand')}</button>`;
    html += `<button class="icon-btn" data-action="toggle-mute" aria-pressed="${muted}" title="${muted ? 'تشغيل الصوت' : 'كتم الصوت'}" aria-label="${muted ? 'تشغيل الصوت' : 'كتم الصوت'}">${Icon(muted ? 'mute' : 'volume')}</button>`;
    $('#topbar-actions').innerHTML = html;
  }

  /* ---------------- الصفحة الرئيسية: اختيار وضع اللعب ---------------- */
  function coverHTML(mode, title) {
    const t = esc(title || MODES[mode].name);
    if (mode === 'boxes') return `<div class="cover cover-boxes"><span class="cover-title">${t}</span><div class="gift-row"><i></i><i></i><i></i><i></i><i></i></div></div>`;
    if (mode === 'buzz') return `<div class="cover cover-buzz"><span class="cover-title">${t}</span><div class="bell"></div></div>`;
    if (mode === 'kids') return `<div class="cover cover-kids"><span class="cover-title">${t}</span><div class="kid-row"><i>+</i><i>؟</i><i>★</i><i>×</i><i>☾</i></div></div>`;
    const pts = [100, 200, 300, 500, 200, 100, 300, 500, 100, 200, 500, 300];
    return `<div class="cover cover-board"><span class="cover-title">${t}</span><div class="mini-grid">${pts.map(p => `<i>${p}</i>`).join('')}</div></div>`;
  }

  function renderHome() {
    const total = allQuestions().length + kidsQuestions().length;
    const modeCards = Object.entries(MODES).map(([k, m], i) => `
      <button class="mode-card" data-action="choose-mode" data-mode="${k}" style="--i:${i}" aria-label="العب ${m.name}">
        ${coverHTML(k)}
        <div class="mode-body">
          <h3>${Icon(m.icon)}${m.name}</h3>
          <p>${m.desc}</p>
          <div class="mode-meta">${m.meta.map(x => `<span>${x}</span>`).join('')}</div>
        </div>
      </button>`).join('');
    const tools = [
      ['open-wheel', 'spin', 'عجلة القرعة', 'من يبدأ؟ من يُسأل؟ قرعة على الفرق أو أسماء تكتبها'],
      ['open-remote', 'phone', 'ربط الجوالات', 'كل فريق يضغط الجرس ويجيب من جواله عبر رمز QR'],
      ['open-presenter', 'monitor', 'شاشة المقدّم', 'نافذة منفصلة تُظهر الإجابة الصحيحة للمقدّم فقط'],
      ['toggle-fullscreen', 'expand', 'ملء الشاشة', 'للعرض على التلفاز أو جهاز العرض في المجلس'],
    ];
    $('#app').innerHTML = `
      <section class="home fade-in">
        <div class="feature">
          <div class="feature-text">
            <span class="tag">${Icon('star8')}لعبة المجالس</span>
            <h2>اجمع ربعك… <span>والمعرفة علينا!</span></h2>
            <p>أوضاع لعب جماعي في الثقافة الإسلامية والجغرافيا والثقافة العامة، مع مسابقة خاصة للصغار وأكثر من ${fmt(Math.floor(total / 1000) * 1000)} سؤال.</p>
            <div class="feature-actions">
              <button class="btn btn-primary btn-lg" data-action="choose-mode" data-mode="board">${Icon('play')}يلا نلعب</button>
              <button class="btn btn-ghost btn-lg" data-action="scroll-modes">${Icon('grid')}شوف الأوضاع</button>
            </div>
          </div>
          <div class="feature-cover">${coverHTML('board', 'بوصلة المعرفة')}</div>
        </div>

        <section class="home-section" id="modes" aria-labelledby="modes-title">
          <div class="section-head">
            <span class="section-icon">${Icon('target')}</span>
            <div><h2 id="modes-title">أوضاع اللعب <span class="count">${fmt(Object.keys(MODES).length)} أوضاع</span></h2><p>اختر الوضع ثم جهّز الفرق.</p></div>
          </div>
          <div class="modes-grid">${modeCards}</div>
        </section>

        <section class="home-section" aria-labelledby="tools-title">
          <div class="section-head">
            <span class="section-icon">${Icon('toolbox')}</span>
            <div><h2 id="tools-title">أدوات المقدّم <span class="count">${fmt(tools.length)} أدوات</span></h2><p>تعمل مع كل الأوضاع، ومتاحة دائماً من الشريط العلوي.</p></div>
          </div>
          <div class="tools-grid">
            ${tools.map(([a, ic, n, d]) => `<button class="tool-card" data-action="${a}"><span class="tool-icon">${Icon(ic)}</span><span><strong>${n}</strong><small>${d}</small></span></button>`).join('')}
          </div>
        </section>

        <div class="home-stats">
          <div><strong>+${fmt(Math.floor(total / 1000) * 1000)}</strong><span>سؤال في البنك</span></div>
          <div><strong>${fmt(Object.keys(MODES).length)}</strong><span>أوضاع لعب</span></div>
          <div><strong>${fmt(POWER_KEYS.length)}</strong><span>أدوات خاصة لكل فريق</span></div>
          <div><strong>${fmt(kidsQuestions().length)}</strong><span>سؤال للصغار</span></div>
        </div>
      </section>`;
  }

  /* ---------------- شاشة الإعداد ---------------- */
  function rulesHTML(m) {
    if (m === 'buzz') {
      return `<div class="panel-title"><h3>${Icon('bell')}قواعد جولة الجرس</h3></div>
        <ul class="rules-list">
          <li><span class="rule-icon">${Icon('bell')}</span><div><strong>اضغطوا الجرس</strong><p>لكل فريق مفتاح على لوحة المفاتيح (${BUZZ_KEYS.slice(0, state.teams.length).map(k => k.label).join(' / ')})، وزر كبير على الشاشة، ويمكن الضغط من الجوال بعد الربط.</p></div></li>
          <li><span class="rule-icon">${Icon('check')}</span><div><strong>أسرع فريق يجيب</strong><p>لديه 10 ثوانٍ. الإجابة الصحيحة تمنح نقاط السؤال (100–500 حسب صعوبته).</p></div></li>
          <li><span class="rule-icon">${Icon('x')}</span><div><strong>الخطأ يُقصيكم من السؤال</strong><p>ويُفتح الجرس للفرق الباقية حتى يجيب أحدهم أو ينتهي الوقت.</p></div></li>
          <li><span class="rule-icon">${Icon('kid')}</span><div><strong>مع فرق الصغار</strong><p>إن كانت كل الفرق صغاراً فالأسئلة من بنك الصغار، وإن اختلطت فالأسئلة أسهل.</p></div></li>
        </ul>`;
    }
    const surprises = m === 'boxes'
      ? Object.values(BOX_SURPRISES).map(b => `<li><span class="rule-icon">${Icon(b.icon)}</span><div><strong>${b.title}</strong><p>${b.text}</p></div></li>`).join('')
      : `<li><span class="rule-icon">${Icon('gem')}</span><div><strong>بطاقة الكنز</strong><p>بطاقة عشوائية مخفية في اللوحة تمنح نقاطاً مضاعفة تلقائياً عند فتحها.</p></div></li>`;
    return `<div class="panel-title"><h3>${Icon('toolbox')}الأدوات الخاصة <small>مرة واحدة لكل فريق</small></h3></div>
      <ul class="rules-list">
        ${POWER_KEYS.map(k => `<li><span class="rule-icon">${POWERS[k].icon}</span><div><strong>${POWERS[k].name}</strong><p>${POWERS[k].hint}</p></div></li>`).join('')}
        ${m === 'boxes' ? `</ul><div class="panel-title" style="margin-top:1rem"><h3>${Icon('gift')}مفاجآت الصناديق <small>ربع الصناديق تقريباً</small></h3></div><ul class="rules-list">` : ''}
        ${surprises}
        <li><span class="rule-icon">${Icon('kid')}</span><div><strong>فرق الصغار</strong><p>عندما يلعب فريق الصغار، يظهر له سؤال يناسب عمره بنفس قيمة النقاط.</p></div></li>
      </ul>`;
  }

  function renderLobby() {
    const { teams, settings } = state;
    const m = state.mode;
    const mode = MODES[m];
    const teamCards = teams.map((t, i) => `
      <div class="team-edit ${t.kids ? 'is-kids' : ''}" style="--team-color:${t.color}">
        ${t.kids || m === 'kids' ? '<span class="kids-ribbon">' + Icon('kid') + 'صغار</span>' : ''}
        <div class="team-edit-head">
          <span class="team-icon big">${t.icon}</span>
          <input class="team-name-input" data-input="team-name" data-team="${i}" value="${esc(t.name)}" maxlength="24" aria-label="اسم الفريق ${i + 1}" placeholder="اسم الفريق" />
          ${teams.length > MIN_TEAMS ? `<button class="icon-btn small remove" data-action="remove-team" data-team="${i}" title="حذف الفريق" aria-label="حذف الفريق">${Icon('x')}</button>` : ''}
        </div>
        ${m === 'kids' ? '' : `<label class="switch kids-switch">
          <input type="checkbox" data-input="team-kids" data-team="${i}" ${t.kids ? 'checked' : ''} />
          <span class="slider" aria-hidden="true"></span>
          <span>فريق صغار <small>أقل من 12 سنة</small></span>
        </label>
        ${t.kids ? '<p class="hint kids-hint">أسئلتهم من: الرياضيات • الفيزياء • الأحياء • التربية الإسلامية</p>' : ''}`}
        <div class="pick-label">اللون المميز</div>
        <div class="color-row">
          ${COLORS.map(c => `<button class="color-dot ${c === t.color ? 'active' : ''}" style="--c:${c}" data-action="team-color" data-team="${i}" data-value="${c}" aria-label="اختيار اللون"></button>`).join('')}
        </div>
        <div class="pick-label">الشعار</div>
        <div class="icon-row">
          ${ICONS.map(ic => `<button class="icon-pick ${ic === t.icon ? 'active' : ''}" data-action="team-icon" data-team="${i}" data-value="${ic}" aria-label="اختيار الشعار ${ic}">${ic}</button>`).join('')}
        </div>
      </div>`).join('');

    const addCard = teams.length < maxTeams()
      ? `<div class="add-team-card">
          ${m === 'kids' ? '' : `<button class="add-btn" data-action="add-team"><span class="plus">${Icon('plus')}</span><span>إضافة فريق كبار</span></button>`}
          <button class="add-btn kids" data-action="add-kids-team"><span class="plus">${Icon('kid')}</span><span>إضافة فريق صغار</span><small>أقل من 12 سنة</small></button>
          <small class="add-count">${teams.length} من ${maxTeams()}${m === 'kids' ? ' — الحد الأقصى لمسابقة الصغار' : ''}</small>
        </div>`
      : '';

    const adultAll = allQuestions();
    const kidsAll = kidsQuestions();
    const seenCount = Object.keys(seen).length;

    const seg = (key, options) => `
      <div class="seg" role="radiogroup">
        ${options.map(o => `<button role="radio" aria-checked="${settings[key] === o.value}" class="${settings[key] === o.value ? 'active' : ''}" data-action="set" data-key="${key}" data-value="${o.value}">${o.label}</button>`).join('')}
      </div>`;

    const customBox = settings.customEnabled ? renderCustomBox() : '';

    $('#app').innerHTML = `
      <section class="lobby fade-in">
        <div class="hero">
          <div class="mode-pill">${Icon(mode.icon)}<span>${mode.name}</span><button class="btn btn-ghost btn-sm" data-action="go-home">${Icon('home')}تغيير الوضع</button></div>
          <h2>جهّزوا فرقكم وانطلقوا!</h2>
          <p>${mode.desc}</p>
        </div>

        <div class="panel">
          <div class="panel-title"><h3>${Icon('users')}الفرق المشاركة</h3><span class="badge">${teams.length} / ${maxTeams()}</span></div>
          <div class="teams-grid">${teamCards}${addCard}</div>
        </div>

        <div class="lobby-cols">
          <div class="panel">
            <div class="panel-title"><h3>${Icon('sliders')}إعدادات الجولة</h3></div>
            ${m === 'boxes' ? `<div class="setting">
              <label>عدد الصناديق</label>
              ${seg('boxesCount', BOX_COUNTS.map(v => ({ value: v, label: `${fmt(v)} صندوقاً` })))}
            </div>` : ''}
            ${m === 'kids' ? `<div class="setting">
              <label>عدد البطاقات</label>
              ${seg('kidsCards', KIDS_CARD_OPTIONS.map(v => ({ value: v, label: `${fmt(v)} بطاقة` })))}
              <p class="hint">4 مواد × 4 مستويات، ${state.settings.kidsCards === 32 ? 'بطاقتان' : 'بطاقة'} لكل مستوى.</p>
            </div>` : ''}
            ${m === 'buzz' ? `<div class="setting">
              <label>عدد أسئلة الجولة</label>
              ${seg('buzzCount', BUZZ_COUNTS.map(v => ({ value: v, label: `${fmt(v)} سؤالاً` })))}
            </div>` : ''}
            <div class="setting">
              <label>${m === 'buzz' ? 'مدة فتح الجرس لكل سؤال' : 'مدة المؤقت لكل سؤال'}</label>
              ${seg('timer', TIMER_OPTIONS.map(v => ({ value: v, label: `${fmt(v)} ثانية` })))}
            </div>
            ${Speech.supported ? `<div class="setting">
              <label class="switch">
                <input type="checkbox" data-input="speech-toggle" ${Speech.enabled() ? 'checked' : ''} />
                <span class="slider" aria-hidden="true"></span>
                <span>قراءة الأسئلة بصوت</span>
              </label>
              ${Speech.enabled() ? `<div class="seg" role="radiogroup" aria-label="سرعة القراءة" style="margin-top:.5rem">
                ${[[0.8, 'بطيئة'], [0.95, 'عادية'], [1.15, 'سريعة']].map(([v, l]) => `<button role="radio" aria-checked="${Speech.rate() === v}" class="${Speech.rate() === v ? 'active' : ''}" data-action="speech-rate" data-value="${v}">${l}</button>`).join('')}
                <button data-action="speech-test">${Icon('speak')}تجربة</button>
              </div>` : ''}
              <p class="hint">${Speech.hasArabicVoice() ? `يُقرأ السؤال وخياراته عند فتحه، ثم الإجابة الصحيحة عند كشفها. يبدأ المؤقت بعد انتهاء القراءة. الصوت: ${esc(Speech.voiceName())}` : 'لم أجد صوتاً عربياً مثبتاً على هذا الجهاز؛ قد تكون القراءة غير واضحة. ثبّت اللغة العربية في إعدادات الكلام بالنظام.'}</p>
            </div>` : ''}
            ${m !== 'buzz' ? `<div class="setting">
              <label>مكافأة سرقة السؤال</label>
              ${seg('stealMode', [{ value: 'half', label: 'نصف النقاط' }, { value: 'full', label: 'كامل النقاط' }])}
            </div>` : ''}
            <div class="setting bank-box">
              <label>بنك الأسئلة والتنوّع</label>
              <div class="bank-stats">
                <div><strong>${fmt(freshCount(adultAll))}</strong><small>سؤال كبار جديد من ${fmt(adultAll.length)}</small></div>
                <div><strong>${fmt(freshCount(kidsAll))}</strong><small>سؤال صغار جديد من ${fmt(kidsAll.length)}</small></div>
              </div>
              <div class="sources">
                <div class="source-row on"><span class="src-check">${Icon('check')}</span><div><strong>الأسئلة المنتقاة وأسئلة المجالس <span class="src-count">${fmt([...window.BUILTIN_QUESTIONS, ...KIDS_BANK()].length)} سؤال</span></strong><small>مكتوبة ومُراجَعة يدوياً، وتأخذ نحو نصف أسئلة كل جولة</small></div></div>
                ${Object.entries(SOURCES).map(([k, s]) => `
                  <button class="source-row ${sourceOn(k) ? 'on' : ''}" data-action="toggle-source" data-source="${k}" aria-pressed="${sourceOn(k)}">
                    <span class="src-check">${sourceOn(k) ? Icon('check') : ''}</span>
                    <div><strong>${s.name} <span class="src-count">${fmt(EXTERNAL[k].length)} سؤال</span></strong><small>${s.desc} • رخصة ${s.license}</small></div>
                  </button>`).join('')}
              </div>
              <p class="hint">لا يتكرر السؤال بين الجولات: تُقدَّم الأسئلة التي لم تُطرح من قبل أولاً، وبعد نفادها تعود الأقدم طرحاً.</p>
              <div class="bank-actions">
                <button class="btn btn-ghost btn-sm" data-action="import-bank" title="استيراد ملف JSON بأسئلة إضافية">${Icon('download')}استيراد بنك أسئلة</button>
                <button class="btn btn-ghost btn-sm" data-action="export-bank" ${customQuestions.length ? '' : 'disabled'} title="حفظ أسئلتك المخصصة في ملف">${Icon('upload')}تصدير أسئلتي</button>
                <button class="btn btn-ghost btn-sm" data-action="reset-seen" ${seenCount ? '' : 'disabled'} title="اعتبار كل الأسئلة جديدة من جديد">${Icon('reset')}تصفير السجل (${fmt(seenCount)})</button>
                ${banned.size ? `<button class="btn btn-ghost btn-sm" data-action="reset-banned" title="إعادة الأسئلة التي استبعدتها أثناء اللعب">${Icon('ban')}المستبعدة (${fmt(banned.size)})</button>` : ''}
              </div>
              <input type="file" id="import-file" accept=".json,application/json" hidden />
            </div>
            <div class="setting">
              <label class="switch">
                <input type="checkbox" data-input="custom-toggle" ${settings.customEnabled ? 'checked' : ''} />
                <span class="slider" aria-hidden="true"></span>
                <span>تفعيل بنك الأسئلة المخصص</span>
              </label>
              <p class="hint">أضف أسئلتك اليدوية؛ تُقدَّم على اللوحة قبل الأسئلة المدمجة في نفس الفئة والمستوى.</p>
            </div>
            ${customBox}
          </div>

          <div class="panel rules">${rulesHTML(m)}</div>
        </div>

        <div class="start-row">
          <button class="btn btn-primary btn-xl" data-action="start">${Icon('play')}ابدأ ${mode.name}</button>
        </div>
      </section>`;
  }

  function renderCustomBox() {
    const list = customQuestions.length
      ? customQuestions.map((q, i) => `
        <li class="custom-item">
          <div>
            <span class="chip mini">${catOf(q.cat).icon} ${catOf(q.cat).name}</span>
            <span class="chip mini gold">${fmt(q.level)}</span>
            <p>${esc(q.q)}</p>
            <small>${Icon('check')}${esc(q.options[q.answer])}</small>
          </div>
          <button class="icon-btn small remove" data-action="delete-custom" data-index="${i}" aria-label="حذف السؤال">${Icon('trash')}</button>
        </li>`).join('')
      : '<li class="empty">لا توجد أسئلة مخصصة بعد.</li>';

    return `
      <div class="custom-box">
        <div class="custom-form">
          <div class="form-row">
            <select id="cf-cat" aria-label="الفئة">
              <optgroup label="أسئلة الكبار">${CATS.map(c => `<option value="${c.id}" ${draft.cat === c.id ? 'selected' : ''}>${c.name}</option>`).join('')}</optgroup>
              <optgroup label="أسئلة الصغار">${KID_SUBJECTS.map(c => `<option value="${c.id}" ${draft.cat === c.id ? 'selected' : ''}>${c.name} (صغار)</option>`).join('')}</optgroup>
            </select>
            <select id="cf-level" aria-label="المستوى">${LEVELS.map(l => `<option value="${l.points}" ${draft.level === l.points ? 'selected' : ''}>${fmt(l.points)} — ${l.label}</option>`).join('')}</select>
          </div>
          <input id="cf-q" maxlength="200" placeholder="نص السؤال" aria-label="نص السؤال" />
          <div class="cf-options">
            ${[0, 1, 2, 3].map(i => `
              <label class="cf-opt">
                <input type="radio" name="cf-correct" value="${i}" ${i === 0 ? 'checked' : ''} aria-label="الخيار ${LETTERS[i]} هو الصحيح" />
                <input id="cf-o${i}" maxlength="80" placeholder="الخيار ${LETTERS[i]}" aria-label="الخيار ${LETTERS[i]}" />
              </label>`).join('')}
          </div>
          <p class="hint">حدّد الدائرة بجانب الإجابة الصحيحة.</p>
          <input id="cf-info" maxlength="200" placeholder="معلومة إثرائية قصيرة (اختياري)" aria-label="معلومة إثرائية" />
          <button class="btn btn-secondary" data-action="add-custom">${Icon('plus')}إضافة السؤال</button>
        </div>
        <div class="custom-list-head">الأسئلة المضافة (${fmt(customQuestions.length)})</div>
        <ul class="custom-list">${list}</ul>
      </div>`;
  }

  function addCustomQuestion() {
    const q = $('#cf-q').value.trim();
    const options = [0, 1, 2, 3].map(i => $(`#cf-o${i}`).value.trim());
    const answer = Number((document.querySelector('input[name="cf-correct"]:checked') || {}).value || 0);
    const info = $('#cf-info').value.trim();
    draft.cat = $('#cf-cat').value;
    draft.level = Number($('#cf-level').value);
    if (!q) return toast('اكتب نص السؤال أولاً', 'error');
    if (options.some(o => !o)) return toast('املأ الخيارات الأربعة', 'error');
    if (new Set(options).size < 4) return toast('يجب أن تكون الخيارات مختلفة', 'error');
    customQuestions.push({ id: 'u_' + uid(), cat: draft.cat, level: draft.level, q, options, answer, info: info || 'سؤال مخصص أضافه منظّم الجولة.' });
    saveCustom();
    Sound.play('click');
    toast('تمت إضافة السؤال', 'success');
    renderLobby();
  }

  /* ---------- استيراد وتصدير بنوك الأسئلة (JSON) ---------- */
  const VALID_CATS = [...CATS, ...KID_SUBJECTS].map(c => c.id);
  function normalizeQuestion(raw) {
    if (!raw || typeof raw.q !== 'string' || !raw.q.trim()) return null;
    if (!Array.isArray(raw.options) || raw.options.length < 3 || raw.options.length > 4) return null;
    const options = raw.options.map(o => String(o ?? '').trim().slice(0, 120));
    if (options.some(o => !o) || new Set(options).size < 4) return null;
    const answer = Number(raw.answer);
    if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) return null;
    const level = Number(raw.level);
    if (!LEVELS.some(l => l.points === level) || !VALID_CATS.includes(raw.cat)) return null;
    const info = typeof raw.info === 'string' && raw.info.trim() ? raw.info.trim().slice(0, 300) : 'سؤال من بنك أسئلة مستورد.';
    return { id: 'u_' + uid(), cat: raw.cat, level, q: raw.q.trim().slice(0, 300), options, answer, info };
  }
  function importBank(file) {
    const reader = new FileReader();
    reader.onload = () => {
      let data;
      try { data = JSON.parse(reader.result); } catch (e) { return toast('الملف ليس بصيغة JSON صالحة', 'error'); }
      const list = Array.isArray(data) ? data : (data && Array.isArray(data.questions) ? data.questions : null);
      if (!list) return toast('لم أجد قائمة أسئلة داخل الملف', 'error');
      const key = q => `${q.cat}|${q.q}`;
      const existing = new Set([...customQuestions, ...window.BUILTIN_QUESTIONS, ...KIDS_BANK()].map(key));
      let added = 0, skipped = 0;
      list.forEach(raw => {
        const q = normalizeQuestion(raw);
        if (!q || existing.has(key(q))) { skipped++; return; }
        existing.add(key(q));
        customQuestions.push(q);
        added++;
      });
      saveCustom();
      if (added) { state.settings.customEnabled = true; save(); }
      toast(`تم استيراد ${fmt(added)} سؤالاً${skipped ? ` • تجاهلت ${fmt(skipped)} (غير صالح أو مكرر)` : ''}`, added ? 'success' : 'error');
      renderLobby();
    };
    reader.readAsText(file);
  }
  function exportBank() {
    const payload = { app: 'bosalat-almarifa', version: 1, questions: customQuestions.map(({ id, ...q }) => q) };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'bosala-questions.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  function startGame() {
    state.teams.forEach((t, i) => {
      t.name = (t.name || '').trim() || (t.kids ? DEFAULT_KID_NAMES : DEFAULT_NAMES)[i] || `فريق ${i + 1}`;
      Object.assign(t, freshProgress());
    });
    state.phase = 'game';
    state.turn = 0;
    state.freeze = null;
    state.current = null;
    state.surprise = null;
    state.extraTurn = false;
    state.startedAt = Date.now();
    if (state.mode === 'buzz') {
      buildBuzz();
      save();
      renderTopbar();
      toast('جولة الجرس بدأت — أسرع فريق يضغط!', 'info');
      openBuzzQuestion();
      return;
    }
    if (state.mode === 'boxes') buildBoxes(); else buildBoard();
    save();
    Sound.play('open');
    render();
    toast(`لتبدأ اللعبة! الدور الأول لـ ${state.teams[0].name}`, 'info');
  }

  /* ---------------- لوحة اللعب ---------------- */
  function powerButton(team, ti, key) {
    const p = POWERS[key];
    const available = team.powers[key];
    let usable = false;
    if (available && key === 'freeze') {
      usable = !state.current && ti !== state.turn && !state.freeze;
    }
    const cls = ['power', available ? '' : 'used', usable ? 'usable' : ''].join(' ');
    const title = `${p.name} — ${available ? p.hint : 'تم استخدامها'}`;
    return usable
      ? `<button class="${cls}" data-action="freeze" data-team="${ti}" title="${esc(title)}" aria-label="${esc(title)}">${p.icon}</button>`
      : `<span class="${cls}" title="${esc(title)}" aria-label="${esc(title)}">${p.icon}</span>`;
  }

  function renderGame() {
    if (state.mode === 'buzz') return renderBuzz();
    const { teams, board, turn } = state;
    const cur = teams[turn];
    const remaining = remainingCount();
    const total = totalCount();
    const frozenNow = state.freeze && state.freeze.target === turn;
    const linked = linkedTeams();

    const strip = teams.map((t, i) => `
      <div class="team-card ${i === turn ? 'current' : ''}" style="--team-color:${t.color}">
        ${i === turn ? '<span class="turn-flag">دورهم الآن</span>' : ''}
        ${state.freeze && state.freeze.target === i ? '<span class="freeze-flag" title="الوقت مجمّد للنصف في السؤال القادم">' + Icon('snow') + '</span>' : ''}
        ${linked.has(i) ? '<span class="phone-flag" title="مرتبط بجوال">' + Icon('phone') + '</span>' : ''}
        <div class="team-card-head">
          <span class="team-icon">${t.icon}</span>
          <div class="team-meta">
            <div class="team-name">${t.kids ? '<span class="kid-tag" title="فريق صغار — أسئلة تناسب أعمارهم">' + Icon('kid') + '</span>' : ''}${esc(t.name)}</div>
            <div class="team-score" data-score="${i}">${fmt(t.score)}</div>
          </div>
        </div>
        <div class="powers">${POWER_KEYS.map(k => powerButton(t, i, k)).join('')}</div>
      </div>`).join('');

    const cols = state.mode === 'boxes' ? '' : boardCats().map(cat => `
      <div class="cat-col cat-${cat.id}">
        <div class="cat-head">
          <span class="cat-icon">${cat.icon}</span>
          <div><h3>${cat.name}</h3><small>${cat.desc}</small></div>
        </div>
        ${LEVELS.map(lv => {
          const cards = board.filter(c => c.cat === cat.id && c.level === lv.points);
          return `
          <div class="level-row">
            <span class="level-tag lvl-${lv.points}">${lv.label}</span>
            <div class="level-cards">
              ${cards.map(c => cardHTML(c)).join('')}
            </div>
          </div>`;
        }).join('')}
      </div>`).join('');

    const ranked = teams.map((t, i) => ({ t, i })).sort((a, b) => b.t.score - a.t.score);
    const lb = ranked.map(({ t, i }, r) => `
      <li class="lb-row ${i === turn ? 'current' : ''}" style="--team-color:${t.color}">
        <span class="rank">${fmt(r + 1)}</span>
        <span class="lb-icon">${t.icon}</span>
        <div class="lb-meta">
          <span class="lb-name">${t.kids ? Icon('kid', 'ic-sm') : ''}${esc(t.name)}</span>
          <span class="lb-powers" aria-label="الأدوات المتبقية">${POWER_KEYS.filter(k => t.powers[k]).map(k => POWERS[k].icon).join('') || '—'}</span>
        </div>
        <span class="lb-score">${fmt(t.score)}</span>
      </li>`).join('');

    $('#app').innerHTML = `
      <section class="game fade-in">
        <div class="turn-banner" style="--team-color:${cur.color}">
          <div class="turn-main">
            <span class="turn-label">الدور الآن على</span>
            <span class="turn-team"><span class="turn-icon">${cur.icon}</span>${esc(cur.name)}</span>
            ${frozenNow ? `<span class="frozen-badge">${Icon('snow')}وقتكم مجمّد للنصف بواسطة ${esc(teams[state.freeze.by].name)}</span>` : ''}
          </div>
          <div class="turn-side">
            <span class="progress-text">المتبقي ${fmt(remaining)} من ${fmt(total)}</span>
            <div class="progress-bar"><span style="width:${((total - remaining) / total) * 100}%"></span></div>
          </div>
        </div>
        <p class="board-hint">${state.mode === 'boxes' ? 'اختاروا صندوقاً' : 'اختر بطاقة من اللوحة'}${state.extraTurn ? ' — ولكم دور إضافي بعده' : ''}${!state.freeze ? ' — ويمكن لأي فريق آخر استخدام التجميد الآن لتقليص وقت صاحب الدور' : ''}</p>

        <div class="teams-strip">${strip}</div>

        <div class="game-layout">
          ${state.mode === 'boxes' ? boxesHTML() : `<div class="board ${state.mode === 'kids' ? 'kids-board' : ''}">${cols}</div>`}
          <aside class="leaderboard">
            <h3>${Icon('trophy')}لوحة الصدارة</h3>
            <ol class="lb-list">${lb}</ol>
          </aside>
        </div>
      </section>`;
  }

  function boxesHTML() {
    const boxes = state.boxes.map((b, i) => {
      if (!b.opened) {
        return `<button class="box" style="--i:${i}" data-action="open-box" data-box="${b.id}" aria-label="الصندوق رقم ${b.n}"><span class="box-num">${fmt(b.n)}</span></button>`;
      }
      const sur = BOX_SURPRISES[b.result];
      const w = b.winner != null ? state.teams[b.winner] : null;
      const cls = sur ? 'surprise' : (w ? 'won' : 'lost');
      const title = sur ? `${sur.title} (${w ? w.name : ''})` : (w ? `أجاب عنه ${w.name}` : 'لم يُجب عنه أحد');
      return `<div class="box opened ${cls}" style="${w ? `--team-color:${w.color}` : ''}" title="${esc(title)}"><span class="box-res">${sur ? Icon(sur.icon) : (w ? w.icon : Icon('x'))}</span></div>`;
    }).join('');
    return `<div class="boxes-wrap">
      <div class="boxes-grid">${boxes}</div>
      <div class="box-legend">${Object.values(BOX_SURPRISES).map(b => `<span>${Icon(b.icon, 'ic-sm')}${b.title.replace('!', '')}</span>`).join('')}<span>${Icon('bulb', 'ic-sm')}والبقية أسئلة</span></div>
    </div>`;
  }

  function cardHTML(c) {
    if (!c.opened) {
      return `<button class="q-card lvl-${c.level}" style="--i:${state.board.indexOf(c)}" data-action="open-card" data-card="${c.id}" aria-label="سؤال ${fmt(c.level)} نقطة">
        <span class="pts">${fmt(c.level)}</span><span class="pts-label">نقطة</span>
      </button>`;
    }
    const w = c.winner != null ? state.teams[c.winner] : null;
    return `<div class="q-card opened ${w ? 'won' : 'lost'}" style="${w ? `--team-color:${w.color}` : ''}" title="${w ? `أجاب عنه ${esc(w.name)}` : 'لم يُجب عنه أحد'}">
      ${c.treasure ? '<span class="treasure-mark">' + Icon('gem') + '</span>' : ''}
      <span class="opened-icon">${w ? w.icon : Icon('x')}</span>
    </div>`;
  }

  /* ---------------- منطق السؤال ---------------- */
  let timerHandle = null;

  function cardById(id) { return state.board.find(c => c.id === id); }

  function openCard(cardId) {
    if (state.current) return;
    const card = cardById(cardId);
    if (!card || card.opened) return;
    const kids = !!state.teams[state.turn].kids;
    let q = null;
    if (kids) {
      // فريق الصغار: سؤال من بنك الصغار بنفس مستوى البطاقة
      q = pickKidsQuestion(card.cat, card.level);
      if (q) state.usedQids.push(q.id);
    }
    if (!q) {
      q = findQuestion(card.qid);
      if (!q) { // سؤال محذوف من البنك المخصص — نستبدله
        q = findReplacement(card.cat, card.level);
        if (!q) { card.opened = true; save(); render(); return; }
        card.qid = q.id;
        state.usedQids.push(q.id);
      }
    }
    openQuestion({ source: 'board', refId: cardId, cat: card.cat, level: card.level, treasure: card.treasure, q });
  }

  /* يفتح نافذة السؤال للفريق صاحب الدور — مشتركة بين اللوحة والصناديق */
  function openQuestion({ source, refId, cat, level, treasure, q }) {
    markSeen(q.id);
    let duration = state.settings.timer;
    let frozenBy = null;
    if (state.freeze && state.freeze.target === state.turn) {
      duration = Math.max(5, Math.round(duration / 2));
      frozenBy = state.freeze.by;
      state.freeze = null;
    }
    state.current = {
      source, refId, cardId: source === 'board' ? refId : null, cat, level, treasure: !!treasure,
      q: { ...q }, kids: isKidCat(q.cat), order: shuffle(optionIndexes(q)),
      teamIdx: state.turn, answeringIdx: state.turn,
      doubled: false, removed: [], wrongPicks: [], picked: null,
      phase: 'answer', duration, timeLeft: duration, frozenBy,
      outcome: null, awarded: 0, awardedTo: null,
    };
    save();
    renderGame();
    renderModal();
    Sound.play(treasure ? 'treasure' : 'open');
    if (treasure) setTimeout(() => Confetti.burst(60, 0.5, 0.2), 150);
    startAfterSpeech();
  }

  /* ---------- قراءة السؤال بصوت ---------- */
  const SPOKEN_LETTERS = ['ألف', 'باء', 'جيم', 'دال'];
  function questionSpeech(c) {
    return [c.q.q, ...c.order.map((oi, pos) => `${SPOKEN_LETTERS[pos]}: ${c.q.options[oi]}`)];
  }
  /* يبدأ المؤقت بعد انتهاء قراءة السؤال (إن كانت القراءة مفعّلة) حتى يكون الوقت عادلاً */
  function startAfterSpeech() {
    const c = state.current;
    if (!c) return;
    if (!Speech.enabled()) return startTimer();
    c.reading = true;
    updateTimerUI();
    Speech.say(questionSpeech(c), () => {
      if (state.current !== c) return;
      c.reading = false;
      if (!timerHandle && (c.phase === 'answer' || c.phase === 'steal' || c.phase === 'buzzing')) startTimer();
    });
  }
  function speakReveal(c) {
    if (!c || c.phase !== 'reveal' || c.revealSpoken) return;
    c.revealSpoken = true;
    Speech.say(['الإجابة الصحيحة: ' + c.q.options[c.q.answer]]);
  }

  function potentialPoints(c) {
    const pts = c.level * (c.treasure ? 2 : 1);
    if (c.phase === 'steal') return Math.round(pts * (state.settings.stealMode === 'half' ? 0.5 : 1));
    return pts * (c.doubled ? 2 : 1);
  }

  /* عدد العناصر المتبقية في الوضع الحالي (بطاقات/صناديق/أسئلة جرس) */
  function remainingCount() {
    if (state.mode === 'boxes') return state.boxes.filter(b => !b.opened).length;
    if (state.mode === 'buzz') return state.buzz ? state.buzz.qids.length - state.buzz.index : 0;
    return state.board.filter(b => !b.opened).length;
  }
  function totalCount() {
    if (state.mode === 'boxes') return state.boxes.length;
    if (state.mode === 'buzz') return state.buzz ? state.buzz.qids.length : 0;
    return state.board.length;
  }

  function stealCandidates() {
    const c = state.current;
    return state.teams.map((t, i) => ({ t, i })).filter(({ t, i }) => i !== c.teamIdx && t.powers.steal);
  }

  function startTimer() {
    stopTimer();
    const c = state.current;
    if (!c || !(c.phase === 'answer' || c.phase === 'steal' || c.phase === 'buzzing')) return;
    const deadline = Date.now() + c.timeLeft * 1000;
    let lastSec = Math.ceil(c.timeLeft);
    updateTimerUI();
    timerHandle = setInterval(() => {
      if (!state.current) return stopTimer();
      c.timeLeft = Math.max(0, (deadline - Date.now()) / 1000);
      updateTimerUI();
      const s = Math.ceil(c.timeLeft);
      if (s !== lastSec) {
        lastSec = s;
        if (s <= 5 && s > 0) Sound.play('tick');
        save();
      }
      if (c.timeLeft <= 0) { stopTimer(); onTimeout(); }
    }, 100);
  }
  function stopTimer() { if (timerHandle) { clearInterval(timerHandle); timerHandle = null; } }

  function updateTimerUI() {
    const c = state.current;
    const el = $('#timer');
    if (!c || !el) return;
    const ratio = c.duration ? c.timeLeft / c.duration : 0;
    const ring = el.querySelector('.ring-fg');
    if (ring) ring.style.strokeDashoffset = String(RING_C * (1 - ratio));
    const num = el.querySelector('.timer-num');
    if (num) num.textContent = fmt(Math.ceil(c.timeLeft));
    const active = c.phase === 'answer' || c.phase === 'steal' || c.phase === 'buzzing';
    el.classList.toggle('danger', active && c.timeLeft <= 5);
    el.classList.toggle('idle', !active);
    const bar = $('#timer-bar');
    if (bar) bar.style.width = `${ratio * 100}%`;
    if (bar) bar.parentElement.classList.toggle('danger', active && c.timeLeft <= 5);
  }

  function answer(opt) {
    const c = state.current;
    if (!c || !(c.phase === 'answer' || c.phase === 'steal')) return;
    if (c.source === 'buzz') return answerBuzz(opt);
    if (c.removed.includes(opt) || c.wrongPicks.includes(opt)) return;
    stopTimer();
    Speech.stop();
    const team = state.teams[c.answeringIdx];
    const elapsed = c.duration - c.timeLeft;
    c.picked = opt;
    if (opt === c.q.answer) {
      const pts = potentialPoints(c);
      team.score += pts;
      team.stats.correct++;
      team.stats.correctTime += elapsed;
      if (c.phase === 'steal') team.stats.steals++;
      c.outcome = c.phase === 'steal' ? 'stolen' : 'correct';
      c.awarded = pts;
      c.awardedTo = c.answeringIdx;
      c.phase = 'reveal';
      save();
      Sound.play('correct');
      Confetti.burst(160);
      renderGame();
      bumpScore(c.awardedTo);
      renderModal();
    } else {
      c.wrongPicks.push(opt);
      team.stats.wrong++;
      Sound.play('wrong');
      afterFail('wrong');
    }
  }

  function onTimeout() {
    const c = state.current;
    if (!c) return;
    if (c.source === 'buzz') return buzzTimeout();
    state.teams[c.answeringIdx].stats.wrong++;
    Sound.play('timeout');
    afterFail('timeout');
  }

  function afterFail(reason) {
    const c = state.current;
    if (c.phase === 'answer' && stealCandidates().length) {
      c.phase = 'stealOffer';
      c.failReason = reason;
    } else {
      c.outcome = c.phase === 'steal' ? 'stealFail' : reason;
      c.failReason = c.failReason || reason;
      c.phase = 'reveal';
    }
    save();
    renderModal();
    shakeModal();
  }

  function startSteal(ti) {
    const c = state.current;
    if (!c || c.phase !== 'stealOffer') return;
    const team = state.teams[ti];
    if (!team || !team.powers.steal || ti === c.teamIdx) return;
    team.powers.steal = false;
    team.stats.powersUsed++;
    c.answeringIdx = ti;
    c.phase = 'steal';
    c.duration = Math.max(10, Math.round(state.settings.timer / 2));
    c.timeLeft = c.duration;
    save();
    Sound.play('steal');
    toast(`${team.name} يحاول خطف السؤال!`, 'info');
    renderGame();
    renderModal();
    startTimer();
  }

  function skipSteal() {
    const c = state.current;
    if (!c || c.phase !== 'stealOffer') return;
    c.outcome = c.failReason || 'wrong';
    c.phase = 'reveal';
    save();
    renderModal();
  }

  function usePower(key) {
    const c = state.current;
    if (!c || c.phase !== 'answer') return;
    const team = state.teams[c.answeringIdx];
    if (!team.powers[key]) return;

    if (key === 'double') {
      if (c.doubled) return;
      c.doubled = true;
      toast(`${team.name} ضاعف نقاط السؤال!`, 'success');
    } else if (key === 'fifty') {
      const wrongs = optionIndexes(c.q).filter(i => i !== c.q.answer && !c.removed.includes(i) && !c.wrongPicks.includes(i));
      const count = Math.min(2, wrongs.length - 1); // يبقى دائماً خيار خاطئ واحد مع الصحيح
      if (count < 1) return toast('لا توجد خيارات كافية للحذف', 'error');
      c.removed.push(...shuffle(wrongs).slice(0, count));
      toast(count === 2 ? 'تم حذف إجابتين خاطئتين' : 'تم حذف إجابة خاطئة', 'success');
    } else if (key === 'swap') {
      const rep = c.kids ? pickKidsQuestion(c.cat, c.level) : findReplacement(c.cat, c.level);
      if (!rep || rep.id === c.q.id) return toast('لا توجد أسئلة احتياطية متبقية في هذه الفئة', 'error');
      state.usedQids.push(rep.id);
      if (!c.kids && c.source === 'board') { const card = cardById(c.refId); if (card) card.qid = rep.id; }
      markSeen(rep.id);
      c.q = { ...rep };
      c.order = shuffle(optionIndexes(rep));
      c.removed = [];
      c.wrongPicks = [];
      c.timeLeft = c.duration;
      toast('تم تبديل السؤال بسؤال جديد', 'success');
    } else {
      return;
    }
    team.powers[key] = false;
    team.stats.powersUsed++;
    save();
    Sound.play('power');
    renderGame();
    renderModal(key === 'swap' ? 'swap-in' : '');
    if (key === 'swap') { stopTimer(); startAfterSpeech(); }
  }

  function useFreeze(ti) {
    if (state.current || state.freeze) return;
    const team = state.teams[ti];
    if (!team || !team.powers.freeze || ti === state.turn) return;
    const target = state.teams[state.turn];
    confirmDialog(`${team.icon} ${team.name}: هل تريدون تجميد وقت ${target.name} إلى النصف في سؤالهم القادم؟`, () => {
      team.powers.freeze = false;
      team.stats.powersUsed++;
      state.freeze = { target: state.turn, by: ti };
      save();
      Sound.play('freeze');
      toast(`تم تجميد وقت ${target.name}!`, 'info');
      renderGame();
    }, 'نعم، جمّد الوقت');
  }

  /* يسجّل نتيجة السؤال المغلق على بطاقته أو صندوقه */
  function settleCurrent() {
    const c = state.current;
    if (!c || c.phase !== 'reveal') return;
    const ref = c.source === 'box' ? state.boxes.find(b => b.id === c.refId) : cardById(c.refId);
    if (ref) { ref.opened = true; ref.winner = c.awardedTo; }
  }

  /* ينقل الدور للفريق التالي (أو يبقيه إن كان لديه دور إضافي من صندوق) */
  function advanceTurn() {
    if (state.extraTurn) { state.extraTurn = false; toast(`دور إضافي لـ ${state.teams[state.turn].name}!`, 'success'); return; }
    state.turn = (state.turn + 1) % state.teams.length;
  }

  function nextQuestion() {
    const c = state.current;
    if (!c || c.phase !== 'reveal') return;
    if (c.source === 'buzz') return nextBuzz();
    settleCurrent();
    state.current = null;
    advanceTurn();
    save();
    closeModal();
    if (remainingCount() === 0) return finishGame();
    Sound.play('click');
    renderGame();
  }

  function finishGame() {
    stopTimer();
    if (state.current && state.current.source !== 'buzz') settleCurrent();
    state.surprise = null;
    state.current = null;
    state.freeze = null;
    state.phase = 'victory';
    save();
    closeModal();
    render();
    Sound.play('victory');
    Confetti.rain(4);
  }

  function bumpScore(i) {
    document.querySelectorAll(`[data-score="${i}"]`).forEach(el => {
      el.classList.remove('bump');
      void el.offsetWidth;
      el.classList.add('bump');
    });
  }

  /* =====================================================================
     وضع صناديق الحظ
     ===================================================================== */
  const BOX_LEVEL_BAG = [100, 100, 100, 200, 200, 200, 300, 300, 500, 500];
  function buildBoxes() {
    const count = BOX_COUNTS.includes(state.settings.boxesCount) ? state.settings.boxesCount : 36;
    const cycle = ['gift', 'bomb', 'thief', 'extra', 'double', 'wheel'];
    const kinds = Array.from({ length: Math.round(count * 0.25) }, (_, i) => cycle[i % cycle.length]);
    while (kinds.length < count) kinds.push('q');
    state.boxes = shuffle(kinds).map((kind, i) => ({
      id: uid(), n: i + 1, kind,
      cat: CATS[(Math.random() * CATS.length) | 0].id,
      level: BOX_LEVEL_BAG[(Math.random() * BOX_LEVEL_BAG.length) | 0],
      opened: false, winner: null, result: null,
    }));
    state.usedQids = [];
  }

  function pickBoxQuestion(box, team) {
    if (team.kids) return pickKidsQuestion(box.cat, box.level);
    const pool = allQuestions().filter(q => !state.usedQids.includes(q.id));
    const exact = pool.filter(q => q.cat === box.cat && q.level === box.level);
    const list = exact.length ? exact : pool.filter(q => q.cat === box.cat);
    return list.length ? pickFresh(list, 1)[0] : null;
  }

  function openBox(id) {
    if (state.current || state.surprise) return;
    const box = state.boxes.find(b => b.id === id);
    if (!box || box.opened) return;
    if (box.kind === 'q' || box.kind === 'double') {
      const q = pickBoxQuestion(box, state.teams[state.turn]);
      if (!q) { box.opened = true; save(); renderGame(); return toast('لا توجد أسئلة متاحة لهذا الصندوق', 'error'); }
      state.usedQids.push(q.id);
      openQuestion({ source: 'box', refId: box.id, cat: box.cat, level: box.level, treasure: box.kind === 'double', q });
      return;
    }
    resolveSurprise(box);
  }

  function resolveSurprise(box) {
    const ti = state.turn;
    const team = state.teams[ti];
    const s = { boxId: box.id, kind: box.kind, team: ti, delta: 0, detail: '', pending: false };
    if (box.kind === 'gift') { s.delta = 150; team.score += 150; }
    else if (box.kind === 'bomb') { s.delta = -Math.min(100, team.score); team.score += s.delta; if (!s.delta) s.detail = 'لحسن حظكم لا تملكون نقاطاً لتخسروها!'; }
    else if (box.kind === 'thief') {
      const victim = state.teams.map((t, i) => ({ t, i })).filter(o => o.i !== ti).sort((a, b) => b.t.score - a.t.score)[0];
      const amount = Math.min(100, victim.t.score);
      victim.t.score -= amount; team.score += amount; s.delta = amount;
      s.detail = amount ? `من ${victim.t.name}` : 'لكن لا يملك أحد نقاطاً بعد!';
    }
    else if (box.kind === 'extra') state.extraTurn = true;
    else if (box.kind === 'wheel') s.pending = true;
    box.opened = true; box.winner = ti; box.result = box.kind;
    state.surprise = s;
    save();
    Sound.play(BOX_SURPRISES[box.kind].good ? 'treasure' : 'wrong');
    if (s.delta > 0) Confetti.burst(90);
    renderGame();
    renderSurprise();
    if (!BOX_SURPRISES[box.kind].good) shakeModal();
  }

  function renderSurprise() {
    const s = state.surprise;
    if (!s) return;
    const meta = BOX_SURPRISES[s.kind];
    const team = state.teams[s.team];
    const delta = s.delta
      ? `<div class="delta ${s.delta < 0 ? 'neg' : ''}">${s.delta > 0 ? '+' : '−'}${fmt(Math.abs(s.delta))} نقطة ${esc(s.detail)}</div>`
      : (s.detail ? `<p>${esc(s.detail)}</p>` : '');
    $('#modal-root').innerHTML = `
      <div class="modal-backdrop">
        <div class="modal surprise-modal" id="qmodal" role="dialog" aria-modal="true" aria-labelledby="surprise-title" style="--team-color:${team.color}">
          <div class="surprise-icon ${meta.good ? '' : 'bad'}">${Icon(meta.icon)}</div>
          <h2 id="surprise-title">${meta.title}</h2>
          <p>${team.icon} ${esc(team.name)} — ${meta.text}</p>
          ${delta}
          <div class="reveal-actions">
            ${s.pending
              ? `<button class="btn btn-primary btn-lg" data-action="box-wheel">${Icon('spin')}دوّروا العجلة</button>`
              : `<button class="btn btn-primary btn-lg" data-action="surprise-continue">متابعة${Icon('arrow')}</button>`}
          </div>
        </div>
      </div>`;
    const btn = $('#qmodal .btn-primary');
    if (btn) btn.focus({ preventScroll: true });
  }

  function surpriseWheel() {
    const s = state.surprise;
    if (!s || !s.pending) return;
    const values = [0, 50, 100, 150, 200, 300];
    openWheel({
      title: 'عجلة الحظ', hint: 'النتيجة تُضاف إلى نقاط الفريق مباشرة.',
      items: values.map((v, i) => ({ label: `${fmt(v)} نقطة`, value: v, color: COLORS[i % COLORS.length] })),
      onResult: item => {
        const team = state.teams[s.team];
        team.score += item.value; s.delta = item.value; s.pending = false;
        if (!item.value) s.detail = 'حظاً أوفر في الصندوق القادم!';
        save(); renderGame(); bumpScore(s.team); renderSurprise();
      },
    });
  }

  function continueAfterSurprise() {
    if (!state.surprise || state.surprise.pending) return;
    state.surprise = null;
    closeModal();
    advanceTurn();
    save();
    if (remainingCount() === 0) return finishGame();
    Sound.play('click');
    renderGame();
  }

  /* =====================================================================
     وضع جولة الجرس
     ===================================================================== */
  function buildBuzz() {
    const count = BUZZ_COUNTS.includes(state.settings.buzzCount) ? state.settings.buzzCount : 15;
    const allKids = state.teams.every(t => t.kids);
    const anyKids = state.teams.some(t => t.kids);
    let pool;
    if (allKids) pool = kidsQuestions();
    else if (anyKids) pool = [...allQuestions().filter(q => q.level <= 200), ...kidsQuestions().filter(q => q.level >= 300)];
    else pool = allQuestions();
    const picks = pickFresh(pool, count).sort((a, b) => a.level - b.level); // تصاعد في الصعوبة
    state.buzz = { qids: picks.map(q => q.id), index: 0 };
    state.usedQids = picks.map(q => q.id);
  }

  function openBuzzQuestion() {
    const b = state.buzz;
    let q = null;
    while (b.index < b.qids.length && !(q = findQuestion(b.qids[b.index]))) b.index++;
    if (!q) return finishGame();
    markSeen(q.id);
    const d = state.settings.timer;
    state.current = {
      source: 'buzz', refId: q.id, cat: q.cat, level: q.level, treasure: false,
      q: { ...q }, kids: isKidCat(q.cat), order: shuffle(optionIndexes(q)),
      teamIdx: null, answeringIdx: null, lockedOut: [], removed: [], wrongPicks: [], picked: null,
      phase: 'buzzing', duration: d, timeLeft: d, buzzLeft: d, openedAt: Date.now(), buzzAt: null,
      outcome: null, awarded: 0, awardedTo: null,
    };
    save();
    renderGame();
    Sound.play('open');
    startAfterSpeech();
  }

  /* ضغطة جرس: من لوحة المفاتيح أو الشاشة أو الجوال — أول من يصل يجيب */
  function buzz(ti, via = 'local') {
    const c = state.current;
    if (state.phase !== 'game' || state.mode !== 'buzz' || !c || c.source !== 'buzz' || c.phase !== 'buzzing') return;
    if (!state.teams[ti] || c.lockedOut.includes(ti)) return;
    stopTimer();
    Speech.stop();
    c.buzzLeft = c.timeLeft;
    c.answeringIdx = ti; c.teamIdx = ti;
    c.phase = 'answer';
    c.duration = 10; c.timeLeft = 10;
    c.buzzAt = Date.now(); c.via = via;
    Sound.play('buzz');
    if (navigator.vibrate) navigator.vibrate(60);
    save();
    renderGame();
    startTimer();
  }

  function answerBuzz(opt) {
    const c = state.current;
    if (c.phase !== 'answer' || c.removed.includes(opt) || c.wrongPicks.includes(opt)) return;
    stopTimer();
    Speech.stop();
    const ti = c.answeringIdx;
    const team = state.teams[ti];
    c.picked = opt;
    if (opt === c.q.answer) {
      team.score += c.level;
      team.stats.correct++;
      team.stats.correctTime += ((c.buzzAt || Date.now()) - c.openedAt) / 1000;
      c.outcome = 'correct'; c.awarded = c.level; c.awardedTo = ti; c.phase = 'reveal';
      save();
      Sound.play('correct');
      Confetti.burst(150);
      renderGame();
      bumpScore(ti);
    } else {
      c.wrongPicks.push(opt);
      team.stats.wrong++;
      Sound.play('wrong');
      reopenBuzz(ti);
    }
  }

  /* بعد إجابة خاطئة أو انتهاء وقت الفريق: نُقصيه ونعيد فتح الجرس للبقية */
  function reopenBuzz(ti) {
    const c = state.current;
    c.lockedOut.push(ti);
    c.answeringIdx = null;
    const left = state.teams.length - c.lockedOut.length;
    if (left <= 0 || c.buzzLeft <= 0.5) {
      c.outcome = 'wrong'; c.phase = 'reveal';
      save(); renderGame(); shakeStage(); return;
    }
    c.phase = 'buzzing';
    c.duration = state.settings.timer;
    c.timeLeft = Math.max(5, c.buzzLeft);
    save();
    renderGame();
    shakeStage();
    startTimer();
  }

  function buzzTimeout() {
    const c = state.current;
    if (c.phase === 'buzzing') {
      c.outcome = 'timeout'; c.phase = 'reveal';
      Sound.play('timeout');
      save(); renderGame();
    } else if (c.phase === 'answer') {
      state.teams[c.answeringIdx].stats.wrong++;
      Sound.play('timeout');
      reopenBuzz(c.answeringIdx);
    }
  }

  function skipBuzz() {
    const c = state.current;
    if (!c || c.source !== 'buzz' || c.phase === 'reveal') return;
    stopTimer();
    c.outcome = 'skipped'; c.phase = 'reveal';
    save(); renderGame();
  }

  function nextBuzz() {
    state.buzz.index++;
    state.current = null;
    save();
    if (state.buzz.index >= state.buzz.qids.length) return finishGame();
    openBuzzQuestion();
  }

  function shakeStage() {
    const m = $('.buzz-stage');
    if (!m) return;
    m.classList.remove('shake'); void m.offsetWidth; m.classList.add('shake');
  }

  function renderBuzz() {
    const c = state.current;
    const b = state.buzz;
    if (!c) { $('#app').innerHTML = ''; return; }
    const cat = catOf(c.kids ? c.q.cat : c.cat);
    const answering = c.answeringIdx != null ? state.teams[c.answeringIdx] : null;
    const reveal = c.phase === 'reveal';
    const accent = answering ? answering.color : (reveal && c.awardedTo != null ? state.teams[c.awardedTo].color : 'var(--gold)');

    const options = c.order.map((oi, pos) => {
      const cls = ['option'];
      let disabled = c.phase !== 'answer';
      if (c.wrongPicks.includes(oi)) { cls.push('wrong'); disabled = true; }
      if (reveal && oi === c.q.answer) cls.push('correct');
      if (reveal && oi !== c.q.answer && !c.wrongPicks.includes(oi)) cls.push('dim');
      return `<button class="${cls.join(' ')}" data-action="answer" data-opt="${oi}" ${disabled ? 'disabled' : ''} style="--i:${pos}">
        <span class="opt-letter">${LETTERS[pos]}</span><span class="opt-text">${esc(c.q.options[oi])}</span></button>`;
    }).join('');

    let status = '';
    if (c.phase === 'buzzing') {
      status = `<div class="buzz-status"><span class="dot"></span>الجرس مفتوح — أسرع فريق يضغط!${c.lockedOut.length ? ` <small>(خرج: ${c.lockedOut.map(i => esc(state.teams[i].name)).join('، ')})</small>` : ''}</div>`;
    } else if (c.phase === 'answer') {
      status = `<div class="buzz-status locked" style="--team-color:${answering.color}"><span class="dot"></span>${answering.icon} ${esc(answering.name)} ضغطوا أولاً${c.via === 'phone' ? ' من الجوال' : ''} — أجيبوا!</div>`;
    }

    let footer = '';
    if (reveal) {
      const winner = c.awardedTo != null ? state.teams[c.awardedTo] : null;
      const lines = {
        correct: `${Icon('check')}إجابة صحيحة! +${fmt(c.awarded)} نقطة لـ ${esc(winner && winner.name)}`,
        wrong: `${Icon('x')}لم يُجب أحد إجابة صحيحة`,
        timeout: `${Icon('clock')}انتهى الوقت ولم يضغط أحد الجرس`,
        skipped: `${Icon('arrow')}تم تخطي السؤال`,
      };
      footer = `<div class="reveal ${c.outcome === 'correct' ? 'ok' : 'bad'}">
        <div class="result-line">${lines[c.outcome] || ''}</div>
        <div class="answer-line">الإجابة الصحيحة: <strong>${esc(c.q.options[c.q.answer])}</strong></div>
        ${c.q.info
          ? `<div class="info-box"><span class="info-icon">${Icon('bulb')}</span><div><strong>معلومة إثرائية:</strong> ${esc(c.q.info)}</div></div>`
          : `<div class="info-box source"><span class="info-icon">${Icon('book')}</span><div><strong>المصدر:</strong> ${esc(c.q.source || '')}${c.q.origin && SOURCES[c.q.origin] ? ` <small>(${SOURCES[c.q.origin].name})</small>` : ''}</div></div>`}
        <div class="reveal-actions">
          <button class="btn btn-primary btn-lg" data-action="next">${b.index + 1 >= b.qids.length ? Icon('trophy') + 'عرض النتائج' : 'السؤال التالي' + Icon('arrow')}</button>
          ${banned.has(c.q.id) ? '<span class="banned-note">' + Icon('ban') + 'لن يظهر هذا السؤال مجدداً</span>'
            : '<button class="btn btn-ghost btn-sm" data-action="ban-question">' + Icon('ban') + 'استبعاد السؤال نهائياً</button>'}
        </div>
      </div>`;
    }

    const linked = linkedTeams();
    const pads = state.teams.map((t, i) => {
      const locked = c.lockedOut.includes(i);
      const win = (c.phase === 'answer' && c.answeringIdx === i) || (reveal && c.awardedTo === i);
      const can = c.phase === 'buzzing' && !locked;
      return `<button class="buzz-pad ${locked ? 'locked' : ''} ${win ? 'winner' : ''}" data-buzz="${i}" style="--team-color:${t.color}" ${can ? '' : 'disabled'} aria-label="جرس ${esc(t.name)}${BUZZ_KEYS[i] ? ' — المفتاح ' + BUZZ_KEYS[i].label : ''}">
        ${BUZZ_KEYS[i] ? `<span class="pad-key">${BUZZ_KEYS[i].label}</span>` : ''}
        <span class="pad-icon">${t.icon}</span>
        <span class="pad-name">${esc(t.name)}${linked.has(i) ? ' ' + Icon('phone', 'ic-sm') : ''}</span>
        <span class="pad-score" data-score="${i}">${fmt(t.score)}</span>
      </button>`;
    }).join('');

    $('#app').innerHTML = `
      <section class="game fade-in">
        <div class="buzz-stage" style="--team-color:${accent}">
          <div class="buzz-head">
            <div class="buzz-counter">السؤال <strong>${fmt(b.index + 1)}</strong> من ${fmt(b.qids.length)}</div>
            <div class="chips">
              <span class="chip">${cat.icon} ${cat.name}</span>
              <span class="chip gold">${fmt(c.level)} نقطة</span>
              ${c.kids ? '<span class="chip kids">' + Icon('kid') + 'سؤال الصغار</span>' : ''}
            </div>
            ${speakBtn()}
            <div class="timer" id="timer" aria-label="الوقت المتبقي">
              <svg viewBox="0 0 60 60"><circle class="ring-bg" cx="30" cy="30" r="26"></circle><circle class="ring-fg" cx="30" cy="30" r="26" stroke-dasharray="${RING_C}" stroke-dashoffset="0"></circle></svg>
              <span class="timer-num">${fmt(Math.ceil(c.timeLeft))}</span>
            </div>
          </div>
          <div class="timer-bar"><span id="timer-bar"></span></div>
          ${status}
          <h2 class="q-text" id="q-text">${esc(c.q.q)}</h2>
          <div class="options">${options}</div>
          ${footer}
          ${c.phase === 'answer' ? '<p class="hint" style="text-align:center">اضغط الخيار الذي يقوله الفريق (أو الأرقام 1–4)، أو يجيبون من جوالهم مباشرة.</p>' : ''}
          <div class="buzz-pads">${pads}</div>
          ${c.phase === 'buzzing' ? `<div class="buzz-actions"><span class="hint">مفاتيح الجرس: ${state.teams.map((t, i) => BUZZ_KEYS[i] ? `${esc(t.name)} = ${BUZZ_KEYS[i].label}` : '').filter(Boolean).join(' • ')}</span><button class="btn btn-ghost btn-sm" data-action="buzz-skip">${Icon('arrow')}تخطي السؤال</button></div>` : ''}
        </div>
      </section>`;
    updateTimerUI();
    speakReveal(c);
    const nx = $('.buzz-stage [data-action="next"]');
    if (nx) nx.focus({ preventScroll: true });
  }

  /* =====================================================================
     أدوات المقدّم: عجلة القرعة، شاشة المقدّم، ملء الشاشة
     ===================================================================== */
  const WHEEL_NAMES_KEY = 'bosala_wheel_names_v1';
  const wheel = { rot: 0, spinning: false, opts: null, source: 'teams', names: localStorage.getItem(WHEEL_NAMES_KEY) || '', result: null };

  function wheelItems() {
    if (wheel.opts && wheel.opts.items) return wheel.opts.items;
    if (wheel.source === 'teams') return state.teams.map((t, i) => ({ label: `${t.icon} ${t.name}`, color: t.color, team: i }));
    return wheel.names.split('\n').map(s => s.trim()).filter(Boolean).slice(0, 40)
      .map((n, i) => ({ label: n, color: COLORS[i % COLORS.length] }));
  }
  function toolRoot() {
    let root = $('#tool-root');
    if (!root) { root = document.createElement('div'); root.id = 'tool-root'; document.body.appendChild(root); }
    return root;
  }
  function closeTool() {
    if (wheel.spinning) return;
    wheel.opts = null;
    toolRoot().innerHTML = '';
  }
  function openWheel(opts = null) {
    wheel.opts = opts;
    wheel.result = null;
    renderWheel();
  }
  function renderWheel() {
    const o = wheel.opts || {};
    const items = wheelItems();
    const canSetTurn = !o.items && wheel.source === 'teams' && wheel.result && wheel.result.team != null
      && state.phase === 'game' && state.mode !== 'buzz' && !state.current && !state.surprise;
    toolRoot().innerHTML = `
      <div class="modal-backdrop tool-backdrop" ${o.items ? '' : 'data-tool-backdrop'}>
        <div class="modal wheel-modal" role="dialog" aria-modal="true" aria-labelledby="wheel-title">
          <div class="modal-head">
            <h2 class="modal-title" id="wheel-title">${Icon('spin')}${esc(o.title || 'عجلة القرعة')}</h2>
            ${o.items ? '' : `<button class="icon-btn small modal-close" data-action="close-tool" aria-label="إغلاق">${Icon('x')}</button>`}
          </div>
          <div class="wheel-layout">
            <div class="wheel-wrap">
              <div class="wheel-pointer" aria-hidden="true"></div>
              <canvas id="wheel-canvas" width="800" height="800" role="img" aria-label="عجلة فيها ${fmt(items.length)} خيارات"></canvas>
              <div class="wheel-hub" aria-hidden="true">${Icon('star8')}</div>
            </div>
            <div class="wheel-side">
              ${o.items ? `<p class="hint">${esc(o.hint || '')}</p>` : `
                <div class="seg" role="radiogroup" aria-label="محتوى العجلة">
                  <button role="radio" aria-checked="${wheel.source === 'teams'}" class="${wheel.source === 'teams' ? 'active' : ''}" data-action="wheel-source" data-value="teams">الفرق</button>
                  <button role="radio" aria-checked="${wheel.source === 'names'}" class="${wheel.source === 'names' ? 'active' : ''}" data-action="wheel-source" data-value="names">أسماء مخصصة</button>
                </div>
                ${wheel.source === 'names'
                  ? `<p class="hint">اكتب اسماً في كل سطر (لاعبين، تحديات، فئات…):</p><textarea id="wheel-names" aria-label="الأسماء">${esc(wheel.names)}</textarea>`
                  : '<p class="hint">تدور العجلة على الفرق المشاركة — مفيدة لتحديد من يبدأ أو من يُسأل.</p>'}`}
              <div class="wheel-result ${wheel.result ? '' : 'empty'}" id="wheel-result" aria-live="polite">${wheel.result ? esc(wheel.result.label) : 'اضغط «دوّر العجلة» لبدء القرعة'}</div>
              <div class="wheel-actions">
                <button class="btn btn-primary btn-lg" data-action="wheel-spin" ${items.length < 2 ? 'disabled' : ''}>${Icon('spin')}دوّر العجلة</button>
                ${canSetTurn ? `<button class="btn btn-secondary" data-action="wheel-set-turn">${Icon('play')}اجعلهم يبدؤون الدور</button>` : ''}
              </div>
            </div>
          </div>
        </div>
      </div>`;
    drawWheel();
  }
  function drawWheel() {
    const cv = $('#wheel-canvas');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    const items = wheelItems();
    const R = cv.width / 2;
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.save();
    ctx.translate(R, R);
    if (!items.length) {
      ctx.beginPath(); ctx.arc(0, 0, R - 4, 0, Math.PI * 2); ctx.fillStyle = '#1d1652'; ctx.fill();
      ctx.restore(); return;
    }
    ctx.rotate(wheel.rot);
    const seg = (Math.PI * 2) / items.length;
    items.forEach((it, i) => {
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R - 4, i * seg, (i + 1) * seg); ctx.closePath();
      ctx.fillStyle = it.color || COLORS[i % COLORS.length]; ctx.fill();
      ctx.strokeStyle = 'rgba(11,16,38,.6)'; ctx.lineWidth = 5; ctx.stroke();
      ctx.save();
      ctx.rotate((i + 0.5) * seg);
      // النصوص في النصف الأيسر تُقلب 180° حتى تُقرأ دائماً بشكل مستقيم
      const abs = (((wheel.rot + (i + 0.5) * seg) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const flip = abs > Math.PI / 2 && abs < Math.PI * 1.5;
      if (flip) ctx.rotate(Math.PI);
      ctx.direction = 'rtl'; ctx.textBaseline = 'middle';
      ctx.textAlign = flip ? 'end' : 'start';
      ctx.fillStyle = '#0b1026';
      ctx.font = `800 ${items.length > 14 ? 24 : items.length > 8 ? 30 : 36}px Cairo, Tahoma, sans-serif`;
      const label = it.label.length > 18 ? it.label.slice(0, 17) + '…' : it.label;
      ctx.fillText(label, flip ? -(R - 36) : R - 36, 0);
      ctx.restore();
    });
    ctx.restore();
  }
  function spinWheel() {
    if (wheel.spinning) return;
    const items = wheelItems();
    if (items.length < 2) return;
    wheel.spinning = true; wheel.result = null;
    const res = $('#wheel-result');
    if (res) { res.textContent = 'تدور…'; res.classList.add('empty'); }
    const n = items.length, seg = (Math.PI * 2) / n, TAU = Math.PI * 2;
    const target = (Math.random() * n) | 0;
    const want = -Math.PI / 2 - (target + 0.5) * seg + (Math.random() - 0.5) * seg * 0.6;
    const start = wheel.rot;
    const delta = (((want - start) % TAU) + TAU) % TAU;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const end = start + (reduced ? 0 : 6 * TAU) + delta;
    const dur = reduced ? 400 : 4200;
    const t0 = performance.now();
    let lastSeg = -1;
    const frame = t => {
      const p = Math.min(1, (t - t0) / dur);
      wheel.rot = start + (end - start) * (1 - Math.pow(1 - p, 4));
      drawWheel();
      const a = (((-Math.PI / 2 - wheel.rot) % TAU) + TAU) % TAU;
      const si = Math.floor(a / seg);
      if (si !== lastSeg) { lastSeg = si; Sound.play('tick'); }
      if (p < 1) return requestAnimationFrame(frame);
      wheel.spinning = false;
      wheel.rot = end % TAU;
      wheel.result = items[target];
      Sound.play('correct');
      Confetti.burst(60);
      const cb = wheel.opts && wheel.opts.onResult;
      renderWheel();
      if (cb) setTimeout(() => { wheel.opts = null; toolRoot().innerHTML = ''; cb(items[target]); }, 1500);
    };
    requestAnimationFrame(frame);
  }

  function openPresenter() {
    const w = window.open('presenter.html', 'bosala-presenter', 'width=1000,height=760');
    if (!w) toast('المتصفح منع فتح النافذة — اسمح بالنوافذ المنبثقة لهذا الموقع', 'error');
    else toast('فُتحت شاشة المقدّم — اسحبها إلى شاشة جهازك والعبوا على شاشة العرض', 'info');
  }
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast('تعذّر تفعيل ملء الشاشة', 'error'));
  }

  /* =====================================================================
     ربط الجوالات (جرس وإجابة من الجوال) — عبر PeerJS، بلا خادم خاص بنا
     ===================================================================== */
  const REMOTE_BASE_KEY = 'bosala_remote_base_v1';
  let remoteOpen = false;

  function defaultBase() {
    if (location.protocol === 'file:') return '';
    return location.origin + location.pathname.replace(/[^/]*$/, '');
  }
  function remoteBase() { return localStorage.getItem(REMOTE_BASE_KEY) || defaultBase(); }
  function joinUrl() {
    const base = remoteBase();
    if (!base || !Remote.code()) return '';
    return base.replace(/\/*$/, '/') + 'play.html?room=' + Remote.code();
  }
  function linkedTeams() {
    return new Set(Remote.players().filter(p => p.team != null).map(p => p.team));
  }

  function openRemote() {
    remoteOpen = true;
    Remote.start();
    renderRemote();
  }
  function renderRemote() {
    if (!remoteOpen) return;
    const st = Remote.status();
    const url = joinUrl();
    const base = remoteBase();
    const local = /^(https?:\/\/)?(localhost|127\.0\.0\.1|\[::1\])/i.test(base) || !base;
    const statusText = { off: 'غير متصل', connecting: 'جارٍ الاتصال…', ok: 'متصل — جاهز لاستقبال الجوالات', err: Remote.error() || 'خطأ في الاتصال' }[st];
    const players = Remote.players();
    toolRoot().innerHTML = `
      <div class="modal-backdrop tool-backdrop" data-tool-backdrop>
        <div class="modal remote-modal" role="dialog" aria-modal="true" aria-labelledby="remote-title">
          <div class="modal-head">
            <h2 class="modal-title" id="remote-title">${Icon('phone')}ربط الجوالات</h2>
            <button class="icon-btn small modal-close" data-action="close-tool" aria-label="إغلاق">${Icon('x')}</button>
          </div>
          <div class="remote-layout">
            <div class="qr-box ${url && st === 'ok' ? '' : 'loading'}" id="qr-box">${st === 'ok' && url ? '…' : 'يظهر الرمز بعد الاتصال'}</div>
            <div>
              <span class="remote-status ${st === 'ok' ? 'ok' : st === 'err' ? 'err' : ''}">${statusText}</span>
              <p class="hint" style="margin-top:.6rem">رمز الغرفة</p>
              <div class="room-code">${esc(Remote.code() || '----')}</div>
              <p class="hint">١) امسحوا الرمز بكاميرا الجوال • ٢) اختاروا فريقكم • ٣) اضغطوا الجرس أو أجيبوا من الجوال عندما يأتي دوركم.</p>
              <label class="hint" for="remote-base" style="display:block;margin-top:.7rem">عنوان الموقع كما تفتحه الجوالات:</label>
              <div style="display:flex;gap:.4rem;margin-top:.3rem">
                <input id="remote-base" class="remote-url" value="${esc(base)}" placeholder="http://192.168.1.10:5173/" />
                <button class="icon-btn small" data-action="copy-join" title="نسخ رابط الانضمام" aria-label="نسخ رابط الانضمام">${Icon('copy')}</button>
              </div>
              ${local ? `<div class="remote-warn">الجوالات لا تستطيع فتح localhost. شغّلوا الموقع على الشبكة (مثلاً <code>py -m http.server 5173 --bind 0.0.0.0</code>) واكتبوا هنا عنوان جهازكم على الواي فاي مثل <code>http://192.168.1.10:5173/</code>، أو ارفعوا الموقع على استضافة.</div>` : ''}
              <p class="hint" style="margin-top:.8rem">الجوالات المتصلة (${fmt(players.length)}):</p>
              <ul class="remote-players">
                ${players.length ? players.map(p => {
                  const t = p.team != null ? state.teams[p.team] : null;
                  return `<li style="--team-color:${t ? t.color : 'var(--border)'}">${Icon('phone')}${esc(p.name || 'جوال')} — ${t ? `${t.icon} ${esc(t.name)}` : 'لم يختر فريقاً بعد'}</li>`;
                }).join('') : '<li>لا يوجد جوال متصل بعد</li>'}
              </ul>
            </div>
          </div>
        </div>
      </div>`;
    if (st === 'ok' && url) {
      Remote.qrSvg(url).then(svg => { const box = $('#qr-box'); if (box) { box.innerHTML = svg; box.classList.remove('loading'); } })
        .catch(() => { const box = $('#qr-box'); if (box) box.textContent = 'تعذّر إنشاء الرمز — استخدموا الرابط'; });
    }
  }

  /* الحالة العامة التي تُرسل للجوالات: لا تتضمن الإجابة الصحيحة قبل كشفها */
  function publicState() {
    const c = state.current;
    const ps = {
      type: 'state', phase: state.phase, mode: state.mode, turn: state.turn,
      teams: state.teams.map(t => ({ name: t.name, icon: t.icon, color: t.color, score: t.score, kids: !!t.kids })),
      q: null,
    };
    if (state.phase === 'game' && c) {
      ps.q = {
        text: c.q.q, options: c.order.map(i => c.q.options[i]), phase: c.phase, source: c.source,
        answering: (c.phase === 'answer' || c.phase === 'steal') ? c.answeringIdx : null,
        disabled: c.order.map((oi, pos) => (c.removed.includes(oi) || c.wrongPicks.includes(oi) ? pos : -1)).filter(p => p >= 0),
        lockedOut: c.lockedOut || [],
        points: c.source === 'buzz' ? c.level : potentialPoints(c),
        correct: c.phase === 'reveal' ? c.order.indexOf(c.q.answer) : null,
        outcome: c.outcome, awardedTo: c.awardedTo,
      };
    }
    return ps;
  }

  function refreshRemoteUI() {
    renderTopbar();
    if (remoteOpen) renderRemote();
  }
  Remote.onChange = refreshRemoteUI;
  Remote.onConnect = p => Remote.send(p, publicState());
  Remote.onMessage = (msg, p) => {
    if (msg.type === 'hello') {
      const ti = Number(msg.team);
      if (state.teams[ti]) {
        p.team = ti;
        p.name = String(msg.name || '').slice(0, 20);
        toast(`جوال انضم إلى ${state.teams[ti].name}`, 'info');
      }
      Remote.send(p, publicState());
      refreshRemoteUI();
      return;
    }
    if (p.team == null) return;
    if (msg.type === 'buzz') buzz(p.team, 'phone');
    else if (msg.type === 'answer') {
      const c = state.current;
      if (!c || !(c.phase === 'answer' || c.phase === 'steal') || c.answeringIdx !== p.team) return;
      const oi = c.order[Number(msg.pos)];
      if (oi != null) answer(oi);
    }
  };

  function speakBtn() {
    if (!Speech.supported) return '';
    return `<button class="icon-btn small speak-btn" data-action="speak-question" title="أعد قراءة السؤال بصوت" aria-label="أعد قراءة السؤال">${Icon('speak')}</button>`;
  }

  /* ---------------- نافذة السؤال ---------------- */
  function closeModal() { $('#modal-root').innerHTML = ''; if (window.Speech) Speech.stop(); }

  function shakeModal() {
    const m = $('#qmodal');
    if (!m) return;
    m.classList.remove('shake');
    void m.offsetWidth;
    m.classList.add('shake');
  }

  function renderModal(extraClass = '') {
    const c = state.current;
    if (!c) return closeModal();
    const cat = catOf(c.kids ? c.q.cat : c.cat);
    const lv = levelOf(c.level);
    const team = state.teams[c.answeringIdx];
    const owner = state.teams[c.teamIdx];
    const interactive = c.phase === 'answer' || c.phase === 'steal';
    const reveal = c.phase === 'reveal';

    const options = c.order.map((oi, pos) => {
      const cls = ['option'];
      let disabled = !interactive;
      if (c.removed.includes(oi)) { cls.push('removed'); disabled = true; }
      if (c.wrongPicks.includes(oi)) { cls.push('wrong'); disabled = true; }
      if (reveal && oi === c.q.answer) cls.push('correct');
      if ((reveal || c.phase === 'stealOffer') && oi !== c.q.answer && !c.wrongPicks.includes(oi)) cls.push('dim');
      return `<button class="${cls.join(' ')}" data-action="answer" data-opt="${oi}" ${disabled ? 'disabled' : ''} style="--i:${pos}">
        <span class="opt-letter">${LETTERS[pos]}</span><span class="opt-text">${esc(c.q.options[oi])}</span>
      </button>`;
    }).join('');

    let footer = '';
    if (c.phase === 'answer') {
      footer = `<div class="modal-powers">
        <span class="mp-label">أدوات ${esc(team.name)}:</span>
        ${['double', 'fifty', 'swap'].map(k => {
          const avail = team.powers[k] && !(k === 'double' && c.doubled);
          return `<button class="mp-btn ${avail ? '' : 'used'}" data-action="power" data-power="${k}" ${avail ? '' : 'disabled'} title="${esc(POWERS[k].hint)}">
            <span>${POWERS[k].icon}</span>${POWERS[k].name}</button>`;
        }).join('')}
      </div>`;
    } else if (c.phase === 'steal') {
      footer = `<div class="steal-live">${Icon('bolt')}محاولة سرقة — الإجابة الصحيحة تمنح ${fmt(potentialPoints(c))} نقطة</div>`;
    } else if (c.phase === 'stealOffer') {
      footer = `<div class="steal-panel">
        <p class="steal-title">${c.failReason === 'timeout' ? 'انتهى الوقت!' : 'إجابة خاطئة!'} <span>فرصة للسرقة</span></p>
        <p class="hint">أي فريق يملك أداة السرقة يمكنه الضغط لمحاولة الإجابة (${state.settings.stealMode === 'half' ? 'نصف' : 'كامل'} النقاط)</p>
        <div class="steal-buttons">
          ${stealCandidates().map(({ t, i }) => `<button class="steal-btn" style="--team-color:${t.color}" data-action="steal" data-team="${i}">${t.icon} ${esc(t.name)} ${Icon('bolt')}</button>`).join('')}
        </div>
        <button class="btn btn-ghost btn-sm" data-action="skip-steal">لا أحد — اعرض الإجابة</button>
      </div>`;
    } else if (reveal) {
      const winner = c.awardedTo != null ? state.teams[c.awardedTo] : null;
      const lines = {
        correct: `${Icon('check')}إجابة صحيحة! <strong>+${fmt(c.awarded)}</strong> نقطة لـ ${esc(winner && winner.name)}`,
        stolen: `${Icon('bolt')}سرقة ناجحة! <strong>+${fmt(c.awarded)}</strong> نقطة لـ ${esc(winner && winner.name)}`,
        wrong: Icon('x') + 'إجابة خاطئة — لا نقاط هذه المرة',
        timeout: Icon('clock') + 'انتهى الوقت — لا نقاط هذه المرة',
        stealFail: Icon('x') + 'فشلت محاولة السرقة — لا نقاط هذه المرة',
      };
      const ok = c.outcome === 'correct' || c.outcome === 'stolen';
      footer = `<div class="reveal ${ok ? 'ok' : 'bad'}">
        <div class="result-line">${lines[c.outcome] || ''}</div>
        <div class="answer-line">الإجابة الصحيحة: <strong>${esc(c.q.options[c.q.answer])}</strong></div>
        ${c.q.info
          ? `<div class="info-box"><span class="info-icon">${Icon('bulb')}</span><div><strong>معلومة إثرائية:</strong> ${esc(c.q.info)}</div></div>`
          : `<div class="info-box source"><span class="info-icon">${Icon('book')}</span><div><strong>المصدر:</strong> ${esc(c.q.source || '')}${c.q.origin && SOURCES[c.q.origin] ? ` <small>(${SOURCES[c.q.origin].name})</small>` : ''}</div></div>`}
        <div class="reveal-actions">
          <button class="btn btn-primary btn-lg" data-action="next">${remainingCount() <= 1 ? Icon('trophy') + 'عرض النتائج' : 'السؤال التالي' + Icon('arrow')}</button>
          ${banned.has(c.q.id)
            ? '<span class="banned-note">' + Icon('ban') + 'لن يظهر هذا السؤال مجدداً</span>'
            : '<button class="btn btn-ghost btn-sm" data-action="ban-question" title="إذا كان السؤال خاطئاً أو غير مناسب">' + Icon('ban') + 'استبعاد السؤال نهائياً</button>'}
        </div>
      </div>`;
    }

    const badges = [];
    if (c.kids) badges.push('<span class="chip kids">' + Icon('kid') + 'سؤال الصغار</span>');
    if (c.treasure) badges.push('<span class="chip treasure">' + Icon('gem') + (c.source === 'box' ? 'سؤال مضاعف — النقاط ×2' : 'سؤال الكنز — النقاط مضاعفة') + '</span>');
    if (c.doubled) badges.push('<span class="chip fire">' + Icon('flame') + 'المضاعفة مفعّلة</span>');
    if (c.frozenBy != null) badges.push(`<span class="chip ice">${Icon('snow')}وقت مجمّد بواسطة ${esc(state.teams[c.frozenBy].name)}</span>`);

    $('#modal-root').innerHTML = `
      <div class="modal-backdrop">
        <div class="modal q-modal ${extraClass}" id="qmodal" role="dialog" aria-modal="true" aria-labelledby="q-text" style="--team-color:${team.color}">
          <div class="modal-head">
            <div class="chips">
              <span class="chip">${cat.icon} ${cat.name}</span>
              <span class="chip lvl lvl-${c.level}">${lv.label}</span>
              <span class="chip gold q-points">${fmt(potentialPoints(c))} نقطة</span>
            </div>
            ${speakBtn()}
            <div class="timer" id="timer" aria-label="الوقت المتبقي">
              <svg viewBox="0 0 60 60"><circle class="ring-bg" cx="30" cy="30" r="26"></circle><circle class="ring-fg" cx="30" cy="30" r="26" stroke-dasharray="${RING_C}" stroke-dashoffset="0"></circle></svg>
              <span class="timer-num">${fmt(Math.ceil(c.timeLeft))}</span>
            </div>
          </div>
          <div class="timer-bar"><span id="timer-bar"></span></div>
          ${badges.length ? `<div class="badges">${badges.join('')}</div>` : ''}
          <div class="answering">
            <span class="answering-icon">${team.icon}</span>
            <span>${c.phase === 'steal' ? 'يحاول السرقة' : 'يجيب الآن'}: <strong>${esc(team.name)}</strong></span>
            ${c.phase === 'steal' ? `<small>(السؤال الأصلي لـ ${esc(owner.name)})</small>` : ''}
          </div>
          <h2 class="q-text" id="q-text">${esc(c.q.q)}</h2>
          <div class="options">${options}</div>
          ${footer}
        </div>
      </div>`;
    updateTimerUI();
    speakReveal(c);
    const focusEl = $('#qmodal [data-action="next"]') || $('#qmodal .steal-btn');
    if (focusEl) focusEl.focus({ preventScroll: true });
  }

  /* ---------------- شاشة الفوز ---------------- */
  function renderVictory() {
    const teams = state.teams.map((t, i) => ({ ...t, i }));
    const ranked = [...teams].sort((a, b) => b.score - a.score);
    const top = ranked.slice(0, 3);
    const order = [top[1], top[0], top[2]].filter(Boolean);
    const place = t => ranked.indexOf(t) + 1;
    const leaders = ranked.filter(t => t.score === ranked[0].score);
    const title = leaders.length > 1
      ? `تعادل في الصدارة بين ${leaders.map(t => esc(t.name)).join(' و ')}!`
      : `مبارك لـ ${esc(ranked[0].name)} ${ranked[0].icon} لقب بطل المعرفة!`;

    const podium = order.map(t => {
      const p = place(t);
      return `<div class="podium-step p${p}" style="--team-color:${t.color}">
        <div class="podium-team">
          ${p === 1 ? '<span class="crown">' + Icon('crown') + '</span>' : ''}
          <span class="podium-icon">${t.icon}</span>
          <span class="podium-name">${esc(t.name)}</span>
          <span class="podium-score">${fmt(t.score)} نقطة</span>
        </div>
        <div class="podium-block"><span>${p}</span></div>
      </div>`;
    }).join('');

    const rest = ranked.slice(3).map(t => `<li style="--team-color:${t.color}"><span>${fmt(place(t))}</span> ${t.icon} ${esc(t.name)} <strong>${fmt(t.score)}</strong></li>`).join('');

    // الإحصائيات
    const withCorrect = teams.filter(t => t.stats.correct > 0);
    const fastest = withCorrect.length ? withCorrect.reduce((a, b) => (a.stats.correctTime / a.stats.correct <= b.stats.correctTime / b.stats.correct ? a : b)) : null;
    const powerUser = teams.reduce((a, b) => (b.stats.powersUsed > a.stats.powersUsed ? b : a));
    const accurate = teams.filter(t => t.stats.correct + t.stats.wrong > 0)
      .reduce((a, b) => (!a || b.stats.correct / (b.stats.correct + b.stats.wrong) > a.stats.correct / (a.stats.correct + a.stats.wrong) ? b : a), null);
    const thief = teams.reduce((a, b) => (b.stats.steals > a.stats.steals ? b : a));
    const totalCorrect = teams.reduce((s, t) => s + t.stats.correct, 0);
    const answered = state.mode === 'buzz' ? (state.buzz ? state.buzz.index : 0) : totalCount() - remainingCount();

    const stat = (icon, label, t, value) => `
      <div class="stat-card" style="${t ? `--team-color:${t.color}` : ''}">
        <span class="stat-icon">${icon}</span>
        <span class="stat-label">${label}</span>
        <span class="stat-team">${t ? `${t.icon} ${esc(t.name)}` : '—'}</span>
        <span class="stat-value">${value}</span>
      </div>`;

    $('#app').innerHTML = `
      <section class="victory fade-in">
        <div class="victory-head">
          <div class="trophy" aria-hidden="true">${Icon('trophy')}</div>
          <h2>انتهت الجولة!</h2>
          <p class="victory-sub">${title}</p>
        </div>
        <div class="podium">${podium}</div>
        ${rest ? `<ol class="rest-list">${rest}</ol>` : ''}
        <div class="stats-grid">
          ${stat(Icon('bolt'), 'الفريق الأسرع', fastest, fastest ? `متوسط ${fmt((fastest.stats.correctTime / fastest.stats.correct).toFixed(1))} ثانية للإجابة الصحيحة` : 'لا إجابات صحيحة')}
          ${stat(Icon('toolbox'), 'أكثر فريق استخداماً للأدوات', powerUser.stats.powersUsed ? powerUser : null, `${fmt(powerUser.stats.powersUsed)} من ${fmt(POWER_KEYS.length)} أدوات`)}
          ${stat(Icon('target'), 'الأدق إجابة', accurate, accurate ? `${fmt(Math.round((accurate.stats.correct / (accurate.stats.correct + accurate.stats.wrong)) * 100))}٪ دقة` : '—')}
          ${stat(Icon('mask'), 'ملك السرقة', thief.stats.steals ? thief : null, thief.stats.steals ? `${fmt(thief.stats.steals)} سرقة ناجحة` : 'لم تنجح أي سرقة')}
          ${stat(Icon('chart'), 'حصيلة الجولة', null, `${fmt(answered)} سؤالاً مفتوحاً • ${fmt(totalCorrect)} إجابة صحيحة`)}
        </div>
        <div class="victory-actions">
          <button class="btn btn-primary btn-xl" data-action="replay">${Icon('repeat')}لعب جولة جديدة</button>
          <button class="btn btn-ghost" data-action="to-lobby">${Icon('sliders')}تعديل الفرق والإعدادات</button>
        </div>
        <p class="victory-credit">بوصلة المعرفة — تصميم <strong>أحمد الصيفي</strong> (أبو عبدالعزيز)</p>
      </section>`;
  }

  /* ---------------- التوجيه العام ---------------- */
  function render() {
    document.body.dataset.phase = state.phase;
    document.body.dataset.mode = state.mode;
    renderTopbar();
    if (state.phase === 'home') { stopTimer(); closeModal(); renderHome(); }
    else if (state.phase === 'lobby') { stopTimer(); closeModal(); renderLobby(); }
    else if (state.phase === 'game') {
      if (state.mode === 'buzz') {
        closeModal();
        if (!state.current) return openBuzzQuestion();
        renderGame(); startTimer(); return;
      }
      renderGame();
      if (state.current) { renderModal(); startTimer(); }
      else if (state.surprise) renderSurprise();
      else closeModal();
    } else { closeModal(); renderVictory(); }
    scheduleSync();
  }

  function goHome() {
    const go = () => { stopTimer(); state.phase = 'home'; state.current = null; state.surprise = null; state.freeze = null; save(); render(); window.scrollTo(0, 0); };
    if (state.phase === 'game') confirmDialog('الخروج للصفحة الرئيسية سيلغي تقدّم الجولة الحالية. متابعة؟', () => { state.teams.forEach(t => Object.assign(t, freshProgress())); go(); }, 'نعم، اخرج');
    else go();
  }

  function toLobby() {
    stopTimer();
    state.phase = 'lobby';
    state.current = null;
    state.surprise = null;
    state.freeze = null;
    state.teams.forEach(t => Object.assign(t, freshProgress()));
    save();
    render();
  }

  /* ---------------- الأحداث ---------------- */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-action]');
    if (!el || el.disabled) return;
    const a = el.dataset.action;
    const ti = el.dataset.team != null ? Number(el.dataset.team) : null;

    switch (a) {
      case 'toggle-mute': Sound.toggle(); renderTopbar(); Sound.play('click'); break;

      // الرئيسية والأدوات
      case 'go-home': goHome(); break;
      case 'choose-mode':
        if (!MODES[el.dataset.mode]) return;
        state.mode = el.dataset.mode; state.phase = 'lobby';
        if (state.mode === 'kids' && state.teams.length > KIDS_MAX_TEAMS) {
          state.teams = state.teams.slice(0, KIDS_MAX_TEAMS);
          toast(`مسابقة الصغار تتسع لـ ${KIDS_MAX_TEAMS} فرق — أبقينا أول ${KIDS_MAX_TEAMS} فرق`, 'info');
        }
        save(); Sound.play('open'); render(); window.scrollTo(0, 0);
        break;
      case 'scroll-modes': { const m = $('#modes'); if (m) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); break; }
      case 'open-wheel': openWheel(); Sound.play('click'); break;
      case 'wheel-spin': spinWheel(); break;
      case 'wheel-source': wheel.source = el.dataset.value; wheel.result = null; renderWheel(); break;
      case 'wheel-set-turn':
        if (wheel.result && wheel.result.team != null && state.phase === 'game' && !state.current && !state.surprise) {
          state.turn = wheel.result.team; save(); closeTool(); renderGame(); toast(`الدور الآن لـ ${state.teams[state.turn].name}`, 'success');
        }
        break;
      case 'close-tool': remoteOpen = false; closeTool(); break;
      case 'open-presenter': openPresenter(); break;
      case 'toggle-fullscreen': toggleFullscreen(); break;
      case 'toggle-speech':
        Speech.setEnabled(!Speech.enabled()); renderTopbar();
        if (state.phase === 'lobby') renderLobby();
        toast(Speech.enabled() ? (Speech.hasArabicVoice() ? 'تم تشغيل قراءة الأسئلة بصوت' : 'تم التشغيل — لكن لا يوجد صوت عربي مثبت على هذا الجهاز') : 'تم إيقاف قراءة الأسئلة', Speech.enabled() && !Speech.hasArabicVoice() ? 'error' : 'info');
        break;
      case 'speak-question':
        if (state.current) { const wasOn = Speech.enabled(); if (!wasOn) Speech.setEnabled(true); Speech.say(questionSpeech(state.current)); if (!wasOn) { renderTopbar(); } }
        break;
      case 'speech-rate': Speech.setRate(Number(el.dataset.value)); renderLobby(); Speech.say(['هذه سرعة القراءة']); break;
      case 'speech-test': Speech.say(['أهلاً بكم في بوصلة المعرفة', 'ما عاصمة المملكة العربية السعودية؟']); break;
      case 'open-remote': openRemote(); break;
      case 'copy-join': {
        const u = joinUrl();
        if (!u) return toast('لا يوجد رابط بعد — انتظر حتى يتصل الربط وأدخل عنوان الموقع', 'error');
        (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => toast('تم نسخ رابط الانضمام', 'success'), () => toast(u, 'info'));
        break;
      }

      // الصناديق والجرس
      case 'open-box': openBox(el.dataset.box); break;
      case 'surprise-continue': continueAfterSurprise(); break;
      case 'box-wheel': surpriseWheel(); break;
      case 'buzz-skip': skipBuzz(); break;

      // الإعداد
      case 'add-team':
        if (state.teams.length >= maxTeams()) return;
        state.teams.push(makeTeam(state.teams)); save(); Sound.play('click'); renderLobby();
        break;
      case 'add-kids-team':
        if (state.teams.length >= maxTeams()) return;
        state.teams.push(makeTeam(state.teams, true)); save(); Sound.play('click'); renderLobby();
        break;
      case 'import-bank': $('#import-file').click(); break;
      case 'export-bank': exportBank(); break;
      case 'reset-seen':
        confirmDialog('تصفير السجل يجعل كل الأسئلة تُعامل كأنها جديدة وقد تتكرر أسئلة سبق طرحها. متابعة؟', () => {
          resetSeen(); renderLobby(); toast('تم تصفير سجل الأسئلة', 'success');
        }, 'نعم، صفّر السجل');
        break;
      case 'remove-team':
        if (state.teams.length <= MIN_TEAMS) return;
        state.teams.splice(ti, 1); save(); Sound.play('click'); renderLobby();
        break;
      case 'team-color': {
        const v = el.dataset.value;
        const other = state.teams.find((t, i) => i !== ti && t.color === v);
        if (other) other.color = state.teams[ti].color; // تبادل الألوان لتبقى مميزة
        state.teams[ti].color = v; save(); Sound.play('click'); renderLobby();
        break;
      }
      case 'team-icon':
        state.teams[ti].icon = el.dataset.value; save(); Sound.play('click'); renderLobby();
        break;
      case 'set': {
        const key = el.dataset.key;
        state.settings[key] = ['timer', 'boxesCount', 'buzzCount', 'kidsCards'].includes(key) ? Number(el.dataset.value) : el.dataset.value;
        save(); Sound.play('click'); renderLobby();
        break;
      }
      case 'add-custom': addCustomQuestion(); break;
      case 'delete-custom':
        customQuestions.splice(Number(el.dataset.index), 1); saveCustom(); renderLobby();
        break;
      case 'start': startGame(); break;

      // اللعب
      case 'open-card': openCard(el.dataset.card); break;
      case 'answer': answer(Number(el.dataset.opt)); break;
      case 'power': usePower(el.dataset.power); break;
      case 'freeze': useFreeze(ti); break;
      case 'steal': startSteal(ti); break;
      case 'skip-steal': skipSteal(); break;
      case 'next': nextQuestion(); break;
      case 'ban-question':
        if (state.current) {
          banQuestion(state.current.q.id);
          toast('تم استبعاد السؤال، ولن يظهر في الجولات القادمة', 'info');
          if (state.current.source === 'buzz') renderGame(); else renderModal();
        }
        break;
      case 'toggle-source': {
        const key = el.dataset.source;
        state.settings.sources = { ...(state.settings.sources || {}), [key]: !sourceOn(key) };
        save(); Sound.play('click'); renderLobby();
        break;
      }
      case 'reset-banned':
        confirmDialog(`إعادة ${fmt(banned.size)} سؤالاً مستبعداً إلى البنك؟`, () => {
          banned = new Set(); try { localStorage.removeItem(BANNED_KEY); } catch (e) { }
          renderLobby(); toast('تمت إعادة الأسئلة المستبعدة', 'success');
        }, 'نعم، أعِدها');
        break;
      case 'end-early':
        confirmDialog('هل تريد إنهاء اللعبة الآن وعرض منصة التتويج؟', finishGame, 'نعم، أنهِ اللعبة');
        break;
      case 'to-lobby-confirm':
        confirmDialog('العودة للإعداد ستلغي تقدّم الجولة الحالية. متابعة؟', toLobby, 'نعم، عُد للإعداد');
        break;

      // الفوز
      case 'replay': startGame(); break;
      case 'to-lobby': toLobby(); break;
    }
  });

  // أزرار الجرس على الشاشة: pointerdown أسرع من click وأعدل بين الفرق على شاشات اللمس
  document.addEventListener('pointerdown', e => {
    const pad = e.target.closest && e.target.closest('[data-buzz]');
    if (!pad || pad.disabled) return;
    e.preventDefault();
    pad.classList.add('hit');
    setTimeout(() => pad.classList.remove('hit'), 160);
    buzz(Number(pad.dataset.buzz), 'pad');
  });
  // إغلاق نوافذ الأدوات بالنقر خارجها
  document.addEventListener('click', e => {
    if (e.target && e.target.hasAttribute && e.target.hasAttribute('data-tool-backdrop')) { remoteOpen = false; closeTool(); }
  });

  document.addEventListener('input', e => {
    const el = e.target;
    if (el.id === 'wheel-names') { wheel.names = el.value; try { localStorage.setItem(WHEEL_NAMES_KEY, el.value); } catch (er) { } drawWheel(); const sb = $('[data-action="wheel-spin"]'); if (sb) sb.disabled = wheelItems().length < 2; return; }
    if (el.dataset.input === 'team-name') {
      state.teams[Number(el.dataset.team)].name = el.value;
      save();
    }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.dataset.input === 'speech-toggle') { Speech.setEnabled(el.checked); renderTopbar(); renderLobby(); return; }
    if (el.dataset.input === 'custom-toggle') {
      state.settings.customEnabled = el.checked;
      save(); Sound.play('click'); renderLobby();
    }
    if (el.dataset.input === 'team-kids') {
      const others = state.teams.filter((_, i) => i !== Number(el.dataset.team));
      const t = state.teams[Number(el.dataset.team)];
      const wasDefault = [...DEFAULT_NAMES, ...DEFAULT_KID_NAMES].includes(t.name.trim());
      t.kids = el.checked;
      if (wasDefault) t.name = defaultName(others, t.kids); // نغيّر الاسم الافتراضي فقط
      save(); Sound.play('click'); renderLobby();
    }
    if (el.id === 'import-file' && el.files && el.files[0]) importBank(el.files[0]);
    if (el.id === 'remote-base') { try { localStorage.setItem(REMOTE_BASE_KEY, el.value.trim()); } catch (er) { } renderRemote(); }
    if (el.id === 'cf-cat') draft.cat = el.value;
    if (el.id === 'cf-level') draft.level = Number(el.value);
  });

  // اختصارات لوحة المفاتيح: 1-4 للإجابة، Enter للسؤال التالي
  document.addEventListener('keydown', e => {
    const c = state.current;
    if (e.key === 'Escape' && toolRoot().innerHTML && !(wheel.opts && wheel.opts.items)) { remoteOpen = false; closeTool(); return; }
    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName)) return;
    if (state.surprise && e.key === 'Enter' && !state.surprise.pending && !(document.activeElement && document.activeElement.dataset.action)) { e.preventDefault(); continueAfterSurprise(); return; }
    if (!c || document.querySelector('.confirm-backdrop') || toolRoot().innerHTML) return;
    if (c.source === 'buzz' && c.phase === 'buzzing' && !e.repeat) {
      const ki = BUZZ_KEYS.findIndex(k => k.code === e.code);
      if (ki >= 0 && ki < state.teams.length) { e.preventDefault(); buzz(ki, 'key'); return; }
    }
    const n = ['1', '2', '3', '4'].indexOf(e.key) >= 0 ? Number(e.key) - 1 : ['١', '٢', '٣', '٤'].indexOf(e.key);
    if (n >= 0 && n < c.order.length && (c.phase === 'answer' || c.phase === 'steal')) { e.preventDefault(); answer(c.order[n]); }
    else if (e.key === 'Enter' && c.phase === 'reveal' && !(document.activeElement && document.activeElement.dataset.action === 'next')) { e.preventDefault(); nextQuestion(); }
  });

  // حفظ إضافي عند إغلاق الصفحة
  addEventListener('beforeunload', save);

  $('#brand-logo').innerHTML = window.LOGO_SVG;
  render();
})();
