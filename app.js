/* Экраны тренажёра. Вся логика уроков — в core.js. Данные лежат только в этом браузере. */
'use strict';
const APP_VERSION = 4; // то же число, что в VERSION в sw.js
const KEY = 'slova-v1', C = window.Core, Art = window.Art, IC = Art.icon, $ = (id) => document.getElementById(id), app = $('app');
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pl = (n, a, b, c) => { const d = n % 10, h = n % 100; return n + ' ' + (d === 1 && h !== 11 ? a : d >= 2 && d <= 4 && (h < 12 || h > 14) ? b : c); };
const words = (n) => pl(n, 'слово', 'слова', 'слов'), join = (a) => a.map(esc).join(', ');
const THEMES = { day: 'День', dark: 'Ночь' };
const GROUP = { new: 'новое', learn: 'учу', known: 'знаю', forgot: 'забыл', unsorted: 'не проверено' };
const NAME = { l1: 'Старые слова', l2: 'Изучение', check: 'Проверка всех слов' };
const DONE = { l1: (n) => pl(n, 'старое слово', 'старых слова', 'старых слов') + ' повторено', l2: (n) => words(n) + ' в изучении', check: (n) => 'Проверено: ' + words(n) };

let S = load(), ui = { filter: 'all', find: '', limit: 60, addSt: 'new', bulk: '', mode: 'one', sure: '', ach: false }, R = null, timer = 0;

function load() {
  try { const x = JSON.parse(localStorage.getItem(KEY)); if (C.validBackup(x)) return C.restore(x); if (x) localStorage.setItem(KEY + '-broken', JSON.stringify(x)); } catch (e) { /* пусто или повреждено */ }
  return C.defaults();
}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Не получилось сохранить: в телефоне нет места'); } }
function toast(t) { const e = $('toast'); e.textContent = t; e.className = 'on'; clearTimeout(toast.t); toast.t = setTimeout(() => { e.className = ''; }, 2600); }
const go = (h) => { if (location.hash === h) render(); else location.hash = h; };
const head = (t, back, side = '') => `<header class="line">${back ? `<button class="icon" data-a="go" data-v="${back}" aria-label="Назад">${IC.back}</button>` : ''}<h1 style="flex:1">${t}</h1>${side}</header>`;
/* Доля пройденного за сегодня: по ней поднимается солнце */
function dayPart() {
  const d = C.dayRec(S), p = C.plan(S), parts = [];
  for (const [k, n] of [['l1', p.old], ['l2', p.fresh + p.review]]) {
    const x = C.live(S, k);
    if (d[k] || (k === 'l1' && C.l1Covered(S))) parts.push(1); else if (x) parts.push(x.phase === 'review' || x.phase === 'retry' ? .95 : x.pos / x.q.length); else if (n) parts.push(0);
  }
  return parts.length ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
}
const picture = (top, sub) => `<section class="pic">${Art.tree(C.count(S).known / S.set.goal, dayPart())}<div><div class="big">${top}</div><b>${sub}</b></div></section>`;

/* ---------- Сегодня ---------- */
function lesson(kind, title, about, total, done, note) {
  const x = C.live(S, kind), fix = x && (x.phase === 'review' || x.phase === 'retry'), left = x ? (fix ? x.wrong.length : x.q.length - x.pos) : total;
  return { kind, title, done, x, note, left, about: done ? doneText(kind) : note || (fix ? 'Осталось перепроверить ошибки' : x ? `Пройдено ${x.pos} из ${x.q.length}` : about) };
}
const doneText = (kind) => { const x = S.sess[kind]; return x && x.phase === 'done' && x.day === C.today(S) ? `Повторено ${x.q.length}, верно ${x.ok}` : 'На сегодня готово'; };
const lessonBox = (l) => `<button class="box line les" style="flex-direction:row" data-a="start" data-v="${l.kind}" ${!l.done && l.left ? '' : 'disabled'}><span><b>${l.title}</b><small>${l.about}</small></span>${l.done ? `<span class="done">${IC.check}</span>` : `<span class="num">${l.left}</span>`}</button>`;
function vToday() {
  const c = C.count(S), d = C.dayRec(S), p = C.plan(S), st = C.streak(S);
  if (!c.all) return head('Слова') + picture('0', `из ${S.set.goal} слов`) + `<p>Это твоё дерево. Чем больше выученных слов, тем больше на нём листьев.</p>
    <button class="btn main" data-a="go" data-v="#add">Добавить слова</button>`;
  const f = p.fromForgot, n = p.fresh - f;
  const about2 = [f && pl(f, 'забытое', 'забытых', 'забытых'), n && pl(n, 'новое', 'новых', 'новых'), p.review && `${p.review} повторить`].filter(Boolean).join(', ') || 'Добавь новые слова';
  const old = S.lastBackup ? (C.dayDate(S) - new Date(S.lastBackup)) / 864e5 : 99;
  const l1 = lesson('l1', 'Старые слова', 'Случайные из тех, что знаешь', p.old, d.l1, !d.l1 && C.l1Covered(S) ? 'Можно пропустить: ты проверял все слова' : '');
  const l2 = lesson('l2', 'Изучение', about2, p.fresh + p.review, d.l2, '');
  const next = [l1, l2].find((l) => !l.done && l.left && !l.note), x = C.live(S, 'check'), n3 = x ? x.q.length : p.check, pos = x ? x.pos : 0;
  return head('Сегодня', '', st ? `<small>${pl(st, 'день', 'дня', 'дней')} подряд</small>` : '') + picture(c.known, `из ${S.set.goal} слов`)
    + (next ? `<button class="btn main" data-a="start" data-v="${next.kind}">${next.x ? 'Продолжить' : 'Начать'}: ${next.title.toLowerCase()}</button>` : d.l1 || d.l2 ? '<p style="text-align:center"><b>На сегодня всё. Солнце взошло.</b></p>' : '')
    + lessonBox(l1) + lessonBox(l2)
    + (p.check || x ? `<button class="box les" data-a="start" data-v="check"><span class="line" style="width:100%"><b>Проверить все слова</b><small>${x && (x.phase === 'review' || x.phase === 'retry') ? 'разбор ошибок' : x ? `${pos} из ${n3}` : words(n3)}</small></span><span class="bar" style="width:100%"><i style="width:${n3 ? pos / n3 * 100 : 0}%"></i></span></button>` : '')
    + (C.needNew(S) ? askNew(c.new) : '')
    + (c.all > 20 && old > 7 && Object.keys(S.days).length > 2 ? `<section class="box"><h2>Сохрани копию</h2><small>Слова лежат только в этом телефоне. Копии ${S.lastBackup ? 'больше недели' : 'ещё нет'}.</small><button class="btn" data-a="export">Сохранить копию</button></section>` : '');
}
const askNew = (n) => `<section class="box"><h2>Запиши новые слова</h2><small>Осталось ${words(n)}, это меньше ${C.LOW_NEW}.</small><button class="btn" data-a="go" data-v="#add">Добавить</button></section>`;

/* ---------- Слова ---------- */
function wordRows() {
  const q = C.norm(ui.find);
  const l = S.words.filter((w) => (ui.filter === 'all' || w.st === ui.filter) && (!q || w.en.concat(w.ru).some((t) => C.norm(t).includes(q)))).reverse();
  if (!l.length) return '<p class="mut">Ничего не найдено</p>';
  return `<div class="box list">${l.slice(0, ui.limit).map((w) => `<button class="line" data-a="go" data-v="#w-${w.id}"><span><b>${join(w.en)}</b><small>${join(w.ru)}</small></span><span class="tag">${w.st === 'learn' ? `учу, ${w.step} из ${C.LEARN_DAYS}` : GROUP[w.st]}</span></button>`).join('')}</div>
    ${l.length > ui.limit ? `<button class="btn" data-a="more">Показать ещё, осталось ${l.length - ui.limit}</button>` : ''}`;
}
function vWords() {
  const c = C.count(S);
  return head('Слова') + `<input type="search" id="find" placeholder="Найти слово" aria-label="Найти слово" value="${esc(ui.find)}" autocomplete="off">
    <div class="chips">${['all', 'known', 'learn', 'forgot', 'new', 'unsorted'].map((k) => `<button class="chip ${ui.filter === k ? 'on' : ''}" data-a="filter" data-v="${k}">${k === 'all' ? 'все' : GROUP[k]} ${c[k]}</button>`).join('')}</div><div id="rows" class="acts">${wordRows()}</div>`;
}
const groupChips = (cur, act) => `<div class="chips">${['new', 'known', 'forgot', 'unsorted'].map((k) => `<button class="chip ${cur === k ? 'on' : ''}" data-a="${act}" data-v="${k}">${k === 'unsorted' ? 'не помню, проверить' : GROUP[k]}</button>`).join('')}</div>`;
const pairFields = (en, ru) => `<label>По-английски<input type="text" id="fEn" lang="en" value="${esc(en)}" autocomplete="off" autocapitalize="none" placeholder="big, large"></label>
  <label>По-русски<input type="text" id="fRu" lang="ru" value="${esc(ru)}" autocomplete="off" autocapitalize="none" placeholder="большой, крупный"></label><small>Несколько переводов пиши через запятую, засчитается любой. Пояснение ставь в скобки: лук (овощ).</small>`;
function vWord(id) {
  const w = C.word(S, id); if (!w) return head('Слово', '#words') + '<p class="mut">Такого слова нет</p>';
  return head('Слово', '#words') + `<section class="box">${pairFields(w.en.join(', '), w.ru.join(', '))}<button class="btn main" data-a="saveWord" data-v="${id}">Сохранить</button></section>
    <section class="box"><h2>Группа: ${GROUP[w.st]}</h2>${groupChips(w.st, 'regroup')}<small>Верно ${w.ok}, ошибок ${w.err}</small></section>
    <button class="btn bad" data-a="del" data-v="${id}">${ui.sure === 'del' ? 'Точно удалить?' : 'Удалить слово'}</button>`;
}

/* ---------- Добавить ---------- */
function vAdd() {
  return head('Добавить слова', '#today') + `<div class="chips"><button class="chip ${ui.mode === 'one' ? 'on' : ''}" data-a="mode" data-v="one">одно слово</button><button class="chip ${ui.mode === 'list' ? 'on' : ''}" data-a="mode" data-v="list">сразу список</button></div>
    <p class="mut">Куда записать</p>${groupChips(ui.addSt, 'addSt')}`
    + (ui.mode === 'one' ? `<section class="box">${pairFields('', '')}<button class="btn main" data-a="addOne">Добавить</button></section>`
      : `<label>Каждое слово с новой строки<textarea id="bulk" autocapitalize="none" spellcheck="false" placeholder="apple - яблоко&#10;big, large - большой">${esc(ui.bulk)}</textarea></label><div id="pre" class="acts">${bulkInfo()}</div>`);
}
function bulkInfo() {
  if (!ui.bulk.trim()) return '<small>Порядок любой: можно «яблоко - apple».</small>';
  const { good, bad } = C.parseList(ui.bulk);
  return `<p>Понял ${words(good.length)}${bad.length ? `, не понял ${pl(bad.length, 'строку', 'строки', 'строк')}:` : ''}</p>${bad.length ? `<div class="box list">${bad.slice(0, 20).map((b) => `<span class="no">${esc(b)}</span>`).join('')}</div>` : ''}
    <button class="btn main" data-a="addList" ${good.length ? '' : 'disabled'}>Добавить ${words(good.length)}</button>`;
}
function addMany(list, st, extra) {
  const r = { added: 0, merged: 0, same: 0 }; list.forEach((p) => r[C.addWord(S, p, st, extra).res]++); save();
  return [r.added && `Добавлено: ${r.added}`, r.merged && `дополнено: ${r.merged}`, r.same && `уже были: ${r.same}`].filter(Boolean).join(', ');
}

/* ---------- Ачивки ---------- */
const medal = (a) => `<span class="medal ${a.day ? 'got' : ''}">${a.id === 'check' ? IC.check : a.id === 'goal' ? IC.stats : a.need}</span>`;
const gotBox = (ids) => C.achievements(S).filter((a) => ids.includes(a.id)).map((a) => `<section class="box line" style="flex-direction:row;justify-content:flex-start">${medal(a)}<span><small>Новая ачивка</small><br><b>${a.title}</b></span></section>`).join('');
/* Свёрнуто: последние полученные и ближайшие; кнопка показывает все */
function achBox() {
  const l = C.achievements(S), got = l.filter((a) => a.day), next = l.filter((a) => !a.day).sort((a, b) => b.have / b.need - a.have / a.need);
  const last = got.slice().sort((a, b) => (a.day < b.day ? 1 : -1)), k = Math.max(3, 6 - next.length), show = ui.ach ? l : last.slice(0, k).concat(next.slice(0, 6 - Math.min(k, last.length)));
  return `<section class="box"><div class="line"><h2>Ачивки</h2><small>${got.length} из ${l.length}</small></div><div class="medals">${show.map((a) => `<button data-a="ach" data-v="${a.id}">${medal(a)}<b>${a.title}</b><small>${a.day ? 'получена' : `${Math.min(a.have, a.need)} из ${a.need}`}</small></button>`).join('')}</div><button class="btn" data-a="achAll">${ui.ach ? 'Свернуть' : 'Показать все'}</button></section>`;
}
const three = (l) => `<section class="box three">${l.map(([v, t]) => `<div><b>${v}</b><small>${t}</small></div>`).join('')}</section>`;
const pct = (t) => (t.n ? Math.round(t.ok / t.n * 100) + '%' : '–');
const dayWord = (n) => pl(n, 'день', 'дня', 'дней').replace(/^\d+ /, '') + ' подряд';
function statBox() {
  const t = C.totals(S), week = Array.from({ length: 7 }, (_, i) => { const d = C.dayDate(S); d.setDate(d.getDate() - 6 + i); return [d.toLocaleDateString('ru-RU', { weekday: 'short' }), (S.days[C.keyOf(d)] || {}).n || 0]; }), top = Math.max(1, ...week.map((x) => x[1]));
  return `<section class="box"><h2>Слов повторено по дням</h2><div class="week">${week.map(([d, v], i) => `<div class="${i === 6 ? 'now' : ''}"><b>${v || ''}</b><i style="height:${v ? Math.max(4, v / top * 92) : 0}px"></i><small>${d}</small></div>`).join('')}</div></section>
    <h2>За всё время</h2>${three([[t.old, 'старых'], [t.st, 'в изучении'], [pct(t), 'верно']])}${three([[t.fin, 'выучено'], [C.streak(S), dayWord(C.streak(S))], [C.bestStreak(S), 'лучшая серия']])}`;
}

/* ---------- Прогресс ---------- */
function vStats() {
  const c = C.count(S), g = S.set.goal, w = (n) => Math.min(100, n / g * 100), now = C.dayDate(S);
  const hard = S.words.filter((x) => x.err).sort((a, b) => b.err - a.err || a.ok - b.ok).slice(0, 10);
  const y = now.getFullYear(), m = now.getMonth(), first = (new Date(y, m, 1).getDay() + 6) % 7, len = new Date(y, m + 1, 0).getDate();
  const cells = Array.from({ length: first }, () => '<span></span>').concat(Array.from({ length: len }, (_, i) => { const d = S.days[C.keyOf(new Date(y, m, i + 1))]; return `<i class="${i + 1 > now.getDate() ? 'off' : d && d.n ? (d.l2 && (d.l1 || d.check || d.cn) ? 'full' : 'half') : ''}">${i + 1}</i>`; }));
  const top = Math.max(1, c.known, c.learn, c.forgot, c.new, c.unsorted);
  return head('Прогресс') + statBox() + achBox() + `<section class="box"><div class="line"><h2>Все слова</h2><small>${c.known >= g ? 'цель достигнута' : `до цели ${words(g - c.known)}`}</small></div>
    ${[['', 'Знаю', c.known], ['b-learn', 'Учу сейчас', c.learn], ['b-forgot', 'Забыл, надо вспомнить', c.forgot], ['b-rest', 'Новые, ждут очереди', c.new], ['b-rest', 'Ещё не проверены', c.unsorted]].filter((x) => x[2] || !x[0]).map(([k, l, v]) => `<div class="row"><div class="line"><span>${l}</span><b>${v}</b></div><div class="bar"><i class="${k}" style="width:${v / top * 100}%"></i></div></div>`).join('')}</section>
    <section class="box"><h2>${now.toLocaleDateString('ru-RU', { month: 'long' })}</h2><div class="cal">${['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'].map((d) => `<span>${d}</span>`).join('')}${cells.join('')}</div><small>Закрашен — оба урока, обведён — занимался, но не всё.</small></section>
    ${hard.length ? `<h2>Трудные слова</h2><div class="box list">${hard.map((x) => `<button class="line" data-a="go" data-v="#w-${x.id}"><span><b>${join(x.en)}</b><small>${join(x.ru)}</small></span><span class="tag">${pl(x.err, 'ошибка', 'ошибки', 'ошибок')}</span></button>`).join('')}</div>` : ''}`;
}

/* ---------- Настройки ---------- */
const STEPS = { fresh: ['Новых слов в день', 1, 1, 30], forgot: ['Забытых слов в день', 5, 5, 50], old: ['Старых слов в уроке 1', 5, 10, 200], oldBusy: ['Старых, пока учишь забытые', 5, 5, 200], goal: ['Цель, слов', 100, 100, 10000] };
function vSet() {
  const sample = S.words.filter((w) => w.sample).length;
  return head('Настройки') + `<section class="box">${Object.entries(STEPS).map(([k, [l]]) => `<div class="line"><span>${l}</span><span class="step"><button class="icon" data-a="step" data-v="${k}" data-d="-1" aria-label="${l}: меньше">${IC.minus}</button><b>${S.set[k]}</b><button class="icon" data-a="step" data-v="${k}" data-d="1" aria-label="${l}: больше">${IC.plus}</button></span></div>`).join('')}</section>
    <section class="box"><h2>Цвет</h2><div class="cols" style="--ring:var(--ink)">${Object.entries(THEMES).map(([k, n]) => `<button data-theme="${k}" class="${S.set.theme === k ? 'on' : ''}" aria-pressed="${S.set.theme === k}" data-a="theme" data-v="${k}">${Art.tree(.6, 1)}${n}</button>`).join('')}</div></section>
    <section class="box"><h2>Копия данных</h2><small>Слова лежат только в этом телефоне. Удалишь ярлык, удалятся и они. ${S.lastBackup ? 'Последняя копия: ' + new Date(S.lastBackup).toLocaleDateString('ru-RU') : 'Копии ещё не было'}.</small><button class="btn" data-a="export">Сохранить копию в файл</button><button class="btn" data-a="import">Загрузить копию</button></section>
    ${sample ? `<button class="btn bad" data-a="endTrial">${ui.sure === 'trial' ? 'Точно? Дни и статистика обнулятся' : 'Убрать пробные слова'}</button>` : ''}<p style="text-align:center"><small>Версия ${APP_VERSION}</small></p>`;
}

/* ---------- Урок: поле ввода не пересоздаётся, чтобы на телефоне не прыгала клавиатура ---------- */
function vRun(kind) {
  const x = S.sess[kind]; if (!x) return head(NAME[kind], '#today') + '<p class="mut">Урок ещё не начат</p>';
  return `<header class="line"><button class="icon" data-a="go" data-v="#today" aria-label="Закрыть, продолжу потом">${IC.close}</button><b id="cnt"></b><button class="chip" id="typing" data-a="typing"></button></header><div class="bar"><i id="prog"></i></div>
    <section class="box q">${Art.backdrop}<small id="qh"></small><div class="word" id="qw"></div><div class="ans" id="qa" aria-live="polite"></div></section>
    <input type="text" id="ans" aria-label="Твой ответ" autocomplete="off" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="done"><div class="acts" id="acts"></div>`;
}
function listWrong(x) { return `<div class="box list">${x.wrong.map((i) => { const w = C.word(S, i.id); return w ? `<div><b>${join(w[i.dir])} — ${join(w[C.sides(i.dir)[1]])}</b>${i.given ? `<small>ты ответил: ${esc(i.given)}</small>` : ''}</div>` : ''; }).join('')}</div>`; }
function openRun(kind) { R = { kind, state: 'ask', it: null }; app.innerHTML = vRun(kind); if (S.sess[kind]) nextQ(); }
const btn = (a, t, c = '') => `<button class="btn ${c}" data-a="${a}">${t}</button>`;
function nextQ() {
  clearTimeout(timer); const x = S.sess[R.kind];
  if (x.phase === 'intro') {
    while (x.ii < x.intro.length && !C.word(S, x.intro[x.ii])) x.ii++;
    if (x.ii < x.intro.length) return paint('intro', C.word(S, x.intro[x.ii]));
    x.phase = 'ask';
  }
  R.it = C.current(S, x); save();
  if (!R.it) return endScreen(x);
  if (!$('ans')) app.innerHTML = vRun(R.kind);
  R.state = 'ask'; R.undo = null; $('ans').value = ''; paint('ask', C.word(S, R.it.id));
  if (S.set.typing) $('ans').focus({ preventScroll: true });
}
function paint(state, w) {
  const x = S.sess[R.kind]; R.state = state; R.w = w;
  const typing = S.set.typing, dir = state === 'intro' ? 'en' : R.it.dir, a = C.sides(dir)[1], full = `<b>${join(w[a])}</b>`;
  const done = state !== 'ask' && state !== 'flip' && state !== 'typo' && state !== 'other';
  $('cnt').textContent = state === 'intro' ? `Новые: ${x.ii + 1} из ${x.intro.length}` : x.phase === 'retry' ? `Ошибки: осталось ${x.retry.length}` : `${done ? x.pos : x.pos + 1} из ${x.q.length}`;
  $('prog').style.width = (x.phase === 'retry' ? 100 - x.retry.length / Math.max(1, x.wrong.length) * 100 : state === 'intro' ? 0 : x.pos / x.q.length * 100) + '%';
  $('typing').textContent = typing ? 'без ввода' : 'с вводом'; $('typing').hidden = state === 'intro';
  $('qh').textContent = state === 'intro' ? 'Запомни' : dir === 'ru' ? 'Переведи на английский' : 'Переведи на русский';
  $('qw').innerHTML = join(w[dir]); $('ans').hidden = !typing || state === 'intro'; $('ans').lang = a; $('ans').placeholder = a === 'en' ? 'по-английски' : 'по-русски';
  const hint = w[a][0].replace(/^(to|a|an|the) /i, '');
  $('qa').innerHTML = { ask: '', intro: full, flip: full, ok: `<span class="ok">Верно.</span> ${R.more && R.more.length ? 'Ещё можно: ' + join(R.more) : ''}`, bad: `<span class="no">Неверно.</span> Правильно: ${full}`, typo: 'Похоже на опечатку. Правильно: ' + full, other: `Подходит, но здесь другое слово. Начинается на «${esc(hint[0])}», букв: ${hint.replace(/\([^)]*\)/g, '').replace(/[^a-zа-яё]/gi, '').length}` }[state];
  $('acts').innerHTML = { intro: btn('introNext', 'Дальше', 'main'), ask: typing ? `<div class="two">${btn('dunno', 'Не помню')}${btn('check', 'Проверить', 'main')}</div>` : btn('flip', 'Показать ответ', 'main'), other: `<div class="two">${btn('dunno', 'Не помню')}${btn('check', 'Проверить', 'main')}</div>`,
    flip: `<div class="two">${btn('knewNo', 'Не знал')}${btn('knewYes', 'Знал', 'main')}</div>`, typo: `<div class="two">${btn('typoNo', 'Ошибка')}${btn('typoYes', 'Засчитать', 'main')}</div>`, ok: btn('next', 'Дальше', 'main'), bad: btn('next', 'Дальше', 'main') + (R.given ? btn('mine', 'Мой ответ тоже верный', 'link') : '') }[state];
}
function put(good, given = '') { R.given = given; R.undo = C.answer(S, S.sess[R.kind], good, given).undo; save(); paint(good ? 'ok' : 'bad', R.w); }
function check() {
  const v = $('ans').value.trim(), j = C.judge(S, R.w, R.it.dir, v);
  if (j.res === 'empty') { toast('Впиши ответ или нажми «Не помню»'); return; }
  R.more = j.more || [];
  if (j.res === 'ok') { put(true); if (!R.more.length) timer = setTimeout(nextQ, 650); }
  else if (j.res === 'bad') put(false, v);
  else { paint(j.res, R.w); if (j.res === 'other') { $('ans').value = ''; $('ans').focus(); } }
}
function endScreen(x) {
  const n = x.wrong.length;
  if (x.phase === 'review') app.innerHTML = head('Ошибки', '#today') + `<p>Верно ${x.ok} из ${x.q.length}. Посмотри, где ошибся, и перепроверь себя.</p>${listWrong(x)}<button class="btn main" data-a="retry">Перепроверить ${words(n)}</button>${x.kind === 'check' ? btn('finish', 'Закончить без перепроверки', 'link') : ''}`;
  else {
    const k = x.kind === 'l2' ? 'st' : 'old', st = C.streak(S), got = x.got || [], a = C.achievements(S).find((y) => !y.day && y.kind === (k === 'st' ? 'fin' : 'old')), left = a ? a.need - a.have : 0;
    app.innerHTML = head(DONE[x.kind](x.q.length), '#today') + picture(C.count(S).known, `из ${S.set.goal} слов`) + three([[x.ok, 'верно'], [C.totals(S, 7)[k], 'за неделю'], [st, dayWord(st)]])
      + (got.length ? gotBox(got) : a ? `<section class="box"><div class="line"><b>До ачивки «${a.title}»</b><small>${words(left)}</small></div><div class="bar"><i style="width:${a.have / a.need * 100}%"></i></div></section>` : '')
      + (n ? `<p class="mut" style="text-align:center">Ошибок: ${n}. Эти слова ещё вернутся.</p>` : '') + (x.kind === 'l2' && C.needNew(S) ? askNew(C.count(S).new) : '')
      + '<button class="btn main" data-a="go" data-v="#today">На главную</button><button class="btn link" data-a="go" data-v="#stats">Статистика и ачивки</button>';
  }
}

/* ---------- копия ---------- */
async function exportData() {
  const name = `slova-${C.today(S)}.json`, prev = S.lastBackup; S.lastBackup = C.dayDate(S).toISOString();
  const f = new File([JSON.stringify(S)], name, { type: 'application/json' });
  try {
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f] });
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
    toast('Копия готова');
  } catch (e) { S.lastBackup = prev; toast('Копия не сохранена'); }
  save(); render();
}
$('importFile').onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  let x = null; try { x = JSON.parse(await f.text()); } catch (err) { /* не наш файл */ }
  if (!C.validBackup(x)) return toast('Это не копия из этой программы');
  ui.import = x;
  app.innerHTML = head('Загрузить копию?', '#set') + `<section class="box"><p>В копии ${words(x.words.length)}. Сейчас здесь ${words(S.words.length)}: они заменятся копией.</p><button class="btn main" data-a="importYes">Заменить</button><button class="btn" data-a="go" data-v="#set">Отмена</button></section>`;
};

/* ---------- нажатия ---------- */
const A = {
  go: (v) => go(v),
  start(v) { if (C.start(S, v)) { save(); go('#run-' + v); } },
  achAll() { ui.ach = !ui.ach; const y = scrollY; render(); scrollTo(0, y); },
  ach(v) { const a = C.achievements(S).find((x) => x.id === v); toast(a.about + (a.day ? `. Получена ${a.day.split('-').reverse().join('.')}` : '')); },
  more() { ui.limit += 100; $('rows').innerHTML = wordRows(); },
  filter(v) { ui.filter = v; ui.limit = 60; render(); },
  mode(v) { ui.mode = v; render(); },
  addSt(v, b) { ui.addSt = v; b.parentNode.querySelectorAll('.chip').forEach((c) => c.classList.toggle('on', c === b)); },
  addOne() {
    const p = { en: C.variants($('fEn').value), ru: C.variants($('fRu').value) };
    if (!p.en.length || !p.ru.length) return toast('Заполни оба поля');
    if (p.en.some((t) => /[а-яё]/i.test(t.replace(/\([^)]*\)/g, ''))) || p.ru.some((t) => !/[а-яё]/i.test(t))) return toast('Проверь: английское и русское перепутаны');
    toast(addMany([p], ui.addSt)); $('fEn').value = $('fRu').value = ''; $('fEn').focus();
  },
  addList() { toast(addMany(C.parseList(ui.bulk).good, ui.addSt)); ui.bulk = C.parseList(ui.bulk).bad.join('\n'); render(); },
  saveWord(v) {
    const w = C.word(S, +v), en = C.variants($('fEn').value), ru = C.variants($('fRu').value);
    if (!en.length || !ru.length) return toast('Заполни оба поля');
    w.en = en; w.ru = ru; save(); toast('Сохранено'); go('#words');
  },
  regroup(v) { const id = +location.hash.slice(3); C.setGroup(C.word(S, id), v); save(); render(); },
  del(v) { if (ui.sure !== 'del') { ui.sure = 'del'; return render(); } S.words = S.words.filter((w) => w.id !== +v); save(); toast('Удалено'); go('#words'); },
  step(v, b) { const [, st, min, max] = STEPS[v]; S.set[v] = Math.max(min, Math.min(max, S.set[v] + st * +b.dataset.d)); save(); render(); },
  theme(v) { S.set.theme = v; save(); const y = scrollY; render(); scrollTo(0, y); },
  export: exportData, import: () => $('importFile').click(),
  importYes() { if (!ui.import) return; S = C.restore(ui.import); ui.import = null; save(); toast('Копия загружена'); go('#today'); },
  endTrial() {
    if (ui.sure !== 'trial') { ui.sure = 'trial'; return render(); }
    S.words = S.words.filter((w) => !w.sample); S.words.forEach((w) => { w.last = w.due = w.round = 0; });
    Object.assign(S, { days: {}, sess: {}, ach: {}, dayNo: 0, lastDay: '', round: 1, shift: 0 }); save(); toast('Пробные слова убраны'); go('#today');
  },
  typing() { S.set.typing = !S.set.typing; save(); if (R.state === 'ok' || R.state === 'bad') nextQ(); else { paint('ask', R.w); if (S.set.typing) $('ans').focus(); } },
  introNext() { S.sess[R.kind].ii++; save(); nextQ(); },
  check, dunno: () => put(false), flip: () => paint('flip', R.w), next: () => nextQ(),
  knewYes() { put(true); nextQ(); }, knewNo() { put(false); nextQ(); },
  typoYes() { R.more = []; put(true); nextQ(); }, typoNo: () => put(false, $('ans').value.trim()),
  mine() { const a = C.sides(R.it.dir)[1], g = R.given; R.undo(); R.w[a].push(g); R.more = []; put(true); toast('Добавил в переводы: ' + g); nextQ(); },
  retry() { C.startRetry(S, S.sess[R.kind]); save(); nextQ(); },
  finish() { C.finish(S, S.sess[R.kind]); save(); endScreen(S.sess[R.kind]); }
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (b && !b.disabled) A[b.dataset.a](b.dataset.v, b); });
/* Кнопки урока не забирают фокус у поля, иначе телефон прячет клавиатуру после каждого ответа */
document.addEventListener('mousedown', (e) => { if (e.target.closest('#acts')) e.preventDefault(); });
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || e.repeat) return;
  if (e.target.id === 'ans') { e.preventDefault(); if (R.state === 'ask' || R.state === 'other') check(); else if (R.state === 'typo') A.typoYes(); else nextQ(); }
  else if (e.target.id === 'fEn') { e.preventDefault(); $('fRu').focus(); }
  else if (e.target.id === 'fRu') { e.preventDefault(); if (location.hash === '#add') A.addOne(); else A.saveWord(location.hash.slice(3)); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'find') { ui.find = e.target.value; ui.limit = 60; $('rows').innerHTML = wordRows(); }
  if (e.target.id === 'bulk') { ui.bulk = e.target.value; $('pre').innerHTML = bulkInfo(); }
});

/* ---------- переходы ---------- */
const TABS = [['#today', 'Сегодня', 'home'], ['#words', 'Слова', 'list'], ['#add', 'Добавить слова', 'plus'], ['#stats', 'Прогресс', 'stats'], ['#set', 'Настройки', 'set']];
function render() {
  clearTimeout(timer); const h = location.hash || '#today', run = h.startsWith('#run-'); R = null; paintTheme();
  document.body.classList.toggle('run', run); $('tabs').hidden = run;
  $('tabs').innerHTML = TABS.map(([k, t, i]) => `<a href="${k}" class="${k === '#add' ? 'plus' : h === k ? 'on' : ''}" aria-label="${t}" title="${t}">${IC[i]}</a>`).join('');
  if (run && NAME[h.slice(5)]) { openRun(h.slice(5)); return; }
  const got = C.award(S); // серия дней и цель могут набраться и вне конца урока
  if (got.length) { save(); toast(got.length > 1 ? `Новых ачивок: ${got.length}` : 'Новая ачивка: ' + C.achievements(S).find((a) => a.id === got[0]).title); }
  app.innerHTML = h.startsWith('#w-') ? vWord(+h.slice(3)) : ({ '#words': vWords, '#add': vAdd, '#stats': vStats, '#set': vSet }[h] || vToday)();
}
function paintTheme() {
  if (S.set.look !== 3) { S.set.look = 3; S.set.theme = 'day'; } // новый вид: один раз включаем «День»
  const d = document.documentElement; d.dataset.theme = THEMES[S.set.theme] ? S.set.theme : 'day';
  document.querySelector('meta[name=theme-color]').content = getComputedStyle(d).getPropertyValue('--bg').trim();
}
/* Высота видимой части: с открытой клавиатурой она меньше, и карточка остаётся посередине свободного места */
const vv = window.visualViewport, fit = () => { const h = Math.round(vv ? vv.height : innerHeight), d = document.documentElement; d.style.setProperty('--vh', h + 'px'); document.body.classList.toggle('kb', h < 480); if (R && $('ans')) window.scrollTo(0, 0); };
if (vv) vv.addEventListener('resize', fit); fit();
/* iOS 26: у приложения с экрана «Домой» окно короче экрана, пока страница короткая, а на длинной оно во весь экран. Из-за этого нижние кнопки
   стояли на разной высоте. Поэтому в айфоне каждая страница чуть выше экрана. Отступ --sab не трогаем: при длинной странице он нужен */
function fillScreen() { document.body.style.setProperty('--sh', navigator.standalone === true && innerHeight > innerWidth ? screen.height + 1 + 'px' : '0px'); }
fillScreen(); window.addEventListener('resize', fillScreen); window.addEventListener('pageshow', fillScreen);
window.addEventListener('hashchange', () => { ui.sure = ''; render(); window.scrollTo(0, 0); });
/* Открыли на следующий день, не закрывая вкладку, или поменяли данные в соседней */
let seen = C.today(S);
document.addEventListener('visibilitychange', () => { if (!document.hidden && seen !== C.today(S)) { seen = C.today(S); go('#today'); } });
/* Без интернета и обновления. На localhost выключено, чтобы при разработке не показывались старые файлы; проверка: ?sw */
if ('serviceWorker' in navigator && (location.protocol === 'https:' || /[?&]sw\b/.test(location.search))) {
  const sw = navigator.serviceWorker; let had = !!sw.controller, ready = false;
  // новая версия включается сама, но только на главном экране, а не посреди урока или ввода слов
  const apply = () => { if (ready && ['', '#today'].includes(location.hash)) location.reload(); };
  sw.addEventListener('controllerchange', () => { if (!had) { had = true; return; } ready = true; apply(); });
  window.addEventListener('hashchange', apply);
  window.addEventListener('load', () => sw.register('sw.js').then((reg) => { document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); }); }).catch(() => {}));
}
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
window.addEventListener('storage', (e) => { if (e.key === KEY) { S = load(); render(); } });
render();
