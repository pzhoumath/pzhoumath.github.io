// Handwritten lowercase letter recognizer.
// Based on the $P point-cloud recognizer (Vatavu, Anthony, Wobbrock 2012):
// direction- and stroke-order-invariant, so it copes with how kids form letters.
// Tweak: every stroke gets a minimum number of points, so small strokes like
// the dot on i/j still count.
(function (root) {
  const N = 40;          // points per normalized gesture
  const MIN_PER_STROKE = 3;

  function strokeLength(s) {
    let d = 0;
    for (let i = 1; i < s.length; i++) d += Math.hypot(s[i][0] - s[i - 1][0], s[i][1] - s[i - 1][1]);
    return d;
  }

  function resampleStroke(s, n) {
    if (n <= 0) return [];
    const len = strokeLength(s);
    if (len === 0 || s.length === 1) return Array.from({ length: n }, () => [s[0][0], s[0][1]]);
    if (n === 1) return [[s[0][0], s[0][1]]];
    const step = len / (n - 1);
    const out = [[s[0][0], s[0][1]]];
    let acc = 0;
    let prev = s[0];
    for (let i = 1; i < s.length && out.length < n; i++) {
      let cur = s[i];
      let d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
      while (acc + d >= step && out.length < n) {
        const t = (step - acc) / d;
        const q = [prev[0] + t * (cur[0] - prev[0]), prev[1] + t * (cur[1] - prev[1])];
        out.push(q);
        prev = q;
        d = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]);
        acc = 0;
      }
      acc += d;
      prev = cur;
    }
    const last = s[s.length - 1];
    while (out.length < n) out.push([last[0], last[1]]);
    return out;
  }

  // strokes: array of strokes, stroke: array of [x, y]
  function normalize(strokes) {
    strokes = strokes.filter(s => s.length > 0);
    if (!strokes.length) return null;
    const lens = strokes.map(strokeLength);
    const total = lens.reduce((a, b) => a + b, 0) || 1;
    let minPer = MIN_PER_STROKE;
    while (minPer > 1 && minPer * strokes.length > N / 2) minPer--;
    const counts = lens.map(l => Math.max(minPer, Math.round((N * l) / total)));
    // fix rounding so the total is exactly N
    let diff = N - counts.reduce((a, b) => a + b, 0);
    while (diff !== 0) {
      const order = counts.map((c, i) => i).sort((a, b) => lens[b] - lens[a]);
      let changed = false;
      for (const i of order) {
        if (diff > 0) { counts[i]++; diff--; changed = true; break; }
        if (diff < 0 && counts[i] > minPer) { counts[i]--; diff++; changed = true; break; }
      }
      if (!changed) break;
    }
    let pts = [];
    strokes.forEach((s, i) => { pts = pts.concat(resampleStroke(s, counts[i])); });
    pts = pts.slice(0, N);
    while (pts.length < N) pts.push(pts[pts.length - 1]);

    // scale uniformly (keeps aspect ratio: "l" stays tall, "o" stays round)
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const p of pts) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    }
    const size = Math.max(maxX - minX, maxY - minY) || 1;
    pts = pts.map(p => [(p[0] - minX) / size, (p[1] - minY) / size]);
    let cx = 0, cy = 0;
    for (const p of pts) { cx += p[0]; cy += p[1]; }
    cx /= N; cy /= N;
    return pts.map(p => [p[0] - cx, p[1] - cy]);
  }

  function cloudDistance(a, b, start) {
    const matched = new Array(N).fill(false);
    let sum = 0;
    let i = start;
    do {
      let min = Infinity, idx = -1;
      for (let j = 0; j < N; j++) {
        if (matched[j]) continue;
        const dx = a[i][0] - b[j][0], dy = a[i][1] - b[j][1];
        const d = dx * dx + dy * dy;
        if (d < min) { min = d; idx = j; }
      }
      matched[idx] = true;
      const weight = 1 - ((i - start + N) % N) / N;
      sum += weight * Math.sqrt(min);
      i = (i + 1) % N;
    } while (i !== start);
    return sum;
  }

  function greedyCloudMatch(a, b) {
    const step = Math.floor(Math.pow(N, 0.5));
    let min = Infinity;
    for (let i = 0; i < N; i += step) {
      min = Math.min(min, cloudDistance(a, b, i), cloudDistance(b, a, i));
    }
    return min;
  }

  // Coarse blurred occupancy grid, used as a cheap pre-filter before the real match.
  const G = 8;
  function grid(pts) {
    const g = new Float32Array(G * G);
    for (const p of pts) {
      const gx = Math.min(G - 1, Math.max(0, Math.floor((p[0] + 0.6) / 1.2 * G)));
      const gy = Math.min(G - 1, Math.max(0, Math.floor((p[1] + 0.6) / 1.2 * G)));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = gx + dx, y = gy + dy;
        if (x < 0 || y < 0 || x >= G || y >= G) continue;
        g[y * G + x] += dx === 0 && dy === 0 ? 1 : 0.35;
      }
    }
    return g;
  }
  function gridDist(a, b) {
    let d = 0;
    for (let i = 0; i < a.length; i++) d += Math.abs(a[i] - b[i]);
    return d;
  }

  // Deterministic random distortions (slant, squish, rotate, wobble, jitter)
  // to give the matcher many plausible variations of each template.
  function makeRng(seed) {
    return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  }
  function distort(strokes, amt, rnd) {
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const s of strokes) for (const p of s) {
      minX = Math.min(minX, p[0]); maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]); maxY = Math.max(maxY, p[1]);
    }
    const size = Math.max(maxX - minX, maxY - minY) || 1;
    const cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    const sx = 1 + (rnd() - 0.5) * 0.5 * amt, sy = 1 + (rnd() - 0.5) * 0.5 * amt;
    const sh = (rnd() - 0.5) * 0.6 * amt, rot = (rnd() - 0.5) * 0.35 * amt;
    const ph = rnd() * 6, wob = 0.07 * amt;
    return strokes.map(s => {
      const d = [];
      for (let i = 0; i < s.length; i++) {
        d.push(s[i]);
        if (i < s.length - 1) for (let k = 1; k < 4; k++)
          d.push([s[i][0] + (s[i + 1][0] - s[i][0]) * k / 4, s[i][1] + (s[i + 1][1] - s[i][1]) * k / 4]);
      }
      return d.map(([x, y]) => {
        x = (x - cx) / size; y = (y - cy) / size;
        x += sh * y;
        [x, y] = [x * Math.cos(rot) - y * Math.sin(rot), x * Math.sin(rot) + y * Math.cos(rot)];
        const nx = x * sx + wob * Math.sin(y * 10 + ph) + (rnd() - 0.5) * 0.03 * amt;
        const ny = y * sy + wob * Math.cos(x * 8 + ph) + (rnd() - 0.5) * 0.03 * amt;
        return [nx, ny];
      });
    });
  }

  class Recognizer {
    constructor() { this.templates = []; this.rnd = makeRng(12345); }
    add(letter, strokes, source, augment) {
      const pts = normalize(strokes);
      if (!pts) return;
      source = source || 'builtin';
      this.templates.push({ letter, pts, grid: grid(pts), source });
      for (let k = 0; k < (augment || 0); k++) {
        const p2 = normalize(distort(strokes, 0.9, this.rnd));
        if (p2) this.templates.push({ letter, pts: p2, grid: grid(p2), source, aug: true });
      }
    }
    removeSource(source) { this.templates = this.templates.filter(t => t.source !== source); }
    // returns [{letter, dist}] best distance per letter, ascending.
    // mustInclude: a letter whose templates are always fully compared.
    classify(strokes, mustInclude) {
      const pts = normalize(strokes);
      if (!pts) return [];
      const g = grid(pts);
      const K = 70;
      const scored = this.templates.map(t => ({ t, gd: gridDist(g, t.grid) })).sort((a, b) => a.gd - b.gd);
      const cands = new Set(scored.slice(0, K).map(s => s.t));
      if (mustInclude) for (const t of this.templates) if (t.letter === mustInclude) cands.add(t);
      const best = {};
      for (const t of cands) {
        const d = greedyCloudMatch(pts, t.pts);
        if (!(t.letter in best) || d < best[t.letter]) best[t.letter] = d;
      }
      return Object.keys(best).map(letter => ({ letter, dist: best[letter] })).sort((a, b) => a.dist - b.dist);
    }
    // Lenient check: is this drawing acceptably the expected letter?
    // Accept if expected is best, or close enough to the best match.
    check(strokes, expected, opts) {
      opts = opts || {};
      const ratio = opts.ratio || 1.15;
      const res = this.classify(strokes, expected);
      if (!res.length) return { ok: false, empty: true, results: res };
      const best = res[0];
      const exp = res.find(r => r.letter === expected);
      const ok = !!exp && (exp.letter === best.letter || exp.dist <= best.dist * ratio);
      return { ok, best: best.letter, results: res };
    }
  }

  const api = { Recognizer, normalize };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LetterRec = api;
})(this);
