// Spelling Ants: main game logic.
(function () {
  const $ = s => document.querySelector(s);
  const $$ = s => Array.from(document.querySelectorAll(s));
  const ROUND_SIZE = 10;
  const KEY = 'spellingAnts.v1';
  const KID_FONT = '"Chalkboard SE", "Comic Sans MS", "Marker Felt", "Trebuchet MS", sans-serif';

  // ---------------- saved data ----------------
  const store = Object.assign({ coins: 0, done: {}, custom: [], samples: [], ratio: 1.15, snacks: [], decks: {}, lastSentence: {}, reader: 'google' }, safeLoad());
  function safeLoad() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; } }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* storage full or blocked */ } }

  // ---------------- recognizer ----------------
  const rec = new LetterRec.Recognizer();
  for (const letter in LetterTemplates.TEMPLATES) {
    for (const strokes of LetterTemplates.TEMPLATES[letter]) rec.add(letter, strokes, 'builtin', 12);
  }
  function addUserSample(s) { rec.add(s.letter, s.strokes, 'user', 6); }
  store.samples.forEach(addUserSample);

  // ---------------- writing box ----------------
  let activePointer = null; // only one finger draws at a time (helps with resting palms)

  class WriteBox {
    constructor(opts) {
      this.opts = opts || {};
      this.strokes = [];      // strokes in box units: x / width, y / width
      this.locked = false;
      this.ghostLetter = null;
      const el = this.el = document.createElement('div');
      el.className = 'box';
      for (const [cls, y] of [['top', 0.10], ['mid', 0.40], ['base', 0.70]]) {
        const g = document.createElement('div');
        g.className = 'guide ' + cls;
        g.style.top = (y * 100) + '%';
        el.appendChild(g);
      }
      this.ghost = document.createElement('canvas');
      this.canvas = document.createElement('canvas');
      el.appendChild(this.ghost);
      el.appendChild(this.canvas);
      this.ctx = this.canvas.getContext('2d');
      this.bindPointer();
    }
    resize(w, h) {
      this.w = w; this.h = h;
      this.el.style.width = w + 'px';
      this.el.style.height = h + 'px';
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      for (const c of [this.canvas, this.ghost]) {
        c.width = Math.round(w * dpr);
        c.height = Math.round(h * dpr);
        c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0);
      }
      this.redraw();
      this.drawGhost();
    }
    bindPointer() {
      const c = this.canvas;
      let cur = null;
      const pos = e => {
        const r = c.getBoundingClientRect();
        return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.width];
      };
      c.addEventListener('pointerdown', e => {
        if (this.locked || activePointer !== null) return;
        if (e.pointerType === 'touch' && e.width > 60 && e.height > 60) return; // probably a palm
        e.preventDefault();
        activePointer = e.pointerId;
        try { c.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
        cur = [pos(e)];
        this.strokes.push(cur);
        this.redraw();
        if (this.opts.onStart) this.opts.onStart(this);
      });
      c.addEventListener('pointermove', e => {
        if (e.pointerId !== activePointer || !cur) return;
        e.preventDefault();
        const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
        for (const ev of (evs.length ? evs : [e])) cur.push(pos(ev));
        this.redraw();
      });
      const end = e => {
        if (e.pointerId !== activePointer) return;
        activePointer = null;
        if (cur) {
          if (cur.length === 1) cur.push([cur[0][0] + 0.004, cur[0][1] + 0.004]); // a dot
          cur = null;
          this.redraw();
          if (this.opts.onStroke) this.opts.onStroke(this);
        }
      };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);
      c.addEventListener('lostpointercapture', end);
    }
    redraw() {
      const ctx = this.ctx, w = this.w;
      if (!w) return;
      ctx.clearRect(0, 0, this.w, this.h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = this.locked ? '#1f7a45' : '#2b2d42';
      ctx.lineWidth = Math.max(5, w * 0.075);
      for (const s of this.strokes) {
        ctx.beginPath();
        ctx.moveTo(s[0][0] * w, s[0][1] * w);
        if (s.length === 1) ctx.lineTo(s[0][0] * w + 0.1, s[0][1] * w);
        for (let i = 1; i < s.length; i++) {
          // smooth with midpoints
          const p = s[i - 1], q = s[i];
          ctx.quadraticCurveTo(p[0] * w, p[1] * w, (p[0] + q[0]) / 2 * w, (p[1] + q[1]) / 2 * w);
        }
        const l = s[s.length - 1];
        ctx.lineTo(l[0] * w, l[1] * w);
        ctx.stroke();
      }
    }
    showGhost(letter) { this.ghostLetter = letter; this.drawGhost(); }
    drawGhost() {
      const ctx = this.ghost.getContext('2d');
      ctx.clearRect(0, 0, this.w || 0, this.h || 0);
      if (!this.ghostLetter || !this.w) return;
      ctx.font = `${Math.round(this.h * 0.62)}px ${KID_FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'alphabetic';
      ctx.fillStyle = 'rgba(243, 165, 49, 0.35)';
      ctx.fillText(this.ghostLetter, this.w / 2, this.h * 0.70);
    }
    clear() { this.strokes = []; this.redraw(); }
    hasInk() { return this.strokes.length > 0; }
    lock() { this.locked = true; this.el.classList.add('ok'); this.redraw(); }
  }

  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------------- screens ----------------
  function show(id) {
    $$('.screen').forEach(s => s.classList.toggle('active', s.id === id));
    if (window.speechSynthesis) speechSynthesis.cancel();
  }
  function updateCoins(pop) {
    $$('.coinCount').forEach(e => { e.textContent = store.coins; });
    if (pop) $$('.purse').forEach(p => { p.classList.remove('pop'); void p.offsetWidth; p.classList.add('pop'); });
  }

  function allLevels() {
    const lv = WORD_LEVELS.slice();
    if (store.custom.length) lv.unshift({ id: 'custom', name: 'My Words', emoji: '📝', color: '#c79a3b', words: store.custom });
    return lv;
  }

  function renderHome() {
    const box = $('#levels');
    box.innerHTML = '';
    for (const lv of allLevels()) {
      const done = (store.done[lv.id] || []).filter(w => lv.words.some(x => x[0] === w)).length;
      const b = document.createElement('button');
      b.className = 'level-card';
      b.style.setProperty('--c', lv.color);
      b.innerHTML = `<span class="emoji">${lv.emoji}</span><span class="name">${lv.name}</span>
        <span class="meta">${done} of ${lv.words.length} words spelled ${done === lv.words.length ? '🌟' : ''}</span>`;
      b.onclick = () => startLevel(lv.id);
      box.appendChild(b);
    }
    updateCoins();
  }

  // ---------------- play ----------------
  const game = { level: null, words: [], idx: 0, earned: 0, tries: 0, boxes: [], busy: false, solved: false };

  function startLevel(id) {
    const lv = allLevels().find(l => l.id === id);
    if (!lv) return;
    // Deal from a shuffled deck per level, so no word repeats until she has
    // seen every word in the level. A word leaves the deck once it is shown.
    const all = lv.words.map(w => w[0]);
    let deck = (store.decks[id] || []).filter(w => all.includes(w));
    const size = Math.min(ROUND_SIZE, all.length);
    if (deck.length < size) {
      const refill = shuffle(all.filter(w => !deck.includes(w)));
      deck = deck.concat(refill);
    }
    store.decks[id] = deck;
    save();
    game.level = lv;
    game.words = deck.slice(0, size).map(w => lv.words.find(e => e[0] === w));
    game.idx = 0;
    game.earned = 0;
    show('play');
    showWord();
  }

  function currentWord() { return game.words[game.idx]; }

  function boxSize(n) {
    const avail = Math.min(innerWidth - 40, 1100);
    const gap = n > 7 ? 8 : 12;
    let w = Math.min(150, (avail - gap * (n - 1)) / n);
    let h = w * 1.25;
    const maxH = innerHeight * 0.40;
    if (h > maxH) { h = maxH; w = h / 1.25; }
    return { w: Math.floor(w), h: Math.floor(h), gap };
  }

  function layoutBoxes() {
    if (!game.boxes.length) return;
    const { w, h, gap } = boxSize(game.boxes.length);
    $('#boxes').style.setProperty('--gap', gap + 'px');
    game.boxes.forEach(b => b.resize(w, h));
  }

  function showWord() {
    const entry = currentWord();
    const word = entry[0];
    // take it out of the level's deck now that it has been shown
    const deck = store.decks[game.level.id];
    if (deck && deck.includes(word)) deck.splice(deck.indexOf(word), 1);
    // pick a sentence, different from the one used last time for this word
    const sentences = entry.slice(1).filter(Boolean);
    let si = Math.floor(Math.random() * sentences.length);
    if (sentences.length > 1 && si === store.lastSentence[word]) si = (si + 1) % sentences.length;
    store.lastSentence[word] = si;
    game.sentence = sentences[si] || '';
    save();
    game.tries = 0;
    game.solved = false;
    game.busy = false;
    $('#answerWord').textContent = '';
    $('#hintBtn').style.display = 'none';
    const btn = $('#checkBtn');
    btn.textContent = 'Check ✓';
    btn.classList.remove('next');
    const wrap = $('#boxes');
    wrap.innerHTML = '';
    game.boxes = word.split('').map((ch, i) => {
      const b = new WriteBox({ onStart: boxStarted, onStroke: boxStroked });
      b.expected = ch;
      b.reading = null;   // what the game thinks she wrote
      b.options = null;   // several close guesses: ask her to pick
      b.choice = null;    // the letter she tapped
      b.dirty = false;    // new ink not yet read
      const bw = document.createElement('div');
      bw.className = 'box-wrap';
      bw.appendChild(b.el);
      b.wrapEl = bw;
      const er = document.createElement('button');
      er.className = 'erase';
      er.textContent = '✕';
      er.setAttribute('aria-label', 'erase letter');
      er.onclick = () => { if (!b.locked) { b.clear(); resetReading(b); renderReading(); } };
      b.eraseBtn = er;
      bw.appendChild(er);
      wrap.appendChild(bw);
      return b;
    });
    layoutBoxes();
    renderReading();
    renderProgress();
    setTimeout(() => sayWordAndSentence(), 350);
  }

  function renderProgress() {
    const p = $('#progress');
    p.innerHTML = '';
    game.words.forEach((w, i) => {
      const s = document.createElement('span');
      if (i < game.idx || (i === game.idx && game.solved)) s.className = 'done';
      else if (i === game.idx) s.className = 'now';
      p.appendChild(s);
    });
  }

  function talking(btn, promise) {
    btn.classList.add('talking');
    promise.then(() => btn.classList.remove('talking'));
  }
  function sayWordAndSentence() {
    const word = currentWord()[0], sentence = game.sentence;
    const parts = sentence ? [word, sentence, word] : [word, word];
    talking($('#sayBtn'), FX.say(parts));
  }

  // ---------------- reading her letters as she writes ----------------
  // A letter is read once she pauses, or when she moves on to another box,
  // so a half-written letter (a "t" before its crossbar) is not judged.
  const READ_DELAY = 800;

  function resetReading(b) {
    clearTimeout(b.readT);
    b.readSeq = (b.readSeq || 0) + 1; b.pending = false;
    b.reading = null; b.options = null; b.choice = null; b.dirty = false;
    hideTag(b);
  }

  function boxStarted(b) {
    clearTimeout(b.readT);
    b.readSeq = (b.readSeq || 0) + 1; b.pending = false;
    b.reading = null; b.options = null; b.choice = null; b.dirty = true;
    hideTag(b);
    // she moved on: read any other box that is still waiting
    for (const o of game.boxes) if (o !== b && o.dirty) readBox(o);
    renderReading();
  }

  function boxStroked(b) {
    b.dirty = true;
    clearTimeout(b.readT);
    b.readT = setTimeout(() => readBox(b), READ_DELAY);
  }

  // Close guesses come only from what her drawing looks like: the correct
  // letter is never added, so the choices do not give the answer away.
  async function readBox(b) {
    clearTimeout(b.readT);
    b.dirty = false;
    const seq = b.readSeq = (b.readSeq || 0) + 1;
    if (b.locked || !b.hasInk()) { resetReading(b); renderReading(); return; }
    const res = rec.classify(b.strokes);
    b.results = res;
    const best = res[0];
    let close;
    b.google = null;
    if (store.reader === 'google') {
      b.pending = true;
      renderReading();
      const g = await googleLetters(b.strokes, b.w, b.h);
      if (seq !== b.readSeq) return; // she kept writing; a newer read takes over
      b.pending = false;
      b.google = g;
      if (g && g.length) {
        // Google decides; ask only if the built-in reader disagrees and Google
        // itself also thought the built-in's guess was plausible.
        close = (g[0] !== best.letter && g.slice(1, 3).includes(best.letter)) ? [g[0], best.letter] : [g[0]];
      }
    }
    if (!close) {
      // built-in reader (also the fallback when offline):
      // how close a second guess must be before we ask: Easy 1.15, Normal 1.10, Strict 1.05
      const near = 1.05 + Math.max(0, store.ratio - 1.0) * 0.3;
      close = res.filter(r => r.dist <= best.dist * near).slice(0, 3).map(r => r.letter);
    }
    if (close.length > 1) {
      b.reading = null;
      b.options = close;
      showTag(b);
    } else {
      b.reading = close[0];
      b.options = null;
      hideTag(b);
    }
    renderReading();
  }

  // Google handwriting recognition (the service behind Google's handwriting
  // keyboard). Unofficial: if it fails or we are offline, returns null and the
  // built-in reader is used instead. Each letter is sent on its own, so there
  // is no word autocorrect.
  const GOOGLE_URL = 'https://inputtools.google.com/request?ime=handwriting&app=mobilesearch&cs=1&oe=UTF-8';
  const LOOKALIKE = { I: 'l', '|': 'l', '1': 'l', '0': 'o', O: 'o' };
  async function googleLetters(strokes, w, h) {
    const W = 300, H = Math.round(300 * (h || 1.25 * w) / (w || 1));
    const ink = strokes.map(s => [s.map(p => Math.round(p[0] * W)), s.map(p => Math.round(p[1] * W)), s.map((_, i) => i * 12)]);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 3000);
    try {
      const r = await fetch(GOOGLE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ options: 'enable_pre_space', requests: [{ writing_guide: { writing_area_width: W, writing_area_height: H }, ink, language: 'en', max_num_results: 10, max_completions: 0 }] }),
        signal: ctrl.signal,
      });
      const j = await r.json();
      if (j[0] !== 'SUCCESS') return null;
      const out = [];
      for (const c of (j[1] && j[1][0] && j[1][0][1]) || []) {
        const l = LOOKALIKE[c] || (/^[a-zA-Z]$/.test(c) ? c.toLowerCase() : null);
        if (l && !out.includes(l)) out.push(l);
      }
      return out;
    } catch (e) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function showTag(b) {
    hideTag(b);
    const tag = document.createElement('div');
    tag.className = 'pick-tag';
    tag.innerHTML = '<span class="q">Is it…</span>';
    for (const l of b.options) {
      const btn = document.createElement('button');
      btn.textContent = l;
      btn.onclick = e => {
        e.stopPropagation();
        b.choice = l; b.reading = l; b.options = null;
        hideTag(b);
        FX.sound.pop();
        renderReading();
      };
      tag.appendChild(btn);
    }
    b.wrapEl.appendChild(tag);
    b.tagEl = tag;
    FX.sound.pop();
  }

  function hideTag(b) {
    if (b.tagEl) { b.tagEl.remove(); b.tagEl = null; }
  }

  // The "I read: d a c k" pill next to Check.
  function renderReading() {
    const el = $('#reading');
    if (game.solved || !game.boxes.some(b => b.hasInk())) { el.style.display = 'none'; return; }
    el.style.display = '';
    el.innerHTML = '<span class="eye">👀</span>' + game.boxes.map(b => {
      if (b.locked) return `<span class="ok">${b.expected}</span>`;
      if (!b.hasInk()) return '<span class="empty">_</span>';
      if (b.options) return '<span class="unsure">?</span>';
      if (b.dirty || b.pending || !b.reading) return '<span class="empty">·</span>';
      return `<span>${b.reading}</span>`;
    }).join('');
  }

  const praise = ['Great job!', 'Awesome!', 'You got it!', 'Super speller!', 'Wow, perfect!', 'Amazing!', 'Fantastic!', 'Nailed it!'];
  const retry = ['Try again!', 'Almost! Try again.', 'You can do it!', 'Give it another try!'];

  async function check() {
    if (game.busy) return;
    if (game.solved) return nextWord();
    const open = game.boxes.filter(b => !b.locked);
    const empty = open.filter(b => !b.hasInk());
    if (empty.length) {
      empty.forEach(b => { b.el.classList.remove('shake'); void b.el.offsetWidth; b.el.classList.add('shake'); });
      FX.toast('Write a letter in every box! ✏️');
      return;
    }
    // read anything not read yet; unsure letters need her to pick first
    game.busy = true;
    await Promise.all(open.filter(b => b.dirty || b.pending || (!b.reading && !b.options)).map(readBox));
    game.busy = false;
    if (open.some(b => b.dirty || b.pending)) return; // she started writing again
    const unsure = open.filter(b => b.options);
    if (unsure.length) {
      unsure.forEach(b => { if (b.tagEl) { b.tagEl.classList.remove('nudge'); void b.tagEl.offsetWidth; b.tagEl.classList.add('nudge'); } });
      FX.toast('Tap the letter you meant 👆');
      FX.say('Which letter did you write?');
      return;
    }
    game.busy = true;
    // the check matches exactly what the "I read" pill shows
    const results = open.map(b => ({ b, best: b.reading, ok: b.reading === b.expected }));
    const wrong = results.filter(x => !x.ok);
    recordChecks(results);
    results.filter(x => x.ok).forEach(({ b }) => {
      hideTag(b);
      b.lock();
      b.eraseBtn.disabled = true;
      b.el.classList.add('locked-pop');
    });
    renderReading();

    if (!wrong.length) { await solved(); return; }

    game.tries++;
    FX.sound.oops();
    const anims = wrong.map(({ b, best }, i) => FX.wait(i * 250).then(() => {
      const p = FX.wrongLetter(b.canvas, best);
      b.clear(); // the letter now lives in the animation layer
      resetReading(b);
      renderReading();
      return p;
    }));
    // she may start rewriting while the ants are still walking away
    setTimeout(() => { game.busy = false; }, 600);
    if (game.tries >= 2) $('#hintBtn').style.display = '';
    setTimeout(() => FX.say(FX.pick(retry)), 2600);
    await Promise.all(anims);
  }

  const roundStrokes = strokes => strokes.map(s => s.map(p => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]));

  // The letter log only exists on the home Mac (server.py), not on GitHub Pages.
  function servedFromHomeMac() {
    const h = location.hostname;
    return location.protocol === 'http:' &&
      (h === 'localhost' || /^127\./.test(h) || /^192\.168\./.test(h) || /^10\./.test(h) || /\.local$/.test(h));
  }

  // Remember carried-away letters for the grown-ups review, and send every
  // checked letter to the Mac (if served by server.py) to help tune recognition.
  function recordChecks(results) {
    const word = currentWord()[0];
    for (const { b, best, ok } of results) {
      const entry = {
        t: Date.now(), word, expected: b.expected, best, ok, choice: b.choice || null, reader: store.reader, google: b.google || null,
        top: (b.results || []).slice(0, 4).map(x => [x.letter, Math.round(x.dist * 100) / 100]),
        strokes: roundStrokes(b.strokes),
      };
      if (!ok) {
        store.snacks.unshift({ t: entry.t, word, expected: b.expected, best, strokes: entry.strokes });
        store.snacks = store.snacks.slice(0, 40);
      }
      if (servedFromHomeMac()) {
        fetch('api/log', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(entry) }).catch(() => {});
      }
    }
    save();
  }

  // When she picked a letter from the "Is it…" tag and it was right, keep that
  // drawing as a sample of her handwriting (a few per letter, newest kept).
  const AUTO_PER_LETTER = 5;
  function learnFromChoices() {
    let changed = false;
    for (const b of game.boxes) {
      if (!b.choice || b.choice !== b.expected) continue;
      const sample = { letter: b.expected, strokes: roundStrokes(b.strokes), auto: true };
      store.samples.push(sample);
      addUserSample(sample);
      const autos = store.samples.filter(s => s.auto && s.letter === b.expected);
      if (autos.length > AUTO_PER_LETTER) {
        store.samples.splice(store.samples.indexOf(autos[0]), 1);
        rec.removeSource('user');
        store.samples.forEach(addUserSample);
      }
      changed = true;
    }
    if (changed) save();
  }

  async function solved() {
    game.solved = true;
    learnFromChoices();
    renderReading();
    const [word] = currentWord();
    $('#answerWord').textContent = word;
    $('#hintBtn').style.display = 'none';
    FX.sound.yay();
    FX.say(FX.pick(praise));
    game.boxes.forEach((b, i) => setTimeout(() => {
      b.el.classList.remove('bounce'); void b.el.offsetWidth; b.el.classList.add('bounce');
    }, i * 90));
    const r = $('#boxes').getBoundingClientRect();
    FX.confetti(r.left + r.width / 2, r.top + r.height / 2, 70);

    // coin!
    const purse = $('#play .purse');
    await FX.flyCoin(r.left + r.width / 2, r.top, purse);
    store.coins++;
    game.earned++;
    const d = store.done[game.level.id] = store.done[game.level.id] || [];
    if (!d.includes(word)) d.push(word);
    save();
    FX.sound.coin();
    updateCoins(true);
    renderProgress();

    const btn = $('#checkBtn');
    btn.textContent = game.idx + 1 < game.words.length ? 'Next word ➜' : 'Finish 🏁';
    btn.classList.add('next');
    game.busy = false;
  }

  function nextWord() {
    game.idx++;
    if (game.idx >= game.words.length) return roundDone();
    showWord();
  }

  function roundDone() {
    $('#earnedN').textContent = game.earned;
    $('#doneModal').classList.add('active');
    FX.sound.yay();
    FX.say(`You earned ${game.earned} gold ${game.earned === 1 ? 'coin' : 'coins'}!`);
    FX.confetti(innerWidth / 2, innerHeight / 2, 120);
  }

  function hint() {
    const b = game.boxes.find(b => !b.locked && !b.ghostLetter);
    if (!b) return;
    b.showGhost(b.expected);
    FX.sound.pop();
  }

  // ---------------- teach my letters ----------------
  const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const teach = { letter: 'a', box: null };

  function sampleCount(l) { return store.samples.filter(s => s.letter === l).length; }

  function renderStrip() {
    const strip = $('#letterStrip');
    strip.innerHTML = '';
    for (const l of LETTERS) {
      const b = document.createElement('button');
      b.textContent = l;
      if (l === teach.letter) b.className = 'cur';
      const n = sampleCount(l);
      if (n) b.innerHTML += `<span class="n">${n}</span>`;
      b.onclick = () => { teach.letter = l; teachLetterChanged(); };
      strip.appendChild(b);
    }
  }
  function teachLetterChanged() {
    $('#modelLetter').textContent = teach.letter;
    teach.box.clear();
    $('#iSee').innerHTML = '';
    renderStrip();
  }
  function openTeach() {
    show('teach');
    if (!teach.box) {
      teach.box = new WriteBox({
        onStroke: async b => {
          const res = rec.classify(b.strokes);
          if (!res.length) return;
          const seq = b.teachSeq = (b.teachSeq || 0) + 1;
          const local = res[0].letter;
          $('#iSee').innerHTML = `Built-in thinks: <b>${local}</b> · Google thinks: <b>…</b>`;
          const g = await googleLetters(b.strokes, b.w, b.h);
          if (seq !== b.teachSeq) return;
          $('#iSee').innerHTML = `Built-in thinks: <b>${local}</b> · Google thinks: <b>${g && g.length ? g[0] : '(offline)'}</b>`;
        },
      });
      $('#teachBoxWrap').appendChild(teach.box.el);
    }
    layoutTeach();
    teachLetterChanged();
    FX.say(`Write the letter ${teach.letter}`);
  }
  function layoutTeach() {
    if (!teach.box) return;
    const h = Math.min(320, innerHeight * 0.45);
    teach.box.resize(Math.floor(h * 0.8), Math.floor(h));
  }
  function teachSave() {
    const b = teach.box;
    if (!b.hasInk()) { FX.toast('Write the letter first ✏️'); return; }
    const sample = { letter: teach.letter, strokes: roundStrokes(b.strokes) };
    store.samples.push(sample);
    save();
    addUserSample(sample);
    FX.sound.coin();
    FX.confetti(innerWidth / 2, innerHeight / 2, 25);
    const i = LETTERS.indexOf(teach.letter);
    teach.letter = LETTERS[(i + 1) % LETTERS.length];
    teachLetterChanged();
    FX.say(`Thanks! Now write ${teach.letter}`);
  }

  // ---------------- grown-ups ----------------
  function openGrown() {
    show('grown');
    $('#customWords').value = store.custom.map(([w, s]) => s ? `${w} | ${s}` : w).join('\n');
    $('#savedMsg').textContent = '';
    $$('#pickiness button').forEach(b => b.classList.toggle('on', Math.abs(+b.dataset.v - store.ratio) < 0.01));
    $$('#readerSel button').forEach(b => b.classList.toggle('on', b.dataset.v === store.reader));
    renderSnacks();
    const sel = $('#voiceSel');
    sel.innerHTML = '';
    const cur = FX.voiceName();
    FX.voices().forEach(v => {
      const o = document.createElement('option');
      o.value = v.name; o.textContent = `${v.name} (${v.lang})`;
      if (v.name === cur) o.selected = true;
      sel.appendChild(o);
    });
  }
  // ---- review letters the ants took ----
  function thumb(strokes) {
    const c = document.createElement('canvas');
    const w = 64, h = 80, dpr = Math.min(window.devicePixelRatio || 1, 3);
    c.width = w * dpr; c.height = h * dpr;
    c.style.width = w + 'px'; c.style.height = h + 'px';
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    ctx.strokeStyle = '#f2a7a7'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(4, h * 0.7); ctx.lineTo(w - 4, h * 0.7); ctx.stroke();
    ctx.strokeStyle = '#2b2d42'; ctx.lineWidth = 4; ctx.lineCap = ctx.lineJoin = 'round';
    for (const s of strokes) {
      ctx.beginPath();
      s.forEach((p, i) => (i ? ctx.lineTo : ctx.moveTo).call(ctx, p[0] * w, p[1] * w));
      if (s.length === 1) ctx.lineTo(s[0][0] * w + 0.5, s[0][1] * w);
      ctx.stroke();
    }
    return c;
  }
  function renderSnacks() {
    const box = $('#snacks');
    box.innerHTML = '';
    if (!store.snacks.length) { box.innerHTML = '<small>No letters taken yet.</small>'; return; }
    store.snacks.forEach((sn, i) => {
      const card = document.createElement('div');
      card.className = 'snack';
      card.appendChild(thumb(sn.strokes));
      const info = document.createElement('div');
      info.className = 'snack-info';
      info.innerHTML = `<div>word <b>${sn.word}</b></div><div>should be <b>${sn.expected}</b></div><div>looked like <b>${sn.best || '?'}</b></div>`;
      card.appendChild(info);
      const yes = document.createElement('button');
      yes.className = 'primary';
      yes.textContent = `✓ It was a good “${sn.expected}”`;
      yes.onclick = () => {
        const sample = { letter: sn.expected, strokes: sn.strokes };
        store.samples.push(sample);
        addUserSample(sample);
        store.snacks.splice(i, 1);
        save(); renderSnacks();
      };
      const no = document.createElement('button');
      no.textContent = 'Really wrong';
      no.onclick = () => { store.snacks.splice(i, 1); save(); renderSnacks(); };
      card.appendChild(yes);
      card.appendChild(no);
      box.appendChild(card);
    });
  }

  function saveWords() {
    const lines = $('#customWords').value.split('\n');
    const words = [];
    for (const line of lines) {
      const [w, ...rest] = line.split('|');
      const word = (w || '').toLowerCase().replace(/[^a-z]/g, '');
      if (!word || word.length > 12) continue;
      words.push([word, rest.join('|').trim()]);
    }
    store.custom = words;
    save();
    $('#savedMsg').textContent = `Saved ${words.length} word${words.length === 1 ? '' : 's'} ✓`;
  }

  // ---------------- wiring ----------------
  $('#startBtn').onclick = () => {
    FX.unlockAudio();
    FX.say('Let\'s spell!');
    $('#start').style.display = 'none';
    renderHome();
    show('home');
  };
  $('#homeBtn').onclick = () => { renderHome(); show('home'); };
  $('#sayBtn').onclick = () => { const [w] = currentWord(); talking($('#sayBtn'), FX.say([w], { rate: 0.7 })); };
  $('#sentBtn').onclick = () => { const w = currentWord()[0], s = game.sentence; talking($('#sentBtn'), FX.say(s ? [s] : [w])); };
  $('#checkBtn').onclick = check;
  $('#hintBtn').onclick = hint;
  $('#againBtn').onclick = () => { $('#doneModal').classList.remove('active'); startLevel(game.level.id); };
  $('#doneHomeBtn').onclick = () => { $('#doneModal').classList.remove('active'); renderHome(); show('home'); };

  $('#teachBtn').onclick = openTeach;
  $('#teachHome').onclick = () => { renderHome(); show('home'); };
  $('#teachClear').onclick = () => { teach.box.clear(); $('#iSee').innerHTML = ''; };
  $('#teachSave').onclick = teachSave;

  $('#grownBtn').onclick = openGrown;
  $('#grownHome').onclick = () => { renderHome(); show('home'); };
  $('#saveWords').onclick = saveWords;
  $$('#pickiness button').forEach(b => b.onclick = () => {
    store.ratio = +b.dataset.v; save();
    $$('#pickiness button').forEach(x => x.classList.toggle('on', x === b));
  });
  $$('#readerSel button').forEach(b => b.onclick = () => {
    store.reader = b.dataset.v; save();
    $$('#readerSel button').forEach(x => x.classList.toggle('on', x === b));
  });
  $('#voiceSel').onchange = e => FX.setVoice(e.target.value);
  $('#voiceTest').onclick = () => FX.say('Spell the word: friend. My best friend sits next to me.');
  $('#resetSamples').onclick = () => {
    if (!confirm('Forget all handwriting samples?')) return;
    store.samples = []; save(); rec.removeSource('user');
  };
  $('#resetCoins').onclick = () => {
    if (!confirm('Reset all coins and progress?')) return;
    store.coins = 0; store.done = {}; save(); updateCoins();
  };

  // no pinch-zoom / page bounce on iPad
  document.addEventListener('gesturestart', e => e.preventDefault());
  document.addEventListener('touchmove', e => {
    if (!e.target.closest('#home, .panel')) e.preventDefault();
  }, { passive: false });
  let resizeT;
  addEventListener('resize', () => { clearTimeout(resizeT); resizeT = setTimeout(() => { layoutBoxes(); layoutTeach(); }, 100); });

  // for automated testing
  window.__game = { game, store, rec, startLevel, check, WriteBox };
})();
