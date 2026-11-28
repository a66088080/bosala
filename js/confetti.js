/* قصاصات احتفالية خفيفة على Canvas */
window.Confetti = (function () {
  const canvas = document.getElementById('confetti');
  const ctx = canvas.getContext('2d');
  const COLORS = ['#f5c542', '#2dd4bf', '#a78bfa', '#f472b6', '#60a5fa', '#ffffff', '#fb923c'];
  let particles = [];
  let running = false;

  function resize() {
    const dpr = window.devicePixelRatio || 1;
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);
  resize();

  function burst(count = 140, originX = 0.5, originY = 0.45) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) count = Math.min(count, 30);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 4 + Math.random() * 9;
      particles.push({
        x: innerWidth * originX,
        y: innerHeight * originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 6,
        w: 6 + Math.random() * 6,
        h: 8 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        color: COLORS[(Math.random() * COLORS.length) | 0],
        life: 0,
        maxLife: 110 + Math.random() * 60,
      });
    }
    if (!running) { running = true; requestAnimationFrame(loop); }
  }

  function rain(seconds = 3) {
    const end = Date.now() + seconds * 1000;
    (function drop() {
      burst(18, Math.random(), -0.05);
      if (Date.now() < end) setTimeout(drop, 160);
    })();
  }

  function loop() {
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    particles = particles.filter(p => p.life < p.maxLife && p.y < innerHeight + 40);
    for (const p of particles) {
      p.life++;
      p.vy += 0.28;
      p.vx *= 0.985;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h * Math.abs(Math.cos(p.rot * 2)));
      ctx.restore();
    }
    if (particles.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, innerWidth, innerHeight); }
  }

  return { burst, rain };
})();
