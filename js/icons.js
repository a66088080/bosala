/* أيقونات SVG مرسومة يدوياً لواجهة "بوصلة المعرفة" — خط 2px، أطراف دائرية، بلون النص الحالي.
 * الاستخدام: Icon('globe') أو Icon('bolt', 'ic-lg')
 */
(function () {
  const P = {
    // الفئات
    mosque: '<path d="M12 2.5v1.5"/><path d="M7 11c0-3 2.2-5 5-6.5c2.8 1.5 5 3.5 5 6.5z"/><path d="M5 21v-8h14v8"/><path d="M10 21v-3.5a2 2 0 0 1 4 0V21"/><path d="M2.5 21h19"/><path d="M3.5 21V9.5M3.5 9.5l-.9-1.5h1.8z"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c2.6 2.5 3.8 5.5 3.8 9s-1.2 6.5-3.8 9c-2.6-2.5-3.8-5.5-3.8-9S9.4 5.5 12 3z"/>',
    bulb: '<path d="M9 18h6M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.4 1 2.4v.5h6v-.5c0-1 .3-1.8 1-2.4a6.5 6.5 0 0 0-4-11.6z"/>',
    math: '<path d="M4 7.5h6M7 4.5v6"/><path d="M14 7.5h6"/><path d="M4.5 15l5 5M9.5 15l-5 5"/><path d="M14 15.5h6M14 19.5h6"/>',
    atom: '<circle cx="12" cy="12" r="1.6"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9.5" ry="3.8" transform="rotate(120 12 12)"/>',
    leaf: '<path d="M4.5 19.5C4.5 10.5 10 4.5 20 4c-.5 10-6.5 15.5-15.5 15.5z"/><path d="M4.5 19.5c3-4.5 6.5-7.5 10.5-9.5"/>',
    quran: '<path d="M12 6.5C9.8 5 7 4.5 3 4.5v14c4 0 6.8.5 9 2c2.2-1.5 5-2 9-2v-14c-4 0-6.8.5-9 2z"/><path d="M12 6.5v14"/>',
    // الأدوات
    flame: '<path d="M12 2.5c.8 3.2 5.5 5.3 5.5 10.5a5.5 5.5 0 0 1-11 0c0-2.8 1.6-4.2 2.3-6c1 .9 1.7 2 1.7 3.2c1.4-2.3 1.8-5 1.5-7.7z"/>',
    scissors: '<circle cx="6" cy="6.5" r="3"/><circle cx="6" cy="17.5" r="3"/><path d="M8.4 8.3L20 18M8.4 15.7L20 6"/>',
    swap: '<path d="M4 8.5h14.5L15 5"/><path d="M20 15.5H5.5L9 19"/>',
    snow: '<path d="M12 2.5v19M3.8 7.3l16.4 9.4M3.8 16.7l16.4-9.4"/><path d="M9.3 4.3L12 6.5l2.7-2.2M9.3 19.7L12 17.5l2.7 2.2"/>',
    bolt: '<path d="M13.5 2.5L4.5 14h7l-1 7.5l9-11.5h-7z"/>',
    gem: '<path d="M6.5 3.5h11l4 5.5L12 20.5L2.5 9z"/><path d="M2.5 9h19"/><path d="M12 20.5L8.5 9l3.5-5.5L15.5 9z"/>',
    kid: '<circle cx="12" cy="13" r="8"/><path d="M9.2 12.2h.01M14.8 12.2h.01"/><path d="M9.3 15.8a3.6 3.6 0 0 0 5.4 0"/><path d="M12 5c0-1.6 1-2.5 2.5-2.5"/>',
    // الواجهة
    trophy: '<path d="M8 21h8M12 16.5V21"/><path d="M7 3.5h10V9a5 5 0 0 1-10 0z"/><path d="M17 5h3v1.5a3.5 3.5 0 0 1-3.3 3.5M7 5H4v1.5A3.5 3.5 0 0 0 7.3 10"/>',
    crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11.5H5z"/><path d="M5 16h14"/>',
    flag: '<path d="M5 21.5V3.5"/><path d="M5 4h12.5l-2.5 4.5l2.5 4.5H5"/>',
    sliders: '<path d="M4 6.5h9M17 6.5h3M4 12h3M11 12h9M4 17.5h11M19 17.5h1"/><circle cx="15" cy="6.5" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17.5" r="2"/>',
    volume: '<path d="M3.5 9.5v5h4l5.5 4.5v-14L7.5 9.5z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
    mute: '<path d="M3.5 9.5v5h4l5.5 4.5v-14L7.5 9.5z"/><path d="M16.5 9.5l5 5M21.5 9.5l-5 5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.8 2.9-6 6.5-6s6.5 2.2 6.5 6"/><path d="M15.5 4.6a3.5 3.5 0 0 1 0 6.8M18 14.3c2.2.6 3.5 2.6 3.5 5.7"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    stack: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v13c0 1.7 3.6 3 8 3s8-1.3 8-3v-13"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    download: '<path d="M12 3.5v11.5M7 10l5 5l5-5"/><path d="M4 20.5h16"/>',
    upload: '<path d="M12 15V3.5M7 8.5l5-5l5 5"/><path d="M4 20.5h16"/>',
    reset: '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/><path d="M3.5 3.5V9H9"/>',
    ban: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>',
    pencil: '<path d="M4 20h4L19.5 8.5l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    play: '<path d="M18 4.5L6 12l12 7.5z"/>',
    check: '<path d="M4.5 12.5l5 5L19.5 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    trash: '<path d="M4 7h16M9.5 7V4h5v3M6 7l1 14h10l1-14"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    repeat: '<path d="M17 2.5l3 3l-3 3"/><path d="M4 11V9.5a4 4 0 0 1 4-4h12"/><path d="M7 21.5l-3-3l3-3"/><path d="M20 13v1.5a4 4 0 0 1-4 4H4"/>',
    chart: '<path d="M4 20.5V11M10 20.5V4M16 20.5v-7M21.5 20.5h-19"/>',
    mask: '<path d="M2.5 9.5c3-2 6-2 9.5 0c3.5-2 6.5-2 9.5 0c0 4.2-2.8 6.5-5.7 6.5c-1.8 0-3-1-3.8-2.2c-.8 1.2-2 2.2-3.8 2.2c-2.9 0-5.7-2.3-5.7-6.5z"/><path d="M7 11h1.5M15.5 11H17"/>',
    toolbox: '<rect x="3" y="8" width="18" height="12" rx="1.5"/><path d="M8.5 8V5h7v3M3 13.5h18M10 13.5v2h4v-2"/>',
    arrow: '<path d="M19.5 12h-15M10.5 6l-6 6l6 6"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.5h.01"/>',
    book: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5z"/><path d="M5 19.5A1.5 1.5 0 0 0 6.5 21H19v-3"/><path d="M9 7.5h6"/>',
    gift: '<rect x="3.5" y="9" width="17" height="11.5" rx="1.5"/><path d="M2.5 9h19v-3h-19z"/><path d="M12 6v14.5"/><path d="M12 6C10.5 3 7 2.5 6.5 4.5S9 6 12 6zM12 6c1.5-3 5-3.5 5.5-1.5S15 6 12 6z"/>',
    bomb: '<circle cx="10.5" cy="14" r="6.5"/><path d="M15 9.5l2-2"/><path d="M17.5 6.5c.5-1.5 2-2.5 3.5-2"/><path d="M8 12a3 3 0 0 1 2.5-1.5"/>',
    spin: '<circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18M5.6 5.6l12.8 12.8M18.4 5.6L5.6 18.4"/><circle cx="12" cy="12" r="2" fill="currentColor"/>',
    phone: '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path d="M10.5 18.5h3"/>',
    expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    monitor: '<rect x="2.5" y="4" width="19" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    home: '<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>',
    bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
    boxes: '<rect x="3" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="1.5"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="1.5"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="1.5"/>',
    grid: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/>',
    speak: '<circle cx="9.5" cy="8" r="3.5"/><path d="M3.5 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><path d="M17 5.5a4.5 4.5 0 0 1 0 5.5M19.5 3a8 8 0 0 1 0 10.5"/>',
    speakOff: '<circle cx="9.5" cy="8" r="3.5"/><path d="M3.5 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><path d="M16.5 5l5 5M21.5 5l-5 5"/>',
    copy: '<rect x="8" y="8" width="12.5" height="12.5" rx="2"/><path d="M16 8V5.5A2 2 0 0 0 14 3.5H5.5a2 2 0 0 0-2 2V14a2 2 0 0 0 2 2H8"/>',
    star8: '<path d="M12 2.5l2.8 3.9l4.7-.8l-.8 4.7l3.8 2.7l-3.8 2.8l.8 4.7l-4.7-.8L12 21.5l-2.8-3.8l-4.7.8l.8-4.7l-3.8-2.8l3.8-2.7l-.8-4.7l4.7.8z"/>',
  };

  window.Icon = function (name, cls = '') {
    const body = P[name] || P.star8;
    return `<svg class="ic ${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  };

  /* شعار البوصلة: نجمة ثمانية (خاتم) داخل بلاطة زعفرانية مع إبرة بوصلة */
  window.LOGO_SVG = `<svg class="logo-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <rect x="3" y="3" width="58" height="58" rx="15" fill="#f5c542" stroke="#0b1026" stroke-width="4"/>
    <g transform="translate(32 32)" fill="#FFF6E2" stroke="#0b1026" stroke-width="3" stroke-linejoin="round">
      <rect x="-15.5" y="-15.5" width="31" height="31"/>
      <rect x="-15.5" y="-15.5" width="31" height="31" transform="rotate(45)"/>
    </g>
    <path d="M32 12.5L37.5 32H26.5z" fill="#f472b6" stroke="#0b1026" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M32 51.5L26.5 32H37.5z" fill="#0b1026" stroke="#0b1026" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="3.2" fill="#FFF6E2" stroke="#0b1026" stroke-width="2.5"/>
  </svg>`;
})();
