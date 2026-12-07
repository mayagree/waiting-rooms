/* Waiting Rooms Definer - prototype logic.
   Home: a wall of "security camera" screens. Click one to zoom in and enter the room.
   Room: a panorama you drag, hotspots you hover, an info panel, and situations (variations). */
(() => {
  'use strict';

  const $ = (sel, el = document) => el.querySelector(sel);
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isNarrow = () => window.matchMedia('(max-width: 700px)').matches;

  /* ---------- data ---------- */
  const TILES = [
    { id: 'post-office',     name: 'דואר ישראל',       img: '../images/web/post-office-360.webp', enterable: true },
    { id: 'car-traffic',     name: 'פקק',               img: '../images/web/car-traffic.webp' },
    { id: 'doctors-office',  name: 'קופת חולים',        img: '../images/web/doctors-office.webp' },
    { id: 'airport-gate',    name: 'גייט בטרמינל',      img: '../images/airport-gate.webp' },
    { id: 'public-bathroom', name: 'שירותים ציבוריים',  img: '../images/web/public-bathroom-360.webp', enterable: true },
    { id: 'elevator',        name: 'מעלית',             img: '../images/web/elevator.webp' },
    { id: 'carwash',         name: 'שטיפת רכב',         img: '../images/web/carwash.webp' },
    { id: 'car-test',        name: 'טסט נהיגה',         img: '../images/web/car-test.webp' },
    { id: 'atm',             name: 'כספומט',            img: '../images/atm.webp' },
  ];

  // Draft copy for hotspots and metrics: placeholders until the real texts are written.
  // Each room: panorama variations, hotspots (only where a thing in the room carries meaning), metrics 0..1, and an optional aid picture.
  const ROOMS = {
    'public-bathroom': {
      startX: 0.55,
      variations: [
        {
          id: 'public',
          label: 'שירותים ציבוריים',
          image: '../images/web/public-bathroom-360.webp',
          sound: 'public',
          metrics: { mood: 0.4, patience: 0.55, time: 0.3 },
          notes: { mood: 'מכווצים, מנסים לא להתבלט', patience: 'מחזיקה, כי אין ברירה', time: 'לא ידוע: הדלת סגורה' },
          hotspots: [],
        },
        {
          id: 'club',
          label: 'שירותי מועדון',
          image: '../images/web/nightclub-bathroom-360.webp',
          sound: 'club',
          metrics: { mood: 0.75, patience: 0.3, time: 0.65 },
          notes: { mood: 'מרוממים, הערב עוד בהתחלה', patience: 'קצרה: מחכים לחזור לרחבה', time: 'כמה שירים, לא יותר' },
          info: { feel: 'חצי המתנה וחצי חגיגה: התור נמדד בשירים ולא בשעון.' },
          hotspots: [],
        },
      ],
    },
    'post-office': {
      startX: 0.47,
      aid: '../images/web/items/queue-ticket-post-office.webp',
      variations: [
        {
          id: 'post',
          label: 'דואר ישראל',
          image: '../images/web/post-office-360.webp',
          sound: 'post',
          metrics: { mood: 0.35, patience: 0.4, time: 0.7 },
          notes: { mood: 'מתוח, עם הקלה קטנה בכל קריאה', patience: 'נגמרת בערך סביב המספר החמישי', time: 'כ-25 דקות, לפי המסך' },
          hotspots: [
            { x: 0.463, y: 0.33, title: 'מסך התור', text: 'המסך משקף לי את מצב התור: איזה מספר נקרא עכשיו, וכמה מספרים נשארו לפניי' },
            { x: 0.072, y: 0.58, title: 'עמדת המספרים', text: 'העמדה שבה לוקחים מספר נותנת לי פריט מעקב: פתק ביד שמייצג את מקומי בתור' },
            { x: 0.566, y: 0.385, title: 'שעון', text: 'השעון נותן לי לדעת כמה זמן כבר עבר מאז שהגעתי' },
            { x: 0.41, y: 0.54, title: 'האנשים בתור', text: 'כמות האנשים שנראית בעין גורמת לי להבין מה העומס, ומתי תורי יגיע בערך' },
            { x: 0.43, y: 0.8, title: 'ספסלים', text: 'מי שיושב יודע שההמתנה תיקח זמן, ולכן הישיבה מסמנת שאין טעם למהר' },
          ],
        },
      ],
    },
  };
  // Section texts of the info panel (draft copy). A variation can override single sections through its own `info`.
  ROOMS['public-bathroom'].info = {
    feel: 'המתנה פרטית מול אנשים זרים: מתעסקים בטלפון, מסדרים שיער ומעמידים פנים שלא מחכים.',
  };
  ROOMS['post-office'].info = {
    feel: 'ההמתנה כאן היא בין מספר למספר: מסתכלים על המסך, בודקים שוב את הפתק ומנסים לנחש מתי יגיע התור.',
  };
  const INFO_HEADS = [['place', 'הגדרת המקום'], ['about', 'קצת עליו'], ['feel', 'על החוויה'], ['sit', 'סיטואציות'], ['extra', 'מידע שלא חשבתי עליו']];
  let ROOM = ROOMS['public-bathroom'];

  /* ---------- state ---------- */
  const state = {
    view: 'home',        // home | zoom | room
    variation: 0,
    panX: 0,
    panY: 0,
    panelOpen: false,
    definerOpen: false,
    soundOn: true,
    unlocked: false,
  };

  /* ---------- elements ---------- */
  const body = document.body;
  const home = $('#home');
  const wall = $('#wall');
  const room = $('#room');
  const pano = $('#pano');
  const layers = [$('#layerA'), $('#layerB')];
  const hotspotsEl = $('#hotspots');
  const panel = $('#panel');
  const definer = $('#definer');
  const dimmer = document.createElement('div');
  dimmer.id = 'dimmer';
  document.body.append(dimmer);
  const ghostBox = document.createElement('div');
  ghostBox.className = 'room-ghosts';
  room.insertBefore(ghostBox, $('.blur-edge', room));
  // panoView is a screen-sized wrapper around the panorama (and its ghosts), so a filter on it works in screen space
  const panoView = document.createElement('div');
  panoView.id = 'panoView';
  room.insertBefore(panoView, pano);
  panoView.append(pano, ghostBox);

  const titleBtn = $('#titleBtn');
  const titleText = $('#titleText');
  const exitBtn = $('#exitBtn');
  const soundBtn = $('#soundBtn');
  const navBtn = $('#navBtn');

  /* ---------- navigation mode: drag, or steer by hovering ---------- */
  let nav = 'drag';
  try { if (localStorage.getItem('waiting-rooms-nav') === 'hover') nav = 'hover'; } catch (e) { /* ignore */ }
  const pointer = { x: 0, y: 0 };                               // -1..1 from the center of the screen
  function applyNav() {
    body.dataset.nav = nav;
    navBtn.textContent = nav === 'drag' ? 'ניווט: גרירה' : 'ניווט: ריחוף';
  }
  navBtn.addEventListener('click', () => {
    nav = nav === 'drag' ? 'hover' : 'drag';
    try { localStorage.setItem('waiting-rooms-nav', nav); } catch (e) { /* ignore */ }
    dragging = false; view.vy = view.vp = 0;
    applyNav();
  });
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  });
  // a dead zone in the middle, then speed grows toward the edge
  const steer = (v) => Math.sign(v) * clamp((Math.abs(v) - 0.2) / 0.8, 0, 1);

  const situationsBtn = $('#situationsBtn');
  const situationsEl = $('#situations');
  const pagerDots = [...document.querySelectorAll('.pager-dot')];
  const toast = $('#toast');
  let activeLayer = 0;

  /* ---------- tuning (press D) ---------- */
  // persp: camera perspective in px (smaller = more extreme edges). radius: sphere radius in px.
  // spacing: degrees between rows (smaller = more, smaller tiles). fill: tile size inside its slot.
  const tune = { persp: 1100, radius: 1300, spacing: 13, fill: 0.9, bright: 0.85, edgeDark: 0.5, zoom: 1, drag: 1, hoverSpeed: 1, keySpeed: 1, glide: 0.96, labelPx: 15, labelMargin: 22, hsPx: 17, lensOn: 0, lens: 90, lensPower: 3, crt: 0.18, vig: 0.35, vigSize: 0.55, vigHover: 0.35, vigFade: 1, vigFadeHover: 1, edgeBlurH: 10, dbHomeH: 0, edgeDarkH: 0.5, brightH: 0.85, homeVigH: 0, homeVigSizeH: 0.55, homeVigFadeH: 1, vigSizeHover: 0.55, glass: 0.08, corner: 14, edgeIn: 0.025, titlePx: 30, titleMargin: 18, exitPx: 22, defTitlePx: 30, defTextPx: 24, defMargin: 19, defY: 0, circleHover: 1.12, enterDim: 0.35, hoverDim: 0.4, hoverMs: 350, labelCrt: 0, uiScale: 1, gyro: 1, gyroSmooth: 0.6, gyroRoll: 1, hoverDwell: 1500, gyroRoom: 1.5, roomZoom: 1.4, labelCrtAmt: 1, labelMarginCrt: 22, labelGap: 0.75, tileSame: 0, labelTopAdj: 0, hoverDelay: 150, hsDot: 14, tileDot: 9, circlePx: 31, exitDot: 31, exitMatch: 1, pagerMatch: 0, pagerDot: 24, menuPx: 22, panelNudge: 0, panelTop: 96, secGap: 26, headGap: 8, bodyPx: 17, lineH: 1.5,  chMs: 700, chNoise: 0.8, chRoll: 0.5, chBlur: 10, edgeBlur: 10, edgeBlurRoom: 10, dbHome: 0, dbHomeN: 6, dbRoom: 0, dbRoomN: 6, defDark: 0, defAlpha: 0.3, homeVig: 0, homeVigSize: 0.55, homeVigFade: 1, defBlur: 18, defEdgeBlur: 14, defVig: 0.6, defVigSize: 0.4, zoomMs: 900, cursorOn: 1, cursorPx: 22, cursorOp: 0.45, cursorGrow: 1.6, loopFade: 2, volHome: 0.12, volPublic: 0.7, volClub: 0.7, wide: 0, widePower: 2, wideHome: 120 };
  // The sliders are remembered between reloads (kept in this browser only).
  // lite mode (phones): no per-tile blur/brightness filters and no full-screen backdrop blurs, which make touch screens stutter. ?lite=0 / ?lite=1 forces it.
  const qLite = new URLSearchParams(location.search).get('lite');
  const LITE = qLite != null ? qLite === '1' : (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900) || /Mobi|Android/i.test(navigator.userAgent);
  document.body.classList.toggle('lite', LITE);
  // the phone has its own saved sliders, and stores only what differs from the shared look (an old full dump would freeze old defaults)
  const TUNE_KEY = LITE ? 'waiting-rooms-tune-phone-v2' : 'waiting-rooms-tune-v1';
  const TUNE_DEFAULTS = { ...tune };
  // settings.json (next to this file) carries the tuned look to other devices, e.g. a phone; this device's own saved sliders win over it
  let fileSet = {};
  try { const x = new XMLHttpRequest(); x.open('GET', 'settings.json?t=' + Date.now(), false); x.send(); if (x.status === 200) { fileSet = JSON.parse(x.responseText); Object.assign(tune, fileSet); } } catch (e) { /* no file: defaults */ }
  if (LITE) {
    // phone defaults: they fill in what settings.json leaves open
    const lt = { gyroRoll: 0, gyro: 0.7, gyroRoom: 1.1, labelPx: 14, tileDot: 6, homeVig: 0.2, homeVigH: 0.35, hoverDim: 0.18, gyroSmooth: 0.85, hoverDwell: 600, hoverDelay: 120 };
    for (const k in lt) if (!(k in fileSet)) tune[k] = lt[k];
    // layout and speed belong to the desktop in settings.json; heavy effects smear and warp on a phone screen (copies of every tile, full-screen displacement)
    Object.assign(tune, { roomZoom: 1.9, fill: 0.42, zoom: 1, drag: 0.8, hoverMs: 450, dbHome: 0, dbHomeH: 0, dbRoom: 0, wide: 0, wideHome: 0, defY: 26 });
    // settings-phone.json: the values tuned for the phone (paste the copied settings there); they beat everything above, never the web
    try { const x = new XMLHttpRequest(); x.open('GET', 'settings-phone.json?t=' + Date.now(), false); x.send(); if (x.status === 200) Object.assign(tune, JSON.parse(x.responseText)); } catch (e) { /* no file */ }
  }
  const TUNE_BASE = { ...tune };
  try { Object.assign(tune, JSON.parse(localStorage.getItem(TUNE_KEY) || '{}')); } catch (e) { /* ignore */ }
  const saveTune = () => {
    try {
      const out = {}; for (const k in tune) if (!LITE || tune[k] !== TUNE_BASE[k]) out[k] = tune[k];
      localStorage.setItem(TUNE_KEY, JSON.stringify(out));
    } catch (e) { /* ignore */ }
  };
  // Optical (barrel) lens distortion over the whole wall: an SVG displacement map squeezes the edges.
  function buildLens() {
    const lensEl = document.getElementById('lens');
    const on = tune.lensOn && tune.lens > 0;
    lensEl.classList.toggle('on', on);
    if (!on) return;
    const W = window.innerWidth, H = window.innerHeight, m = Math.ceil(tune.lens) + 30;
    const f = document.getElementById('lens-f'), img = document.getElementById('lensMap');
    for (const el of [f, img]) {
      el.setAttribute('x', -m); el.setAttribute('y', -m);
      el.setAttribute('width', W + 2 * m); el.setAttribute('height', H + 2 * m);
    }
    const N = 192, c = document.createElement('canvas');
    c.width = c.height = N;
    const ctx = c.getContext('2d'), data = ctx.createImageData(N, N);
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const u = ((i / (N - 1)) * (W + 2 * m) - m - W / 2) / (W / 2);   // -1..1 across the screen
        const v = ((j / (N - 1)) * (H + 2 * m) - m - H / 2) / (H / 2);
        const r = Math.min(1, Math.hypot(u, v) / Math.SQRT2);
        const k = Math.pow(r, tune.lensPower);
        const o = (j * N + i) * 4;
        data.data[o] = 128 + 127 * clamp(u * k, -1, 1);
        data.data[o + 1] = 128 + 127 * clamp(v * k, -1, 1);
        data.data[o + 2] = 128; data.data[o + 3] = 255;
      }
    }
    ctx.putImageData(data, 0, 0);
    img.setAttribute('href', c.toDataURL());
    document.getElementById('lensDisp').setAttribute('scale', (tune.lens * 2).toFixed(1));
  }
  // Wide-angle lens in rooms: the picture is stretched horizontally, more and more toward the sides.
  function buildWide() {
    const W = window.innerWidth, H = window.innerHeight;
    const make = (px, filterId, mapId) => {
      const m = Math.ceil(px) + 30, f = document.getElementById(filterId), img = document.getElementById(mapId);
      for (const n of [f, img]) { n.setAttribute('x', -m); n.setAttribute('y', -m); n.setAttribute('width', W + 2 * m); n.setAttribute('height', H + 2 * m); }
      const N = 256, c = document.createElement('canvas');
      c.width = N; c.height = 2;
      const ctx = c.getContext('2d'), data = ctx.createImageData(N, 2);
      for (let i = 0; i < N; i++) {
        const u = ((i / (N - 1)) * (W + 2 * m) - m - W / 2) / (W / 2);       // -1..1 across the screen
        const k = Math.sign(u) * Math.pow(Math.min(1, Math.abs(u)), tune.widePower);
        for (let j = 0; j < 2; j++) {
          const o = (j * N + i) * 4;
          data.data[o] = 128 - 127 * clamp(k, -1, 1);                        // sample from nearer the center = stretch
          data.data[o + 1] = 128; data.data[o + 2] = 128; data.data[o + 3] = 255;
        }
      }
      ctx.putImageData(data, 0, 0);
      img.setAttribute('href', c.toDataURL());
    };
    const el = document.getElementById('panoView');
    if (el) {
      const on = tune.wide > 0;
      el.classList.toggle('wide', on);
      if (on) { make(tune.wide, 'wide-f', 'wideMap'); paintWideK(); }
    }
    // the same stretch on the home wall (own strength), so the wall and the rooms feel like one lens
    const lensEl = document.getElementById('lens'), onH = tune.wideHome > 0;
    lensEl.classList.toggle('wideh', onH);
    if (onH) { make(tune.wideHome, 'wide-home-f', 'wideMapH'); document.getElementById('wideDispH').setAttribute('scale', (tune.wideHome * 2).toFixed(2)); }
  }
  // the stretch eases in after the zoom into a room and out before the zoom back (wideK 0..1), so the room never snaps into place
  let wideK = 1, wideRaf = 0;
  function paintWideK() { document.getElementById('wideDisp').setAttribute('scale', (tune.wide * 2 * wideK).toFixed(2)); }
  function animateWide(to, ms) {
    cancelAnimationFrame(wideRaf);
    const from = wideK, t0 = performance.now();
    if (!ms || tune.wide <= 0) { wideK = to; paintWideK(); return; }
    const step = (now) => {
      const p = clamp((now - t0) / ms, 0, 1), e = p * p * (3 - 2 * p);
      wideK = from + (to - from) * e; paintWideK();
      if (p < 1) wideRaf = requestAnimationFrame(step);
    };
    wideRaf = requestAnimationFrame(step);
  }
  // Vintage-TV look inside each tile: the picture itself is baked with a barrel (CRT screen) curvature.
  const crtCache = new Map(), srcImgs = new Map();
  let crtK = -1, crtTimer = null;
  const crtKey = (src) => `${tune.crt}|${src}`;
  const loadImg = (src) => new Promise((res) => {
    if (srcImgs.has(src)) return res(srcImgs.get(src));
    const im = new Image();
    im.onload = () => { srcImgs.set(src, im); res(im); };
    im.onerror = () => res(null);
    im.src = src;
  });
  function distortImage(im, k) {
    const W = 1200, H = 750, ar = W / H;
    let cw = im.naturalWidth, ch = im.naturalHeight;
    const sw = cw, sh = ch;
    if (sw / sh > ar) cw = sh * ar; else ch = sw / ar;      // crop like object-fit: cover at 55% 50%
    const src = document.createElement('canvas');
    src.width = W; src.height = H;
    const sctx = src.getContext('2d');
    sctx.drawImage(im, (sw - cw) * 0.55, (sh - ch) * 0.5, cw, ch, 0, 0, W, H);
    const inp = sctx.getImageData(0, 0, W, H).data;
    const out = sctx.createImageData(W, H), od = out.data;
    for (let y = 0; y < H; y++) {
      const v = (y / (H - 1)) * 2 - 1;
      for (let x = 0; x < W; x++) {
        const u = (x / (W - 1)) * 2 - 1;
        const f = (1 + (k * (u * u + v * v)) / 2) / (1 + k);   // sample farther out toward the edges, and zoom in so no border shows
        const fx = ((u * f + 1) / 2) * (W - 1), fy = ((v * f + 1) / 2) * (H - 1);
        const x0 = Math.floor(fx), y0 = Math.floor(fy), x1 = Math.min(W - 1, x0 + 1), y1 = Math.min(H - 1, y0 + 1);
        const ax = fx - x0, ay = fy - y0, o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          const a = inp[(y0 * W + x0) * 4 + c] * (1 - ax) + inp[(y0 * W + x1) * 4 + c] * ax;
          const b = inp[(y1 * W + x0) * 4 + c] * (1 - ax) + inp[(y1 * W + x1) * 4 + c] * ax;
          od[o + c] = a * (1 - ay) + b * ay;
        }
        od[o + 3] = 255;
      }
    }
    sctx.putImageData(out, 0, 0);
    return src.toDataURL('image/jpeg', 0.92);
  }
  function assignCrt() {
    wall.querySelectorAll('.tile-img, .tile-ghost').forEach((img) => {
      const want = tune.crt > 0 ? crtCache.get(crtKey(img.dataset.src)) || img.dataset.src : img.dataset.src;
      if (img.getAttribute('src') !== want) img.src = want;
    });
  }
  async function computeCrt() {
    const k = tune.crt;
    crtK = k;
    if (k > 0) {
      for (const src of new Set([...wall.querySelectorAll('.tile-img')].map((i) => i.dataset.src))) {
        if (crtCache.has(crtKey(src))) continue;
        const im = await loadImg(src);
        if (!im || crtK !== tune.crt) continue;
        try { crtCache.set(crtKey(src), distortImage(im, k)); } catch (e) { /* e.g. opened from a file: keep the flat picture */ }
        if (crtCache.size > 30) { const first = crtCache.keys().next().value; crtCache.delete(first); }
      }
    }
    if (crtK === tune.crt) assignCrt();
  }
  // The wall shows whichever variation of a room you last left from.
  // `shown` is an optional pre-cropped picture of the part of the room last looked at (the tile keeps `img` as the real panorama)
  async function setTileImage(id, src, shown) {
    const t = TILES.find((x) => x.id === id);
    if (!t || (t.img === src && !shown && !t.shown)) return;
    t.img = src; t.shown = shown || null;
    wall.querySelectorAll(`.tile[data-id="${id}"] .tile-img, .tile[data-id="${id}"] .tile-ghost`).forEach((img) => { img.dataset.src = shown || src; });
    await computeCrt();
  }
  function scheduleCrt() {
    if (tune.crt === crtK) return;
    clearTimeout(crtTimer);
    crtTimer = setTimeout(computeCrt, 160);
  }

  // Outline of a vintage-TV screen in 0..1 box units: a rounded rectangle pushed through a barrel mapping,
  // so the edges bulge outward with one even curve (they touch the box in the middle, corners are pulled in).
  function crtPathD(b, cx, cy) {
    const k = b * 4, pts = [];
    const corners = [[cx, cy, 180], [1 - cx, cy, 270], [1 - cx, 1 - cy, 0], [cx, 1 - cy, 90]];
    const arcs = corners.map(([x, y, a0]) => {
      const out = [];
      for (let i = 0; i <= 6; i++) { const a = ((a0 + (90 * i) / 6) * Math.PI) / 180; out.push([x + cx * Math.cos(a), y + cy * Math.sin(a)]); }
      return out;
    });
    for (let c = 0; c < 4; c++) {
      pts.push(...arcs[c]);
      const p = arcs[c][6], q = arcs[(c + 1) % 4][0];
      for (let i = 1; i < 14; i++) pts.push([p[0] + ((q[0] - p[0]) * i) / 14, p[1] + ((q[1] - p[1]) * i) / 14]);
    }
    const h = (r2) => (1 + k / 2) / (1 + (k * r2) / 2);          // 1 in the middle of an edge, smaller toward the corners
    return 'M' + pts.map(([x, y]) => {
      const u = x * 2 - 1, v = y * 2 - 1, g = h(u * u + v * v);
      return ((u * g + 1) / 2).toFixed(4) + ',' + ((v * g + 1) / 2).toFixed(4);
    }).join(' L') + 'Z';
  }
  // Tile label follows the bowl: the label layer covers the whole tile and is run through a displacement map that uses
  // the same barrel formula as the baked tile picture (distortImage), so the text bends exactly like the picture does.
  function paintLabelCrt() {
    const on = !!tune.labelCrt && tune.crt > 0;
    document.body.classList.toggle('label-crt', on);
    if (!on) return;
    const w = +wall.dataset.tw || 400, h = w / 1.6, k = tune.crt, amt = tune.labelCrtAmt, R = document.documentElement.style;
    const disp = (u, v) => { const g = (1 + (k * (u * u + v * v)) / 2) / (1 + k) - 1; return [u * g * (w / 2) * amt, v * g * (h / 2) * amt]; };
    // the label's corner anchor is shifted by the warp at that spot, so the margins on screen stay what the sliders say
    const m = tune.labelMarginCrt, [ax, ay] = disp(1 - (2 * m) / w, -(1 - (2 * m) / h));
    R.setProperty('--lab-dx', ax.toFixed(2)); R.setProperty('--lab-dy', ay.toFixed(2));
    labArgs = [disp, w, h, ax, ay];
    drawLabelCanvases(...labArgs);
  }
  let labArgs = null;
  setInterval(() => { if (labArgs && document.body.classList.contains('label-crt')) drawLabelCanvases(...labArgs); }, 600);   // catches late layout changes (fonts, sizes)
  // The bent label is drawn by hand: text and dot go to a 3x canvas, then every output pixel is sampled (smoothly) from where the
  // bowl would have moved it, so the bend has no stair steps. The real text stays in the page (hidden) for layout and screen readers.
  const LAB_S = 3, LAB_PAD = 40;                 // room for the bend to move the content without clipping it
  function drawLabelCanvases(disp, w, h, ax, ay) {
    const ls = parseFloat(wall.style.getPropertyValue('--ls')) || 1;
    const Tx = ax * ls, Ty = ay * ls;                                        // the label's own shift (see the CSS)
    for (const t of tiles) {
      const lab = t.el.querySelector('.tile-label'), sp = lab && lab.querySelector('span'), dot = lab && lab.querySelector('i');
      if (!lab || !sp) continue;
      const cs = getComputedStyle(sp), bw = lab.offsetWidth, bh = lab.offsetHeight;
      const sig = [bw, bh, cs.fontSize, cs.fontFamily, cs.fontWeight, cs.color, lab.offsetLeft, lab.offsetTop, Tx.toFixed(2), Ty.toFixed(2), tune.labelGap, w.toFixed(1), tune.crt, tune.labelCrtAmt, sp.textContent].join('|');
      if (lab._sig === sig || !bw) continue;
      lab._sig = sig;
      let cvs = lab.querySelectorAll('canvas.lab-cv');
      if (!cvs.length) {
        for (const cls of ['lab-cv lab-cv-text', 'lab-cv lab-cv-dot']) { const c = document.createElement('canvas'); c.className = cls; lab.append(c); }
        cvs = lab.querySelectorAll('canvas.lab-cv');
      }
      const W = Math.ceil(bw + 2 * LAB_PAD), H = Math.ceil(bh + 2 * LAB_PAD), CW = W * LAB_S, CH = H * LAB_S;
      const src = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return c; });
      const x0 = src[0].getContext('2d');
      x0.scale(LAB_S, LAB_S);
      x0.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; x0.direction = getComputedStyle(lab).direction;
      x0.textBaseline = 'middle'; x0.textAlign = 'center'; x0.fillStyle = cs.color;
      x0.shadowColor = LITE ? 'rgba(0,0,0,0)' : 'rgba(0,0,0,0.5)'; x0.shadowBlur = (LITE ? 0 : 8) * LAB_S; x0.shadowOffsetY = LAB_S;
      x0.fillText(sp.textContent, LAB_PAD + sp.offsetLeft + sp.offsetWidth / 2, LAB_PAD + sp.offsetTop + sp.offsetHeight / 2);
      if (dot) {
        const x1 = src[1].getContext('2d');
        x1.scale(LAB_S, LAB_S); x1.fillStyle = getComputedStyle(dot).backgroundColor;
        x1.beginPath(); x1.arc(LAB_PAD + dot.offsetLeft + dot.offsetWidth / 2, LAB_PAD + dot.offsetTop + dot.offsetHeight / 2, dot.offsetWidth / 2, 0, Math.PI * 2); x1.fill();
      }
      // tile position of the canvas' top-left corner
      const ox = lab.offsetLeft - LAB_PAD + Tx, oy = lab.offsetTop - LAB_PAD + Ty;
      src.forEach((sc, n) => {
        const out = cvs[n], sd = sc.getContext('2d').getImageData(0, 0, CW, CH).data, o = out.getContext('2d');
        out.width = CW; out.height = CH; out.style.width = W + 'px'; out.style.height = H + 'px';
        out.style.left = -LAB_PAD + 'px'; out.style.top = -LAB_PAD + 'px';
        const dd = o.createImageData(CW, CH), d = dd.data;
        for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) {
          const X = ox + x / LAB_S, Y = oy + y / LAB_S;
          const [dx, dy] = disp((X / w) * 2 - 1, (Y / h) * 2 - 1);
          const fx = x + dx * LAB_S, fy = y + dy * LAB_S;                       // where this pixel is taken from
          const x1 = Math.floor(fx), y1 = Math.floor(fy), tx = fx - x1, ty = fy - y1;
          if (x1 < 0 || y1 < 0 || x1 >= CW - 1 || y1 >= CH - 1) continue;
          const p = (y1 * CW + x1) * 4, q = p + CW * 4, r = (y * CW + x) * 4;
          const w1 = (1 - tx) * (1 - ty), w2 = tx * (1 - ty), w3 = (1 - tx) * ty, w4 = tx * ty;     // blend with alpha as weight, so edges stay clean
          const a1 = sd[p + 3] * w1, a2 = sd[p + 7] * w2, a3 = sd[q + 3] * w3, a4 = sd[q + 7] * w4, A = a1 + a2 + a3 + a4;
          if (A < 0.5) continue;
          for (let c = 0; c < 3; c++) d[r + c] = (sd[p + c] * a1 + sd[p + 4 + c] * a2 + sd[q + c] * a3 + sd[q + 4 + c] * a4) / A;
          d[r + 3] = A;
        }
        o.putImageData(dd, 0, 0);
      });
    }
  }
  function paintTileShape() {
    paintLabelCrt();
    const w = +wall.dataset.tw || 400;
    $('#crtPath').setAttribute('d', crtPathD(tune.edgeIn, Math.min(0.3, tune.corner / w), Math.min(0.3, tune.corner / (w / 1.6))));
  }

  let tuneRaf = 0;
  // phone: the variation dots sit exactly under the middle of the exit circle
  function alignPager() {
    if (!LITE) return;
    const c = document.querySelector('.exit-btn .circle'), p = document.querySelector('.pager');
    if (!c || !p) return;
    const r = c.getBoundingClientRect();
    if (r.width) p.style.left = (r.left + r.width / 2 - p.offsetWidth / 2).toFixed(1) + 'px';
  }
  function applyTune() {
    const r = document.documentElement.style;
    // text, dots and margins follow the screen size (desktop = 1); the UI scale slider multiplies it
    const ui = clamp(Math.sqrt(window.innerWidth * window.innerHeight) / 1100, 0.6, 1) * tune.uiScale, S = (v) => Math.round(v * ui * 10) / 10, M = (v) => Math.round(v * (LITE ? Math.max(ui, 0.85) : ui) * 10) / 10;   // margins shrink less on a phone, so nothing hugs the edge
    buildLens();
    scheduleCrt();
    paintLabelCrt();
    r.setProperty('--edge-blur', tune.edgeBlurRoom);
    r.setProperty('--tile-bright', tune.bright);
    r.setProperty('--label-px', S(tune.labelPx));
    document.body.classList.toggle('tile-same', !!tune.tileSame);
    try { updateTiles(); } catch (e) { /* first call runs before the wall exists */ }
    r.setProperty('--label-gap', tune.labelGap);
    r.setProperty('--label-top-adj', tune.labelTopAdj);
    r.setProperty('--label-margin', M(tune.labelCrt && tune.crt > 0 ? tune.labelMarginCrt : tune.labelMargin));
    r.setProperty('--vig', tune.vig);
    r.setProperty('--vig-size', tune.vigSize);
    r.setProperty('--vig-h', tune.vigHover);
    r.setProperty('--vig-size-h', tune.vigSizeHover);
    r.setProperty('--glass', tune.glass);
    r.setProperty('--radius-tile', tune.corner + 'px');
    r.setProperty('--hs-px', M(tune.hsPx));
    r.setProperty('--title-px', S(tune.titlePx) + 'px');
    r.setProperty('--title-m', M(tune.titleMargin) + 'px');
    r.setProperty('--exit-px', (LITE ? Math.round(tune.exitPx * 0.85) : S(tune.exitPx)) + 'px');
    r.setProperty('--def-title-px', (LITE ? Math.round(tune.defTitlePx * 0.7) : S(tune.defTitlePx)) + 'px');
    r.setProperty('--def-text-px', (LITE ? Math.round(tune.defTextPx * 0.68) : S(tune.defTextPx)) + 'px');
    r.setProperty('--def-m', M(tune.defMargin) + 'px');
    if (typeof updateDefIndent === 'function') updateDefIndent();
    r.setProperty('--def-y', tune.defY + 'px');
    r.setProperty('--spot', tune.hoverDim);
    r.setProperty('--spot-ms', tune.hoverMs + 'ms');
    r.setProperty('--spot-delay', tune.hoverDelay + 'ms');
    r.setProperty('--cur-px', S(tune.cursorPx) + 'px');
    r.setProperty('--cur-op', tune.cursorOp);
    r.setProperty('--cur-grow', tune.cursorGrow);
    document.body.classList.toggle('dotcursor', !!tune.cursorOn);
    if (state.unlocked) syncSound(150);
    buildWide();
    r.setProperty('--vig-fade', tune.vigFade);
    r.setProperty('--vig-fade-h', tune.vigFadeHover);
    paintHoverMix();
    r.setProperty('--circle-hover', tune.circleHover);
    r.setProperty('--hs-dot', S(tune.hsDot) + 'px');
    r.setProperty('--tile-dot', S(tune.tileDot));
    r.setProperty('--pager-dot', S(tune.pagerMatch ? tune.circlePx : tune.pagerDot) + 'px');
    r.setProperty('--exit-dot', S(tune.exitMatch ? tune.circlePx : tune.exitDot) + 'px');
    r.setProperty('--circle', S(tune.circlePx) + 'px');
    r.setProperty('--menu-px', M(tune.menuPx) + 'px');
    r.setProperty('--panel-nudge', S(tune.panelNudge) + 'px');
    r.setProperty('--panel-top', S(tune.panelTop) + 'px');
    r.setProperty('--sec-gap', S(tune.secGap) + 'px');
    r.setProperty('--head-gap', S(tune.headGap) + 'px');
    r.setProperty('--body-px', M(tune.bodyPx) + 'px');
    r.setProperty('--line-h', tune.lineH);
    r.setProperty('--zoom-ms', tune.zoomMs + 'ms');
    if (typeof buildWall === 'function' && wall.childElementCount) buildWall();
    paintTileShape();
    if (typeof applyFake === 'function') applyFake();
    syncDefinerLook();
    if (typeof paintRoomGhosts === 'function') paintRoomGhosts(true);
    if (state.view === 'room' && typeof layoutPano === 'function') layoutPano();
    alignPager(); setTimeout(alignPager, 400);
  }
  function syncDefinerLook() {
    const dark = !!tune.defDark;
    definer.classList.toggle('dark', dark);
    $('#defBg').classList.toggle('dark', dark);
    document.documentElement.style.setProperty('--def-alpha', tune.defAlpha);
    document.documentElement.style.setProperty('--def-blur', tune.defBlur + 'px');
    document.documentElement.style.setProperty('--def-edge-blur', tune.defEdgeBlur);
    document.documentElement.style.setProperty('--def-vig', tune.defVig);
    document.documentElement.style.setProperty('--def-vig-size', tune.defVigSize);
    body.classList.toggle('def-dark', dark && state.definerOpen);
    // the room's info panel wears the same wash, blur, peripheral blur and vignette as the definition on the wall
    $('#panelBg').classList.toggle('dark', dark);
    panel.classList.toggle('dark', dark);
    body.classList.toggle('panel-light', !dark && !!state.panelOpen);
  }
  function buildTunePanel() {
    const defs = [
      ['persp', 'Perspective (lower = more extreme)', 250, 1400, 25],
      ['radius', 'Sphere radius', 300, 1600, 25],
      ['spacing', 'Spacing between rows (deg)', 6, 40, 1],
      ['fill', 'Tile size in its slot (lower = bigger gaps)', 0.15, 1, 0.05],
      ['zoom', 'Zoom (closer / farther)', 0.5, 6, 0.05],
      ['bright', 'Brightness of center tiles', 0.3, 1, 0.02],
      ['edgeDark', 'Darkening of side tiles', 0, 0.9, 0.05],
      ['drag', 'Drag speed (mouse / touch drag only)', 0.02, 2.5, 0.02],
      ['hoverSpeed', 'Hover navigation speed (home and rooms)', 0.02, 3, 0.02],
      ['keySpeed', 'Arrow keys speed (home and rooms)', 0.02, 4, 0.02],
      ['glide', 'Glide after release (higher = longer)', 0.85, 0.99, 0.005],
      ['lensOn', 'Whole-screen lens (switch, off = only tiles)', 0, 1, 1, 'toggle'],
      ['lens', 'Whole-screen lens strength (px)', 0, 300, 5],
      ['lensPower', 'Whole-screen lens reach (higher = only the very edges)', 1.5, 7, 0.25],
      ['homeVig', 'Screen vignette on the wall: strength', 0, 1, 0.05],
      ['homeVigFade', 'Screen vignette on the wall: fade softness (low = sharp edge, 1 = smoothest)', 0.05, 1, 0.05],
      ['homeVigSize', 'Screen vignette on the wall: reach (higher = smaller dark rim)', 0.1, 0.95, 0.05],
      ['crt', 'Vintage-TV curvature inside each tile', 0, 0.7, 0.02],
      ['vig', 'Vignette on each tile', 0, 1, 0.05],
      ['vigSize', 'Vignette reach (higher = smaller dark rim)', 0.2, 0.95, 0.05],
      ['vigHover', 'Tile vignette while hovering over it: strength', 0, 1, 0.05],
      ['vigFade', 'Tile vignette: fade softness (low = sharp edge)', 0.05, 1, 0.05],
      ['vigFadeHover', 'Tile vignette while hovering over it: fade softness', 0.05, 1, 0.05],
      ['brightH', 'While hovering a tile: brightness of center tiles', 0.2, 1.2, 0.05],
      ['edgeDarkH', 'While hovering a tile: darkening of side tiles', 0, 0.9, 0.05],
      ['edgeBlurH', 'While hovering a tile: edge blur (home)', 0, 24, 1],
      ['dbHomeH', 'While hovering a tile: directional (zoom) blur length (px)', 0, 120, 2],
      ['homeVigH', 'While hovering a tile: screen vignette strength', 0, 1, 0.05],
      ['homeVigSizeH', 'While hovering a tile: screen vignette reach', 0.1, 0.95, 0.05],
      ['homeVigFadeH', 'While hovering a tile: screen vignette fade softness', 0.05, 1, 0.05],
      ['vigSizeHover', 'Tile vignette while hovering over it: reach (higher = smaller dark rim)', 0.1, 0.95, 0.05],
      ['glass', 'Glass highlight (vintage screen)', 0, 0.4, 0.02],
      ['corner', 'Tile corner roundness (px)', 0, 80, 2],
      ['edgeIn', 'Tile edges bulging outward (vintage-TV shape)', 0, 0.1, 0.005],
      ['labelPx', 'Text size on tiles (px)', 8, 48, 1],
      ['labelCrtAmt', 'Tile label with bend effect: bend amount (1 = same as the picture)', 0, 6, 0.1],
      ['labelMarginCrt', 'Tile label with bend effect: its own margin from the corner (px)', 0, 90, 2],
      ['labelMargin', 'Text margin from tile corner (px)', 0, 90, 2],
      ['tileSame', 'Tiles look the same while hovering (switch: vignette, brightness, edge dark and blur of the tile stay as they are; only the surroundings change)', 0, 1, 1, 'toggle'],
      ['labelTopAdj', 'Tile label: extra distance from the top edge only (px, can be negative, so top and side margins can look equal)', -30, 40, 1],
      ['labelGap', 'Tile label: gap between the dot and the name (x text size)', 0, 2, 0.05],
      ['hsPx', 'Text size in rooms (px)', 10, 40, 1],
      ['edgeBlur', 'Edge blur: home', 0, 24, 1],
      ['edgeBlurRoom', 'Edge blur: rooms', 0, 24, 1],
      ['dbHome', 'Directional (zoom) blur: home, length at the edges (px)', 0, 120, 2],
      ['dbHomeN', 'Directional blur: home, layers', 2, 12, 1],
      ['dbRoom', 'Directional (zoom) blur: rooms, length at the edges (px)', 0, 160, 2],
      ['dbRoomN', 'Directional blur: rooms, layers', 2, 12, 1],
      ['chMs', 'Channel change: duration (ms)', 250, 2000, 50],
      ['chNoise', 'Channel change: static noise', 0, 1, 0.05],
      ['chRoll', 'Channel change: vertical roll', 0, 1, 0.05],
      ['chBlur', 'Channel change: blur (px)', 0, 30, 1],
      ['zoomMs', 'Zoom time (ms)', 300, 1800, 50],
      ['titlePx', 'Title "חדרי המתנה": text size (px)', 14, 64, 1],
      ['titleMargin', 'Title and exit button: margin from the screen edge (px, same for both)', 0, 90, 1],
      ['exitPx', 'Exit button: text size (px)', 8, 60, 1],
      ['circlePx', 'Dots: title circle (px)', 10, 80, 1],
      ['exitMatch', 'Exit dot: same size as the title dot (switch)', 0, 1, 1, 'toggle'],
      ['exitDot', 'Exit dot: own size, when the switch above is off (px)', 8, 80, 1],
      ['pagerMatch', 'Variation dots: same size as the title dot (switch)', 0, 1, 1, 'toggle'],
      ['cursorOn', 'Cursor: translucent dot instead of the mouse arrow (switch)', 0, 1, 1, 'toggle'],
      ['cursorPx', 'Cursor dot: size (px)', 4, 140, 1],
      ['cursorOp', 'Cursor dot: opacity', 0.05, 1, 0.05],
      ['cursorGrow', 'Cursor dot: growth over things you can click (x)', 1, 3.5, 0.05],
      ['volHome', 'Volume: home screen', 0, 1, 0.01],
      ['volPublic', 'Volume: room, public bathroom', 0, 1, 0.01],
      ['volClub', 'Volume: room, club bathroom', 0, 1, 0.01],
      ['loopFade', 'Sound loops: fade in and out at the loop point (seconds, 0 = hard loop)', 0, 8, 0.25],
      ['uiScale', 'Screen size: UI scale (text, dots and margins; 1 = automatic)', 0.5, 2, 0.05],
      ['gyro', 'Phone motion: turning speed on the sphere (1 = 1:1 with the real turn)', 0.2, 4, 0.1],
      ['hoverDwell', 'Phone: dwell time before the hover effect starts on a tile (ms; 0 = instant)', 0, 2500, 50],
      ['gyroRoll', 'Phone motion: keep the picture pinned in space when the phone rolls (0 = off, 1 = full)', 0, 1, 0.05],
      ['gyroSmooth', 'Phone motion: smoothness (higher = calmer, but lags a little behind)', 0, 0.95, 0.05],
      ['gyroRoom', 'Phone motion: turning speed inside rooms', 0.3, 5, 0.1],
      ['roomZoom', 'Room: zoom in (1 = picture fits the screen height)', 1, 3, 0.05],
      ['wide', 'Wide-angle lens in rooms: stretch toward the sides (px, 0 = off)', 0, 400, 5],
      ['widePower', 'Wide-angle lens: reach (higher = only the very sides)', 1, 5, 0.25],
      ['wideHome', 'Wide-angle lens on the home wall: stretch toward the sides (px, 0 = off)', 0, 400, 5],
      ['circleHover', 'Dots: title circle growth on hover (x)', 1, 2.5, 0.02],
      ['hoverDim', 'Spotlight: darken everything around the tile you hover on', 0, 0.95, 0.05],
      ['labelCrt', 'Tile label: bend the text like the tile picture (needs bowl > 0, switch)', 0, 1, 1, 'toggle'],
      ['hoverMs', 'Spotlight: fade speed (ms, lower = faster)', 0, 3000, 50],
      ['hoverDelay', 'Spotlight: delay before the fade starts (ms)', 0, 1000, 25],
      ['enterDim', 'Dimming of the whole screen when choosing a room', 0, 0.9, 0.05],
      ['tileDot', 'Dots: blinking dot on tiles (px)', 3, 30, 1],
      ['hsDot', 'Dots: hotspots in rooms (px)', 4, 40, 1],
      ['pagerDot', 'Dots: situation pager in rooms (px)', 8, 48, 1],
      ['defTitlePx', 'Definition: heading size (px)', 14, 72, 1],
      ['defTextPx', 'Definition: text size (px)', 12, 56, 1],
      ['defDark', 'Definition: dark background + white text (switch)', 0, 1, 1, 'toggle'],
      ['defAlpha', 'Definition: background opacity', 0.4, 1, 0.02],
      ['defBlur', 'Definition: blur of the wall behind it (px)', 0, 40, 0.5],
      ['defEdgeBlur', 'Definition: peripheral blur around it', 0, 24, 1],
      ['defVig', 'Definition: vignette strength', 0, 1, 0.05],
      ['defVigSize', 'Definition: vignette reach (higher = smaller dark rim)', 0.2, 0.95, 0.05],
      ['defMargin', 'Definition: side margin (px)', 0, 240, 1],
      ['defY', 'Definition: height (up / down from center, px)', -450, 450, 5],
      ['menuPx', 'Room panel: text size (px)', 12, 48, 1],
      ['panelNudge', 'Room panel: move sideways from the title dot line (px)', -60, 120, 1],
      ['panelTop', 'Room panel: height from the top (px)', 20, 300, 2],
      ['secGap', 'Room panel: space between kinds of information (px)', 0, 80, 1],
      ['headGap', 'Room panel: space between a heading and its paragraph (px)', 0, 40, 1],
      ['bodyPx', 'Room panel: paragraph text size (px)', 11, 32, 1],
      ['lineH', 'Room panel: paragraph line height', 1, 2.2, 0.05],
    ];
    // Which sliders show where, so the panel stays short: wall settings on the home screen, room settings inside a room,
    // definition settings only while the definition is open. Anything not listed is always shown.
    const CTX = {};
    'wideHome tileSame labelGap labelTopAdj labelCrtAmt labelMarginCrt labelCrt vigFade vigFadeHover brightH edgeDarkH edgeBlurH dbHomeH homeVigH homeVigSizeH homeVigFadeH vigHover vigSizeHover labelCrt hoverMs hoverDelay homeVigFade persp radius spacing fill zoom bright edgeDark drag glide lensOn lens lensPower crt vig vigSize glass homeVig homeVigSize corner edgeIn volHome labelPx labelMargin hoverDim tileDot edgeBlur dbHome dbHomeN'.split(' ').forEach((k) => (CTX[k] = 'home'));
    'roomZoom gyroRoom volPublic volClub wide widePower edgeBlurRoom dbRoom dbRoomN hsDot pagerDot pagerMatch hsPx chMs chNoise chRoll chBlur menuPx panelNudge panelTop secGap headGap bodyPx lineH'.split(' ').forEach((k) => (CTX[k] = 'room'));
    ['gyro', 'gyroSmooth', 'gyroRoom'].forEach((k) => delete CTX[k]);   // phone motion speeds are always visible
    'defTitlePx defTextPx defMargin defY defDark defAlpha defBlur defEdgeBlur defVig defVigSize'.split(' ').forEach((k) => (CTX[k] = 'definer'));
    const box = document.createElement('div');
    box.className = 'tune';
    box.innerHTML = '<h3>Tuning (press D to hide)</h3>';
    const controls = [];
    // History: every finished slider change is an entry, so it can be undone, redone, or jumped to.
    const hist = [];                         // { label, from: {key: value}, to: {key: value} }
    let pos = 0;                             // entries before pos are applied
    const bar = document.createElement('div');
    bar.style.cssText = 'display:flex;gap:6px;margin-bottom:8px';
    const mk = (t) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'padding:3px 9px;border:1px solid rgba(255,255,255,.4);border-radius:6px;color:inherit;font-size:12px'; bar.append(b); return b; };
    const undoB = mk('Undo'), redoB = mk('Redo'), histB = mk('History');
    const list = document.createElement('div');
    list.style.cssText = 'display:none;max-height:130px;overflow-y:auto;margin-bottom:8px;font-size:11px;line-height:1.5;border:1px solid rgba(255,255,255,.2);border-radius:6px;padding:4px 6px';
    box.append(bar, list);
    // Switches that used to sit on the screen live here: navigation mode, sound, and which side the panel is on.
    const sw = document.createElement('div');
    sw.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px';
    const sideKey = 'waiting-rooms-panel-side';
    const sideB = document.createElement('button');
    sideB.type = 'button';
    const paintSide = () => { const right = localStorage.getItem(sideKey) === 'right'; box.classList.toggle('right', right); sideB.textContent = right ? 'Panel: right' : 'Panel: left'; };
    sideB.addEventListener('click', () => { try { localStorage.setItem(sideKey, localStorage.getItem(sideKey) === 'right' ? 'left' : 'right'); } catch (e) { /* ignore */ } paintSide(); });
    paintSide();
    sw.append(navBtn, soundBtn, sideB);
    box.insertBefore(sw, box.children[1]);
    if (phoneButtons.length) {                      // full screen + device motion: the very first thing in the panel
      const top = document.createElement('div');
      top.className = 'phone-top';
      top.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px';
      top.append(...phoneButtons);
      box.insertBefore(top, box.children[1]);      // right under the heading (the heading text is rewritten by the context painter)
    }
    // Static fake states, so sliders can be tuned without holding the mouse: a frozen hover on the tile nearest the center,
    // a frozen "room chosen" dimming, and Play, which replays both fades with the current speeds.
    const fake = { hover: false, dim: false };
    const fakeTile = () => {
      let best = null, bd = 1e9;
      document.querySelectorAll('.tile').forEach((t) => { const b = t.getBoundingClientRect(); const d = Math.hypot(b.left + b.width / 2 - innerWidth / 2, b.top + b.height / 2 - innerHeight / 2); if (b.width && d < bd) { bd = d; best = t; } });
      return best;
    };
    window.applyFake = () => {
      document.querySelectorAll('.tile.fake').forEach((t) => t.classList.remove('fake'));
      if (fake.hover && state.view === 'home') { const t = fakeTile(); if (t) t.classList.add('fake'); }
      fakeHover = fake.hover; syncHover();
      if (fake.dim || fake.dimOn) {                 // only touch the screen dimmer while the freeze is on (or just turned off)
        dimmer.style.transition = `opacity ${tune.hoverMs}ms ease`;
        dimmer.style.opacity = fake.dim ? tune.enterDim : 0;
        fake.dimOn = fake.dim;
      }
    };
    const fb = (label, on) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { on(b); b.blur(); }); sw.append(b); return b; };
    const paintF = () => { fh.textContent = 'Freeze hover: ' + (fake.hover ? 'on' : 'off'); fd.textContent = 'Freeze room dim: ' + (fake.dim ? 'on' : 'off'); };
    const fh = fb('', () => { fake.hover = !fake.hover; paintF(); window.applyFake(); });
    const fd = fb('', () => { fake.dim = !fake.dim; paintF(); window.applyFake(); });
    fb('Copy settings', () => {
      const diff = {}; Object.keys(tune).forEach((k) => { if (tune[k] !== TUNE_DEFAULTS[k]) diff[k] = tune[k]; });
      const txt = JSON.stringify(diff, null, 1);
      (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => showToast('Settings copied'), () => window.prompt('Copy the settings:', txt));
    });
    fb('Play fades', () => {
      // replays only what is frozen on; with nothing frozen it plays the hover fade once (the room dimming is its own switch)
      const h = fake.hover;
      fake.hover = false; window.applyFake();
      setTimeout(() => { fake.hover = true; paintF(); window.applyFake(); }, 400 + tune.hoverDelay);
      if (!h) setTimeout(() => { fake.hover = false; paintF(); window.applyFake(); }, 400 + tune.hoverDelay + tune.hoverMs + 1500);
    });
    paintF();
    const prev = {};
    const setValues = (vals) => {
      Object.assign(tune, vals);
      controls.forEach(({ key, kind, input, out }) => {
        if (!(key in vals)) return;
        prev[key] = tune[key];
        if (kind === 'toggle') { input.checked = !!tune[key]; out.textContent = tune[key] ? 'on' : 'off'; }
        else { input.value = tune[key]; out.textContent = tune[key]; }
      });
      applyTune(); saveTune();
    };
    const renderHist = () => {
      undoB.style.opacity = pos > 0 ? 1 : 0.35;
      redoB.style.opacity = pos < hist.length ? 1 : 0.35;
      histB.textContent = `History (${hist.length})`;
      list.innerHTML = '';
      if (!hist.length) list.textContent = 'No changes yet';
      hist.forEach((h, i) => {
        const row = document.createElement('div');
        row.textContent = `${i + 1}. ${h.label}`;
        row.style.cssText = `cursor:pointer;opacity:${i < pos ? 1 : 0.4};${i === pos - 1 ? 'font-weight:700' : ''}`;
        row.addEventListener('click', () => goTo(i + 1));
        list.append(row);
      });
      list.scrollTop = list.scrollHeight;
    };
    const goTo = (target) => {
      target = clamp(target, 0, hist.length);
      while (pos > target) setValues(hist[--pos].from);
      while (pos < target) setValues(hist[pos++].to);
      renderHist();
    };
    const record = (label, from, to) => {
      hist.splice(pos);                      // a new change drops the redo branch
      hist.push({ label, from, to }); pos = hist.length;
      if (hist.length > 80) { hist.shift(); pos--; }
      renderHist();
    };
    undoB.addEventListener('click', () => goTo(pos - 1));
    redoB.addEventListener('click', () => goTo(pos + 1));
    histB.addEventListener('click', () => { list.style.display = list.style.display === 'none' ? 'block' : 'none'; });
    defs.forEach(([key, label, min, max, step, kind]) => {
      const l = document.createElement('label');
      const out = document.createElement('span');
      out.textContent = kind === 'toggle' ? (tune[key] ? 'on' : 'off') : tune[key];
      l.append(label + ': ', out);
      const input = document.createElement('input');
      if (kind === 'toggle') {
        Object.assign(input, { type: 'checkbox', checked: !!tune[key] });
        input.style.width = 'auto'; input.style.display = 'block';
        input.addEventListener('change', () => {
          const from = prev[key]; tune[key] = input.checked ? 1 : 0; out.textContent = input.checked ? 'on' : 'off'; applyTune(); saveTune();
          record(`${label}: ${from ? 'on' : 'off'} → ${tune[key] ? 'on' : 'off'}`, { [key]: from }, { [key]: tune[key] }); prev[key] = tune[key];
        });
      } else {
        Object.assign(input, { type: 'range', min, max, step, value: tune[key] });
        // applyTune rebuilds the wall, so many slider events in one frame are merged into a single rebuild (smooth sliders on a phone)
        input.addEventListener('input', () => {
          tune[key] = +input.value; out.textContent = input.value;
          if (tuneRaf) return;
          tuneRaf = requestAnimationFrame(() => { tuneRaf = 0; applyTune(); saveTune(); });
        });
        input.addEventListener('change', () => {
          const from = prev[key];
          if (from !== tune[key]) record(`${label}: ${from} → ${tune[key]}`, { [key]: from }, { [key]: tune[key] });
          prev[key] = tune[key];
        });
      }
      prev[key] = tune[key];
      l.append(input);
      box.append(l);
      l.dataset.ctx = CTX[key] || 'all';
      controls.push({ key, kind, input, out });
    });
    const reset = document.createElement('button');
    reset.type = 'button';
    reset.textContent = 'Reset to defaults';
    reset.style.cssText = 'margin-top:4px;padding:4px 8px;border:1px solid rgba(255,255,255,.4);border-radius:6px;color:inherit;font-size:12px';
    reset.addEventListener('click', () => {
      const from = { ...prev };
      setValues({ ...TUNE_DEFAULTS });
      try { localStorage.removeItem(TUNE_KEY); } catch (e) { /* ignore */ }
      record('Reset to defaults', from, { ...TUNE_DEFAULTS });
    });
    box.append(reset);
    // Search: matches the label and related words (English + Hebrew), so "vignette", "dark edges" or "וינייט" all find it.
    const KW = {
      persp: 'perspective depth angle flat extreme camera distance זווית פרספקטיבה עומק שטוח כדור',
      radius: 'sphere ball globe radius curve size כדור ספירה רדיוס קימור',
      spacing: 'gap rows space between margin מרווח מרווחים שורות רווח',
      fill: 'tile size gap bigger smaller gaps scale גודל טייל מרווח רווחים קטן גדול',
      zoom: 'zoom closer farther scale magnify near far זום קרוב רחוק התקרבות הגדלה',
      bright: 'brightness light dark dim exposure בהירות חשוך כהה אור',
      edgeDark: 'darken dark side edges shade dim darkening החשכה כהה קצוות צדדים',
      drag: 'drag speed sensitivity move גרירה מהירות רגישות',
      hoverSpeed: 'hover speed navigation mouse steer ריחוף האבר מהירות ניווט',
      keySpeed: 'arrow keys keyboard speed scroll navigation חיצים מקלדת מהירות גלילה',
      glide: 'glide inertia momentum slide friction release החלקה תנופה אינרציה',
      lensOn: 'lens switch fisheye distortion optical whole screen עדשה מתג עיוות',
      lens: 'lens strength fisheye distortion עדשה עוצמה עיוות',
      lensPower: 'lens reach edges only fisheye עדשה טווח קצוות',
      crt: 'vintage tv crt curvature barrel bulge warp distortion טלוויזיה וינטג עיוות קימור קערה',
      vig: 'vignette dark edges corners shade frame וינייט כהה קצוות פינות',
      homeVig: 'screen vignette wall home dark edges overlay layer strength וינייט מסך בית כהה קצוות שכבה',
      homeVigFade: 'screen vignette wall home fade soft softness smooth gradient falloff פייד רכות מעבר וינייט מסך בית',
      homeVigSize: 'screen vignette wall home reach size וינייט מסך בית טווח גודל',
      vigSize: 'vignette reach size rim dark edges וינייט טווח גודל קצוות',
      glass: 'glass highlight shine reflection gloss זכוכית ברק השתקפות',
      corner: 'corner round radius rounded פינות עיגול עגול רדיוס',
      edgeIn: 'shape bulge outward vintage tv edges curved extrude צורה בליטה קצוות קימור טלוויזיה',
      labelPx: 'text size font label name tile כיתוב טקסט גודל שם טייל',
      roomZoom: 'room zoom in closer magnify scale הגדלה זום חדר קרוב',
      labelCrtAmt: 'tile label bend amount strength distortion text bowl עיוות טקסט תווית קערה כמות עוצמה',
      labelMarginCrt: 'tile label margin bend effect text corner מרגין טקסט תווית עיוות',
      tileSame: 'tile hover same look vignette brightness fixed switch טייל ריחוף זהה וינייט בהירות',
      labelGap: 'tile label gap dot name space distance מרווח נקודה שם תווית',
      labelTopAdj: 'tile label top margin extra vertical offset מרגין עליון תווית',
      labelMargin: 'text margin padding label corner offset מרג\'ין שוליים טקסט פינה',
      tileDot: 'dot blink point circle indicator tile נקודה הבהוב עיגול טייל',
      hsPx: 'text size font hotspot room טקסט גודל חדר נקודות חמות',
      edgeBlur: 'blur edges peripheral soft home טשטוש קצוות היקפי בית',
      edgeBlurRoom: 'blur edges peripheral soft room טשטוש קצוות היקפי חדר',
      dbHome: 'directional motion radial zoom blur streak sun rays home טשטוש תנועה כיווני קרניים שמש בית',
      dbHomeN: 'directional blur layers steps quality home שכבות טשטוש כיווני בית',
      dbRoom: 'directional motion radial zoom blur streak sun rays room טשטוש תנועה כיווני קרניים שמש חדר',
      dbRoomN: 'directional blur layers steps quality room שכבות טשטוש כיווני חדר',
      chMs: 'channel change transition variation switch duration time speed מעבר ערוץ וריאציה משך זמן',
      chNoise: 'channel change static noise grain tv snow רעש סטטי מעבר ערוץ',
      chRoll: 'channel change vertical roll hold slide tv גלילה אנכית מעבר ערוץ',
      chBlur: 'channel change blur transition טשטוש מעבר ערוץ',
      zoomMs: 'zoom time duration speed enter exit room animation משך זמן כניסה יציאה אנימציה',
      vigFade: 'tile vignette fade soft softness gradient פייד רכות וינייט טייל',
      vigFadeHover: 'tile vignette hover fade soft softness gradient פייד רכות וינייט ריחוף טייל',
      brightH: 'hover state brightness center tiles ריחוף בהירות',
      edgeDarkH: 'hover state darkening side tiles ריחוף החשכה צדדים',
      edgeBlurH: 'hover state blur edges peripheral ריחוף טשטוש קצוות',
      dbHomeH: 'hover state directional motion zoom blur ריחוף טשטוש כיווני',
      homeVigH: 'hover state screen vignette strength ריחוף וינייט מסך עוצמה',
      homeVigSizeH: 'hover state screen vignette reach ריחוף וינייט מסך טווח',
      homeVigFadeH: 'hover state screen vignette fade soft ריחוף וינייט מסך פייד',
      vigHover: 'tile vignette hover strength dark edges screen וינייט ריחוף מסך טייל עוצמה',
      vigSizeHover: 'tile vignette hover reach size וינייט ריחוף מסך טייל טווח',
      labelCrt: 'tile label text bowl barrel crt distortion curve match follow תווית טקסט קערה עיוות תואם טייל',
      hoverMs: 'spotlight fade speed duration animation transition hover ריחוף מהירות פייד אנימציה', hoverDelay: 'spotlight delay start hover fade השהיה עיכוב', hoverDim: 'spotlight hover darken dim everything around other tiles focus highlight ריחוף החשכה סביב הארה זרקור טיילים אחרים',
      enterDim: 'dim darken whole screen choosing room enter fade black הכהיה החשכה כניסה חדר מסך',
      titlePx: 'title heading size font header text "חדרי המתנה" כותרת גודל טקסט',
      titleMargin: 'title margin corner padding offset header כותרת מרג\'ין פינה שוליים',
      exitPx: 'exit button text size font label יציאה טקסט גודל',
      cursorOn: 'cursor mouse pointer dot arrow hide custom עכבר סמן נקודה חץ מצביע',
      cursorPx: 'cursor mouse pointer dot size עכבר סמן נקודה גודל',
      cursorOp: 'cursor mouse pointer dot opacity transparency עכבר סמן נקודה שקיפות',
      cursorGrow: 'cursor mouse pointer dot grow hover click עכבר סמן נקודה גדילה ריחוף',
      volHome: 'volume sound audio loudness home ווליום עוצמה סאונד בית',
      volPublic: 'volume sound audio loudness room public bathroom ווליום עוצמה סאונד חדר שירותים ציבוריים',
      volClub: 'volume sound audio loudness room club bathroom nightclub ווליום עוצמה סאונד חדר מועדון',
      loopFade: 'sound audio loop fade crossfade volume ambient סאונד לופ פייד עוצמה רעש',
      wide: 'wide angle lens stretch sides fisheye camera room עדשה רחבה מתיחה צדדים זווית רחבה חדר',
      widePower: 'wide angle lens reach sides עדשה רחבה טווח צדדים',
      circlePx: 'dot circle title exit point size נקודה עיגול גודל כותרת יציאה',
      exitMatch: 'exit dot same size title match switch נקודה יציאה זהה גודל כותרת',
      exitDot: 'exit dot own size נקודה יציאה גודל',
      pagerMatch: 'variation pager dots same size title match switch נקודות וריאציות סיטואציות זהה גודל כותרת',
      circleHover: 'dot circle hover grow scale title נקודה עיגול ריחוף גדילה כותרת',
      hsDot: 'dot hotspot point room size נקודה נקודות חמות חדר גודל',
      pagerDot: 'dot pager situation variation dots size נקודה סיטואציות גודל',
      defTitlePx: 'definition heading title size font definer הגדרה כותרת גודל',
      defTextPx: 'definition text size font definer body הגדרה טקסט גודל',
      defMargin: 'definition margin side padding definer הגדרה מרג\'ין שוליים צד',
      defY: 'definition height vertical position up down offset definer הגדרה גובה מיקום למעלה למטה',
      defDark: 'definition dark white text black background inverse switch theme הגדרה כהה רקע שחור טקסט לבן הפוך',
      defAlpha: 'definition background opacity transparency wash fade הגדרה רקע שקיפות אטימות',
      defBlur: 'definition blur background behind frosted glass הגדרה טשטוש רקע זכוכית',
      defEdgeBlur: 'definition peripheral blur around edges הגדרה טשטוש היקפי סביב קצוות',
      defVig: 'definition vignette dark edges strength הגדרה וינייט כהה קצוות עוצמה',
      defVigSize: 'definition vignette reach size הגדרה וינייט טווח גודל',
      menuPx: 'room panel menu text size font תפריט חדר טקסט גודל',
      panelMargin: 'room panel menu margin side padding תפריט חדר מרג\'ין שוליים',
    };
    const search = document.createElement('input');
    search.type = 'search';
    search.placeholder = 'Search effects (e.g. vignette, blur, וינייט)';
    search.style.cssText = 'width:100%;margin-bottom:8px;padding:5px 8px;border-radius:6px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:inherit;font-size:12px';
    const topRow = box.querySelector('.phone-top');
    box.insertBefore(search, topRow ? topRow.nextSibling : box.children[1]);
    let query = '';
    const norm = (t) => t.toLowerCase().replace(/["'`]/g, '');
    const applySearch = () => {
      query = norm(search.value).trim();
      const toks = query.split(/\s+/).filter(Boolean);
      if (!toks.length) { shownCtx = ''; controls.forEach((c) => box.insertBefore(c.input.parentElement, reset)); return; }
      const scored = controls.map((c) => {
        const hay = norm(`${c.input.parentElement.firstChild.textContent} ${KW[c.key] || ''} ${c.key}`);
        const score = toks.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
        return { c, score };
      }).sort((a, b) => b.score - a.score);
      const top = scored[0].score;
      scored.forEach(({ c, score }) => {
        const l = c.input.parentElement;
        box.insertBefore(l, reset);
        l.style.display = score > 0 && score === top ? '' : 'none';
      });
    };
    search.addEventListener('input', applySearch);
    document.body.append(box);
    renderHist();
    let shownCtx = '';
    setInterval(() => {
      if (query) return;                                     // while searching, the search decides what shows
      const ctx = state.view === 'room' ? 'room' : state.definerOpen ? 'definer' : 'home';
      if (ctx === shownCtx) return;
      shownCtx = ctx;
      box.querySelectorAll('label').forEach((l) => { l.style.display = l.dataset.ctx === 'all' || l.dataset.ctx === ctx ? '' : 'none'; });
      box.firstChild.textContent = `Tuning: ${ctx} (press D to hide)`;
    }, 200);
    // phones have no D key: press and hold the title for a second to open or close this panel
    (function () {
      const tb = document.getElementById('titleBtn'); let t = null, fired = false;
      tb.addEventListener('pointerdown', () => { fired = false; clearTimeout(t); t = setTimeout(() => { fired = true; box.classList.toggle('open'); }, 1000); });
      ['pointerup', 'pointerleave', 'pointercancel'].forEach((n) => tb.addEventListener(n, () => clearTimeout(t)));
      tb.addEventListener('click', (e) => { if (fired) { e.stopImmediatePropagation(); e.preventDefault(); fired = false; } }, true);
    })();
    if (LITE) document.addEventListener('pointerdown', (e) => {          // phone: a tap outside the panel closes it
      if (box.classList.contains('open') && !box.contains(e.target) && !(e.target.closest && e.target.closest('#titleBtn'))) box.classList.remove('open');
    }, true);
    window.addEventListener('keydown', (e) => {
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') && e.target.type !== 'range' && e.target.type !== 'checkbox';
      if (e.key.toLowerCase() === 'd' && !e.metaKey && !e.ctrlKey && !typing) box.classList.toggle('open');
      if ((e.ctrlKey || e.metaKey) && box.classList.contains('open') && !typing && ['z', 'y'].includes(e.key.toLowerCase())) {
        e.preventDefault();
        (e.key.toLowerCase() === 'y' || e.shiftKey) ? goTo(pos + 1) : goTo(pos - 1);
      }
    });
  }

  /* ---------- cursor dot ---------- */
  const curEl = document.createElement('div');
  curEl.id = 'cursorDot';
  curEl.innerHTML = '<i></i>';
  document.body.append(curEl);
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch') { curEl.style.display = 'none'; return; }
    const overPanel = !!(e.target.closest && e.target.closest('.tune'));
    curEl.style.display = tune.cursorOn && !overPanel ? 'block' : 'none';
    curEl.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    const hot = !!(e.target.closest && e.target.closest('button, .tile, .hs, .pager-dot, a'));
    curEl.classList.toggle('hot', hot);
  }, { passive: true });
  document.addEventListener('pointerleave', () => { curEl.style.display = 'none'; });
  window.addEventListener('pointerdown', () => curEl.classList.add('down'), true);
  window.addEventListener('pointerup', () => curEl.classList.remove('down'), true);

  /* ---------- sound ---------- */
  const makeAudio = (src) => {
    const a = new Audio();
    a.preload = 'none';
    a.loop = true;
    a.volume = 0;
    a.src = src;
    return a;
  };
  const sounds = {
    static: makeAudio('../sound/web/static.m4a'),
    public: makeAudio('../sound/public-bathroom.m4a'),
    club: makeAudio('../sound/nightclub-bathroom.m4a'),
    post: makeAudio('../sound/web/post-office.m4a'),
  };
  const fades = new Map();

  // Every sound has a base volume (what fadeTo moves) and a loop envelope (so a loop never restarts abruptly):
  // the real volume is base * envelope, where the envelope dips to 0 at the very end and start of the track.
  const baseVol = new Map();
  const envelope = (a) => {
    const d = a.duration, F = tune.loopFade;
    if (!F || !d || !isFinite(d) || d < F * 2.5) return 1;
    return clamp(Math.min(a.currentTime / F, (d - a.currentTime) / F), 0, 1);
  };
  const applyVol = (a) => { a.volume = clamp((baseVol.get(a) || 0) * envelope(a), 0, 1); };
  setInterval(() => { for (const a of Object.values(sounds)) if (!a.paused) applyVol(a); }, 50);

  function fadeTo(audio, target, ms = 800) {
    if (fades.has(audio)) cancelAnimationFrame(fades.get(audio));
    if (!state.unlocked) return;
    if (document.hidden && target > 0) return;                  // never start sound while the app is in the background
    const from = baseVol.get(audio) || 0;
    const t0 = performance.now();
    if (target > 0 && audio.paused) audio.play().catch(() => {});
    const step = (now) => {
      const p = clamp((now - t0) / ms, 0, 1);
      baseVol.set(audio, clamp(from + (target - from) * p, 0, 1));
      applyVol(audio);
      if (p < 1) fades.set(audio, requestAnimationFrame(step));
      else { fades.delete(audio); if (target === 0) audio.pause(); }
    };
    fades.set(audio, requestAnimationFrame(step));
  }

  // One place decides what should be audible right now.
  function syncSound(ms = 800) {
    const want = { static: 0, public: 0, club: 0, post: 0 };
    const view = state.soundView || state.view;    // while leaving a room the wall's sound already comes back
    if (state.soundOn) {
      if (view === 'home') want.static = tune.volHome;
      if (view === 'room') { const k = ROOM.variations[state.variation].sound; want[k] = k === 'club' ? tune.volClub : tune.volPublic; }   // the post office shares the public volume
    }
    Object.entries(want).forEach(([k, v]) => fadeTo(sounds[k], v, ms));
  }

  // leaving the app (home button, another tab, locked screen) silences everything; coming back fades it in again
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      for (const a of Object.values(sounds)) { if (fades.has(a)) { cancelAnimationFrame(fades.get(a)); fades.delete(a); } a.pause(); }
    } else syncSound(600);
  });
  window.addEventListener('pagehide', () => { for (const a of Object.values(sounds)) a.pause(); });

  function unlockSound() {
    if (state.unlocked) return;
    state.unlocked = true;
    syncSound(1500);
  }
  if (LITE) window.addEventListener('pointerdown', () => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => { /* only works installed or in fullscreen; the rotate note covers the rest */ }); }, { once: true });
  window.addEventListener('pointerdown', unlockSound, { once: true });
  window.addEventListener('keydown', unlockSound, { once: true });

  soundBtn.addEventListener('click', () => {
    state.soundOn = !state.soundOn;
    soundBtn.textContent = state.soundOn ? 'סאונד: פועל' : 'סאונד: כבוי';
    syncSound(400);
  });

  /* ---------- home wall ---------- */
  // An endless world: tiles live on a grid of angles that wraps in both directions. The camera sits at the
  // center of a sphere and only the angular offset between a tile and the view decides how it looks,
  // so every spot looks the same (no poles, no roll).
  const view = { yaw: 0, pitch: 0, vy: 0, vp: 0 };
  let dragging = false, moved = false, last = null;
  let tiles = [], yawPeriod = 360, pitchPeriod = 130;
  const wrap = (a, period) => ((((a + period / 2) % period) + period) % period) - period / 2;

  // Zoom scales the camera distance and the sphere together, so tiles grow while their gaps and angles stay.
  // small screens: the whole sphere is scaled down so tiles are not bigger than the screen (tiles, gaps and angles keep their proportions)
  // phone: size the tile itself, as a share of the screen (92% of the narrower fit, wide 3:2 tiles), so portrait and landscape both get near-full-screen tiles;
  // the "tile size in its slot" slider then only changes the white gaps
  const screenFit = () => LITE ? clamp((window.innerHeight > window.innerWidth ? window.innerWidth * 1.0 : Math.min(window.innerWidth * 0.92, window.innerHeight * 0.92 * 1.5)) / (385 * tune.fill * tune.zoom), 0.2, 3)
    : clamp(Math.max(window.innerWidth * 0.33, Math.min(window.innerWidth * 0.68, 285)) / 442, 0.4, 1);
  const effP = () => tune.persp * tune.zoom * screenFit();
  const effR = () => tune.radius * tune.zoom * screenFit();
  function paintWall(extraZ = 0) { wall.style.transform = `translateZ(${effP() + extraZ}px)`; }

  // Hover state of the wall: while a tile is hovered (or frozen in the panel) the screen-level effects glide from their
  // normal values to the "while hovering" values (hov goes 0..1 over the fade speed), so every effect has its own hover level.
  var realHover = false, fakeHover = false, hov = 0, hovTarget = 0, hovFrom = 0, hovT0 = 0, hovRaf = 0;
  const mix = (a, b) => a + (b - a) * hov;
  function paintHoverMix() {
    const r = document.documentElement.style;
    const v = mix(tune.homeVig, tune.homeVigH), sz = mix(tune.homeVigSize, tune.homeVigSizeH), fd = mix(tune.homeVigFade, tune.homeVigFadeH);
    r.setProperty('--focus', hov.toFixed(3));                 // 0..1: how much the focus effect is on (phone edge blur follows it)
    r.setProperty('--home-vig', v.toFixed(3));
    r.setProperty('--home-vig-size', sz.toFixed(3));
    r.setProperty('--home-vig-end', (sz * 100 + (1 - sz) * 100 * fd).toFixed(2) + '%');
  }
  function hoverStep(now) {
    const dur = Math.max(1, tune.hoverMs), delay = hovTarget ? 0 : tune.hoverDelay;
    const t = clamp((now - hovT0 - delay) / dur, 0, 1);
    hov = hovFrom + (hovTarget - hovFrom) * t;
    paintHoverMix();
    updateTiles();
    hovRaf = t < 1 ? requestAnimationFrame(hoverStep) : 0;
  }
  function syncHover() {
    const want = (realHover || fakeHover) && state.view === 'home' ? 1 : 0;
    if (want === hovTarget && (hovRaf || hov === want)) return;
    hovTarget = want; hovFrom = hov; hovT0 = performance.now();
    if (!hovRaf) hovRaf = requestAnimationFrame(hoverStep);
  }
  function updateTiles() {
    const R = effR(), P = effP();
    const hw = window.innerWidth / 2, hh = window.innerHeight / 2;
    const tm = tune.tileSame ? (x) => x : mix;                    // switch: the tiles look the same while hovering, only the surroundings change
    const dbE = tm(tune.dbHome, tune.dbHomeH), ebE = tm(tune.edgeBlur, tune.edgeBlurH), edE = tm(tune.edgeDark, tune.edgeDarkH), brE = tm(tune.bright, tune.brightH);
    const tileHalf = (+wall.dataset.tw * P) / R * 0.7;           // half a tile on screen, in px
    const rad = Math.PI / 180;
    for (const t of tiles) {
      const y = wrap(t.yaw - view.yaw, yawPeriod);
      const p = wrap(t.pitch - view.pitch, pitchPeriod);
      let sx = 0, sy = 0, hidden = Math.abs(y) > 80 || Math.abs(p) > 70;
      if (!hidden) {
        sx = P * Math.tan(y * rad);                               // where the tile lands on screen
        sy = (P * Math.tan(p * rad)) / Math.cos(y * rad);
        hidden = Math.abs(sx) > hw + tileHalf || Math.abs(sy) > hh + tileHalf;
      }
      if (hidden !== t.hidden) { t.hidden = hidden; t.el.style.visibility = hidden ? 'hidden' : ''; }
      if (hidden) continue;
      // Effects follow the position on the screen (not the angle), so they stay at the screen edges at any zoom.
      const d = Math.hypot(sx / hw, sy / hh);
      t.el.style.transform = `rotateY(${y.toFixed(2)}deg) rotateX(${p.toFixed(2)}deg) translateZ(${-R}px)`;
      if (dbE > 0 || t.gx) {                                      // directional blur: smear toward the screen center
        const e = clamp((d - 0.5) / 0.7, 0, 1), m = Math.hypot(sx, sy) || 1, L = dbE * e * (R / P);
        const gx = Math.round((-sx / m) * L * 10) / 10, gy = Math.round((-sy / m) * L * 10) / 10;
        if (gx !== t.gx || gy !== t.gy) { t.gx = gx; t.gy = gy; t.el.style.setProperty('--gx', gx + 'px'); t.el.style.setProperty('--gy', gy + 'px'); }
      }
      const px = LITE ? 0 : Math.round(clamp((d - 0.5) / 0.7, 0, 1) * ebE);
      if (px !== t.blur) { t.blur = px; t.el.style.setProperty('--b', px); }
      const br = Math.round(brE * (1 - edE * clamp((d - 0.15) / 1.1, 0, 1)) * 50) / 50;
      if (br !== t.br) { t.br = br; t.el.style.setProperty('--br', br); if (LITE) t.el.style.setProperty('--dk', Math.max(0, 1 - br).toFixed(2)); }
    }
  }

  function buildWall() {
    wall.innerHTML = '';
    tiles = [];
    home.style.perspective = effP() + 'px';
    const colStep = tune.spacing * 1.65;                       // degrees between tiles
    const cols = Math.max(8, Math.round(360 / colStep));
    const rows = 2 * Math.round(70 / tune.spacing / 2 + 1);     // even, so the half-step offset also wraps
    yawPeriod = 360; pitchPeriod = rows * tune.spacing;
    const R = effR();
    const tw = 2 * R * Math.tan((colStep * tune.fill * Math.PI) / 360);
    wall.style.setProperty('--R', R);
    wall.style.setProperty('--ls', (R / effP()).toFixed(3));
    wall.style.setProperty('--tw', tw.toFixed(1) + 'px');
    wall.dataset.tw = tw;
    const bi = TILES.findIndex((t) => t.enterable);
    for (let i = -rows / 2; i < rows / 2; i++) {
      for (let j = 0; j < cols; j++) {
        const t = TILES[(((bi + j + i * 3) % TILES.length) + TILES.length) % TILES.length];
        const yaw = (j * 360) / cols + (((i % 2) + 2) % 2 ? 180 / cols : 0);
        const el = document.createElement('div');
        el.className = 'tile';
        el.dataset.id = t.id;
        const gsrc = tune.crt > 0 ? crtCache.get(crtKey(t.img)) || t.img : t.img;
        let ghosts = '';
        for (let g = 1; g <= (Math.max(tune.dbHome, tune.dbHomeH) > 0 ? tune.dbHomeN : 0); g++) {
          const f = ((g % 2 ? 1 : -1) * Math.ceil(g / 2)) / Math.ceil(tune.dbHomeN / 2);   // offsets spread evenly on both sides
          ghosts += `<img class="tile-ghost" src="${gsrc}" data-src="${t.img}" alt="" draggable="false" style="--f:${f.toFixed(3)};opacity:${(1 / (g + 1)).toFixed(3)}">`;
        }
        el.innerHTML = `<div class="tile-clip"><img class="tile-img" src="${gsrc}" data-src="${t.img}" alt="${t.name}" draggable="false">${ghosts}</div>
          <div class="tile-lab-wrap"><div class="tile-label"><i></i><span>${t.name}</span></div></div>`;
        el.addEventListener('click', () => { if (!moved) onTileClick(t, el); });
        wall.append(el);
        tiles.push({ el, yaw: wrap(yaw, 360), pitch: i * tune.spacing, hidden: null });
      }
    }
    paintWall();
    updateTiles();
    paintTileShape();
    if (!buildWall.shown) {                                       // first build: no half-loaded pictures; show everything together once ready
      buildWall.shown = true;
      wall.style.opacity = '0';
      const ready = (async () => { try { await computeCrt(); await Promise.all([...wall.querySelectorAll('.tile-img')].map((im) => (im.decode ? im.decode().catch(() => {}) : 0))); } catch (e) { /* show anyway */ } })();
      Promise.race([ready, new Promise((r) => setTimeout(r, 4000))]).then(() => { wall.style.transition = 'opacity 0.5s ease'; wall.style.opacity = ''; });
    }
  }
  let dwellT = 0, dwellTile = null;                      // phone: the hover effect starts only after staying on one tile
  const dwellOff = () => { clearTimeout(dwellT); dwellT = 0; if (dwellTile) dwellTile.classList.remove('dwell'); dwellTile = null; };
  wall.addEventListener('pointerover', (e) => {
    const tl = e.target.closest && e.target.closest('.tile');
    if (!tl || LITE) return;
    const ms = LITE ? tune.hoverDwell : 0;
    if (!ms) { if (LITE) { dwellOff(); dwellTile = tl; tl.classList.add('dwell'); } realHover = true; syncHover(); return; }
    if (tl === dwellTile) return;
    dwellOff(); realHover = false; syncHover(); dwellTile = tl;
    dwellT = setTimeout(() => { dwellT = 0; tl.classList.add('dwell'); realHover = true; syncHover(); }, ms);
  });
  wall.addEventListener('pointerout', (e) => { if (!(e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest('.tile'))) { if (LITE) return; dwellOff(); realHover = false; syncHover(); } });
  const tileData = (el) => tiles.find((t) => t.el === el);

  // Drag, throw and scroll to turn the world, like a hamster in a ball.
  const DEG_PER_PX = 0.07;
  home.addEventListener('pointerdown', (e) => {
    if (nav === 'hover') { moved = false; return; }
    if (state.view !== 'home' || state.definerOpen) return;
    e.preventDefault();                                         // no native image dragging or selection
    dragging = true; moved = false;
    last = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY };
    view.vy = view.vp = 0;
    home.classList.add('dragging');
  });
  home.addEventListener('dragstart', (e) => e.preventDefault());
  home.addEventListener('selectstart', (e) => e.preventDefault());
  window.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - last.x, dy = e.clientY - last.y;
    last.x = e.clientX; last.y = e.clientY;
    if (Math.hypot(e.clientX - last.sx, e.clientY - last.sy) > 6) moved = true;
    const k = DEG_PER_PX * tune.drag;
    view.yaw += dx * k; view.pitch -= dy * k;
    // smoothed release velocity, in degrees per frame (1/60 s)
    const now = performance.now(), f = clamp((now - (last.t || now - 16)) / 16.67, 0.5, 4);
    last.t = now; last.moveT = now;
    view.vy += (dx * k / f - view.vy) * 0.35;
    view.vp += (-dy * k / f - view.vp) * 0.35;
  });
  const endWallDrag = () => {
    if (dragging && last && performance.now() - (last.moveT || 0) > 90) view.vy = view.vp = 0;   // held still before letting go
    dragging = false; home.classList.remove('dragging');
  };
  window.addEventListener('pointerup', endWallDrag);
  window.addEventListener('pointercancel', endWallDrag);
  home.addEventListener('wheel', (e) => {
    if (state.view !== 'home' || state.definerOpen) return;
    e.preventDefault();
    view.vp += e.deltaY * 0.003 * tune.drag;
    view.vy -= e.deltaX * 0.003 * tune.drag;
  }, { passive: false });

  // Arrow keys move the view too: hold to keep going. kv is the smoothed direction (-1..1), so it eases in and out.
  const keys = new Set(), kv = { x: 0, y: 0 };
  const isArrow = (k) => k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown';
  window.addEventListener('keydown', (e) => {
    if (!isArrow(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) return;   // sliders and the search box keep their own arrows
    if (state.view === 'home' && !state.definerOpen) { keys.add(e.key); e.preventDefault(); }
    else if (state.view === 'room' && !state.panelOpen) { keys.add(e.key); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key));
  // Clicking anywhere outside the tuning panel hands the keyboard back (a focused slider would swallow the arrows),
  // and clicking a button never leaves it focused with a frame around it.
  window.addEventListener('pointerdown', (e) => {
    const a = document.activeElement;
    if (a && a !== document.body && !e.target.closest('.tune') && a.closest && a.closest('.tune')) a.blur();
  }, true);
  window.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (b && !b.closest('.tune')) b.blur();
  }, true);
  window.addEventListener('blur', () => keys.clear());
  function stepKeys(f) {
    const tx = (keys.has('ArrowLeft') ? 1 : 0) - (keys.has('ArrowRight') ? 1 : 0);   // +1 = look left
    const ty = (keys.has('ArrowDown') ? 1 : 0) - (keys.has('ArrowUp') ? 1 : 0);      // +1 = look down
    const a = 1 - Math.pow(0.85, f);
    kv.x += (tx - kv.x) * a; kv.y += (ty - kv.y) * a;
    if (Math.abs(kv.x) < 0.001) kv.x = 0;
    if (Math.abs(kv.y) < 0.001) kv.y = 0;
  }

  /* ---------- phone motion ----------
     The phone is a camera: its back points at a spot in space (compass heading + elevation). Turning your body moves the view;
     rolling the phone between portrait and landscape changes nothing, because only the pointing direction is used.
     Dragging with a finger still works, and both add up (deltas are integrated, so nothing jumps). */
  const phoneButtons = [];                     // motion + full screen switches live inside the tuning panel (long press on the title)
  const gyro = { on: false, h: null, e: null, roll: null };
  // In full screen (Android) the page layout is forced to follow how the phone is really held, even if the system rotation lock is on:
  // portrait <-> landscape like the camera app, so rows stay level and the world stays upright. Anywhere else the picture is turned instead (paintRoll).
  let lastOri = '';
  function followPhone(rl) {
    if (!document.fullscreenElement || !screen.orientation || !screen.orientation.lock) return;
    const a = Math.abs(rl), want = a < 30 ? 'portrait-primary' : a > 60 && a < 120 ? (rl > 0 ? 'landscape-primary' : 'landscape-secondary') : '';
    if (!want || want === lastOri) return;
    lastOri = want;
    screen.orientation.lock(want).catch(() => { lastOri = ''; });
  }
  function paintRoll() {
    const th = gyro.on && gyro.roll != null && innerHeight >= innerWidth ? gyro.roll * tune.gyroRoll : 0, t = Math.abs(th) * Math.PI / 180;
    const asp = Math.max(innerWidth, innerHeight) / Math.min(innerWidth, innerHeight), sc = Math.cos(t) + Math.sin(t) * asp;   // enlarge so the corners stay covered
    const key = th.toFixed(1); if (paintRoll.k === key) return; paintRoll.k = key;      // touch the DOM only when the turn really changes
    const hud = document.querySelector('.hud');                  // the buttons turn with the world: a sideways box with swapped width and height
    if (hud) {
      const sideways = Math.abs(th) > 45;
      Object.assign(hud.style, sideways ? { inset: 'auto', width: innerHeight + 'px', height: innerWidth + 'px', left: (innerWidth - innerHeight) / 2 + 'px', top: (innerHeight - innerWidth) / 2 + 'px', rotate: th + 'deg' } : { inset: '', width: '', height: '', left: '', top: '', rotate: '' });
    }
    for (const el of [document.getElementById('lens'), document.getElementById('room')]) { el.style.rotate = th ? th.toFixed(2) + 'deg' : ''; el.style.scale = th ? sc.toFixed(3) : ''; }
  }
  const angDiff = (a, b) => ((((a - b) % 360) + 540) % 360) - 180;
  function onOrient(ev) {
    if (!gyro.on || ev.alpha == null || ev.beta == null) return;
    const r = Math.PI / 180, a = ev.alpha * r, b = ev.beta * r, g = (ev.gamma || 0) * r;
    const x = -Math.cos(a) * Math.sin(g) - Math.sin(a) * Math.sin(b) * Math.cos(g);
    const y = -Math.sin(a) * Math.sin(g) + Math.cos(a) * Math.sin(b) * Math.cos(g);
    const z = -Math.cos(b) * Math.cos(g);
    const h = Math.atan2(x, y) / r, el = Math.asin(clamp(z, -1, 1)) / r;      // where the back of the phone points
    // roll: how far the phone is turned around its own back axis (portrait <-> landscape); the picture turns the opposite way, so it stays pinned in space
    if (Math.abs(el) < 80) {
      const d = [x, y, z], ux = [Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(g) * Math.sin(b), Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(g) * Math.sin(b), -Math.sin(g) * Math.cos(b)];
      const len = Math.hypot(d[0], d[1]) || 1, r0 = [d[1] / len, -d[0] / len, 0];                 // screen-right of a level camera: d x up
      const u0 = [r0[1] * d[2] - r0[2] * d[1], r0[2] * d[0] - r0[0] * d[2], r0[0] * d[1] - r0[1] * d[0]];
      const rl = Math.atan2(ux[0] * u0[0] + ux[1] * u0[1] + ux[2] * u0[2], ux[0] * r0[0] + ux[1] * r0[1] + ux[2] * r0[2]) / r;
      const scrAngle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;     // the page itself already turned by this much (auto-rotate)
      followPhone(rl);
      const rle = angDiff(rl, scrAngle);
      // dead zone: the picture only turns when the phone is really held sideways (it snaps to 0 / 90 / -90, never follows small tilts)
      if (gyro.roll == null) gyro.roll = Math.round(rle / 90) * 90;
      else if (Math.abs(angDiff(rle, gyro.roll)) > 62) gyro.roll = Math.round(rle / 90) * 90;
      paintRoll();
    }
    if (gyro.h == null) { gyro.h = h; gyro.e = el; return; }
    const q = clamp(1 - tune.gyroSmooth, 0.03, 1), nh = gyro.h + angDiff(h, gyro.h) * q, ne = gyro.e + (el - gyro.e) * q;   // light smoothing
    let dh = angDiff(nh, gyro.h); const de = ne - gyro.e;
    gyro.h = nh; gyro.e = ne;
    if (Math.abs(el) > 80) dh = 0;                                              // pointing straight up/down: heading is unreliable
    if (state.view === 'home' && !state.definerOpen && !dragging) {
      view.yaw -= dh * tune.gyro; view.pitch -= de * tune.gyro; view.vy = view.vp = 0;
    } else if (state.view === 'room' && !state.panelOpen && !drag && pano.style.width) {
      const k = (parseFloat(pano.style.width) / 360) * tune.gyroRoom;            // one full turn = the whole picture
      state.panX = wrapX(state.panX - dh * k);
      state.panY = clamp(state.panY + de * k, panMinY(), 0);
      roomVx = roomVy = 0; applyPan();
    }
  }

  // phone: the room you are looking at is the one nearest the middle of the screen (no finger needed: you aim with the phone).
  // Staying on the same room for the dwell time starts the hover effect and shows its name; moving on to another one ends it.
  if (LITE) {
    let cur = null, since = 0, lastX = 0, lastY = 0;
    setInterval(() => {
      if (state.view !== 'home' || state.definerOpen || dragging) { if (cur) { cur = null; dwellOff(); realHover = false; syncHover(); } return; }
      let best = null, bd = 1e9, bw = 0;
      for (const t of tiles) { const b = t.el.getBoundingClientRect(); if (!b.width) continue; const d = Math.hypot(b.left + b.width / 2 - innerWidth / 2, b.top + b.height / 2 - innerHeight / 2); if (d < bd) { bd = d; best = t.el; bw = b.width; } }
      if (best && bd > bw * 0.5) best = null;                    // nothing really in the middle
      const bx = best ? best.getBoundingClientRect() : null, cx = bx ? bx.left + bx.width / 2 : 0, cy = bx ? bx.top + bx.height / 2 : 0;
      const moved = best && best === cur ? Math.hypot(cx - lastX, cy - lastY) : 0, off = best ? bd : 0;
      lastX = cx; lastY = cy;
      if (best && best === cur && (dwellTile ? (moved > bw * 0.3 || off > bw * 0.42) : moved > bw * 0.15)) {   // hysteresis: small jitter never toggles the focus   // scrolling away: drop the focus and start counting again
        since = performance.now(); if (dwellTile) { dwellOff(); realHover = false; syncHover(); }
        return;
      }
      if (best !== cur) {
        cur = best; since = performance.now();
        dwellOff(); realHover = false; syncHover();
      } else if (cur && !dwellTile && performance.now() - since >= tune.hoverDwell) {
        dwellTile = cur; cur.classList.add('dwell'); realHover = true; syncHover();
      }
    }, 150);
  }
  const motionBtn = document.createElement('button');
  motionBtn.type = 'button'; motionBtn.className = 'motion-btn';
  const paintMotion = () => { motionBtn.textContent = gyro.on ? 'תנועת המכשיר: פועלת' : 'להפעיל תנועת מכשיר'; motionBtn.classList.toggle('on', gyro.on); paintRoll(); };
  // Motion is on by default. Android turns it on at once; iPhone needs one tap first (its permission prompt must follow a touch).
  const MOTION_KEY = 'waiting-rooms-motion';
  async function setMotion(on, fromTap) {
    if (on) {
      try {
        if (window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function') {
          if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') { if (!fromTap) showToast('אין הרשאה לחיישני התנועה'); return; }
        }
      } catch (err) { if (!fromTap) showToast('אין הרשאה לחיישני התנועה'); return; }
      gyro.h = gyro.e = null; gyro.on = true;
    } else gyro.on = false;
    try { localStorage.setItem(MOTION_KEY, on ? 'on' : 'off'); } catch (e) { /* ignore */ }
    paintMotion();
  }
  motionBtn.addEventListener('click', () => setMotion(!gyro.on, false));
  // full screen without the browser bars: a button (Android and desktop browsers); on iPhone use "Add to Home Screen" instead
  const fsBtn = document.createElement('button');
  fsBtn.type = 'button'; fsBtn.className = 'motion-btn fs-btn'; fsBtn.textContent = 'מסך מלא';
  fsBtn.addEventListener('click', () => {
    const d = document, el = d.documentElement;
    if (d.fullscreenElement) d.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
  });
  const standalone = window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
  if (LITE && !standalone && document.documentElement.requestFullscreen) {
    phoneButtons.push(fsBtn);
    document.addEventListener('fullscreenchange', () => { fsBtn.textContent = document.fullscreenElement ? 'יציאה ממסך מלא' : 'מסך מלא'; });
  }
  if ('DeviceOrientationEvent' in window && (navigator.maxTouchPoints > 0 || /Mobi|Android/i.test(navigator.userAgent))) {
    window.addEventListener('deviceorientation', onOrient);
    phoneButtons.push(motionBtn);
    paintMotion();
    let pref = null; try { pref = localStorage.getItem(MOTION_KEY); } catch (e) { /* ignore */ }
    if (pref !== 'off') {
      if (typeof DeviceOrientationEvent.requestPermission === 'function') {
        const once = () => { window.removeEventListener('pointerup', once, true); setMotion(true, true); };
        window.addEventListener('pointerup', once, true);
      } else setMotion(true, true);
    }
  }

  let lastFrame = performance.now();
  (function loop(now = performance.now()) {
    const f = clamp((now - lastFrame) / 16.67, 0.5, 3);          // frames elapsed, so the glide is the same on any screen
    lastFrame = now;
    stepKeys(f);
    if (state.view === 'home') {
      if (nav === 'hover' && !state.definerOpen) {
        view.yaw -= steer(pointer.x) * 0.9 * tune.hoverSpeed;
        view.pitch += steer(pointer.y) * 0.7 * tune.hoverSpeed;
      } else if (!dragging) {
        view.yaw += view.vy * f; view.pitch += view.vp * f;
        const fr = Math.pow(tune.glide, f);
        view.vy *= fr; view.vp *= fr;
        if (Math.abs(view.vy) < 0.001) view.vy = 0;
        if (Math.abs(view.vp) < 0.001) view.vp = 0;
      }
      if ((kv.x || kv.y) && !state.definerOpen) { view.yaw += kv.x * 1.0 * tune.keySpeed * f; view.pitch += kv.y * 0.8 * tune.keySpeed * f; view.vy = view.vp = 0; }
      updateTiles();
    }
    requestAnimationFrame(loop);
  })();

  // Smoothly move the view to a target (used when flying into or out of a room).
  function tweenView(toYaw, toPitch, ms, ease) {
    const y0 = view.yaw, p0 = view.pitch, dy = wrap(toYaw - y0, 360), dp = wrap(toPitch - p0, pitchPeriod);
    const t0 = performance.now();
    return new Promise((res) => {
      const step = (now) => {
        const k = ease(clamp((now - t0) / ms, 0, 1));
        view.yaw = y0 + dy * k; view.pitch = p0 + dp * k;
        updateTiles();
        if (now - t0 < ms) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  function showToast(msg) {
    toast.textContent = msg;
    toast.classList.add('show');
    clearTimeout(showToast.t);
    showToast.t = setTimeout(() => toast.classList.remove('show'), 2200);
  }

  function onTileClick(tile, el) {
    if (state.view !== 'home') return;
    if (state.definerOpen) { toggleDefiner(false); return; }
    if (!tile.enterable) { showToast('החדר הזה עדיין לא נבנה בהדגמה'); return; }
    enterRoom(tile, el);
  }

  /* ---------- zoom transitions ---------- */
  function makeZoom(image, rect, radius) {
    const z = document.createElement('div');
    z.className = 'zoom';
    z.style.backgroundImage = `url(${image})`;
    setRect(z, rect, radius);
    document.body.append(z);
    return z;
  }
  function setRect(z, r, radius) {
    z.style.left = r.left + 'px';
    z.style.top = r.top + 'px';
    z.style.width = r.width + 'px';
    z.style.height = r.height + 'px';
    z.style.borderRadius = radius + 'px';
  }
  const fullRect = () => ({ left: 0, top: 0, width: window.innerWidth, height: window.innerHeight });

  /* Smart animate: a clone of the tile grows into the room's first frame.
     One progress value s (0 = the tile on the wall, 1 = the room) drives the rectangle, the TV outline,
     the picture (distorted -> flat, framed like the room), the brightness, the vignette and the room's dim. */
  const lerp = (a, b, k) => a + (b - a) * k;

  // The picture is drawn by WebGL so the barrel (vintage-TV) distortion can be un-bent smoothly while the frame grows:
  // at s = 0 it equals the baked tile picture, at s = 1 it is the flat room panorama, with no cross-fade in between.
  function makeGL(canvas, img) {
    const gl = canvas.getContext('webgl', { premultipliedAlpha: false, antialias: false });
    if (!gl) return null;
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
    const vs = sh(gl.VERTEX_SHADER, 'attribute vec2 a; varying vec2 v; void main(){ v = vec2(a.x*.5+.5, .5-a.y*.5); gl_Position = vec4(a,0.,1.); }');
    const fs = sh(gl.FRAGMENT_SHADER, `precision highp float; varying vec2 v; uniform sampler2D tex; uniform float k, bright; uniform vec2 size; uniform vec4 img;
      void main(){ vec2 p = v*2.-1.; float f = (1.+k*dot(p,p)/2.)/(1.+k); vec2 c = (p*f+1.)/2.;
        vec2 t = (c*size - img.xy)/img.zw; gl_FragColor = vec4(texture2D(tex, clamp(t, 0., 1.)).rgb*bright, 1.); }`);
    if (!vs || !fs) return null;
    const pr = gl.createProgram(); gl.attachShader(pr, vs); gl.attachShader(pr, fs); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
    gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pr, 'a');
    gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); } catch (e) { return null; }
    const u = (n) => gl.getUniformLocation(pr, n);
    return { gl, k: u('k'), bright: u('bright'), size: u('size'), img: u('img') };
  }

  async function buildSmartZoom(tileEl, srcFlat, rect0) {
    const imgEl = $('.tile-img', tileEl);
    const t = tileData(tileEl);
    const z = document.createElement('div');
    z.className = 'zoom-tile';
    z.innerHTML = '<canvas class="z-gl"></canvas><img class="z-flat" alt=""><img class="z-baked" alt=""><div class="z-vig"></div><div class="z-dim"></div>';
    const flat = $('.z-flat', z), baked = $('.z-baked', z), cv = $('.z-gl', z);
    const loaded = await loadImg(srcFlat);
    baked.src = imgEl.currentSrc || imgEl.src;
    flat.src = srcFlat;
    // the clone lives in a screen-sized wrapper that carries the same wide-angle stretch as the room (strength follows the zoom, see paintSmartZoom)
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:40;pointer-events:none';
    wrap.classList.toggle('wide', tune.wide > 0);
    wrap.append(z); document.body.append(wrap);
    z.remove = () => wrap.remove();
    const g = loaded ? makeGL(cv, loaded) : null;
    if (g) { flat.remove(); baked.remove(); } else cv.remove();
    let r = rect0 || imgEl.getBoundingClientRect();
    if (r.width < 5) r = tileEl.getBoundingClientRect();
    return {
      z, flat, baked, cv, g, nat: loaded ? { w: loaded.naturalWidth, h: loaded.naturalHeight } : null,
      vig: $('.z-vig', z), dim: $('.z-dim', z),
      from: { left: r.left, top: r.top, width: r.width, height: r.height },
      br: t && t.br != null ? t.br : tune.bright,
      blur: t && t.blur ? t.blur : 0,
      cx: t && t.cx != null ? t.cx : null,
    };
  }

  function paintSmartZoom(c, s) {
    if (tune.wide > 0) { wideK = s; paintWideK(); }                  // the stretch grows with the zoom, in one piece
    const vw = window.innerWidth, vh = window.innerHeight, f = c.from;
    const L = lerp(f.left, 0, s), T = lerp(f.top, 0, s), W = lerp(f.width, vw, s), H = lerp(f.height, vh, s);
    c.z.style.left = L + 'px'; c.z.style.top = T + 'px'; c.z.style.width = W + 'px'; c.z.style.height = H + 'px';

    // the flat picture: "cover" inside the tile at the start, the room panorama's exact rectangle at the end
    const iw = (c.nat ? c.nat.w : c.flat && c.flat.naturalWidth) || 1600, ih = (c.nat ? c.nat.h : c.flat && c.flat.naturalHeight) || 900;
    const k0 = Math.max(f.width / iw, f.height / ih);
    const a = { l: c.cx != null ? f.width / 2 - c.cx * iw * k0 : (f.width - iw * k0) * 0.55, t: (f.height - ih * k0) * 0.5, w: iw * k0, h: ih * k0 };
    const pw = parseFloat(pano.style.width);
    const b = pw ? { l: state.panX, t: state.panY, w: pw, h: parseFloat(pano.style.height) || vh } : (() => { const k = Math.max(vw / iw, vh / ih); return { l: (vw - iw * k) * 0.55, t: 0, w: iw * k, h: ih * k }; })();
    const im = { l: lerp(a.l, b.l, s), t: lerp(a.t, b.t, s), w: lerp(a.w, b.w, s), h: lerp(a.h, b.h, s) };
    const bright = lerp(c.br, 1, s);

    if (c.g) {
      const { gl } = c.g, dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(2, Math.round(W * dpr)), ch = Math.max(2, Math.round(H * dpr));
      if (c.cv.width !== cw || c.cv.height !== ch) { c.cv.width = cw; c.cv.height = ch; }
      gl.viewport(0, 0, cw, ch);
      gl.uniform1f(c.g.k, tune.crt * (1 - s));
      gl.uniform1f(c.g.bright, bright);
      gl.uniform2f(c.g.size, W, H);
      gl.uniform4f(c.g.img, im.l, im.t, im.w, im.h);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      c.cv.style.filter = c.blur ? `blur(${(c.blur * (1 - s)).toFixed(2)}px)` : '';
    } else {
      c.flat.style.left = im.l + 'px'; c.flat.style.top = im.t + 'px'; c.flat.style.width = im.w + 'px'; c.flat.style.height = im.h + 'px';
      const filt = `brightness(${bright.toFixed(3)}) blur(${(c.blur * (1 - s)).toFixed(2)}px)`;
      c.flat.style.filter = filt; c.baked.style.filter = filt;
      c.baked.style.opacity = String(1 - s);
    }
    c.vig.style.opacity = String(1 - s);
    c.dim.style.opacity = String(s);

    const k = 1 - s;
    $('#crtPathZoom').setAttribute('d', crtPathD(tune.edgeIn * k, Math.min(0.3, tune.corner * k / W), Math.min(0.3, tune.corner * k / H)));
  }

  function runSmartZoom(c, s0, s1, ms) {
    const t0 = performance.now();
    return new Promise((res) => {
      const step = (now) => {
        const p = clamp((now - t0) / ms, 0, 1);
        paintSmartZoom(c, lerp(s0, s1, easeInOut(p)));
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }

  async function enterRoom(tile, el) {
    state.view = 'zoom';
    state.lastTile = el;
    ROOM = ROOMS[tile.id] || ROOM;
    state.savedView = { yaw: view.yaw, pitch: view.pitch };
    state.variation = Math.max(0, ROOM.variations.findIndex((v) => v.image === tile.img));
    view.vy = view.vp = 0;
    prepareRoom();
    fadeTo(sounds.static, state.soundOn ? 0.3 : 0, 300);

    // 1. turn the world so the tile sits flat in the middle of the screen
    const t = tileData(el);
    await tweenView(t.yaw, t.pitch, 420, easeInOut);
    await new Promise((r) => requestAnimationFrame(r));

    // 2. swap the real tile for its exact clone and let the clone grow
    const c = await buildSmartZoom(el, tile.img);
    paintSmartZoom(c, 0);
    el.style.transition = 'none';
    el.style.opacity = '0';
    const ms = tune.zoomMs;
    home.style.transition = `filter ${ms}ms ease-in, opacity 0.6s ease`;
    home.style.filter = 'blur(4px)';
    dimmer.style.transition = `opacity ${ms}ms ease-in`;
    dimmer.style.opacity = tune.enterDim;
    // the title cuts straight to the room's name in white as the picture starts to grow (no black-to-black-to-white change)
    titleText.textContent = ROOM.variations[state.variation].label;
    body.classList.add('title-room');
    await runSmartZoom(c, 0, 1, ms);

    // 3. the clone now equals the room's first frame: show the room under it, then let the clone dissolve
    room.style.transition = 'none';                               // it appears at full strength under the identical clone; only the edge effects ease in
    room.classList.add('show');
    room.getBoundingClientRect();
    room.style.transition = '';
    requestAnimationFrame(() => room.classList.add('edges'));
    room.setAttribute('aria-hidden', 'false');
    body.dataset.view = 'room';
    state.view = 'room';
    syncSound(1200);
    home.classList.add('away');
    c.z.style.transition = 'opacity 0.5s ease 0.15s';
    c.z.style.opacity = '0';
    await wait(700);
    dimmer.style.transition = 'none'; dimmer.style.opacity = 0;
    c.z.remove();
    el.style.opacity = ''; el.style.transition = '';
    await wait(300);
    home.style.transition = '';
    home.style.filter = '';
  }

  // The tile should show the part of the room that was on screen when leaving. A view that straddles the panorama's
  // seam can't be cropped, so the room first scrolls a little (in view) to the nearest spot that doesn't touch it.
  const TILE_AR = 1.6;
  function viewFrac() {
    const pw = parseFloat(pano.style.width) || 1, ph = parseFloat(pano.style.height) || 1;
    const f = Math.min(1, TILE_AR / (pw / ph));
    const cx = ((((window.innerWidth / 2 - state.panX) / pw) % 1) + 1) % 1;
    return { pw, f, cx };
  }
  async function nudgeOffSeam() {
    const { pw, f, cx } = viewFrac();
    if (f >= 1) return;
    const ok = Math.min(Math.max(cx, f / 2), 1 - f / 2);
    if (Math.abs(ok - cx) < 0.002) return;
    const from = state.panX, to = from + (cx - ok) * pw, t0 = performance.now(), ms = 420;
    await new Promise((res) => {
      const step = (now) => {
        const p = Math.min(1, (now - t0) / ms);
        state.panX = wrapX(lerp(from, to, easeInOut(p))); applyPan();
        if (p < 1) requestAnimationFrame(step); else res();
      };
      requestAnimationFrame(step);
    });
  }
  async function cropViewed(el, src) {
    const t = tileData(el), { f, cx } = viewFrac();
    if (!t || f >= 1) { if (t) t.cx = null; return null; }
    try {
      const im = await loadImg(src);
      if (!im) return null;
      const c = Math.min(Math.max(cx, f / 2), 1 - f / 2), cw = 960, ch = Math.round(cw / TILE_AR);
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      cv.getContext('2d').drawImage(im, (c - f / 2) * im.naturalWidth, 0, f * im.naturalWidth, im.naturalHeight, 0, 0, cw, ch);
      t.cx = c;
      return cv.toDataURL('image/jpeg', 0.9);
    } catch (e) { t.cx = null; return null; }
  }

  async function exitRoom() {
    if (state.view !== 'room') return;
    state.view = 'zoom';
    togglePanel(false);
    let el = state.lastTile;
    // the wall is rebuilt when the window changes size or a setting moves while a room is open; the tile we entered from is then
    // gone from the page (its box sits in the corner), so pick the same room's tile nearest to where the view is now
    if (!el || !el.isConnected) {
      let best = null, bd = Infinity;
      for (const t of tiles) {
        if (t.el.dataset.id !== (el && el.dataset.id)) continue;
        const d = Math.abs(wrap(t.yaw - view.yaw, yawPeriod)) + Math.abs(wrap(t.pitch - view.pitch, pitchPeriod));
        if (d < bd) { bd = d; best = t.el; }
      }
      if (best) { el = best; state.lastTile = best; }
    }
    const ms = tune.zoomMs;
    const src = layers[activeLayer].getAttribute('src');
    await nudgeOffSeam();

    // the wall comes back underneath, with the tile still hidden and blurred like the room's edges
    home.style.transition = 'none';
    home.style.filter = 'blur(4px)';
    el.style.transition = 'none';
    el.style.opacity = '0';
    home.classList.remove('away');
    dimmer.style.transition = 'none'; dimmer.style.opacity = tune.enterDim;
    try { updateTiles(); } catch (e) { /* keep going */ }
    const rect0 = $('.tile-img', el).getBoundingClientRect().toJSON();   // measured now, before the picture swap below can change anything
    const shown = await cropViewed(el, src);
    await setTileImage(el.dataset.id, ROOM.variations[state.variation].image, shown);
    const c = await buildSmartZoom(el, src, rect0);
    c.z.style.opacity = '0';
    paintSmartZoom(c, 1);
    c.z.getBoundingClientRect();
    room.classList.remove('edges');                              // the edge blur and vignette ease out while the clone (which has none) fades in
    c.z.style.transition = 'opacity 0.25s ease';
    c.z.style.opacity = '1';
    await wait(260);
    room.classList.remove('show');
    room.setAttribute('aria-hidden', 'true');
    body.dataset.view = 'home';
    body.classList.remove('title-room');
    titleText.textContent = 'חדרי המתנה';
    state.soundView = 'home';
    syncSound(900);
    c.z.style.transition = 'none';
    home.style.transition = `filter ${ms}ms ease-out`;
    home.style.filter = 'blur(0px)';
    dimmer.style.transition = `opacity ${ms}ms ease-out`; dimmer.style.opacity = 0;
    await runSmartZoom(c, 1, 0, ms);
    // reveal the real tile first (no fade), and only then drop the clone, so nothing flashes in between
    el.style.transition = 'none'; el.style.opacity = '1';
    home.style.transition = 'none'; home.style.filter = '';
    home.getBoundingClientRect();
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    c.z.remove();
    el.style.opacity = ''; el.style.transition = '';
    home.style.transition = '';
    // 3. turn the world back to where it was before the visit
    await tweenView(state.savedView.yaw, state.savedView.pitch, 420, easeInOut);
    state.view = 'home';
    state.soundView = null;
    syncSound(300);
  }

  /* ---------- room ---------- */
  function currentRatio() {
    const img = layers[activeLayer];
    return img.naturalWidth ? img.naturalWidth / img.naturalHeight : 3;
  }
  function layoutPano(keepCenter = true) {
    const vw = window.innerWidth, vh = window.innerHeight;
    const H = vh * tune.roomZoom, w = H * currentRatio();
    const oldH = parseFloat(pano.style.height) || 0;
    if (keepCenter && oldH && Math.abs(oldH - H) > 0.5) {          // zooming keeps the point at the middle of the screen
      const r = H / oldH;
      state.panX = vw / 2 - (vw / 2 - state.panX) * r;
      state.panY = vh / 2 - (vh / 2 - state.panY) * r;
    }
    pano.style.width = w + 'px';
    pano.style.height = H + 'px';
    state.panX = wrapX(state.panX);
    state.panY = clamp(state.panY, Math.min(0, vh - H), 0);
    applyPan();
  }
  // endless sideways turn: the picture is followed by a mirrored copy on each side (so the seams match), and the position wraps every two picture widths
  const wrapX = (x) => {
    const w = parseFloat(pano.style.width) || 0, vw = window.innerWidth;
    if (w < vw) return clamp(x, Math.min(0, vw - w), 0);
    const c = vw / 2 - x;                                     // pano coordinate under the middle of the screen
    return vw / 2 - ((((c + w / 2) % (2 * w)) + 2 * w) % (2 * w) - w / 2);
  };
  const wrapDelta = (d) => { const p = 2 * (parseFloat(pano.style.width) || 1e9); return ((((d + p / 2) % p) + p) % p) - p / 2; };
  const wings = [-1, 1].map((side) => {
    const d = document.createElement('div');
    d.style.cssText = `position:absolute;top:0;height:100%;width:100%;left:${side * 100}%;pointer-events:none;overflow:hidden`;
    d.innerHTML = '<img alt="" style="width:100%;height:100%;object-fit:cover;transform:scaleX(-1);user-select:none;-webkit-user-drag:none;filter:brightness(0.8)">';
    pano.prepend(d);
    return d.firstChild;
  });
  function paintWings() {
    const src = layers[activeLayer].getAttribute('src');
    wings.forEach((i) => { if (src && i.getAttribute('src') !== src) i.src = src; });
  }
  const panMinY = () => Math.min(0, window.innerHeight - (parseFloat(pano.style.height) || 0));
  function applyPan() {
    if (room.classList.contains('hovering') && Math.abs(state.panX - panRef) > (LITE ? 24 : 160)) clearHotspots();
    pano.style.transform = `translate3d(${state.panX}px,${state.panY}px,0)`; paintWings(); paintRoomGhosts(); }
  // Directional (zoom) blur inside rooms: copies of the panorama scaled about the screen center, masked to the edges.
  function paintRoomGhosts(rebuild) {
    const n = tune.dbRoom > 0 ? tune.dbRoomN : 0;
    if (rebuild || ghostBox.childElementCount !== n) {
      ghostBox.innerHTML = '';
      for (let g = 1; g <= n; g++) {
        const w = document.createElement('div');
        w.style.opacity = (1 / (g + 1)).toFixed(3);
        w.dataset.f = (((g % 2 ? 1 : -1) * Math.ceil(g / 2)) / Math.ceil(n / 2)).toFixed(3);
        w.innerHTML = '<img alt="">';
        ghostBox.append(w);
      }
    }
    const vw = window.innerWidth, vh = window.innerHeight, pw = parseFloat(pano.style.width) || vw, ph = parseFloat(pano.style.height) || vh;
    const src = layers[activeLayer].getAttribute('src');
    ghostBox.querySelectorAll(':scope > div').forEach((w) => {
      const img = w.firstChild, sc = 1 + (+w.dataset.f * tune.dbRoom) / (vw / 2);
      if (img.getAttribute('src') !== src) img.src = src;
      img.style.width = pw + 'px'; img.style.height = ph + 'px';
      img.style.transform = `translate3d(${(vw / 2) * (1 - sc) + sc * state.panX}px,${(vh / 2) * (1 - sc) + sc * state.panY}px,0) scale(${sc})`;
    });
  }

  function prepareRoom() {
    const v = ROOM.variations[state.variation];
    const l = layers[activeLayer];
    layers.forEach((x) => x.classList.remove('on'));
    l.onload = () => {
      layoutPano();
      const w = parseFloat(pano.style.width), H = parseFloat(pano.style.height);
      state.panX = clamp(-(w * ROOM.startX - window.innerWidth / 2), Math.min(0, window.innerWidth - w), 0);
      state.panY = clamp((window.innerHeight - H) / 2, Math.min(0, window.innerHeight - H), 0);
      applyPan();
    };
    l.src = v.image;
    l.classList.add('on');
    if (l.complete && l.naturalWidth) l.onload();
    renderHotspots();
    renderMetrics();
    renderPager();
    renderSituations();
    renderAid();
    renderInfo();
  }

  // a lit point (and the dimming of the room around it) goes away when another one is picked or the view moves on
  let panRef = 0;
  function clearHotspots() {
    hotspotsEl.querySelectorAll('.hs.active').forEach((h) => h.classList.remove('active'));
    room.classList.remove('hovering');
  }
  function renderHotspots() {
    const v = ROOM.variations[state.variation];
    hotspotsEl.innerHTML = '';
    v.hotspots.forEach((h) => {
      const el = document.createElement('div');
      el.className = 'hs';
      el.style.left = h.x * 100 + '%';
      el.style.top = h.y * 100 + '%';
      el.innerHTML = `<span class="dot"></span><div class="label"><b>${h.title}</b><small>${h.text}</small></div>`;
      const on = () => {
        clearHotspots();                                // only one point is lit at a time
        panRef = state.panX;
        const r = el.getBoundingClientRect();
        el.classList.toggle('flip', r.left < 320);
        el.classList.add('active');
        room.classList.add('hovering');
      };
      const off = () => { el.classList.remove('active'); room.classList.remove('hovering'); };
      el.addEventListener('pointerenter', on);
      el.addEventListener('pointerleave', off);
      el.addEventListener('click', (e) => {            // taps on phones
        e.stopPropagation();
        el.classList.contains('active') ? off() : on();
      });
      el.addEventListener('pointerdown', (e) => e.stopPropagation());
      hotspotsEl.append(el);
    });
  }

  // the info panel: one heading and one paragraph per kind of information; the situations list sits among them when a room has several
  function renderInfo() {
    const v = ROOM.variations[state.variation], info = { ...ROOM.info, ...(v.info || {}) }, menu = $('#menu');
    menu.querySelectorAll('.sec-h, .sec-p').forEach((n) => n.remove());
    const many = INFO_HEADS.filter(([k]) => k !== 'sit' && info[k]).length > 1;   // a room with a single text shows it without a heading
    INFO_HEADS.forEach(([k, label]) => {
      if (k === 'sit') { if (ROOM.variations.length > 1) { menu.append(situationsBtn, situationsEl); situationsBtn.classList.add('sec-h'); } return; }
      if (!info[k]) return;
      const p = document.createElement('p'); p.className = 'sec-p'; p.textContent = info[k];
      if (many) { const hd = document.createElement('div'); hd.className = 'sec-h'; hd.textContent = label; menu.append(hd); }
      menu.append(p);
    });
  }
  function renderMetrics() {
    const m = ROOM.variations[state.variation].metrics, nt = ROOM.variations[state.variation].notes || {};
    $('#nMood').textContent = nt.mood || ''; $('#nPatience').textContent = nt.patience || ''; $('#nTime').textContent = nt.time || '';
    $('#mMood').style.setProperty('--v', m.mood);
    $('#mPatience').style.setProperty('--v', m.patience);
    $('#mTime').style.setProperty('--v', m.time);
  }
  function renderAid() {
    const box = $('.aid-box');
    box.classList.toggle('img', !!ROOM.aid);
    box.style.backgroundImage = ROOM.aid ? `url(${ROOM.aid})` : '';
  }
  function renderPager() {
    const single = ROOM.variations.length < 2;
    $('#pager').classList.toggle('single', single);
    situationsBtn.hidden = single; situationsEl.hidden = single;
    pagerDots.forEach((d, i) => d.classList.toggle('on', i === state.variation));
  }
  function renderSituations() {
    situationsEl.innerHTML = '';
    ROOM.variations.forEach((v, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = v.label;
      b.classList.toggle('on', i === state.variation);
      b.addEventListener('click', (e) => { e.stopPropagation(); switchVariation(i); });
      situationsEl.append(b);
    });
  }

  // Switching variation = changing channel on an old TV: the picture rolls and blurs, static rises,
  // the image is swapped at the peak, then everything settles. Strengths are tune.ch* (sliders work inside rooms).
  const staticCv = document.createElement('canvas');
  staticCv.width = 192; staticCv.height = 108;
  staticCv.className = 'static';
  room.insertBefore(staticCv, $('.blur-edge', room));
  const sctx = staticCv.getContext('2d'), sdata = sctx.createImageData(192, 108);
  function drawStatic() {
    const d = sdata.data;
    for (let i = 0; i < d.length; i += 4) { const v = (Math.random() * 255) | 0; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
    sctx.putImageData(sdata, 0, 0);
  }
  function runChannel(onPeak) {
    const t0 = performance.now(), ms = tune.chMs, vh = window.innerHeight;
    let swapped = false;
    ghostBox.style.visibility = 'hidden';
    return new Promise((res) => {
      const step = (now) => {
        const p = clamp((now - t0) / ms, 0, 1), e = Math.sin(Math.PI * p);
        if (!swapped && p >= 0.5) { swapped = true; onPeak(); }
        pano.style.top = (tune.chRoll * vh * 0.45 * e * e * (p < 0.5 ? 1 : -1)).toFixed(1) + 'px';
        pano.style.filter = `blur(${(tune.chBlur * e).toFixed(1)}px) brightness(${(1 + 0.25 * e * tune.chNoise).toFixed(2)})`;
        staticCv.style.opacity = (tune.chNoise * e * 0.9).toFixed(2);
        if (tune.chNoise > 0) drawStatic();
        if (p < 1) requestAnimationFrame(step);
        else { ghostBox.style.visibility = ''; paintRoomGhosts(); pano.style.top = ''; pano.style.filter = ''; staticCv.style.opacity = '0'; res(); }
      };
      requestAnimationFrame(step);
    });
  }

  let switching = false;
  async function switchVariation(i) {
    if (switching || i === state.variation || i < 0 || i >= ROOM.variations.length) return;
    switching = true;
    state.variation = i;
    const v = ROOM.variations[i];
    const next = 1 - activeLayer;
    const nextImg = layers[next];
    await new Promise((res) => { nextImg.onload = res; nextImg.src = v.image; if (nextImg.complete && nextImg.naturalWidth) res(); });
    await runChannel(() => {
      layers.forEach((l) => { l.style.transition = 'none'; });
      layers[activeLayer].classList.remove('on');
      nextImg.classList.add('on');
      activeLayer = next;
      layoutPano();
      renderHotspots();
      renderMetrics();
      renderPager();
      renderSituations();
      renderInfo();
      titleText.textContent = v.label;
      syncSound(Math.min(1400, tune.chMs * 2));
    });
    layers.forEach((l) => { l.style.transition = ''; });
    switching = false;
  }

  /* panel and definer */
  function togglePanel(force) {
    state.panelOpen = force ?? !state.panelOpen;
    panel.classList.toggle('open', state.panelOpen);
    panel.setAttribute('aria-hidden', String(!state.panelOpen));
    $('#panelBg').classList.toggle('open', state.panelOpen);
    $('#panelEdge').classList.toggle('open', state.panelOpen);
    syncDefinerLook();
    if (!state.panelOpen) situationsEl.classList.remove('open');
  }
  // phone: the definition is short lines that are easy to scan, and its block steps in to where the word "המתנה" starts in the title
  function phoneDefinition() {
    if (!LITE) return;
    const ps = definer.querySelectorAll('p');
    if (ps[0]) ps[0].innerHTML = 'חדר המתנה הוא אל-מקום.<br>הזמן עצמו הוא החוויה.<br>מרחב מעבר, זהה בכל מקום,<br>שאין בו אלא ההמתנה.';
    if (ps[1]) ps[1].innerHTML = 'אפשר להיכנס לחדרים,<br>להאזין להם,<br>ולחשוב איך מעבירים את הזמן.';
    updateDefIndent();
  }
  function updateDefIndent() {
    if (!LITE) return;
    const n = titleText.firstChild;
    let ind = 0;
    if (n && n.nodeType === 3 && /^\S+\s/.test(n.textContent) && state.view === 'home') {
      // the block starts under the last letter of the title's last word (the second ה of המתנה)
      const w = n.textContent.trimEnd().length, rg = document.createRange();
      rg.setStart(n, w - 1); rg.setEnd(n, w); ind = window.innerWidth - rg.getBoundingClientRect().right;   // distance from the screen edge to the last letter's right side
    } else ind = parseFloat(document.documentElement.style.getPropertyValue('--def-ind')) || 0;
    const R = document.documentElement.style;
    R.setProperty('--def-ind', ind.toFixed(1));
    R.setProperty('--def-m', ind + 'px');
  }
  function toggleDefiner(force) {
    updateDefIndent();
    state.definerOpen = force ?? !state.definerOpen;
    $('#defEdge').classList.toggle('open', state.definerOpen);
    $('#defBg').classList.toggle('open', state.definerOpen);
    syncDefinerLook();
    definer.classList.toggle('open', state.definerOpen);
    definer.setAttribute('aria-hidden', String(!state.definerOpen));
  }

  phoneDefinition();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(updateDefIndent);
  window.addEventListener('resize', updateDefIndent);
  titleBtn.addEventListener('click', () => {
    if (state.view === 'room') togglePanel();
    else if (state.view === 'home') toggleDefiner();
  });
  exitBtn.addEventListener('click', exitRoom);
  situationsBtn.addEventListener('click', () => situationsEl.classList.toggle('open'));
  panel.addEventListener('click', (e) => { if (e.target === panel) togglePanel(false); });
  definer.addEventListener('click', () => toggleDefiner(false));
  // Keep the drag handler from capturing the pointer, otherwise the click never reaches the dots.
  $('#pager').addEventListener('pointerdown', (e) => e.stopPropagation());
  pagerDots.forEach((d) => d.addEventListener('click', (e) => { e.stopPropagation(); switchVariation(+d.dataset.i); }));

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (state.definerOpen) toggleDefiner(false);
      else if (state.panelOpen) togglePanel(false);
      else if (state.view === 'room') exitRoom();
    }
    if (state.view === 'room' && !state.panelOpen) {
      if (e.key === 'ArrowDown') switchVariation(state.variation + 1);
      if (e.key === 'ArrowUp') switchVariation(state.variation - 1);
    }
  });

  /* drag to look around */
  let drag = null, roomVx = 0, roomVy = 0;
  room.addEventListener('pointerdown', (e) => {
    if (state.panelOpen || nav === 'hover') return;
    roomVx = 0; roomVy = 0;
    drag = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY, moved: false };
    room.classList.add('dragging');
    room.setPointerCapture(e.pointerId);
  });
  room.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) drag.moved = true;
    const before = state.panX, beforeY = state.panY;
    state.panX = wrapX(drag.panX + dx);
    state.panY = clamp(drag.panY + dy, panMinY(), 0);
    applyPan();
    const now = performance.now(), f = clamp((now - (drag.t || now - 16)) / 16.67, 0.5, 4);
    drag.t = now; drag.moveT = now;
    roomVx += (wrapDelta(state.panX - before) / f - roomVx) * 0.35;
    roomVy += ((state.panY - beforeY) / f - roomVy) * 0.35;
  });
  const endDrag = () => {
    if (drag && performance.now() - (drag.moveT || 0) > 90) roomVx = roomVy = 0;
    drag = null; room.classList.remove('dragging');
  };
  room.addEventListener('pointerup', endDrag);
  room.addEventListener('pointercancel', endDrag);
  room.addEventListener('dragstart', (e) => e.preventDefault());       // no native image drag (it showed a no-entry cursor and blocked turning)
  room.addEventListener('selectstart', (e) => e.preventDefault());

  // hover mode: the panorama slides toward the side the pointer is on
  (function roomSteer() {
    const ok = state.view === 'room' && !state.panelOpen && pano.style.width;
    if (ok && (kv.x || kv.y)) {
      state.panX = wrapX(state.panX + kv.x * 12 * tune.keySpeed);
      state.panY = clamp(state.panY - kv.y * 12 * tune.keySpeed, panMinY(), 0);
      roomVx = roomVy = 0; applyPan();
    } else if (nav === 'hover' && ok) {
      state.panX = wrapX(state.panX - steer(pointer.x) * 12 * tune.hoverSpeed);
      state.panY = clamp(state.panY - steer(pointer.y) * 12 * tune.hoverSpeed, panMinY(), 0);
      applyPan();
    } else if (nav === 'drag' && ok && !drag && (Math.abs(roomVx) > 0.02 || Math.abs(roomVy) > 0.02)) {
      // glide after letting go of a drag
      state.panX = wrapX(state.panX + roomVx);
      state.panY = clamp(state.panY + roomVy, panMinY(), 0);
      applyPan();
      roomVx *= tune.glide; roomVy *= tune.glide;
    }
    requestAnimationFrame(roomSteer);
  })();

  // scroll down for the next situation
  let wheelLock = false;
  room.addEventListener('wheel', (e) => {
    if (state.panelOpen || wheelLock || Math.abs(e.deltaY) < 20) return;
    wheelLock = true;
    switchVariation(state.variation + (e.deltaY > 0 ? 1 : -1));
    setTimeout(() => (wheelLock = false), 1100);
  }, { passive: true });

  window.addEventListener('resize', () => { applyTune(); if (state.view === 'room') layoutPano(); });

  /* ---------- start ---------- */
  applyTune();
  applyNav();
  buildTunePanel();
  buildWall();
})();
