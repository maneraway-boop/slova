/* Картинки и значки. Дерево: листья — выученные слова из цели, высота солнца — сколько пройдено за сегодня. */
(function () {
  'use strict';
  const clamp = (v) => Math.max(0, Math.min(1, v || 0)), LEAVES = 90;
  /* Листья идут по спирали от середины кроны к краю */
  const spots = Array.from({ length: LEAVES }, (_, i) => { const r = Math.sqrt((i + .5) / LEAVES), a = i * 2.39996; return `translate(${(222 + r * 92 * Math.cos(a)).toFixed(1)} ${(112 + r * 80 * Math.sin(a)).toFixed(1)}) rotate(${Math.round(a * 57) % 360})`; });
  let n = 0;
  function tree(p, day, sun = true) {
    const k = ++n, on = p > 0 ? Math.max(1, Math.round(LEAVES * clamp(p))) : 0;
    return `<svg viewBox="0 0 336 280" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="k${k}" x2="0" y2="1"><stop style="stop-color:var(--k1)"/><stop offset="1" style="stop-color:var(--k2)"/></linearGradient></defs><rect width="336" height="280" fill="url(#k${k})"/>
      ${sun ? `<circle class="sun" style="transform:translateY(${Math.round(80 * (1 - clamp(day)))}px)" cx="66" cy="126" r="24" fill="var(--sun)"/>` : ''}
      <path d="M0 214Q80 180 170 208T336 196V282H0Z" fill="var(--h1)"/><path d="M0 238Q120 212 336 240V282H0Z" fill="var(--h2)"/>
      <g stroke="var(--wood)" fill="none" stroke-linecap="round"><path d="M222 242Q216 200 222 150" stroke-width="15"/><path d="M221 184Q194 166 176 128M222 172Q252 156 270 112M222 160Q224 120 218 80M200 158Q176 156 160 146M248 148Q276 146 288 132" stroke-width="6"/></g>
      ${spots.map((s, i) => `<path transform="${s}" d="M-9 0Q0 -9 9 0Q0 9 -9 0Z" ${i < on ? `fill="var(--lf${i % 4 === 0 ? 1 : i % 2 ? 2 : 3})"` : 'fill="var(--lf0)" opacity=".55"'}/>`).join('')}</svg>`;
  }
  /* Размытый фон карточки со словом */
  const backdrop = tree(.45, 1, false);
  const I = (d, w = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  window.Art = { tree, backdrop, icon: {
    home: I('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'), list: I('<rect x="7" y="3" width="13" height="15" rx="3"/><path d="M4 7v11a3 3 0 0 0 3 3h9"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>', 2.3), stats: I('<path d="M5 20v-7M12 20V4M19 20v-11"/>', 2.2), set: I('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
    close: I('<path d="M6 6l12 12M18 6L6 18"/>', 2.2), back: I('<path d="M15 5l-7 7 7 7"/>', 2.2), minus: I('<path d="M6 12h12"/>', 2.3), check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4), go: I('<path d="M9 5l7 7-7 7"/>', 2.2)
  } };
})();
