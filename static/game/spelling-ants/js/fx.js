// Sounds, speech and animations.
(function () {
  const FX = {};
  const layer = () => document.getElementById('fx');
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = arr => arr[Math.floor(Math.random() * arr.length)];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  FX.wait = wait;
  FX.pick = pick;

  // ---------------- sound (tiny synth, no files needed) ----------------
  let ac = null;
  FX.unlockAudio = function () {
    try {
      if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      // play a silent blip so iOS fully unlocks
      const o = ac.createOscillator(), g = ac.createGain();
      g.gain.value = 0; o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + 0.01);
    } catch (e) { /* no audio */ }
  };
  function tone(freq, start, dur, type, vol, slideTo) {
    if (!ac) return;
    const t = ac.currentTime + start;
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ac.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  FX.sound = {
    coin() { tone(988, 0, 0.09, 'square', 0.12); tone(1319, 0.08, 0.35, 'square', 0.12); },
    yay() { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.25, 'triangle', 0.2)); },
    oops() { tone(392, 0, 0.18, 'sine', 0.2, 330); tone(330, 0.18, 0.3, 'sine', 0.2, 247); },
    tick() { tone(rand(1800, 2400), 0, 0.03, 'square', 0.03); },
    pop() { tone(600, 0, 0.08, 'sine', 0.2, 1200); },
    boing() { tone(220, 0, 0.25, 'sine', 0.25, 660); },
    whoosh() { tone(900, 0, 0.35, 'sawtooth', 0.04, 200); },
  };

  // ---------------- speech ----------------
  let voices = [];
  let chosenVoiceName = localStorage.getItem('spellingAnts.voice') || '';
  function loadVoices() {
    voices = (window.speechSynthesis ? speechSynthesis.getVoices() : []).filter(v => /^en/i.test(v.lang));
  }
  if (window.speechSynthesis) {
    loadVoices();
    speechSynthesis.onvoiceschanged = loadVoices;
  }
  FX.voices = () => voices;
  FX.setVoice = name => { chosenVoiceName = name; localStorage.setItem('spellingAnts.voice', name); };
  function voice() {
    if (chosenVoiceName) {
      const v = voices.find(v => v.name === chosenVoiceName);
      if (v) return v;
    }
    const prefs = ['Google US English', 'Samantha', 'Ava', 'Allison', 'Susan', 'Karen', 'Microsoft Aria', 'Microsoft Jenny'];
    for (const p of prefs) {
      const v = voices.find(v => v.name.includes(p) && /en[-_]US/i.test(v.lang)) || voices.find(v => v.name.includes(p));
      if (v) return v;
    }
    return voices.find(v => /en[-_]US/i.test(v.lang)) || voices[0] || null;
  }
  FX.voiceName = () => (voice() || {}).name || '';
  // speak a list of phrases in order; resolves when finished
  FX.say = function (parts, opts) {
    opts = opts || {};
    if (!window.speechSynthesis) return Promise.resolve();
    if (!Array.isArray(parts)) parts = [parts];
    speechSynthesis.cancel();
    return new Promise(resolve => {
      let left = parts.length;
      parts.forEach(text => {
        const u = new SpeechSynthesisUtterance(text);
        const v = voice();
        if (v) u.voice = v;
        u.lang = (v && v.lang) || 'en-US';
        u.rate = opts.rate || 0.85;
        u.pitch = opts.pitch || 1.05;
        u.onend = u.onerror = () => { if (--left === 0) resolve(); };
        speechSynthesis.speak(u);
      });
      // safety: never hang forever
      setTimeout(resolve, 9000);
    });
  };

  // ---------------- ant drawing ----------------
  function antSVG(size, hue) {
    const body = hue || '#3a2416';
    return `<svg width="${size}" height="${size * 0.72}" viewBox="0 0 50 36">
      <g stroke="${body}" stroke-width="2.2" stroke-linecap="round" fill="none">
        <g class="legA"><path d="M18 20 L13 32"/></g>
        <g class="legB"><path d="M22 20 L22 33"/></g>
        <g class="legA"><path d="M26 20 L31 32"/></g>
      </g>
      <g class="ant-body">
        <path d="M37 9 Q40 1 45 2 M35 9 Q35 0 40 -1" stroke="${body}" stroke-width="2" fill="none" stroke-linecap="round"/>
        <ellipse cx="10" cy="19" rx="9.5" ry="7.5" fill="${body}"/>
        <ellipse cx="22" cy="18" rx="5.5" ry="4.5" fill="${body}"/>
        <circle cx="34" cy="15" r="7" fill="${body}"/>
        <circle cx="36.5" cy="13" r="2.8" fill="#fff"/>
        <circle cx="37.4" cy="13" r="1.4" fill="#111"/>
        <path d="M35 19 Q37.5 21 40 19" stroke="#fff" stroke-width="1.2" fill="none" stroke-linecap="round"/>
        <ellipse cx="7" cy="16" rx="3" ry="1.6" fill="rgba(255,255,255,.25)"/>
      </g>
    </svg>`;
  }

  function makeAnt(size, facingLeft) {
    const el = document.createElement('div');
    el.className = 'ant walking';
    el.innerHTML = `<div class="flip" style="transform:scaleX(${facingLeft ? -1 : 1})">${antSVG(size)}</div>`;
    return el;
  }
  function setFacing(ant, left) {
    ant.firstElementChild.style.transform = `scaleX(${left ? -1 : 1})`;
  }

  function bubble(parent, text, x, y) {
    const b = document.createElement('div');
    b.className = 'bubble';
    b.textContent = text;
    b.style.left = x + 'px';
    b.style.top = y + 'px';
    parent.appendChild(b);
    b.animate([{ transform: 'translate(-50%,-100%) scale(0)' }, { transform: 'translate(-50%,-100%) scale(1.1)' }, { transform: 'translate(-50%,-100%) scale(1)' }], { duration: 300, easing: 'ease-out' });
    return b;
  }

  // Lift the drawn letter off its box into a floating element.
  function liftLetter(canvas) {
    const r = canvas.getBoundingClientRect();
    const g = document.createElement('div');
    g.className = 'carry';
    g.style.left = r.left + 'px';
    g.style.top = r.top + 'px';
    g.style.width = r.width + 'px';
    g.style.height = r.height + 'px';
    const img = new Image();
    img.src = canvas.toDataURL();
    g.appendChild(img);
    layer().appendChild(g);
    return { g, img, r };
  }

  const antLines = ['Yum, a letter!', 'Ooh, snack time!', 'That one is ours!', 'Wrong letter = ant food!', 'Crunchy!', 'Thank you!', 'Mine, mine, mine!'];

  // ---- Variant 1: a team of ants marches in and carries the letter away ----
  FX.antsCarry = async function (canvas, seenLetter) {
    const { g, img, r } = liftLetter(canvas);
    const W = r.width, H = r.height;
    const antSize = Math.max(34, W * 0.42);
    const exitLeft = r.left + W / 2 < innerWidth / 2;    // carry toward the nearer side
    const n = W > 90 ? 3 : 2;
    const ants = [];
    const marchTicks = setInterval(() => FX.sound.tick(), 110);
    const arrivals = [];
    for (let i = 0; i < n; i++) {
      const tx = W * (n === 3 ? [0.12, 0.5, 0.88][i] : [0.25, 0.75][i]) - antSize / 2; // spots under the letter
      const ty = H * 0.80 - antSize * 0.36;
      // start off-screen below / to the side
      const sx = (exitLeft ? -r.left - antSize * (1.5 + i) : innerWidth - r.left + antSize * (0.5 + i));
      const sy = innerHeight - r.top + rand(10, 60);
      const ant = makeAnt(antSize, !exitLeft ? true : false);
      // walking in: face toward the letter
      setFacing(ant, sx > tx);
      ant.style.left = tx + 'px';
      ant.style.top = ty + 'px';
      g.appendChild(ant);
      ants.push(ant);
      const dx = sx - tx, dy = sy - ty;
      const frames = [];
      for (let k = 0; k <= 10; k++) {
        const t = k / 10;
        const wob = Math.sin(t * Math.PI * 3 + i) * 10 * (1 - t);
        frames.push({ transform: `translate(${dx * (1 - t) + wob}px, ${dy * (1 - t)}px)` });
      }
      arrivals.push(ant.animate(frames, { duration: 1500 + i * 180, easing: 'ease-out', fill: 'both' }).finished);
    }
    await Promise.all(arrivals);
    clearInterval(marchTicks);

    // everyone faces the exit, the letter gets lifted
    ants.forEach(a => setFacing(a, exitLeft));
    FX.sound.pop();
    img.animate([{ transform: 'translateY(0) rotate(0)' }, { transform: `translateY(${-H * 0.08}px) rotate(${exitLeft ? 6 : -6}deg)` }], { duration: 300, fill: 'forwards', easing: 'ease-out' });
    const said = seenLetter && Math.random() < 0.6 ? `Yum, ${/^[aeiou]$/.test(seenLetter) ? 'an' : 'a'} “${seenLetter}”!` : pick(antLines);
    bubble(g, said, W / 2, -6);
    await wait(900);

    // march off with the letter, bobbing
    const dist = exitLeft ? -(r.left + W + antSize * 3) : innerWidth - r.left + antSize * 3;
    const ticks2 = setInterval(() => FX.sound.tick(), 110);
    const frames = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      frames.push({ transform: `translate(${dist * t}px, ${Math.sin(t * Math.PI * 6) * 4}px)` });
    }
    img.animate([{ transform: `translateY(${-H * 0.08}px) rotate(${exitLeft ? 6 : -6}deg)` }, { transform: `translateY(${-H * 0.1}px) rotate(${exitLeft ? -4 : 4}deg)` }], { duration: 300, iterations: 8, direction: 'alternate', fill: 'forwards' });
    await g.animate(frames, { duration: 2300, easing: 'ease-in' }).finished;
    clearInterval(ticks2);
    g.remove();
  };

  FX.wrongLetter = function (canvas, seenLetter) {
    return FX.antsCarry(canvas, seenLetter); // she only wants the ants!
  };

  // ---------------- celebration ----------------
  FX.confetti = function (x, y, count) {
    const colors = ['#f6c343', '#e0566b', '#3a8fd9', '#5bbf6a', '#a173d9', '#ef8a3c'];
    for (let i = 0; i < (count || 60); i++) {
      const c = document.createElement('div');
      c.className = 'confetti';
      c.style.background = pick(colors);
      c.style.left = x + 'px';
      c.style.top = y + 'px';
      layer().appendChild(c);
      const ang = rand(-Math.PI, 0);
      const sp = rand(200, 520);
      const dx = Math.cos(ang) * sp, dy = Math.sin(ang) * sp;
      const rot = rand(-720, 720);
      c.animate([
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) rotate(${rot / 2}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px, ${dy + 600}px) rotate(${rot}deg)`, opacity: 0 },
      ], { duration: rand(1400, 2200), easing: 'cubic-bezier(.2,.7,.4,1)' }).finished.then(() => c.remove());
    }
  };

  FX.flyCoin = async function (fromX, fromY, toEl) {
    const t = toEl.getBoundingClientRect();
    const c = document.createElement('div');
    c.className = 'flycoin';
    c.innerHTML = '<span class="coin"></span>';
    c.style.left = (fromX - 30) + 'px';
    c.style.top = (fromY - 30) + 'px';
    layer().appendChild(c);
    const dx = t.left + 10 - (fromX - 30), dy = t.top - (fromY - 30);
    await c.animate([
      { transform: 'translate(0,0) scale(0.2) rotateY(0)' },
      { transform: `translate(0, -80px) scale(1.4) rotateY(360deg)`, offset: 0.35 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.6) rotateY(720deg)` },
    ], { duration: 1200, easing: 'cubic-bezier(.4,0,.3,1)' }).finished;
    c.remove();
  };

  FX.toast = function (text, ms) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    layer().appendChild(t);
    t.animate([{ opacity: 0, transform: 'translate(-50%, 20px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 250 });
    setTimeout(() => t.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300 }).finished.then(() => t.remove()), ms || 1600);
  };

  window.FX = FX;
})();
