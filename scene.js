/* Картинки и значки. Горы: точка на тропе — выученные слова из цели, высота солнца — сколько пройдено за сегодня. */
(function () {
  'use strict';
  const TRAIL = 'M26 262C70 236 118 262 158 250S196 226 182 206S214 184 222 162S228 132 238 106';
  const NS = 'http://www.w3.org/2000/svg', clamp = (v) => Math.max(0, Math.min(1, v || 0));
  function pointAt(p) {
    const e = document.createElementNS(NS, 'path'); e.setAttribute('d', TRAIL);
    try { const q = e.getPointAtLength(e.getTotalLength() * p); return [q.x, q.y]; } catch (err) { return [26, 262]; }
  }
  let n = 0;
  const pine = (x, y, s) => `<path d="M${x} ${y - s}l${s * .2} ${s * .36}h${-s * .09}l${s * .17} ${s * .3}h${-s * .1}l${s * .17} ${s * .34}h${-s * .7}l${s * .17} ${-s * .34}h${-s * .1}l${s * .17} ${-s * .3}h${-s * .09}z"/>`;
  const pines = [[98, 236, 17], [110, 238, 23], [122, 240, 16], [262, 250, 22], [276, 249, 32], [291, 247, 25], [306, 245, 38], [322, 243, 29]].map((a) => pine(...a)).join('');
  const stars = [[158, 44, .8], [196, 22, 1], [232, 52, .8], [262, 18, 1.2], [300, 40, 1], [318, 14, .8], [284, 70, .7], [172, 14, .7]].map((s) => `<circle cx="${s[0]}" cy="${s[1]}" r="${s[2]}"/>`).join('');
  /* Небо и горы обрезаны под землёй (clipPath), иначе светлое просвечивает по скруглённым углам */
  /* h — высота холста, dy — насколько опущены горы, sy — высота солнца, over — тропа и флажок */
  function scene(h, dy, sy, over) {
    const k = ++n;
    return `<svg viewBox="0 0 336 ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>
      <linearGradient id="k${k}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="${dy + 216}"><stop style="stop-color:var(--k0)"/><stop offset=".58" style="stop-color:var(--k1)"/><stop offset="1" style="stop-color:var(--k2)"/></linearGradient>
      <radialGradient id="g${k}"><stop style="stop-color:var(--sun)" stop-opacity=".75"/><stop offset=".35" style="stop-color:var(--k2)" stop-opacity=".45"/><stop offset="1" style="stop-color:var(--k2)" stop-opacity="0"/></radialGradient>
      <linearGradient id="m${k}" x2="0" y2="1"><stop style="stop-color:var(--mist)" stop-opacity="0"/><stop offset="1" style="stop-color:var(--mist)" stop-opacity=".5"/></linearGradient>
      <linearGradient id="e${k}" x2="0" y2="1"><stop style="stop-color:var(--g1)"/><stop offset="1" style="stop-color:var(--g2)"/></linearGradient><clipPath id="c${k}"><rect width="336" height="${dy + 252}"/></clipPath></defs><g clip-path="url(#c${k})">
      <rect width="336" height="${h}" fill="url(#k${k})"/><g fill="#fff" opacity=".75">${stars}</g><g transform="translate(0 ${dy})">
      <g class="sun" style="transform:translateY(${sy}px)"><circle cx="134" r="118" fill="url(#g${k})"/><circle cx="134" r="23" fill="var(--sun)"/></g>
      <g fill="var(--lit)" opacity=".5"><rect x="20" y="136" width="70" height="3.4" rx="1.7"/><rect x="46" y="144" width="86" height="3" rx="1.5"/><rect x="272" y="126" width="52" height="3" rx="1.5"/></g>
      <path d="M0 206L34 180L56 191L90 157L116 180L142 166L176 192L206 168L250 190L292 160L336 188V280H0Z" fill="var(--f1)"/><rect y="156" width="336" height="66" fill="url(#m${k})"/>
      <path d="M0 226L36 200L66 219L98 202L140 234L336 246V280H0Z" fill="var(--f2)"/>
      <path d="M96 280L150 214L172 196L196 156L212 146L238 102L256 132L272 150L292 190L312 210L346 258V280Z" fill="var(--p1)"/>
      <path d="M238 102L256 132L272 150L292 190L312 210L346 258V280H262L270 232L248 196L257 164L240 138Z" fill="var(--p2)"/>
      <path d="M212 146L196 156L172 196L150 214L128 241L166 218L186 198L203 170L218 158Z" fill="var(--lit)" opacity=".38"/>
      <path d="M238 102L212 146L222 143L229 153L240 138Z" fill="var(--sn)"/><path d="M238 102L240 138L250 152L258 143L268 146L256 132Z" fill="var(--sn2)"/>
      <rect y="196" width="336" height="60" fill="url(#m${k})" opacity=".45"/><g fill="var(--g1)">${pines}</g></g></g><g transform="translate(0 ${dy})">
      <path d="M0 242C66 212 128 236 192 248S290 244 336 230V${h - dy + 2}H0Z" fill="url(#e${k})"/>${over}</g></svg>`;
  }
  function mountains(p, day) {
    p = clamp(p); const [x, y] = pointAt(p).map((v) => v.toFixed(1));
    return scene(280, 0, 196 - 66 * clamp(day), `<path d="${TRAIL}" fill="none" stroke="#fff" stroke-width="2.6" stroke-dasharray=".1 7" stroke-linecap="round" opacity=".9"/>
      ${p > .004 ? `<path d="${TRAIL}" pathLength="100" fill="none" stroke="var(--tr)" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="${(p * 100).toFixed(2)} 200"/>` : ''}
      <path d="M238 104V76" stroke="var(--ink)" stroke-width="2.4" stroke-linecap="round"/><path d="M239 76l21 7.5-21 7.5Z" fill="var(--tr)"/>
      <circle cx="${x}" cy="${y}" r="12" fill="var(--tr)" opacity=".3"/><circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="var(--tr)" stroke-width="4"/>`);
  }
  /* Размытый фон карточки со словом */
  const backdrop = scene(290, 36, 182, '');
  const I = (d, w = 1.9) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  window.Art = { mountains, backdrop, icon: {
    home: I('<path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/>'), list: I('<rect x="7" y="3" width="13" height="15" rx="3"/><path d="M4 7v11a3 3 0 0 0 3 3h9"/>'),
    plus: I('<path d="M12 5v14M5 12h14"/>', 2.3), stats: I('<path d="M5 20v-7M12 20V4M19 20v-11"/>', 2.2), set: I('<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/>'),
    close: I('<path d="M6 6l12 12M18 6L6 18"/>', 2.2), back: I('<path d="M15 5l-7 7 7 7"/>', 2.2), minus: I('<path d="M6 12h12"/>', 2.3), check: I('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 2.4), go: I('<path d="M9 5l7 7-7 7"/>', 2.2)
  } };
})();
