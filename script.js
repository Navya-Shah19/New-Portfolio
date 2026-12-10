const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

// Mobile menu
const menu = $('.menu'), nav = $('#nav');
function setMenu(open) {
  menu.setAttribute('aria-expanded', open);
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(menu.getAttribute('aria-expanded') !== 'true'));
nav.addEventListener('click', (e) => { if (e.target.closest('a')) setMenu(false); });
addEventListener('keydown', (e) => { if (e.key === 'Escape') setMenu(false); });

// Gauges: draw the dial, ticks and needle
$$('[data-gauge]').forEach((svg) => {
  const at = (deg, r) => {
    const t = deg * Math.PI / 180;
    return `${(100 + Math.sin(t) * r).toFixed(2)} ${(100 - Math.cos(t) * r).toFixed(2)}`;
  };
  const arc = (from, to, r, color, width) =>
    `<path d="M${at(from, r)}A${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${at(to, r)}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
  let out = arc(-135, 135, 96, '#ffffff1f', 1) + arc(-135, 70, 88, '#00D9FF', 2) + arc(90, 135, 88, '#FF6B2C', 6);
  for (let i = 0; i <= 54; i++) {
    const deg = -135 + i * 5, major = i % 6 === 0;
    out += `<path d="M${at(deg, 82)}L${at(deg, major ? 73 : 78)}" stroke="${major ? '#F2F4F7' : '#929BA655'}" stroke-width="${major ? 1.5 : .8}"/>`;
    if (major) {
      const [x, y] = at(deg, 66).split(' ');
      out += `<text x="${x}" y="${+y + 3}" text-anchor="middle">${i / 6}</text>`;
    }
  }
  out += `<g class="needle"><path d="M${at(0, 94)}L${at(0, 70)}" stroke="#FF6B2C" stroke-width="3" stroke-linecap="round"/></g>`;
  svg.innerHTML = out;
});

// Scroll reveals, and gauges that sweep when they come into view
document.documentElement.classList.add('js');
const seen = new IntersectionObserver((entries) => entries.forEach((entry) => {
  if (!entry.isIntersecting) return;
  const el = entry.target;
  el.classList.add('in');
  const needle = el.querySelector('.needle');
  if (needle) needle.style.transform = 'rotate(55deg)';
  const speed = el.querySelector('[data-speed]');
  if (speed) {
    const start = performance.now();
    (function count(now) {
      const p = calm ? 1 : Math.min(1, Math.max(0, now - start) / 1800);
      speed.textContent = Math.round(180 * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(count);
    })(start);
  }
  seen.unobserve(el);
}), { threshold: 0.15 });
$$('.reveal').forEach((el) => seen.observe(el));

// Active section, progress line and a light parallax
const links = [...$$('nav a')], layer = $('[data-parallax]');
function onScroll() {
  const max = document.documentElement.scrollHeight - innerHeight;
  $('.progress').style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  let current = links[0];
  links.forEach((a) => {
    if ($(a.getAttribute('href')).getBoundingClientRect().top <= innerHeight * 0.4) current = a;
  });
  if (max > 0 && scrollY >= max - 2) current = links[links.length - 1];
  links.forEach((a) => a === current ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current'));
  if (!calm && innerWidth > 800 && scrollY < innerHeight) layer.style.transform = `translateY(${scrollY * 0.12}px)`;
}
addEventListener('scroll', onScroll, { passive: true });
onScroll();

// Project details
$$('[data-open]').forEach((btn) => btn.addEventListener('click', () => document.getElementById(btn.dataset.open).showModal()));
$$('dialog').forEach((d) => d.addEventListener('click', (e) => { if (e.target === d) d.close(); }));

// Hero tachometer: idle, pull through the gears, then settle, like a real rev counter
const tacho = $('.cluster .needle');
if (calm) {
  tacho.style.transform = 'rotate(-105deg)';
} else {
  // [seconds, rpm x1000 reached at the end of that step]
  const drive = [[1.8, 1], [1.4, 7.2], [0.25, 4.4], [1.3, 7], [0.25, 4.8], [1.5, 6.6], [1.6, 1]];
  let step = 0, from = 0, elapsed = 0, last = performance.now(), rpm = 0, kick = 0, lastY = scrollY, onScreen = true;
  tacho.style.transition = 'none';
  new IntersectionObserver((e) => { onScreen = e[0].isIntersecting; }).observe($('.cluster'));
  (function run(now) {
    const dt = Math.min(0.05, Math.max(0, now - last) / 1000);
    last = now;
    elapsed += dt;
    const [length, to] = drive[step];
    const p = Math.min(1, elapsed / length);
    const target = from + (to - from) * p * (2 - p);
    if (p === 1) { from = to; elapsed = 0; step = (step + 1) % drive.length; }
    // scrolling blips the throttle
    kick = Math.min(2, kick * 0.94 + Math.abs(scrollY - lastY) * 0.006);
    lastY = scrollY;
    rpm += (Math.min(8.4, target + kick) - rpm) * Math.min(1, dt * 14);
    const shake = Math.sin(now / 37) * 0.05 + Math.sin(now / 91) * 0.07;
    if (onScreen) tacho.style.transform = `rotate(${-135 + (rpm + shake) * 30}deg)`;
    requestAnimationFrame(run);
  })(last);
}
