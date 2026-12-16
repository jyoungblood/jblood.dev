type Point = [number, number];
type Stroke = { commands: string[]; width: number; opacity: number };

// Mulberry32. Separate streams keep the composition independent of nib texture.
function dice(seed: number) {
  function random(lo: number, hi: number) {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), seed | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return lo + ((t ^ (t >>> 14)) >>> 0) / 4294967296 * (hi - lo);
  }
  const count = (lo: number, hi: number) => Math.floor(random(lo, hi + 1));
  const pick = <T>(items: T[]) => items[count(0, items.length - 1)];
  return { random, count, pick };
}

const mix = (a: Point, b: Point, t: number): Point =>
  [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
const radians = Math.PI / 180;

function compass([x, y]: Point) {
  const point = (r: number, angle: number): Point =>
    [x + r * Math.cos(angle * radians), y + r * Math.sin(angle * radians)];
  const arc = (r: number, start: number, end: number) => {
    const steps = Math.max(1, Math.ceil(Math.abs(end - start) * radians * r / 8));
    return Array.from({ length: steps + 1 }, (_, i) => point(r, start + (end - start) * i / steps));
  };
  return { point, arc };
}

function pen(seed: number) {
  const { random, count } = dice(seed);
  const jitter = ([x, y]: Point, range: number): Point =>
    [x + random(-range, range), y + random(-range, range)];
  const strokes: Stroke[] = [];
  const flecks: Stroke = { commands: [], width: 1.6, opacity: 0.58 };
  let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;

  // Fit the finished geometry once, so the paper stays still as the pen moves.
  function finish() {
    if (flecks.commands.length) strokes.push(flecks);
    const pad = Math.max(32, Math.max(right - left, bottom - top) * 0.055);
    const viewBox = [left - pad, top - pad, right - left + pad * 2, bottom - top + pad * 2].join(' ');
    return { viewBox, strokes };
  }

  // Retrace heavy lines with a slightly displaced nib. Short, broken passes
  // leave dry edges without a texture bitmap or a full-window SVG filter.
  function trace(points: Point[], width = 2, opacity = 1) {
    for (const [x, y] of points) {
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
    const roughness = Math.min(1.9, width * 0.32);
    const passes = width < 2.5 ? 1 : 3;
    for (let pass = 0; pass < passes; pass++) {
      const commands: string[] = [];
      let drawing = false;
      let a = jitter(points[0], roughness);
      for (let i = 1; i < points.length; i++) {
        const b = jitter(points[i], roughness);
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const steps = Math.max(1, Math.ceil(length / 2.6));
        for (let j = 0; j <= steps; j++) {
          if (pass === 2 && random(0, 1) < 0.17) {
            drawing = false;
            continue;
          }
          const [x, y] = jitter(mix(a, b, j / steps), roughness * (pass + 0.5));
          if (pass === 0 && random(0, 1) < 0.028) {
            const [fx, fy] = jitter([x, y], random(3, 23));
            flecks.commands.push(`M${Math.round(fx)},${Math.round(fy)}l1,${count(-2, 2)}`);
          }
          commands.push((drawing ? 'L' : 'M') + x.toFixed(1) + ',' + y.toFixed(1));
          drawing = true;
        }
        a = b;
      }
      if (commands.length) strokes.push({
        commands,
        width: passes === 1 ? width : width * [0.76, 0.46, 0.28][pass],
        opacity: opacity * [1, 0.72, 0.5][pass],
      });
    }
  }

  function line(a: Point, b: Point, width = 2, opacity = 1) {
    trace([a, b], width, opacity);
  }

  function scratch(a: Point, b: Point, width: number) {
    line(a, b, width);
    for (let i = 0; i < 5; i++) {
      line(jitter(mix(a, b, random(-0.04, 0.28)), width),
        jitter(mix(a, b, random(0.6, 1.04)), width), random(1, width * 0.6), random(0.35, 1));
    }
  }

  // Intersect equally spaced pen strokes with the contour, including arcs.
  function hatch(contour: Point[], spacing: number, slope = 0) {
    const levels = contour.map(([x, y]) => y - slope * x);
    const end = Math.max(...levels);
    for (let h = Math.min(...levels) + spacing; h < end; h += spacing) {
      const hits: Point[] = [];
      for (let i = 0; i < contour.length; i++) {
        const j = (i + 1) % contour.length;
        if ((levels[i] < h) === (levels[j] < h)) continue;
        hits.push(mix(contour[i], contour[j], (h - levels[i]) / (levels[j] - levels[i])));
      }
      hits.sort((a, b) => a[0] - b[0]);
      for (let i = 1; i < hits.length; i += 2) {
        line(jitter(hits[i - 1], 1), jitter(hits[i], 1), random(1.2, 2.6), random(0.65, 1));
      }
    }
  }
  return { trace, line, scratch, hatch, finish };
}

const studies = [
  'Offset orbital fragments', 'Twisting ruled surfaces', 'Interlocking folded planes',
  'Stacked contours', 'Intersecting fans', 'Drifting waveforms',
];

export function nextSeed(previous?: number) {
  let seed: number;
  do {
    seed = Math.floor(Math.random() * 0x1000000);
  } while (previous !== undefined && seed % studies.length === previous % studies.length);
  return seed;
}

export function plot(seed: number) {
  const { random, count, pick } = dice(seed);
  const { trace, line, scratch, hatch, finish } = pen(seed ^ 0x35a402b1);
  const axis = pick([0, 0, 90, random(-36, 36)]);
  const flip = pick([-1, 1]);
  const along = (x: number, y: number): Point => [
    x * Math.cos(axis * radians) - flip * y * Math.sin(axis * radians),
    x * Math.sin(axis * radians) + flip * y * Math.cos(axis * radians),
  ];
  const angle = random(0, 360);
  const slope = pick([0, 0, 1, -1, random(-1.4, 1.4)]);

  function shade(outline: Point[]) {
    trace([...outline, outline[0]], random(2, 4));
    hatch(outline, random(6, 12) * Math.hypot(1, slope), slope);
  }

  // A shared vocabulary of only a few marks ties the different layouts together.
  function comb(a: Point, b: Point, size: number) {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = count(4, 16);
    for (let i = 0; i <= n; i++) {
      const p = mix(a, b, i / n);
      const scale = size / length * (i % 4 ? 0.4 : 1);
      line(p, [p[0] + scale * (b[1] - a[1]), p[1] - scale * (b[0] - a[0])], i % 4 ? 2 : 5);
    }
  }

  function orbits() {
    const centers = count(1, 3);
    const sweep = pick([-1, 1]);
    for (let i = 0; i < centers; i++) {
      const center = along(i * 218, i * random(-90, 90));
      const { point, arc } = compass(center);
      const radius = i ? random(80, 176) : random(186, 275);
      const bands = count(3, 7);
      const start = angle + i * 147;
      for (let j = 0; j < bands; j++) {
        const r = radius * (1 - j * 0.72 / bands);
        const a = start + j * sweep * random(18, 74);
        const b = a + random(52, 275);
        trace(arc(r, a, b), j % 3 ? 2 : 6);
        if (j % 2) trace(arc(r - 8, a, b + random(-30, 40)), 2);
        if (j === 0) {
          const cut = a + random(32, 93);
          shade([...arc(r, a, cut), ...arc(r * random(0.22, 0.83), cut, a)]);
        }
        if (j === 1) scratch(point(r * 0.3, a), point(r * 1.62, a), 5);
        if (j === 2) {
          const marks = count(5, 23);
          for (let k = 0; k < marks; k++) {
            const t = a + k * (b - a) / marks;
            line(point(r, t), point(r + (k % 3 ? 14 : 34), t), 3);
          }
        }
      }
      line(point(radius, start), point(radius * 1.2, start + random(110, 230)), 2);
    }
  }

  function ruled() {
    const turns = count(2, 5);
    const height = random(105, 255);
    const n = count(13, 34);
    const step = pick([1, 2, 3]);
    const rails = Array.from({ length: turns + 1 }, (_, i) => {
      const x = i * 740 / turns;
      const d = random(-145, 145);
      const y = height * random(0.4, 1.2) * (i % step === 0 ? -1 : 1);
      return [along(x - d, y), along(x + d, -y)];
    });
    rails.forEach(([a, b], i) => {
      if (i % 2) scratch(a, b, 5);
      else line(a, b, 2);
    });
    for (let i = 0; i <= n; i++) {
      const path = rails.map(([a, b]) => mix(a, b, i / n));
      trace(i % 2 ? path.reverse() : path, i === 0 || i === n ? 6 : random(1.3, 2.4));
    }
  }

  function folds() {
    let a = along(-340, random(-130, 130));
    let b = along(random(-245, -40), random(140, 280));
    const facets = count(3, 7);
    for (let i = 0; i < facets; i++) {
      const c = along(-220 + 580 * i / (facets - 1) + random(-115, 115),
        (i % 2 ? 1 : -1) * random(50, 280));
      trace([a, b, c, a], 2);
      if (i % 3 === 0) shade([a, b, c].map(p => mix(p, mix(a, b, 0.5), 0.13)));
      if (i % 3 === 1) {
        const inset = random(0.03, 0.16);
        const repeats = count(3, 7);
        for (let k = 1; k <= repeats; k++) {
          trace([mix(a, c, inset * k), mix(b, c, inset * k), c], 2);
        }
      }
      scratch(b, c, random(3, 7));
      if (i === 1) line(mix(a, c, -0.6), mix(a, c, 1.25), 1.5);
      a = b;
      b = c;
    }
  }

  function contours() {
    const sides = count(3, 8);
    const n = count(9, 29);
    const twist = random(-125, 125);
    const shift = random(40, 490);
    const endScale = random(0.18, 1.12);
    const radii = Array.from({ length: sides }, () => random(130, 280));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const { point } = compass(along(t * shift, Math.sin(t * Math.PI) * shift * 0.26));
      const outline = radii.map((r, k) => point(r * (1 + t * (endScale - 1)),
        angle + k * 360 / sides + twist * t));
      if (i === n && endScale < 0.75) shade(outline);
      else trace([...outline, outline[0]], i % n ? 1.9 : 6);
      if (i === 0) comb(outline[0], outline[1], 27);
    }
  }

  function fans() {
    const groups = count(2, 5);
    const wide = random(28, 144);
    for (let i = 0; i < groups; i++) {
      const hub = along(i * random(45, 119), random(-100, 100));
      const { point, arc } = compass(hub);
      const a = angle + i * 360 / groups;
      const b = a + wide * random(0.55, 1.35);
      const r = random(190, 350);
      const rays = count(6, 21);
      const p = point(r, a), q = point(r * random(0.45, 1.2), b);
      const round = count(0, 1);
      if (round) trace(arc(r, a, b), 3);
      else scratch(p, q, 5);
      for (let k = 0; k <= rays; k++) {
        const t = k / rays;
        const end = round ? point(r, a + (b - a) * t) : mix(p, q, t);
        line(mix(hub, end, i % 2 ? 0.38 : 0), end, k % 5 ? 1.8 : 4);
      }
      scratch(hub, mix(hub, p, random(1.1, 1.6)), 6);
    }
  }

  function waves() {
    const cycles = random(0.7, 2.1);
    const phase = angle * radians;
    const amplitude = random(55, 154);
    const drift = random(0.6, 5.6);
    const n = count(12, 34);
    const tilt = random(-210, 210);
    const taper = random(-0.85, 0.85);
    const offset = random(-240, 240);
    const change = random(-1.15, 1.15);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const path = Array.from({ length: 101 }, (_, k) => {
        const u = k / 100;
        const y = Math.sin(u * (cycles + t * change) * 2 * Math.PI + phase + drift * t) * amplitude;
        return along(u * 710 + t * tilt, y * (1 + taper * (u * 2 - 1)) + t * offset);
      });
      trace(i % 2 ? path.reverse() : path, i % n ? 1.8 : 5);
    }
    const x = random(40, 610);
    line(along(x, -205), along(x, 330), 1.5);
    comb(along(x, -205), along(x, -65), 20);
  }

  const index = seed % studies.length;
  [orbits, ruled, folds, contours, fans, waves][index]();
  return { ...finish(), description: studies[index] };
}
