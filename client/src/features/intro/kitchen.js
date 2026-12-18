// Original Bếp Nhà illustrations. Coordinates use the film's 900-unit artboard.
// All buffers are private to one mounted page and released on unmount.
export function makeKitchen(cv) {
  const quality = innerWidth < 720 ? 1.03 : 1.34;
  let mobile = false,
    saucer,
    steam,
    poster,
    seal,
    darkSeal;
  const mod = (a, b) => ((a % b) + b) % b;
  const move = (a, b, t) => {
    let p = clamp((t - a) / (b - a));
    return p ** 3 * (p * (6 * p - 15) + 10);
  };
  // The overhead kitchen. All coordinates are in logical pixels.
  const tau = 2 * Math.PI,
    { sin, cos, abs, pow, min, max, PI, round, floor } = Math;
  let seed = 71;
  const rand = (a = 0, b = 1) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return a + ((b - a) * seed) / 4294967296;
  };
  const pick = (a) => a[floor(rand(0, a.length))],
    mix = (a, b, t) => a + (b - a) * t,
    clamp = (v) => min(1, max(0, v)),
    smooth = (t) => clamp(t) ** 2 * (3 - 2 * clamp(t)),
    E = (a, b, t) => smooth((t - a) / (b - a));

  function spring(a, b, t) {
    let q = clamp((t - a) / (b - a));
    return 1 - (1 - q) ** 3 * cos(6 * q);
  }
  const paper = '#fbf7ef',
    white = '#fffdf9',
    green = '#23543f',
    terra = '#bc5b35',
    red = '#cf4e27';
  let c;
  function at(x, y, a, s, fn, sy = s) {
    if (!s || !sy) return;
    c.save();
    c.translate(x, y);
    if (a) c.rotate(a);
    c.scale(s, sy);
    fn();
    c.restore();
  }
  function alpha(n, fn) {
    if (n <= 0) return;
    c.save();
    c.globalAlpha *= clamp(n);
    fn();
    c.restore();
  }
  function shade(col, b = 0, x = 0, y = 0) {
    c.shadowColor = col;
    c.shadowBlur = b;
    c.shadowOffsetX = x;
    c.shadowOffsetY = y;
  }
  function path(d, f, l, w = 1) {
    let q = typeof d === 'string' ? new Path2D(d) : d;
    if (f) {
      c.fillStyle = f;
      c.fill(q);
    }
    if (l) {
      c.lineWidth = w;
      c.strokeStyle = l;
      c.stroke(q);
    }
    return q;
  }
  function stroke(d, l, w) {
    return path(d, null, l, w);
  }
  function line(x, y, u, v, l, w = 1) {
    let d = new Path2D();
    d.moveTo(x, y);
    d.lineTo(u, v);
    stroke(d, l, w);
  }
  function oval(x, y, r, h, col, rot = 0, st, w) {
    let d = new Path2D();
    d.ellipse(x, y, r, h, rot, 0, tau);
    return path(d, col, st, w);
  }
  const dot = (x, y, r, col, st, w) => oval(x, y, r, r, col, 0, st, w);
  function arc(x, y, r, a, b, col, w) {
    let d = new Path2D();
    d.arc(x, y, r, a, b);
    stroke(d, col, w);
  }
  function box(x, y, w, h, r, f, l, lw) {
    let d = new Path2D();
    d.roundRect(x, y, w, h, r);
    return path(d, f, l, lw);
  }
  function clip(q, fn) {
    c.save();
    c.clip(q);
    fn();
    c.restore();
  }
  function gradient(g, colors) {
    colors.forEach((a, i) =>
      Array.isArray(a) ? g.addColorStop(a[0], a[1]) : g.addColorStop(i / (colors.length - 1), a),
    );
    return g;
  }
  const lin = (x, y, r, h, ...a) => gradient(c.createLinearGradient(x, y, r, h), a),
    rad = (x, y, r, ...a) => gradient(c.createRadialGradient(x, y, 0, x, y, r), a);
  function ready(ctx) {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.imageSmoothingQuality = 'low';
    return ctx;
  }
  function layer(w, h, fn, d = quality) {
    let save = c,
      v = document.createElement('canvas');
    v.width = Math.ceil(w * d);
    v.height = Math.ceil(h * d);
    v.w = w;
    v.h = h;
    c = ready(v.getContext('2d'));
    c.scale(d, d);
    c.translate(w / 2, h / 2);
    fn();
    c = save;
    return v;
  }
  function draw(v, x = 0, y = 0, a = 0, s = 1, sy = s) {
    if (s <= 0) return;
    at(x, y, a, s, () => c.drawImage(v, -v.w / 2, -v.h / 2, v.w, v.h), sy);
  }
  function specks(x, y, w, h, N, cols, rmax = 2) {
    for (let i = 0; i < N; i++) {
      let l = rand(0.3, rmax);
      oval(rand(x, x + w), rand(y, y + h), l, l * rand(0.3, 1), pick(cols), rand(0, tau));
    }
  }
  function makeLime() {
    shade('#441c0040', 9, 2, 6);
    dot(0, 0, 60, '#496626');
    shade('transparent');
    dot(-1, -3, 59, lin(-45, -54, 27, 46, '#97c533', '#539230', '#457d25'));
    dot(-1, -3, 54, '#faf5c3');
    dot(-1, -3, 51, '#e7ef95');
    for (let i = 0; i < 10; i++)
      at(-1, -3, (i * tau) / 10, 1, () => {
        let d = path(
          'M6 -1 Q4 -3 9 -4 L42 -14 Q47 -16 48 -11 Q51 -2 48 10 Q47 15 42 13 L9 3 Q4 2 6 -1',
          lin(0, 0, 47, 3, '#fcf8ae', pick(['#dce856', '#c3d739', '#cbdf51']), '#a7c439'),
          '#fffbcf',
          1.3,
        );
        clip(d, () => {
          for (let j = 0; j < 42; j++) {
            let x = rand(6, 48),
              y = rand(-x * 0.31, x * 0.31);
            oval(
              x,
              y,
              rand(1.6, 6.4),
              rand(0.4, 1.2),
              pick(['#fffdd671', '#fdffb951', '#63891734']),
              y / x,
            );
          }
        });
      });
    dot(-1, -3, 6, '#fffccc');
    arc(-1, -3, 57, 3.1, 4.8, '#e4f887', 2.3);
  }
  function makeHerb(i) {
    let cols = [
      ['#1e6e38', '#62a333', '#a7d054'],
      ['#14563c', '#298047', '#79b948'],
      ['#326a22', '#8fbc2f', '#d4df65'],
      ['#125031', '#49993d', '#99cd55'],
    ][i];
    let q = new Path2D();
    q.moveTo(0, 53);
    for (let side of [-1, 1])
      for (let k = 1; k <= 15; k++) {
        let p = (side === -1 ? k : 15 - k) / 15;
        let x = side * 29 * pow(max(0, sin(p * PI)), 1.18) * (1.16 - 0.43 * p) + 4 * sin(p * 5),
          y = 53 - p * 111;
        q.lineTo(x, y);
        q.lineTo(x + (k === 15 ? 0 : side * -2.6), y + (side === -1 ? 3 : -2.7));
      }
    q.closePath();
    shade('#143c1654', 4, 0, 3);
    path(q, cols[0]);
    shade('transparent');
    clip(q, () => {
      path('M0 55 Q11 -3 -5 -59 L-48 -65 L-40 53 Z', lin(0, -45, 0, 47, cols[2], cols[1], cols[0]));
      path('M0 55 Q11 -3 -5 -59 L44 -65 L44 51 Z', lin(7, 23, 32, 4, cols[0], cols[1]));
      specks(-33, -60, 66, 110, 440, ['#e6f98133', '#102c182c'], 1.5);
      for (let k = 0; k < 7; k++) {
        let y = k * 12 - 30,
          x = 3.7 - (y - 9) ** 2 * 0.0027;
        for (let sign of [-1, 1])
          stroke(
            'M' + x + ' ' + y + ' q ' + sign * 14 + ' -5 ' + sign * (29 - abs(y - 6) * 0.2) + ' -24',
            '#e0ed8f68',
            1.2,
          );
      }
    });
    stroke('M-1 58 Q11 -3 -5 -55', cols[2], 1.9);
  }
  function makeCilantro() {
    for (let i = -1; i <= 1; i++)
      at(0, 26, i * 0.85, 0.92 - abs(i) * 0.15, () => {
        stroke('M0 2 Q1 -24 0 -36', '#9fbb36', 3);
        let q = path(
          'M0 -18 Q-27 -19 -27 -30 Q-26 -39 -12 -34 Q-27 -45 -18 -51 Q-12 -55 -8 -50 Q-10 -62 0 -63 Q11 -63 8 -49 Q17 -56 22 -49 Q27 -42 11 -34 Q24 -39 27 -31 Q28 -22 0 -18',
          lin(-14, -54, 8, -16, '#98c532', '#57a72d', '#288243'),
        );
        clip(q, () => {
          specks(-25, -62, 50, 42, 90, ['#f5f79833', '#013d212a']);
          stroke(
            'M0 -18 L-17 -29 M0 -18 L-15 -46 M0 -18 L0 -55 M0 -18 L16 -46 M0 -18 L20 -30',
            '#cfe473a3',
            1.5,
          );
        });
      });
  }
  function makeChili() {
    let d = path(
      'M-43 -16 C-34 -41 41 3 80 -38 C59 4 5 25 -31 15 Q-51 10 -43 -16',
      lin(-10, -21, -6, 19, '#fa6028', '#f13714', '#b8200f', '#871911'),
    );
    clip(d, () => {
      specks(-46, -22, 116, 39, 400, ['#fe944038', '#6f1f1029']);
      stroke('M-35 -12 C-25 -23 20 2 57 -21', '#ff9460', 4);
      stroke('M-28 -14 L-10 -12', '#ffcc9b', 2.4);
    });
    path(
      'M-41 -18 Q-60 -22 -72 -37 L-76 -33 Q-68 -21 -46 -13 Q-50 2 -37 15 L-38 5 L-28 9 L-34 -4 L-24 -8 L-31 -15 L-28 -22 Z',
      '#367c36',
    );
    stroke('M-72 -34 Q-53 -14 -39 -16 L-31 -17', '#86a636', 3);
  }
  function makeAnise() {
    for (let i = 0; i < 8; i++)
      at(0, 0, (i * tau) / 8 + rand(-0.06, 0.06), rand(0.87, 1.1), () => {
        path(
          'M0 1 C-4 -10 -12 -15 -6 -26 Q-1 -34 1 -41 Q4 -33 8 -23 Q13 -16 0 1',
          lin(-8, 0, 8, 0, '#783716', '#c87c3b', '#8f431f', '#57230f'),
        );
        path('M0 -6 Q-8 -18 1 -33 Q9 -19 0 -6', '#60280e');
        oval(0.5, -18, 3.6, 6.8, '#9e562b', 0.13);
        oval(-1, -20, 1, 3, '#edb079', 0.3);
        stroke('M-5 -12 Q-11 -21 -1 -34', '#e7a261', 1.3);
      });
    dot(0, 0, 4, '#683115');
  }
  function makeRing() {
    let q = new Path2D();
    q.ellipse(0, 1, 23, 20, 0.14, 0, tau);
    q.ellipse(0, -1, 15, 13, 0, 0, tau, true);
    path(q, lin(-12, -18, 7, 19, '#ff6128', '#e12611', '#aa190e'));
    oval(0, -1, 16, 13, null, 0, '#ff9460', 3);
    arc(-1, 1, 20, 3.45, 4.74, '#ffb773', 2);
    for (let i = 0; i < 5; i++) {
      let a = rand(0, tau);
      oval(cos(a) * 13, sin(a) * 10, 3.3, 1.8, '#ffecab', a);
    }
  }
  function makeBeef() {
    const d =
      'M-99 1 C-110 -14 -88 -41 -64 -44 C-46 -46 -43 -55 -16 -53 C12 -51 24 -56 45 -47 Q72 -43 91 -25 Q110 -6 99 10 C89 25 71 20 49 32 C34 42 3 45 -16 40 Q-43 37 -54 43 Q-72 46 -80 34 Z';
    shade('#61210077', 7, 2, 7);
    path(d, '#782b1a');
    shade('transparent');
    at(0, -5, 0, 1, () => {
      let q = path(d, lin(-42, -42, 25, 50, '#f59a69', '#cb573a', '#964029'), '#762f20', 3.2);
      clip(q, () => {
        stroke('M-112 3 Q-80 -55 -52 -38 Q-19 -53 10 -42 Q59 -53 106 -4', '#f5b486', 12);
        stroke('M-113 2 C-58 34 -69 10 -14 33 Q14 46 89 16', '#8d3524', 9);
        stroke('M-106 3 C-60 40 -53 9 -15 32 Q15 46 89 13', '#fbb681', 4);
        path(
          'M-90 -10 Q-45 -50 11 -36 Q72 -42 94 -10 Q42 33 -4 28 Q-28 12 -67 19 Z',
          lin(10, -36, 0, 27, '#c8553d', pick(['#ff9578', '#ef8263', '#ed7558']), '#c95237'),
        );
        for (let j = 0; j < 70; j++) {
          let x = rand(-95, 93),
            y = rand(-39, 22);
          stroke(
            'M' + x + ' ' + y + 'q 7 -5 20 -3',
            pick(['#fff2c147', '#b339293b', '#87201529']),
            rand(0.6, 2),
          );
        }
        stroke(
          'M-74 -41 Q-62 -19 -35 -9 T-6 33 M-36 -9 Q-10 -9 20 -21 T60 -46 M17 -19 Q44 -19 70 21',
          '#ffd0a2',
          3,
        );
        stroke(
          'M-35 -45 Q-32 -20 6 -16 M33 -38 Q59 -24 82 -31 M-39 16 Q-27 1 -22 2 M51 -12 Q32 -7 20 28',
          '#ffbaa1',
          2,
        );
        specks(-100, -54, 199, 102, 720, ['#7f200e25', '#ffe0bb39', '#ffee9c40', '#500f0e1e'], 2.3);
      });
    });
  }
  function makeBowl() {
    dot(0, 0, 349, lin(-196, -300, 160, 297, '#fffff4', '#edebdc', '#cfb796', '#95764d'));
    dot(0, -3, 345, lin(-90, -304, 79, 328, '#fefdf3', '#fffcf0', '#e8dcc4'));
    dot(0, -3, 340, null, '#14534d', 4.4);
    dot(0, -3, 332, null, '#337973', 1.7);
    for (let i = 0; i < 60; i++)
      at(0, -3, (i * tau) / 60, 1, () => {
        path('M0 -329 Q16 -324 0 -309 Q-16 -324 0 -329', i % 2 ? '#237669' : '#154f51');
        stroke('M0 -327 L0 -315', '#fbf6d9', 1.9);
        path('M5 -309 Q8 -319 19 -321 Q18 -309 5 -309', '#388c78');
        dot(15, -327, 2.1, '#19565f');
      });
    dot(0, -3, 305, null, '#235e57', 3);
    dot(0, -3, 300, lin(-156, -239, 130, 240, '#bba687', '#eee0c6', '#fff8ec'), '#478878', 1.5);
    dot(0, -2, 286, '#d1b997');
    let ring = new Path2D();
    ring.arc(0, -3, 346, 0, tau);
    ring.arc(0, 0, 285, 0, tau, true);
    clip(ring, () => specks(-346, -349, 692, 692, 8100, ['#64360c23', '#55936a1a', '#e3b77832'], 1.1));
    arc(0, -3, 343, 3.22, 4.89, '#fff', 2.6);
  }
  function makeBroth() {
    let q = dot(
      0,
      0,
      287,
      rad(-47, -19, 325, '#fff1bb', '#ffc25f', '#dc792b', '#8b3f16'),
      '#bb5e1d',
      2,
    );
    clip(q, () => {
      for (let i = 0; i < 410; i++) {
        let a = rand(0, tau),
          r = rand(155, 291),
          x = r * cos(a),
          y = r * sin(a),
          b = rand(0.7, 7);
        dot(x, y, b, '#fa951b91', '#ffda71a1', 0.95);
        if (b > 2.8) arc(x, y, b - 0.6, 3.48, 4.6, '#fff6c490', 1);
      }
      specks(-280, -280, 560, 560, 3000, ['#fff7d45e', '#9f250e3c', '#ff8c1080', '#fffeac72'], 1.65);
      for (let i = 0; i < 24; i++) {
        let a = rand(0, tau);
        arc(0, 0, rand(269, 286), a, a + rand(0.01, 0.22), '#ffe78b91', rand(0.7, 3.8));
      }
    });
  }
  let noodles = [];
  function noodlePaths() {
    for (let j = 0; j < 40; j++) {
      let a = rand(0, tau),
        t = rand(0, tau),
        r = rand(146, 246),
        p = new Path2D(),
        n = rand(2, 4.5);
      for (let i = 0; i < 168; i++) {
        let u = i * 0.042,
          x = cos(a + u) * (r + 13 * sin(u * 8 + t)),
          y = sin(a + u) * (r - 30) - sin(u * n + t) * 40;
        let f = min(1, 260 / Math.hypot(x, y));
        x *= f;
        y *= f;
        if (!i) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      noodles.push([p, rand(7, 12.5), pick(['#fff0bf', '#fff5d8', '#fff5cc', '#ffe4a8', '#fff7dd'])]);
    }
  }
  function makeNoodles(part) {
    for (let [p, w, f] of noodles.slice(part * 8, part * 8 + 8)) {
      stroke(p, '#a750197d', w + 3);
      stroke(p, '#e1a953', w + 1);
      stroke(p, f, w - 1);
      at(-1, -1, 0, 1, () => stroke(p, '#fffef17a', w * 0.35));
    }
  }
  function makeScallions() {
    for (let j = 0; j < 110; j++) {
      let a = rand(0, tau),
        r = rand(15, 250),
        x = r * cos(a),
        y = r * sin(a),
        f = pick(['#28802e', '#46942b', '#83b734', '#267246', '#9abd35']);
      at(x, y, a + r, rand(0.53, 1.2), () => {
        if (j % 4 === 0) {
          oval(0, 0, 8, 6, null, 0.2, '#357829', 5);
          oval(0, -1, 7, 5, null, 0.2, '#b8d94f', 2.6);
        } else {
          box(-6, -3, 12, 8, 1, f);
          line(-4, -2, 5, -2, '#c6da5a', 1.7);
        }
      });
    }
    for (let k = 0; k < 94; k++) {
      let a = rand(0, tau),
        r = rand(5, 270);
      dot(r * cos(a), r * sin(a), rand(0.55, 2.5), pick(['#692e1b', '#50251c', '#e6770c']));
    }
  }
  function makeCloth() {
    box(-350, -550, 700, 1100, 16, '#c9502c');
    clip(box(-350, -550, 700, 1100, 16), () => {
      for (let i = -11; i < 12; i++) {
        let x = i * 54;
        for (let j = 0; j < 2; j++)
          at(0, 0, (j * PI) / 2, 1, () => {
            box(x, -600, 24, 1200, 0, '#fff3d832');
            line(x + 32, -600, x + 32, 600, '#ffeccc91', 2);
            line(x + 40, -600, x + 40, 600, '#ffeccc6a', 1.5);
          });
      }
      for (let i = -545; i < 550; i += 3) line(-350, i, 350, i, '#7e20072c', 0.75);
      for (let i = -349; i < 350; i += 3) line(i, -550, i, 550, '#fff2d923', 0.75);
      for (let i = 0; i < 2; i++) {
        box(-342 + i * 6, -541 + i * 6, 684 - i * 12, 1082 - i * 12, 11, null, '#8c310f6e', 2.2);
      }
      c.setLineDash([8, 5]);
      box(-340, -538, 680, 1076, 12, null, '#ffd4ad', 1.25);
      c.setLineDash([]);
      box(
        -351,
        -550,
        702,
        1100,
        0,
        lin(-340, 10, 350, 10, '#ffe78e22', '#9c260821', '#ffd18722', '#8c230c44'),
      );
    });
  }
  function makeStick() {
    path(
      'M-11 -355 Q0 -359 11 -355 L4 355 Q0 359 -4 355Z',
      lin(-10, 0, 11, 0, '#57270f', '#bc6731', '#984421', '#6e3013', '#391a0a'),
    );
    line(-7, -350, -2, 343, '#ffb55c9a', 1.8);
    box(-11, -354, 22, 136, 1, lin(-11, 0, 11, 0, '#4e1d0a', '#a03519', '#85210f', '#451403'));
    for (let y of [-350, -345, -243, -230, -223]) line(-10, y, 10, y, '#f5bf64', 3);
    for (let i = 0; i < 7; i++) at(0, -258 - i * 12, PI / 4, 1, () => box(-3, -3, 6, 6, 0, '#ffbd62'));
  }
  const art = {};
  let trimmings = [];
  // Small reusable layers keep the rice grains, noodles and grill marks off the frame loop.
  function ceramic() {
    dot(0, 0, 292, rad(-35, -50, 341, '#fffdf0', '#f8f0d8', '#dfc59f', '#c69867'));
    arc(0, 0, 284, 0.16, 2.53, '#fffde9be', 5);
    arc(0, 0, 289, 3.45, 5.17, '#ad764f70', 3);
    specks(-200, -200, 400, 400, 800, ['#ca964a1d', '#86604719'], 1.4);
  }
  function grilled(shape, size, marks) {
    shade('#62220470', 9, 3, 9);
    path(shape, '#632007', '#632007', 6);
    shade('transparent');
    const q = path(shape, rad(-size * .35, -size * .34, size * 1.4,
      '#ffd075', '#e88a36', '#b54b19', '#662109'), '#903011', 3);
    clip(q, () => {
      const w = size;
      for (let i = 0; i < 130; i++) {
        oval(rand(-w,w),rand(-w,w),rand(1,w*.16),rand(2,w*.08),
          pick(['#6c180829','#9224113d','#ffdb8438','#ffaa2540']),rand(-1,1));
      }
      // Dark lacquer at the edges and streaks of caramelized fat.
      stroke(q, '#4c150945', size * .25);
      stroke(q, '#57120065', size * .11);
      for (let i = -marks; i <= marks; i++) {
        const x = i * w / marks;
        at(x, 0, .32, w / 100, () => {
          stroke('M-32 -155 Q-11 -66 0 2 T35 155', '#71300a4a', 13);
          stroke('M-31 -155 Q-11 -66 0 2 T35 155', '#611f0b99', 7);
          for (let j = 0; j < 18; j++) {
            const y = rand(-110,110);
            oval(y*.2+rand(-4,4), y, rand(1,4), rand(2,13), pick(['#3910069c','#501406cc','#722107bb']), -.21);
          }
        });
      }
      specks(-w,-w,2*w,2*w,500,['#ffdc7c85','#5b1307aa','#48100188','#ffedd963'], w*.029);
      at(-2,-3,0,1,()=>stroke(q,'#ffdb8650',6));
      for (let i=0;i<55;i++) {
        const x=rand(-w,w), y=rand(-w,w);
        oval(x,y,rand(1.5,4),rand(.7,2.3), pick(['#ffecae','#ffe0a0','#ffcc69','#fffae6a8']), rand(-1,1));
      }
    });
  }
  function patty() {
    const q = new Path2D();
    for(let i=0;i<84;i++) {
      const a=i*tau/84;
      const r=49 + 2.4*sin(a*7)+1.5*cos(a*5)+rand(-2,2);
      q.lineTo(r*cos(a),.92*r*sin(a));
    }
    q.closePath();
    grilled(q,52,3);
  }
  function belly() {
    const d='M-65 4 Q-72 -31 -43 -26 C-15 -21 -5 -39 28 -27 Q68 -26 62 9 Q67 33 36 26 C8 34 -11 17 -36 26 Q-62 27 -65 4Z';
    grilled(d,67,4);
    stroke('M-59 -8 C-36 9 -5 -17 12 -11 S51 -8 57 4','#ffe1a5a8',8);
    stroke('M-56 -9 C-36 6 -5 -19 12 -13 S51 -10 57 2','#ffedc3c2',2);
    stroke('M-51 15 C-23 4 23 24 43 13','#ffa959a6',4);
  }
  function porkChop() {
    const q = 'M-157 -21 C-141 -92 -65 -124 -5 -103 C57 -110 78 -82 128 -67 Q178 -40 139 20 C107 46 125 95 66 111 C16 123 11 92 -56 94 Q-140 89 -157 29Z';
    grilled(q,159,5);
    stroke('M-140 16 Q-124 79 -53 78 C16 70 42 127 83 84 Q111 53 108 36','#83321696',17);
    stroke('M-142 12 Q-124 75 -53 76 C16 68 42 124 83 82 Q111 53 108 36','#ffba65',10);
    stroke('M-138 12 Q-124 72 -53 73 C16 65 42 121 83 79 Q109 53 108 36','#ffe9b5',3.4);
    stroke('M-135 -37 C-113 -78 -42 -99 -12 -83 Q54 -55 95 -67','#ffce7ca3',4);
    stroke('M-122 -35 Q-78 -62 -37 -41 T32 -35 M-73 -49 Q-38 -5 21 17 T79 74','#ffa25f94',3);
    for (let i=0; i<24; i++) {
      const a=rand(0,tau), r=rand(35,82);
      oval(1.45*r*cos(a),r*sin(a),5,2.1,'#fff3b8',rand(-2,2),'#ab5027',.7);
    }
  }
  function freshRoll() {
    // Coils of thin, white bún folded into bundles.
    shade('#67320754',9,3,5);
    oval(0,1,100,65,'#e3d1a9');
    shade('transparent');
    for(let i=0;i<32;i++) {
      const d=new Path2D();
      const phase=rand(0,tau), x=rand(-12,12), y=rand(-22,22);
      const rx=rand(59,96), ry=rand(22,47);
      for(let j=0;j<=110;j++) {
        const a=j*tau/110;
        d.lineTo(x+rx*cos(a)+4*sin(5*a+phase), y+ry*sin(a)+8*cos(3*a+phase)+3*sin(6*a));
      }
      stroke(d,'#90663899',8);
      stroke(d,pick(['#fffae9','#f7eedc','#fffdef','#fffdf9']),6.1);
      at(0,-1.2,0,1,()=>stroke(d,'#ffffffc9',2.2));
    }
  }
  function pickleFlower() {
    for (let i=0;i<5;i++) {
      const a=i*tau/5;
      oval(13*cos(a),13*sin(a),13,11,'#fb8334',a,'#da5514',1.2);
    }
    dot(0,0,16,'#ff8431');
    for(let i=0;i<5;i++) {
      const a=i*tau/5;
      oval(15*cos(a),15*sin(a),7,5,'#ffc369',a);
    }
    dot(0,0,6,'#ffb02e');
  }
  function fishSauce() {
    shade('#47200975',14,6,12);
    dot(0,0,165,'#f0dfbd');
    shade('transparent');
    dot(0,-3,162,lin(-39,-157,23,160,'#fffef8','#f4ead0','#fffef8'),'#ead8ac',2);
    dot(0,-3,155,null,'#2f7d70',3.5);
    dot(0,-3,149,null,'#438c81',1.5);
    dot(0,-2,142,rad(-20,-35,170,'#fdb93f','#df7b1b','#af4811','#843011'),'#8b3312',2);
    for(let j=0;j<135;j++) {
      const a=rand(0,tau), r=rand(15,136);
      dot(r*cos(a),r*sin(a)-2,rand(1,3.5),pick(['#ffca51','#ffdf8a','#fffaac8f','#f2501d']),'#f3822688',.7);
    }
    for(let j=0;j<10;j++) {
      const a=rand(0,tau);
      arc(0,-2,rand(135,141),a,a+rand(.05,.47),'#ffe48eb3',2.2);
    }
    for (let i=0;i<8;i++) {
      at(0,0,i*tau/8,1,()=>at(rand(-18,18),-108,rand(-1.2,1.2),1,()=>{
        box(-24,-16,50,32,7,'#ffe999cf','#f1ad46',2);
        line(-19,-11,13,-11,'#fffad8',2.5);
      }));
    }
  }
  function rice() {
    shade('#7c472355',12,3,9);
    dot(0,0,141,rad(-42,-50,194,'#fffdf2','#fffcdf','#e2c69a','#ab7b42'));
    shade('transparent');
    for(let j=0;j<1800;j++) {
      const a=rand(0,tau), r=140*Math.sqrt(rand()), x=r*cos(a),y=r*sin(a);
      const dark=r>122 && x+y>0;
      const turn=rand(0,PI), w=rand(3.4,7.7);
      oval(x,y+1,w,3.7,'#a3683143',turn);
      oval(x,y,w,3.3,dark ? pick(['#ddc399','#f3e4c1','#efcf9e']) :
        pick(['#fffbec','#fffdf2','#f5e6c3','#fff6dc','#fffbf2']),turn,'#bc945733',.8);
      oval(x-.4,y-.9,w*.72,1.3,'#ffffff8c',turn);
    }
  }
  function scallionOil() {
    for(let j=0;j<90;j++) {
      const a=rand(0,tau),r=rand(4,76);
      at(r*cos(a),r*sin(a)*.75,a+rand(-1,1),rand(.6,1.25),()=>{
        dot(0,1,10,'#ebb21f45');
        box(-8,-5,16,10,2,pick(['#347919','#549713','#87ba1a','#3c7a32']),'#226530',1);
        line(-6,-3,4,-3,'#dcf26c',1.7);
        oval(7,0,2.3,4,'#d2e860',0,'#48841b',1);
      });
    }
  }
  function eggLoaf() {
    const d='M-74 -30 Q-6 -54 70 -29 L62 41 Q-8 23 -67 42Z';
    shade('#5a2a0b66',8,4,7);
    path(d,'#c7671e','#aa480b',4);
    shade('transparent');
    clip(path(d,lin(0,-28,0,37,'#ffc346','#f7c386','#ca7940')),()=>{
      for(let i=0;i<170;i++) {
        oval(rand(-75,75),rand(-33,41),rand(1,7),rand(1,3),
          pick(['#7f371b','#e7a058','#f3dfb3','#693522','#fcc677','#ad5522']),rand(0,PI));
      }
    });
    path('M-75 -31 Q-8 -60 72 -30 L70 -8 Q-5 -30 -72 -9Z',lin(0,-43,0,-12,'#ffdf61','#ffae12','#ec7106'),'#d87413',2);
    stroke('M-69 -31 Q-10 -52 65 -29','#fff397',3.4);
  }
  function sliced(tomato) {
    shade('#623a0c59',6,2,5);
    dot(0,0,57,tomato?'#bf3112':'#257133');
    shade('transparent');
    dot(0,-3,54,tomato?'#ff6a36':'#96c945');
    dot(0,-3,49,tomato?'#f44b20':'#e0f2a2');
    for(let i=0;i<3;i++) {
      at(0,-3,tau*i/3,1,()=>{
        oval(0,-24,27,17,tomato?'#c62c10':'#b9dd72');
        path('M-13 -2Q-12 -36 0 -34 Q12 -31 13 -2Z',tomato?'#ff9754':'#edf7bb');
        for (let j=-2;j<=2;j++) {
          oval(9*j,-32+2*j*j,2.8,5,tomato?'#ffe488':'#fffbd3',j*.31);
        }
      });
    }
    dot(0,-3,13,tomato?'#ffb150':'#edf7bb');
    arc(0,-3,51,3.4,5.1,'#fffbd0ac',3.5);
  }
  function pickles() {
    for(let j=0;j<39;j++) {
      at(rand(-42,42),rand(-30,30),rand(-.95,.95),rand(.6,1.1),()=>{
        const d='M-39 6 Q-19 -10 4 -2 T42 -4';
        stroke(d,'#9d491859',10);
        stroke(d,j%2?'#ff8425':'#fff4c1',8);
        stroke(d,j%2?'#ffba53':'#fffdea',2);
      });
    }
  }

  // Positions are relative to the centre of the serving plate.
  function bunCha() {
    return [
      ['leaf0', -15,-206,-.37,1.47],
      ['leaf1', 50,-210,.2,1.34],
      ['leaf2', 128,-182,.82,1.36],
      ['leaf0', 173,-123,1.44,1.52],
      ['roll',-103,-158,-.41,.99],
      ['roll',-158,-74,-.29,1.1],
      ['roll',-170,24,.06,1.06],
      ['roll',-133,115,.38,.99],
      ['leaf1',-98,170,-2.3,1.46],
      ['leaf2',-30,184,3.03,1.53],
      ['leaf0',29,187,2.53,1.59],
      ['leaf3',107,168,1.96,1.41],
      ['leaf2',166,133,1.49,1.26],
      ['leaf0',-137,175,-1.61,1.18],
      ['cil',-56,119,2,1.4],
      ['cil',24,143,-1.5,1.37],
      ['sauce',85,-13,0,1.07],
      ['flower',22,-107,.4,.84],
      ['flower',171,38,-.2,.94],
      ['flower',54,94,.45,.85],
      ['belly',102,-89,.14,.97],
      ['belly',39,-35,-.71,1.02],
      ['patty',132,-18,.26,.98],
      ['patty',86,45,-.66,.91],
      ['patty',20,12,1.2,.89],
      ['ring',164,-79,.52,.77],
      ['ring',-12,46,1.2,.69],
      ['ring',100,94,-.26,.6],
      ['cil',70,-18,.77,.92],
      ['cil',99,-9,1.85,.76],
    ];
  }
  function comTam() {
    return [
      ['leaf1',-183,82,-2.34,1.39],
      ['leaf2',-141,151,-2.38,1.57],
      ['leaf0',-65,172,2.9,1.35],
      ['leaf1',160,-140,.85,1.37],
      ['leaf2',196,-72,1.58,1.31],
      ['rice',-94,-82,0,1.08],
      ['cucumber',27,-209,.2,1.1],
      ['cucumber',87,-191,.19,1.1],
      ['cucumber',144,-155,-.29,1.1],
      ['tomato',189,-106,-.47,1.1],
      ['tomato',213,-40,.19,1.03],
      ['pickles',180,43,1.15,1.05],
      ['loaf',-163,87,.73,1.04],
      ['loaf',-112,151,.43,1.03],
      ['chopPork',69,74,-.69,1.13],
      ['oil',-96,-86,-.34,.94],
      ['cil',-9,6,.47,1.09],
      ['cil',28,10,1.65,.97],
      ['ring',-90,-98,.8,.69],
      ['ring',-65,-70,1.1,.65],
    ];
  }

  const plated = new Map();
  let selected;
  function selectDish(dish) {
    if (selected?.slug === dish.slug) return;
    selected = dish;
    poster = null;
    if (!plated.has(dish.slug)) {
      const bun = dish.slug === 'bun-cha';
      const layers = bun ? [
        ['roll',256,180,freshRoll], ['sauce',382,382,fishSauce],
        ['patty',150,150,patty], ['belly',172,105,belly],
        ['flower',58,58,pickleFlower],
      ] : [
        ['rice',344,344,rice], ['oil',206,166,scallionOil], ['loaf',202,146,eggLoaf],
        ['cucumber',144,144,()=>sliced(false)], ['tomato',144,144,()=>sliced(true)],
        ['pickles',218,180,pickles], ['chopPork',374,300,porkChop],
      ];
      seed = bun ? 132 : 522;
      art.plate ??= layer(592,592,ceramic);
      for (const [key,w,h,paint] of layers) art[key] = layer(w,h,paint);
      const items = bun ? bunCha() : comTam();
      plated.set(dish.slug, items.map(([name,x,y,a,s],i)=>({
        name,x,y,a,s,delay:i * 1.56 / items.length,dir:rand(-1,1),z:rand(.76,1.2),
      })));
    }
    trimmings = plated.get(dish.slug);
  }

  function bake() {
    seed = 71;
    for (let [name, w, h, fn] of [
      ['bowl', 712, 712, makeBowl],
      ['soup', 590, 590, makeBroth],
      ['lime', 150, 150, makeLime],
      ['chil', 184, 108, makeChili],
      ['cil', 122, 92, makeCilantro],
      ['ring', 54, 54, makeRing],
      ['anise', 95, 95, makeAnise],
      [
        'onion',
        208,
        162,
        () => {
          oval(0, 0, 98, 72, null, 0, '#9962548c', 12);
          oval(0, -2, 98, 72, null, 0, '#fffbe1ed', 10);
          oval(0, -3, 96, 70, null, 0, '#eab493d4', 1.6);
        },
      ],
      ['chop', 26, 720, makeStick],
      ['greens', 554, 554, makeScallions],
    ])
      art[name] = layer(w, h, fn);
    art.cloth = layer(704, 1104, makeCloth, 1.25);
    for (let j = 0; j < 4; j++) {
      art['leaf' + j] = layer(86, 132, () => makeHerb(j));
      art['beef' + j] = layer(247, 151, makeBeef);
    }
    noodlePaths();
    for (let i = 0; i < 5; i++) art['noodle' + i] = layer(552, 552, () => makeNoodles(i));
    trimmings = [
      ['onion', -81, -94, 0.33, 1.2],
      ['onion', 110, -106, 1.8, 1.05],
      ['onion', 51, 101, 0.65, 1.4],
      ['beef3', -148, 27, 1.16, 1.03],
      ['beef1', -116, -60, 0.75, 1.12],
      ['beef2', -46, -132, 0.35, 1.1],
      ['beef1', 57, -96, 0.84, 0.94],
      ['beef2', 121, 60, -0.95, 1.1],
      ['beef0', 5, 134, -0.26, 1.13],
      ['onion', -78, 50, 0.8, 0.91],
      ['onion', 114, 33, -0.9, 0.74],
      ['leaf1', -165, 137, -2.15, 1.07],
      ['leaf2', -122, 174, -2.76, 1.04],
      ['leaf0', -68, 158, 2.51, 0.92],
      ['leaf0', 146, -153, 0.25, 1.16],
      ['leaf3', 187, -116, 1.13, 1.08],
      ['leaf2', 162, -68, 2.2, 0.85],
      ['greens', 0, 0, 0, 1],
      ['cil', -9, -11, -0.3, 1.3],
      ['cil', 43, -5, 1.1, 1.25],
      ['cil', -15, 41, -2.1, 1.03],
      ['cil', -155, 87, -1.1, 0.86],
      ['ring', 79, 78, -0.45, 1.04],
      ['ring', -95, -62, 0.2, 0.84],
      ['ring', -55, -87, 1.1, 0.68],
      ['ring', 71, -175, 1.2, 0.94],
      ['ring', 170, 122, -0.9, 0.78],
      ['lime', -167, -122, 0.3, 0.97],
    ].map(([name, x, y, a, s], i) => ({
      name,
      x,
      y,
      a,
      s,
      delay: i * 0.049 + (i > 10 ? 0.21 : 0),
      dir: rand(-1, 1),
      z: rand(0.76, 1.2),
    }));
  }

  function label(
    str,
    x,
    y,
    size,
    col,
    weight = 650,
    it = false,
    align = 'left',
    spacing = -0.035,
    sans = false,
  ) {
    c.save();
    c.font =
      (it ? 'italic ' : '') +
      weight +
      ' ' +
      size +
      'px ' +
      (sans ? '"Segoe UI",sans-serif' : 'BNFraunces, "Palatino Linotype",serif');
    c.letterSpacing = size * spacing + 'px';
    c.textAlign = align;
    c.fillStyle = col;
    c.fillText(str, x, y);
    let w = c.measureText(str).width;
    c.restore();
    return w;
  }
  function ui(str, x, y, size, col, weight = 600, align = 'left', sp = 0) {
    return label(str, x, y, size, col, weight, false, align, sp, true);
  }
  function chef(x, y, w, col, bg) {
    at(x, y, 0, w / 64, () => {
      if (bg) box(-32, -32, 64, 64, 16, bg);
      at(-32, -32, 0, 1, () => {
        stroke(
          'M20 38c-4.4-1.2-7-4.6-7-8.6C13 24.6 16.9 21 21.6 21c.9 0 1.7.1 2.5.4C25.9 17.6 28.7 15 32 15s6.1 2.6 7.9 6.4c.8-.3 1.6-.4 2.5-.4 4.7 0 8.6 3.6 8.6 8.4 0 4-2.6 7.4-7 8.6V44H20z M20 49h24',
          col,
          3.4,
        );
      });
    });
  }
  function star(x, y, s, col, a = 0) {
    at(x, y, a, s, () =>
      path(
        'M0 -1 C.07 -.25 .22 -.09 .83 0 C.22 .09 .07 .25 0 1 C-.07 .25 -.22 .09 -.83 0 C-.22 -.09 -.07 -.25 0 -1',
        col,
      ),
    );
  }
  function heart(x, y, s, col, a = 0, ol = null) {
    at(x, y, a, s, () =>
      path(
        'M0 21 C-6 16 -23 5 -23 -8 C-23 -21 -7 -25 0 -14 C7 -25 23 -21 23 -8 C23 4 6 16 0 21Z',
        col,
        ol,
        3,
      ),
    );
  }
  function stamp(x, y, s, a, cc = terra) {
    at(x, y, 0, s, () => {
      shade('#5420092b', 11, 2, 5);
      dot(0, 0, 84, cc);
      shade('transparent');
      dot(0, 0, 79, null, '#fff9da', 1.5);
      dot(0, 0, 49, null, '#fff9daae', 1.2);
      let letters = [...'NẤU THỬ • CHIA SẺ • LƯU LẠI • '];
      for (let i = 0; i < letters.length; i++)
        at(0, 0, a + (tau * i) / letters.length, 1, () =>
          ui(letters[i], 0, -57, 14.7, paper, 700, 'center'),
        );
      chef(0, 0, 96, paper);
    });
  }

  function vapor(t, scale = 1) {
    for (let j = 0; j < 4; j++) {
      let u = mod(t / 3 + j * 0.25, 1);
      alpha(0.57 * sin(PI * u) * scale, () =>
        draw(
          steam,
          -88 + j * 49 + sin((t * tau) / 3 + j) * 55,
          -67 - 271 * u,
          -0.3 + sin((t * tau) / 6 + j) * 0.25,
          0.69 + 0.66 * u,
          1.14,
        ),
      );
    }
  }
  function splash(x, y, q, k) {
    if (q <= 0 || q >= 1) return;
    alpha(sin(q * PI) * 0.82, () =>
      at(x, y, 0, k, () => {
        arc(0, 0, 4 + q * 54, 0, 5, '#fff5d4', 2.5 * (1 - q) + 0.6);
        for (let i = 0; i < 5; i++)
          at(0, 0, i * 1.25, 1, () => {
            oval(0, -28 - q * 49, 3.4 * (1 - q), 6 - 5 * q, '#f8ac3f');
            dot(0, -34 - q * 63, 2.4 * (1 - q), '#fff6c9');
          });
      }),
    );
  }
  function bowl(t, x, y, scale, rot, phase = null) {
    let time = phase === null ? 0 : phase;
    let reset = E(8.03, 8.99, time),
      settled = E(9.55, 11.83, time);
    at(x, y, 0, scale, () => {
      draw(saucer);
      at(0, 0, rot, 1, () => {
        draw(art.bowl);
        const pho = selected.slug === 'pho-bo';
        if (!pho) {
          draw(art.plate);
        } else {
          draw(art.soup, 0, 0, (t * tau) / 9);
          if (time < 8.18 || time >= 10.1) {
            draw(art.pasta, 0, 0, 0.025 * sin((t * tau) / 6));
          } else
            for (let j = 0; j < 5; j++) {
              let p = E(8.38 - j * 0.046, 8.96 - j * 0.046, time),
                q = E(8.9 + j * 0.098, 9.66 + j * 0.098, time);
              let r = 1 - p + q;
              if (r > 0)
                alpha(1 - p + min(1, 2 * q), () => {
                  draw(
                    art['noodle' + j],
                    0,
                    0,
                    tau * (p - q) * 0.29 + 0.025 * sin((t * tau) / 6),
                    0.43 + 0.57 * r,
                  );
                });
            }
        }
        for (let [i, o] of trimmings.entries()) {
          let { name, x, y, a, s, dir, z, delay } = o;
          let eject = move(7.91 + (0.15 - delay * 0.09), 8.86 - delay * 0.08, time),
            u = clamp((time - 9.46 - delay) / 0.78);

          let k = 1 + 0.012 * cos((t * tau) / 3 + i);
          let ty = y * k,
            tx = x * k,
            angle = a + dir * 0.025 * sin((t * tau) / 6 + i);
          if (eject > 0 && u < 1) {
            let b = dir * 2 + PI * 0.5;
            if (time < 9.42) {
              tx += cos(b) * eject * 385;
              ty -= sin(b) * eject * 215 + 105 * eject;
              angle += eject * dir * 2.3;
              k *= 1 + 0.46 * eject;
            } else {
              let w = 1 - u * u;
              tx += dir * w * 148 + 58 * sin(u * PI) * dir;
              ty -= w * (138 + z * 47) + sin(u * PI) * 38;
              angle += w * dir * 2.55;
              k *= 0.78 + 0.46 * sin(u * PI) + 0.22 * u;
            }
          }
          let bounce = sin(PI * clamp((time - 10.24 - delay) / 0.26));
          if (u === 1) {
            ty -= bounce * 11;
            k += bounce * 0.06;
          }
          let al = 1 - E(0.13, 0.45, eject) + E(0.2, 0.78, u);
          if (al > 0) {
            // Fade ingredients close to the top of the bowl to keep navigation clear.
            const visibility = Math.min(1, Math.max(0, (ty + 334) / 105));
            alpha(al * visibility, () => {
              if (u > 0 && u < 1 && name != 'greens') {
                alpha(0.26 * u, () =>
                  oval(x, y + 8, (name.includes('beef') ? 96 : 38) * s, 26 * s, '#733515', a),
                );
              }
              draw(art[name], tx, ty, angle, k * s);
            });
            if (pho && (i === 4 || i === 8 || i === 20 || i === 27) && u === 1)
              splash(x, y, clamp((time - 10.24 - delay) / 0.6), 1.4);
          }
        }
        if (!pho) return;
        for (let i = 0; i < 17; i++) {
          let a = 2.4 * i + 0.05 * sin((t * PI) / 3 + i),
            r = 270 + 8 * sin(i * 5);
          let u = mod(t / 1.5 + 0.171 * i, 1),
            v = sin(PI * u);
          alpha(v * 0.76, () =>
            dot(r * cos(a), r * sin(a), 1 + (2 + (i % 4)) * u, '#fff5bc4d', '#fff7ce', 1.8),
          );
        }
        for (let i = 0; i < 5; i++) {
          let a = i * 1.25 + 0.11 * sin((t * tau) / 6);
          arc(
            0,
            0,
            275 + 3 * sin((t * tau) / 3 + i),
            a,
            a + 0.11 + 0.059 * sin((t * tau) / 3 + i),
            '#ffeba190',
            3,
          );
        }
      });
      vapor(t, 0.96 - 0.78 * (reset - settled));
    });
  }
  function tableExtras(t, x, y, s, v, a) {
    if (v <= 0) return;
    alpha(min(v * 1.45, 1), () =>
      at(x, y, a, s, () => {
        at(741 - 353 * v + (mobile ? 212 : 0), mobile ? -155 : 225, -0.47, 1, () => {
          draw(art.cloth);
        });
        for (let i = 0; i < 2; i++) {
          let ang = 0.32 - i * 0.056 + 0.024 * sin((t * tau) / 9) - 0.28 * (1 - v);
          at(343 + 41 * i + 270 * (1 - v), (mobile ? 32 : 105) + 35 * i, ang, 1, () => {
            draw(art.chop);
            shade('transparent');
          });
        }
      }),
    );
  }
  let seeds = [
    [317, 381, 4.6],
    [285, 339, 3],
    [236, 367, 4],
    [277, 370, 2.8],
    [-335, -338, 5],
    [-290, -374, 4],
    [-321, -365, 3],
    [-354, 266, 4.4],
    [-377, 293, 3],
    [-343, 295, 2],
  ];
  function scatter(t, x, y, s, v, flip, stage) {
    if (v <= 0) return;
    let flipx = flip ? -1 : 1,
      f = (t * tau) / 9;
    let set = [
      ['chil', -282, 327, -0.92, 1.33],
      ['leaf0', -314, -270, -1.24, 1.25],
      ['leaf2', -271, -320, -0.38, 0.95],
      ['anise', -353, -166, 0.55, 0.92],
      ['anise', -171, 386, 0.77, 0.8],
      ['leaf3', 182, 368, 1.4, 1.2],
      ['leaf2', 227, 330, 0.78, 0.74],
      ['ring', -396, 164, 0.5, 0.96],
      ['ring', -385, 121, 0.1, 0.66],
      ['anise', 117, -392, -1.4, 0.76],
    ];
    if (mobile && !flip) set[9] = ['anise', -33, -390, -1.4, 0.81];
    if (selected.slug !== 'pho-bo') {
      set[3] = ['ring', -359, -162, .4, .77];
      set[4] = ['cil', -174, 377, -.3, .84];
      set[9][0] = 'leaf1';
    }
    if (flip || stage === 2) set[1] = ['lime', -292, -279, -1.24, 1.22];
    alpha(v, () =>
      at(x, y, 0, s, () => {
        for (let [i, [name, xx, yy, ang, b]] of set.entries()) {
          let z = f + i * 3.72,
            d = 1 + sin(z) * 0.035 + (1 - v) * 0.6;
          at(
            flipx * (xx * d + 6 * sin(z)),
            yy * d + 7 * cos(z),
            ang * flipx + 0.17 * cos(z) + (1 - v) * 1.9,
            1,
            () => {
              draw(art[name], 0, 0, 0, b * (0.93 + 0.07 * v));
              shade('transparent');
            },
          );
        }
        for (let [xx, yy, r] of seeds) {
          let u = xx * flipx * (1 + 0.8 * (1 - v)),
            w = yy + (1 - v) * 260;
          dot(u, w, r, flip ? '#c99d58' : '#472614');
          dot(u - 1.5, w - 1.1, r * 0.4, '#d38746');
        }
      }),
    );
  }

  function prepare() {
    bake();
    plated.set('pho-bo', trimmings);
    art.pasta = layer(552, 552, () => {
      for (let j = 0; j < 5; j++) draw(art['noodle' + j]);
    });
    saucer = layer(
      960,
      960,
      () => {
        dot(
          0,
          29,
          457,
          rad(
            0,
            29,
            455,
            '#3e18046f',
            [0.6, '#41190066'],
            [0.74, '#4c23085b'],
            [0.86, '#5c2a131a'],
            '#6a210000',
          ),
        );
        dot(
          0,
          9,
          385,
          rad(0, 9, 384, '#38140181', [0.86, '#33130473'], [0.93, '#40190218'], '#66260000'),
        );
      },
      1,
    );
    steam = layer(
      290,
      360,
      () => {
        for (let j = 0; j < 4; j++) {
          c.filter = 'blur(' + [17, 10, 6, 4][j] + 'px)';
          stroke(
            'M142 129 C-55 92 51 5 -23 -20 C-96 -46 -6 -121 -66 -159',
            lin(0, 131, 0, -154, '#fffee900', '#fffff2a8', '#ffffe260', '#ffffff00'),
            [24, 12, 7, 3.5][j],
          );
        }
        c.filter = 'none';
      },
      1,
    );
  }
  // The bowl and its type stamp are independent layers. The expensive strokes
  // are drawn only once. Reuse a single snapshot inside the instant photo.
  function stampArt(fill) {
    return layer(192, 192, () => stamp(0, 0, 1, -0.58, fill), 1.9);
  }
  function makePhoto() {
    return layer(658, 732, () => {
      box(-329, -366, 658, 732, 10, white);
      clip(box(-305, -342, 610, 610, 4), () => {
        box(-308, -346, 617, 622, 0, '#ecdfc4');
        at(0, -36, 0, 0.72, () => {
          tableExtras(12.99, 0, 0, 0.94, 1, 0.13);
          scatter(12.99, 0, 0, 0.97, 1, false, 2);
          bowl(12.99, 0, 0, 1.02, 0.11);
        });
      });
      label(selected.title, -291, 331, 52, green, 620, true);
    });
  }
  function picture(t, like) {
    if (!poster) poster = makePhoto();
    const angle = -0.092 + 0.015 * sin(t * 1.51);
    at(0, 0, angle, 0.99, () => {
      shade('#5c240937', 17, 4, 12);
      draw(poster);
      shade('transparent');
      heart(259, 317, 1.05 + 0.14 * sin(t * 4), like > 0 ? terra : null, 0, terra);
      draw(darkSeal, 286, -287, -angle + 0.18 * sin(t * 0.66), 1.09);
    });
    for (let j = 0; j < 6; j++) {
      let q = clamp((1.75 * like - j * 0.115) / 1.12);
      if (q > 0 && q < 1)
        alpha(1 - E(0.52, 1, q), () => {
          let u = 283 + sin(7 * q + j * 2) * 36 * q + (j % 2 ? 124 : -85) * q,
            w = 296 - q * (250 + j * 45) - 130 * q * (1 - q);
          heart(
            u,
            w,
            (0.65 + (j % 3) * 0.34) * spring(0, 0.35, q),
            [red, '#ed8353', '#efab35'][j % 3],
            0.29 * sin(q * 5 + j),
            white,
          );
        });
    }
  }
  let width = 0,
    height = 0,
    ratio = 1,
    X = 0,
    Y = 0,
    S = 1;
  function resize(w, h, layout) {
    width = w;
    height = h;
    mobile = Boolean(layout);
    ratio = min(devicePixelRatio || 1, 1.8, Math.sqrt(2020000 / (w * h)));
    cv.width = round(w * ratio);
    cv.height = round(h * ratio);
    c = ready(cv.getContext('2d'));
    c.setTransform(ratio, 0, 0, ratio, 0, 0);
    poster = null;
    S = mobile ? min(w * 0.985, layout.diameter) / 900 : min(w * 0.561, h * 0.875) / 900;
    Y = mobile ? layout.center : h * 0.505;
    X = mobile ? w * 0.5 : w * 0.718;
  }
  function render({ time: t, position, build, mouseX, mouseY, like }) {
    const a = E(0, 1, position),
      b = E(1, 2, position),
      d = E(2, 3, position);
    const left = a - b + d;
    const x = mix(X, width - X, left) + S * (mouseX * 15 + 6 * sin(t * 0.91));
    const y = Y + S * (mouseY * 12 - 6 * sin(t * 1.48));
    const turn = -0.1 + 0.135 * sin(t * 0.52) - 0.72 * (a - b) + 0.17 * b;
    const roll = sin(position * PI);
    const size = 1 + 0.022 * sin(t * 1.23) + 0.066 * roll * roll;
    c.clearRect(0, 0, width, height);

    at(x, y, 0, S, () => {
      const f = 1 - a + (b - d),
        g = a - b;
      if (g > 0.01)
        alpha(g, () => {
          for (let j = 0; j < 2; j++) dot(0, 0, 395 + j * 15, null, '#fff7cc40', 1.3);
          for (let i = 0; i < 2; i++)
            draw(art.chop, -338 - i * 33, mobile ? 26 : 10, -0.31 + i * 0.058 + 0.017 * sin(t), 1);
          scatter(t, 0, 0, 1, g, true, 1);
        });
      if (f > 0.01) {
        tableExtras(t, 0, 0, 1, f, b * 0.12 + 0.013 * sin(t));
        scatter(t, 0, 0, 1, f, false, b > 0.5 ? 2 : 0);
      }
      if (d < 1) alpha(1 - E(0.33, 0.85, d), () => bowl(t, 0, 0, size, turn, build));
      if (a < 0.8)
        alpha(1 - E(0.08, 0.65, a), () => {
          draw(seal, 241 + mouseX * 8, -272 + mouseY * 6, 0.29 * sin(t * 0.62) + mouseX * 0.14, 1.08);
        });
      if (d > 0.03)
        alpha(E(0.08, 0.85, d), () => {
          dot(0, 0, 394, '#f8dfc5');
          dot(0, 0, 405, null, '#dcb799', 1.6);
          for (let [n, u, v, rot, z] of [
            ['leaf1', -345, 259, -1, 1.6],
            ['leaf0', -365, 184, -0.62, 1.27],
            ['anise', -133, -377, 0.45, 0.81],
            ['chil', 180, 371, 0.3, 1.25],
            ['leaf2', 230, 366, 0.14, 1.15],
          ]) {
            draw(art[n], u + sin(t + u) * 10, v + cos(t + u) * 9, rot + 0.2 * cos(t + u), z);
          }
          star(353, -110, 22 + 4 * sin(t * 3), terra, 0.12);
          star(-348, -231, 27, green, 0.2);
          at(0, 0, (1 - d) * 0.4, 0.87 + 0.13 * d, () => picture(t, like));
        });
    });
  }
  function refreshType() {
    poster = null;
  }
  function dispose() {
    for (const v of [...Object.values(art), saucer, steam, poster, seal, darkSeal, cv])
      if (v) v.width = v.height = 0;
  }
  prepare();
  seal = stampArt(terra);
  darkSeal = stampArt(green);
  return { render, resize, selectDish, refreshType, dispose };
}
