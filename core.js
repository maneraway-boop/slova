/* Логика тренажёра слов: без экрана и без хранилища, чтобы её можно было проверять отдельно.
   Группы слов (st): new — новое, forgot — забыл, unsorted — ещё не проверено, learn — учу (5 дней), known — знаю. */
(function (root) {
  'use strict';

  const LEARN_DAYS = 5;      // сколько дней слово держится в уроке 2
  const RETURN_DAYS = 3;     // через сколько дней занятий вернётся старое слово после ошибки
  const BLOCK = 25;          // «Проверить все»: сколько слов подряд на одном языке
  const LOW_NEW = 10;        // меньше — просим записать новые

  const defaults = () => ({
    v: 1, words: [], nextId: 1, days: {}, dayNo: 0, lastDay: '', round: 1, sess: {}, shift: 0, lastBackup: '',
    set: { old: 50, oldBusy: 25, forgot: 10, fresh: 5, goal: 1000, typing: true, theme: 'lavender' }
  });

  /* ---------- дни. Новый день начинается в 4 утра, чтобы урок за полночь не терялся ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  function dayDate(s, now = new Date()) { const d = new Date(now); d.setHours(d.getHours() - 4); d.setDate(d.getDate() + (s.shift || 0)); return d; }
  const today = (s, now) => keyOf(dayDate(s, now));
  const curNo = (s, now) => (s.lastDay === today(s, now) ? s.dayNo : s.dayNo + 1);
  const dayRec = (s, now) => s.days[today(s, now)] || {};
  function touch(s, now) {
    const k = today(s, now);
    if (s.lastDay !== k) { s.lastDay = k; s.dayNo++; }
    return (s.days[k] = s.days[k] || { n: 0, ok: 0 });
  }

  /* ---------- сравнение ответов ---------- */
  function norm(t) {
    const x = String(t).toLowerCase().replace(/ё/g, 'е').replace(/\([^)]*\)/g, ' ').replace(/['’`ʼ]/g, '')
      .replace(/[^a-zа-я0-9]+/g, ' ').trim();
    return x.replace(/^(to|a|an|the) (?=.)/, '');
  }
  function dist(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 0; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      const c = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + c);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  const sides = (dir) => (dir === 'ru' ? ['ru', 'en'] : ['en', 'ru']);   // dir — язык вопроса
  /* Ответ: ok — верно, typo — похоже на опечатку, other — подошло другое слово с тем же переводом, bad — ошибка */
  function judge(s, w, dir, text) {
    const [q, a] = sides(dir), t = norm(text);
    if (!t) return { res: 'empty' };
    if (w[a].some((v) => norm(v) === t)) return { res: 'ok', more: w[a].filter((v) => norm(v) !== t) };
    const asked = new Set(w[q].map(norm)), same = s.words.filter((o) => o.id !== w.id && o[a].some((v) => norm(v) === t));
    if (same.some((o) => o[q].some((v) => asked.has(norm(v))))) return { res: 'other' };
    if (!same.length && w[a].some((v) => { const n = norm(v), k = dist(n, t); return (n.length >= 4 && k === 1) || (n.length >= 9 && k === 2); })) return { res: 'typo' };
    return { res: 'bad' };
  }

  /* ---------- запись слов ---------- */
  function variants(t) {
    const out = []; let cur = '', deep = 0;
    for (const c of String(t)) {
      if (c === '(') deep++; if (c === ')') deep = Math.max(0, deep - 1);
      if (!deep && /[,;/]/.test(c)) { out.push(cur); cur = ''; } else cur += c;
    }
    out.push(cur);
    const seen = new Set();
    return out.map((x) => x.replace(/\s+/g, ' ').trim()).filter((x) => { const n = norm(x); if (!n || seen.has(n)) return false; seen.add(n); return true; });
  }
  const isRu = (t) => /[а-яё]/i.test(t), isEn = (t) => /[a-z]/i.test(t);
  /* Строка списка: «apple - яблоко», «яблоко = apple», «apple яблоко» */
  function parseLine(line) {
    const l = line.replace(/^\s*\d+\s*[.)]\s*/, '').trim();
    const pair = (x, y) => {
      if (!x || !y) return null;
      const px = x.replace(/\([^)]*\)/g, ''), py = y.replace(/\([^)]*\)/g, '');
      let en, ru;
      if (isEn(px) && !isRu(px) && isRu(py) && !isEn(py)) [en, ru] = [x, y];
      else if (isRu(px) && !isEn(px) && isEn(py) && !isRu(py)) [en, ru] = [y, x];
      else return null;
      en = variants(en); ru = variants(ru);
      return en.length && ru.length ? { en, ru } : null;
    };
    for (const re of [/\t+/, /\s+[-–—]+\s+/, /\s*[=–—:]\s*/, /-/]) {
      const m = l.match(re); if (!m) continue;
      const p = pair(l.slice(0, m.index).trim(), l.slice(m.index + m[0].length).trim()); if (p) return p;
    }
    const i = l.search(isRu(l[0] || '') ? /[a-z]/i : /[а-яё]/i);
    return i > 0 ? pair(l.slice(0, i).trim(), l.slice(i).trim()) : null;
  }
  function parseList(text) {
    const good = [], bad = [];
    String(text).split(/\r?\n/).forEach((l) => { if (!l.trim()) return; const p = parseLine(l); if (p) good.push(p); else bad.push(l.trim()); });
    return { good, bad };
  }
  const overlap = (a, b) => { const n = new Set(a.map(norm)); return b.some((x) => n.has(norm(x))); };
  const sameSet = (a, b) => a.length === b.length && a.every((x) => b.some((y) => norm(x) === norm(y)));
  /* То же слово: английские варианты совпали полностью либо пересеклись обе стороны */
  const findSame = (words, p) => words.find((w) => sameSet(w.en, p.en) || (overlap(w.en, p.en) && overlap(w.ru, p.ru)));
  const union = (a, b) => a.concat(b.filter((x) => !a.some((y) => norm(x) === norm(y))));
  function addWord(s, p, st = 'new', extra = {}) {
    const old = findSame(s.words, p);
    if (old) {
      const n = old.en.length + old.ru.length;
      old.en = union(old.en, p.en); old.ru = union(old.ru, p.ru);
      return { word: old, res: old.en.length + old.ru.length > n ? 'merged' : 'same' };
    }
    const id = s.nextId++;
    const w = { id, en: p.en, ru: p.ru, st, dir: id % 2 ? 'ru' : 'en', step: 0, last: 0, round: 0, due: 0, miss: 0, ok: 0, err: 0, ...extra };
    s.words.push(w);
    return { word: w, res: 'added' };
  }
  function setGroup(w, st) { if (w.st === st) return; Object.assign(w, { st, step: 0, last: 0, due: 0, miss: 0, round: 0 }); }

  /* ---------- подбор слов ---------- */
  function shuffle(a, rnd = Math.random) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  const by = (s, st) => s.words.filter((w) => w.st === st);
  const count = (s) => { const c = { new: 0, forgot: 0, unsorted: 0, learn: 0, known: 0, all: s.words.length }; s.words.forEach((w) => c[w.st]++); return c; };
  /* Пока идут забытые слова, урок 1 короче */
  const isBusy = (s) => by(s, 'forgot').length > 0 || by(s, 'learn').length > LEARN_DAYS * s.set.fresh;
  const oldSize = (s) => (isBusy(s) ? s.set.oldBusy : s.set.old);

  function pickOld(s, now, rnd) {
    const no = curNo(s, now), size = oldSize(s), pool = by(s, 'known').filter((w) => w.last !== no);
    const due = shuffle(pool.filter((w) => w.due && w.due <= no), rnd).slice(0, size);
    const rest = pool.filter((w) => !w.due);
    let out = due.concat(shuffle(rest.filter((w) => w.round < s.round), rnd).slice(0, size - due.length)), next = false;
    if (out.length < size) {               // круг закончился: добираем из следующего
      const more = shuffle(rest.filter((w) => !out.includes(w)), rnd).slice(0, size - out.length);
      next = more.length > 0; out = out.concat(more);
    }
    return { words: out, next };
  }
  function pickFresh(s) {
    const f = by(s, 'forgot').slice(0, s.set.forgot);
    return f.length >= s.set.fresh ? f : f.concat(by(s, 'new').slice(0, s.set.fresh - f.length));
  }
  function pickLearn(s, now) { const no = curNo(s, now); return by(s, 'learn').filter((w) => w.last < no); }
  const pickCheck = (s) => s.words.filter((w) => w.st === 'known' || w.st === 'unsorted');

  /* Вопросы на одном языке идут подряд, чтобы не переключать клавиатуру */
  function order(words, block, rnd) {
    const items = shuffle(words, rnd).map((w) => ({ id: w.id, dir: w.dir }));
    const q = { ru: items.filter((x) => x.dir === 'ru'), en: items.filter((x) => x.dir === 'en') }, out = [];
    while (q.ru.length || q.en.length) { out.push(...q.ru.splice(0, block || 1e9)); out.push(...q.en.splice(0, block || 1e9)); }
    return out;
  }
  function plan(s, now) {
    const o = pickOld(s, now).words.length, f = pickFresh(s), l = pickLearn(s, now).length;
    return { old: o, fresh: f.length, fromForgot: f.filter((w) => w.st === 'forgot').length, review: l, check: pickCheck(s).length };
  }

  /* ---------- уроки: l1 — старые, l2 — изучение, check — проверить все ---------- */
  function live(s, kind, now) {              // незаконченный урок; вчерашние l1 и l2 собираются заново
    const x = s.sess[kind];
    return x && x.phase !== 'done' && (kind === 'check' || x.day === today(s, now)) ? x : null;
  }
  function start(s, kind, now, rnd) {
    const was = live(s, kind, now); if (was) return was;
    let words, intro = [];
    if (kind === 'l1') { const p = pickOld(s, now, rnd); words = p.words; if (p.next) s.round++; }
    else if (kind === 'l2') { intro = pickFresh(s); words = pickLearn(s, now).concat(intro); }
    else words = pickCheck(s);
    if (!words.length) return null;
    const q = order(words, kind === 'check' ? BLOCK : 0, rnd);
    return (s.sess[kind] = { kind, day: today(s, now), phase: intro.length ? 'intro' : 'ask', intro: intro.map((w) => w.id), ii: 0, q, pos: 0, ok: 0, wrong: [], retry: [] });
  }
  const word = (s, id) => s.words.find((w) => w.id === id);
  /* Текущий вопрос; удалённые слова пропускаются */
  function current(s, x, now) {
    if (x.phase === 'ask') {
      while (x.pos < x.q.length && !word(s, x.q[x.pos].id)) x.q.splice(x.pos, 1);
      if (x.pos < x.q.length) return x.q[x.pos];
      endPass(s, x, now);
    }
    if (x.phase === 'retry') {
      x.retry = x.retry.filter((i) => word(s, i.id));
      if (x.retry.length) return x.retry[0];
      finish(s, x, now);
    }
    return null;
  }
  function endPass(s, x, now) { x.wrong = x.wrong.filter((i) => word(s, i.id)); if (x.wrong.length) x.phase = 'review'; else finish(s, x, now); }
  function startRetry(s, x, rnd) { x.phase = 'retry'; x.retry = order(x.wrong.map((i) => ({ id: i.id, dir: i.dir })), 0, rnd); }
  function finish(s, x, now) { x.phase = 'done'; touch(s, now)[x.kind] = 1; }

  function apply(s, w, good, now) {
    const no = s.dayNo;
    w[good ? 'ok' : 'err']++; w.dir = w.dir === 'ru' ? 'en' : 'ru'; w.last = no;
    const learned = () => Object.assign(w, { st: 'known', step: 0, miss: 0, due: 0, round: s.round });
    const lost = () => Object.assign(w, { st: 'forgot', step: 0, miss: 0, due: 0 });
    if (w.st === 'new' || w.st === 'forgot') { w.st = 'learn'; w.step = 0; }
    if (w.st === 'learn') { if (good && ++w.step >= LEARN_DAYS) learned(); }
    else if (w.st === 'unsorted') good ? learned() : lost();
    else if (good) learned();
    else if (++w.miss >= 2) lost();
    else { w.due = no + RETURN_DAYS; w.round = s.round; }
  }
  /* Ответ записывается сразу. Возвращает откат: им пользуется кнопка «мой ответ тоже верный» */
  function answer(s, x, good, given, now) {
    const it = current(s, x, now); if (!it) return null;
    const w = word(s, it.id);
    if (x.phase === 'retry') {
      x.retry.shift(); if (!good) x.retry.push(it);
      return { undo() { if (!good) x.retry.pop(); x.retry.unshift(it); } };
    }
    const rec = touch(s, now), keep = JSON.parse(JSON.stringify(w));
    apply(s, w, good, now);
    rec.n++; if (good) { rec.ok++; x.ok++; } else x.wrong.push({ id: it.id, dir: it.dir, given: given || '' });
    if (x.kind === 'check') rec.cn = (rec.cn || 0) + 1;
    x.pos++;
    return { undo() {
      Object.keys(w).forEach((k) => delete w[k]); Object.assign(w, keep);
      rec.n--; if (good) { rec.ok--; x.ok--; } else x.wrong.pop();
      if (x.kind === 'check') rec.cn--;
      x.pos--;
    } };
  }
  /* Урок 1 не нужен, если в этот день проверка дала не меньше слов */
  function l1Covered(s, now) { const r = dayRec(s, now); return !!r.check || (r.cn || 0) >= oldSize(s); }
  function needNew(s) { const c = count(s); return c.new < LOW_NEW && c.forgot <= s.set.forgot * 2; }
  function streak(s, now) {
    let n = 0; const d = dayDate(s, now);
    if (!(s.days[keyOf(d)] || {}).n) d.setDate(d.getDate() - 1);
    while ((s.days[keyOf(d)] || {}).n) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function validBackup(x) {
    return !!x && x.v === 1 && Array.isArray(x.words) && x.words.every((w) => w && Number.isInteger(w.id) && ['new', 'forgot', 'unsorted', 'learn', 'known'].includes(w.st)
      && ['ru', 'en'].includes(w.dir) && [w.en, w.ru].every((a) => Array.isArray(a) && a.length && a.every((t) => typeof t === 'string')));
  }
  /* Копия приводится к полному виду: чего нет — берётся по умолчанию */
  function restore(x) {
    const d = defaults(), s = { ...d, ...x, set: { ...d.set, ...(x.set || {}) } };
    for (const k of ['days', 'sess']) if (!s[k] || typeof s[k] !== 'object') s[k] = {};
    s.nextId = Math.max(s.nextId || 1, 1 + s.words.reduce((m, w) => Math.max(m, w.id), 0));
    s.words.forEach((w) => ['step', 'last', 'round', 'due', 'miss', 'ok', 'err'].forEach((k) => { w[k] = Number(w[k]) || 0; }));
    return s;
  }

  const Core = { LEARN_DAYS, RETURN_DAYS, LOW_NEW, defaults, dayDate, keyOf, today, curNo, dayRec, norm, dist, judge, variants, parseLine, parseList, findSame, addWord, setGroup,
    count, isBusy, oldSize, plan, live, start, word, current, startRetry, finish, answer, l1Covered, needNew, streak, validBackup, restore, sides };
  if (typeof module !== 'undefined') module.exports = Core; else root.Core = Core;
})(this);
