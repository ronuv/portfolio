// ronuv: scenes, interactions, effects. Page text lives in content.js, backend settings in config.js.
const SC = {
  day1: { w: 400, h: 483, peak: 238.1, fill: 'rgb(68,135,9)' },
  night2: { w: 900, h: 675, peak: 383, fill: 'rgb(0,0,0)' },
};
const $ = (id) => document.getElementById(id),
  stage = $('stage'),
  art = $('art'),
  cv = $('smoke'),
  ctx = cv.getContext('2d'),
  pg = $('page'),
  tip = document.querySelector('.tip'),
  c1 = document.querySelector('.c1'),
  c2 = document.querySelector('.c2');
const DEF = {
  lastMsg: 0,
  hinted: false,
  sound: false,
  fireflies: true,
  grain: true,
  autotime: true,
  anim: true,
  vol: 0.8,
  smokeAmt: 1,
  windAmt: 1,
  wxAmt: 0.1,
  sv: 2,
  name: '',
  bests: {},
  local: {},
};
let ST = Object.assign({}, DEF);
try {
  const o = JSON.parse(localStorage.getItem('ronuv') || '{}');
  if (!(o.sv >= 2)) delete o.wxAmt; // v2: rain and snow now start very low, so drop the old saved 100% once
  ST = Object.assign(ST, o, { sv: 2 });
} catch (e) {}
const save = () => {
  try {
    localStorage.setItem('ronuv', JSON.stringify(ST));
  } catch (e) {}
};
let VW = 0,
  VH = 0,
  W = 0,
  dpr = 1,
  hot = false,
  mx = -999,
  my = -999,
  pmx = 0,
  lit = true,
  bt = 0,
  hue = 25,
  hueT = 25,
  T = 0,
  ws = 30,
  x1 = 0,
  x2 = 0,
  lastBtn = null,
  star = null,
  pr = 0,
  wk = 'rain',
  nf = 0,
  G = null;
const hr = new Date().getHours();
const S = {
  night: ST.autotime && (hr >= 19 || hr < 6),
  wind: true,
  pos: 0,
  alt: false,
  page: null,
  face: false,
  weather: 'none',
};
// the scene switches (day/night, wind, weather, the other daytime scene and where the cat sits)
// are remembered for the rest of the visit, so coming back (e.g. through the pull cord) finds
// the scene as you left it. A new visit starts fresh, following the clock again.
const SCENE_KEY = 'ronuvScene';
try {
  const o = JSON.parse(sessionStorage.getItem(SCENE_KEY) || 'null');
  if (o) {
    for (const k of ['night', 'wind', 'alt']) if (typeof o[k] === 'boolean') S[k] = o[k];
    if (['none', 'rain', 'snow'].includes(o.weather)) S.weather = o.weather;
    if (S.weather !== 'none') wk = S.weather;
    if ([0, 1, 2].includes(o.pos)) S.pos = o.pos;
  }
} catch (e) {}
function saveScene() {
  try {
    const { night, wind, alt, weather, pos } = S;
    sessionStorage.setItem(SCENE_KEY, JSON.stringify({ night, wind, alt, weather, pos }));
  } catch (e) {}
}
function size() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  VW = innerWidth;
  VH = innerHeight;
  S.portrait = VW / VH < 0.85;
  cv.width = VW * dpr;
  cv.height = VH * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  layoutScenes();
  applyCat();
}
function layoutScenes() {
  const Yc = 0.54 * VH;
  for (const id in SC) {
    const c = SC[id],
      s = Math.max(VW / c.w, Yc / c.peak),
      el = $(id);
    el.style.background = c.fill;
    el.querySelectorAll('.pic').forEach((p) => {
      p.style.left = (VW - c.w * s) / 2 + 'px';
      p.style.top = Yc - c.peak * s + 'px';
      p.style.width = c.w * s + 'px';
      p.style.height = c.h * s + 'px';
    });
  }
}
function applyScene() {
  saveScene();
  const key = S.night ? 'night2' : 'day1',
    b = document.body.classList;
  Object.keys(SC).forEach((id) => $(id).classList.toggle('on', id === key));
  b.toggle('night', S.night);
  b.toggle('calm', !S.wind);
  b.toggle('wet', S.weather !== 'none');
  b.toggle('nograin', !ST.grain);
  b.toggle('noanim', !ST.anim);
  document.documentElement.style.setProperty(
    '--pco',
    S.weather !== 'none' ? 0.95 : key === 'day1' ? 0 : S.night ? 0.65 : 0.95,
  );
  audioUpdate();
}
function applyCat() {
  if (typeof strands !== 'undefined') strands.length = 0;
  const sw = stage.offsetWidth,
    sh = stage.offsetHeight,
    ox = stage.offsetLeft,
    oy = stage.offsetTop,
    hx = ox + 0.625 * sw,
    hy = oy + 0.185 * sh,
    cx = ox + 0.5 * sw,
    by = oy + sh;
  let s = 1,
    tx = 0,
    ty = 0;
  // on a page, the cat sits on the left with the text on the right, unless it was moved
  // to the right; then the text moves over to the left side (see setSide)
  const right = !S.portrait && (S.page || S.face) && S.pos === 2,
    side = right ? 0.73 * VW : 0.27 * VW;
  if (S.page || S.face) setSide(right);
  if (S.face) {
    s = Math.min((0.64 * VH) / (0.315 * sh), S.portrait ? (0.9 * VW) / (0.55 * sw) : 99);
    const a = S.portrait ? 0.5 * VW : side,
      b = S.portrait ? 0.3 * VH : 0.5 * VH;
    tx = a - hx;
    ty = b - hy;
  } else if (S.page) {
    s = S.portrait ? 0.5 : 0.82;
    const a = S.portrait ? 0.5 * VW + [0, -0.22, 0.22][S.pos] * VW : side;
    tx = a - (hx + (cx - hx) * s);
    ty = (by - hy) * (1 - s);
  } else {
    const d = (S.portrait ? 0.22 : 0.25) * VW;
    tx = [0, -d, d][S.pos];
    s = S.pos ? 0.95 : 1;
    ty = (by - hy) * (1 - s);
  }
  stage.style.transform = 'translate(' + tx + 'px,' + ty + 'px) scale(' + s + ')';
}
// put the page text on the side opposite the cat, sliding it across when it changes
function setSide(right) {
  const b = document.body.classList;
  if (b.contains('flip') === right) return;
  const el = pg.querySelector('.in'),
    // only slide when the text is already showing; otherwise just place it
    open = pg.classList.contains('open') && +getComputedStyle(pg).opacity > 0.5,
    r0 = el.getBoundingClientRect();
  b.toggle('flip', right);
  if (!open || !ST.anim) return;
  const dx = r0.left - el.getBoundingClientRect().left;
  if (dx)
    el.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], {
      duration: 1150,
      easing: 'cubic-bezier(0.65, 0, 0.25, 1)',
    });
}
// interactions
function pulse(a) {
  a.classList.add('pulse');
  setTimeout(() => a.classList.remove('pulse'), 450);
}
function oops(a) {
  const i = pg.querySelector('.in');
  i.classList.remove('shake');
  i.offsetWidth;
  i.classList.add('shake');
  setTimeout(() => i.classList.remove('shake'), 450);
  if (a && a.closest('svg')) {
    a.classList.add('err');
    setTimeout(() => a.classList.remove('err'), 450);
  }
}
document.querySelectorAll('[data-act]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    pulse(a);
    const k = a.dataset.act;
    if (k === 'night') {
      S.night = !S.night;
      applyScene();
    } else if (k === 'wind') {
      S.wind = !S.wind;
      applyScene();
    } else if (k === 'scene') {
      if (S.night) shoot();
      else {
        S.alt = !S.alt;
        applyScene();
      }
    } else if (k === 'move') {
      // on a page (wide screens) the cat swaps sides; otherwise it cycles centre, left, right
      if (S.page && !S.portrait) S.pos = S.pos === 2 ? 1 : 2;
      else S.pos = (S.pos + 1) % 3;
      saveScene();
      applyCat();
    }
  }),
);
function markCur(id) {
  document.querySelectorAll('.cur').forEach((x) => x.classList.remove('cur'));
  if (id)
    document.querySelectorAll('[data-page="' + id + '"]').forEach((x) => x.classList.add('cur'));
}
let playNext = null; // a game to start as soon as the games page opens
function openPage(id, btn) {
  const p = PAGES[id];
  if (!p) return;
  if (S.page === id) {
    oops(btn);
    return;
  }
  lastBtn = btn;
  const was = !!S.page;
  const fill = () => {
    pg.style.setProperty('--a', p[0]);
    pg.querySelector('.k').textContent = p[1];
    pg.querySelector('h1').textContent = p[2];
    pg.querySelector('.lead').textContent = p[3];
    const ul = pg.querySelector('ul');
    stopGame();
    ul.className = id === 'settings' || id === 'scores' ? 'two' : '';
    pg.classList.toggle('wide', id === 'settings' || id === 'scores');
    if (id === 'settings') buildSettings(ul);
    else if (id === 'secret') {
      buildMenu(ul);
      if (playNext) startGame(playNext);
      playNext = null;
    } else if (id === 'scores') buildScores(ul);
    else if (id === 'contact') buildContact(ul);
    else
      ul.innerHTML = p[4]
        .map((x, i) => '<li style="--i:' + i + '"><span>' + x + '</span></li>')
        .join('');
    pg.querySelectorAll('.in>.k,.in>h1,.in>.lead').forEach((el) => {
      el.style.animation = 'none';
      el.offsetWidth;
      el.style.animation = '';
    });
  };
  S.page = id;
  markCur(id);
  S.face = id === 'about';
  stage.classList.add('info');
  stage.classList.toggle('face', S.face);
  document.body.classList.toggle('face', S.face);
  pg.classList.add('open');
  pg.setAttribute('aria-hidden', 'false');
  applyCat();
  if (was) {
    pg.classList.add('swap');
    setTimeout(() => {
      fill();
      pg.classList.remove('swap');
    }, 170);
  } else fill();
}
function closePage() {
  if (!S.page) return;
  stopGame();
  S.page = null;
  markCur(null);
  S.face = false;
  stage.classList.remove('info', 'face');
  document.body.classList.remove('face');
  pg.classList.remove('open');
  pg.setAttribute('aria-hidden', 'true');
  applyCat();
  if (lastBtn) lastBtn.focus({ preventScroll: true });
}
document.querySelectorAll('[data-page]').forEach((a) =>
  a.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    openPage(a.dataset.page, a);
  }),
);
document.addEventListener('click', (e) => {
  if (S.page) {
    if (!e.target.closest('.in')) closePage();
    return;
  }
  if (!e.target.closest('#stage')) {
    const o = ['none', 'rain', 'snow'];
    S.weather = o[(o.indexOf(S.weather) + 1) % 3];
    if (S.weather !== 'none') wk = S.weather;
    applyScene();
  }
});
addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closePage();
  else if (
    (e.key === 's' || e.key === 'S') &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.target.closest('input,textarea,select,[contenteditable]')
  )
    openPage('settings', null);
});
// settings
const TOG = [
  ['sound', 'Ambient sound (wind, crickets, rain)'],
  ['anim', 'Animations (tail, joint flicker, camera moves)'],
  ['fireflies', 'Fireflies at night'],
  ['grain', 'Film grain'],
  ['autotime', 'Night mode in the evening'],
  ['cloudwind', 'Moving clouds and wind'],
];
const SLD = [
  ['vol', 'Sound volume', 100],
  ['smokeAmt', 'Smoke amount', 200],
  ['windAmt', 'Wind strength', 200],
  ['wxAmt', 'Rain and snow amount', 100],
];
function buildSettings(ul) {
  let i = 0;
  ul.innerHTML =
    TOG.map(
      (r) =>
        '<li style="--i:' +
        i++ +
        '"><div class="row"><span>' +
        r[1] +
        '</span><button class="sw" role="switch" data-k="' +
        r[0] +
        '" aria-label="' +
        r[1] +
        '" aria-checked="' +
        (r[0] === 'cloudwind' ? S.wind : ST[r[0]]) +
        '"></button></div></li>',
    ).join('') +
    SLD.map(
      (r) =>
        '<li style="--i:' +
        i++ +
        '"><div class="row"><span>' +
        r[1] +
        '</span><input class="rg" type="range" min="0" max="' +
        r[2] +
        '" value="' +
        Math.round(ST[r[0]] * 100) +
        '" data-s="' +
        r[0] +
        '" aria-label="' +
        r[1] +
        '"></div></li>',
    ).join('') +
    '<li style="--i:' +
    i++ +
    '" class="full"><div class="row"><span>Intro hint</span><button class="pl" data-hint="1">Show again</button></div></li><li style="--i:' +
    i++ +
    '" class="full"><div class="row"><span>Weather</span><span class="seg">' +
    ['none', 'rain', 'snow']
      .map(
        (w) =>
          '<button data-w="' +
          w +
          '" aria-pressed="' +
          (S.weather === w) +
          '">' +
          (w === 'none' ? 'clear' : w) +
          '</button>',
      )
      .join('') +
    '</span></div></li>';
}
const ulEl = pg.querySelector('ul');
ulEl.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.id === 'cmsg') sendMsg();
});
ulEl.addEventListener('input', (e) => {
  const r = e.target.closest('[data-s]');
  if (!r) return;
  ST[r.dataset.s] = r.value / 100;
  save();
  applyScene();
});
ulEl.addEventListener('click', (e) => {
  const b = e.target.closest(
    '[data-k],[data-w],[data-g],[data-go],[data-play],[data-sub],[data-menu],[data-hint],[data-kind],#csend',
  );
  if (!b) return;
  e.stopPropagation();
  if (b.dataset.k) {
    const k = b.dataset.k;
    if (k === 'cloudwind') S.wind = !S.wind;
    else {
      ST[k] = !ST[k];
      save();
      if (k === 'sound' && ST.sound) audioInit();
    }
    b.setAttribute('aria-checked', k === 'cloudwind' ? S.wind : ST[k]);
    applyScene();
  } else if (b.dataset.w) {
    S.weather = b.dataset.w;
    if (S.weather !== 'none') wk = S.weather;
    pg.querySelectorAll('[data-w]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    applyScene();
  } else if (b.dataset.kind) pickKind(b);
  else if (b.id === 'csend') sendMsg();
  else if (b.dataset.hint) {
    closePage();
    setTimeout(showHint, 900);
  } else if (b.dataset.menu) {
    stopGame();
    buildMenu(pg.querySelector('ul'));
  } else if (b.dataset.g) startGame(b.dataset.g);
  else if (b.dataset.go) openPage(b.dataset.go, null);
  else if (b.dataset.play) {
    // straight from the leaderboard into that game, on the games page
    playNext = b.dataset.play;
    openPage('secret', null);
  } else if (b.dataset.sub) submitScore(b.dataset.sub);
});
const lbOn = () => !!(LB.url && LB.key),
  esc = (t) =>
    String(t).replace(
      /[&<>"']/g,
      (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
async function lbGet(g) {
  if (lbOn()) {
    try {
      const r = await fetch(
        LB.url +
          '/rest/v1/' +
          LB.table +
          '?game=eq.' +
          g +
          '&select=name,score&order=score.desc&limit=8',
        { headers: { apikey: LB.key, Authorization: 'Bearer ' + LB.key } },
      );
      if (r.ok) return await r.json();
    } catch (e) {}
  }
  return (ST.local[g] || []).slice(0, 8);
}
async function lbPost(g, name, score) {
  const l = (ST.local[g] = ST.local[g] || []);
  l.push({ name, score });
  l.sort((a, b) => b.score - a.score);
  ST.local[g] = l.slice(0, 20);
  save();
  if (lbOn()) {
    try {
      await fetch(LB.url + '/rest/v1/' + LB.table, {
        method: 'POST',
        headers: {
          apikey: LB.key,
          Authorization: 'Bearer ' + LB.key,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal',
        },
        body: JSON.stringify({ game: g, name, score }),
      });
    } catch (e) {}
  }
}
const GAMES = { fly: 'Firefly catch', memory: 'Whisker memory' };
function buildScores(ul) {
  ul.innerHTML =
    Object.keys(GAMES)
      .map(
        (g, i) =>
          '<li style="--i:' +
          i +
          '"><div class="board"><div class="bh"><h3>' +
          GAMES[g] +
          '</h3><button class="pl" data-play="' +
          g +
          '">Play</button></div><ol id="lb-' +
          g +
          '"><li>loading…</li></ol></div></li>',
      )
      .join('') +
    '<li class="full" style="--i:2"><span class="note">' +
    (lbOn()
      ? 'Scores are shared with everyone.'
      : 'Showing scores from this device only. Connect a free database to share the leaderboard.') +
    '</span></li>';
  Object.keys(GAMES).forEach((g) =>
    lbGet(g).then((r) => {
      const o = $('lb-' + g);
      if (!o || S.page !== 'scores') return;
      o.innerHTML = r.length
        ? r.map((x) => '<li>' + esc(x.name || 'anon') + '<b>' + x.score + '</b></li>').join('')
        : '<li>no scores yet</li>';
    }),
  );
}

// contact: a friendly chat-style note box. Messages go to the Supabase `messages` table, so no email address is ever shown.
// the topic buttons, placeholder ideas and error messages live in contact-text.js
const PLANE =
  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>';
let kindSel = '';
function buildContact(ul) {
  kindSel = '';
  ul.innerHTML =
    '<li class="full" style="--i:0"><div class="chat" id="chat"><div class="bub">Hey! What brings you here?<div class="chips">' +
    KINDS.map(
      (k) =>
        '<button class="chip" data-kind="' + k[0] + '" aria-pressed="false">' + k[1] + '</button>',
    ).join('') +
    '</div></div>' +
    '<div class="bub compose" id="compose"><textarea class="msg" id="cmsg" maxlength="1000" rows="3" placeholder="Write your message…" aria-label="Your message"></textarea>' +
    '<div class="fields"><input class="fld" id="cname" maxlength="40" placeholder="Name (optional)" aria-label="Your name"><input class="fld" id="creply" maxlength="80" placeholder="How can I reply? (optional)" aria-label="How can I reply"></div>' +
    '<input class="hp" id="chp" tabindex="-1" autocomplete="off" aria-hidden="true">' +
    '<div class="sendrow"><em id="cstat" class="cstat" role="status"></em><button class="sendbtn" id="csend" type="button" aria-label="Send message">' +
    PLANE +
    '</button></div></div></div></li>';
}
function pickKind(b) {
  kindSel = b.dataset.kind;
  document.querySelectorAll('.chip').forEach((x) => x.setAttribute('aria-pressed', x === b));
  const c = $('compose');
  $('cmsg').placeholder = pickFrom(PROMPTS[kindSel]);
  c.classList.add('show');
  setTimeout(() => $('cmsg').focus({ preventScroll: true }), 120);
}
// Shuffle-bag picker: shows every item of a list once, in random order, before any repeats,
// and never the same one twice in a row.
const bags = new Map();
function pickFrom(list) {
  let bag = bags.get(list);
  if (!bag || !bag.length) {
    const last = bag && bag.last;
    bag = list.slice();
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
    if (bag.length > 1 && bag[bag.length - 1] === last)
      [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    bags.set(list, bag);
  }
  bag.last = bag.pop();
  return bag.last;
}

// show an error with a little pop, replayed on every press so it always visibly refreshes
function sayOops(st, k) {
  st.classList.remove('pop');
  void st.offsetWidth; // restart the animation
  st.textContent = pickFrom(OOPS[k]);
  st.classList.add('pop');
}
async function sendMsg() {
  const msg = $('cmsg').value.trim(),
    st = $('cstat'),
    btn = $('csend');
  if ((!msg && !$('cmsg')) || $('chp').value) return;
  if (msg.length < 2) {
    sayOops(st, 'short');
    return;
  }
  if (Date.now() - (ST.lastMsg || 0) < 30000) {
    sayOops(st, 'soon');
    return;
  }
  if (!LB.url || !LB.key) {
    st.textContent = 'My inbox isn’t switched on yet. Soon!';
    return;
  }
  btn.disabled = true;
  st.classList.remove('pop');
  st.textContent = 'Sending…';
  try {
    const r = await fetch(LB.url + '/rest/v1/' + LB.msgTable, {
      method: 'POST',
      headers: {
        apikey: LB.key,
        Authorization: 'Bearer ' + LB.key,
        'Content-Type': 'application/json',
        Prefer: 'return=minimal',
      },
      body: JSON.stringify({
        kind: kindSel || 'hi',
        name: $('cname').value.trim().slice(0, 40),
        reply: $('creply').value.trim().slice(0, 80),
        body: msg.slice(0, 1000),
      }),
    });
    if (!r.ok) throw 0;
    ST.lastMsg = Date.now();
    save();
    const ch = $('chat');
    ch.classList.add('away');
    setTimeout(() => {
      ch.classList.remove('away');
      ch.innerHTML =
        '<div class="bub sent"><i class="plane">' +
        PLANE +
        '</i><b>Sent. Thank you!</b><br>I’ll get back to you if you left a way to reach you.</div>';
    }, 650);
  } catch (e) {
    btn.disabled = false;
    sayOops(st, 'fail');
  }
}
// games
function stopGame() {
  if (G) {
    clearInterval(G.iv);
    clearTimeout(G.sp);
    (G.to || []).forEach(clearTimeout);
    G = null;
  }
}
function buildMenu(ul) {
  const r = (i, g, t, d) =>
    '<li style="--i:' +
    i +
    '"><div class="row"><span>' +
    t +
    '<small>' +
    d +
    '</small></span><button class="pl" data-g="' +
    g +
    '">Play</button></div></li>';
  ul.innerHTML =
    r(0, 'fly', 'Firefly catch', 'Tap fast: quick catches and streaks score more') +
    r(1, 'memory', 'Whisker memory', 'Repeat the glowing pattern') +
    '<li style="--i:2"><div class="row"><span>Leaderboard<small>Top scores for each game</small></span><button class="pl" data-go="scores">View</button></div></li>';
}
function hud(t) {
  const h = $('ghud');
  if (h) h.textContent = t;
}
function startGame(g) {
  stopGame();
  const ul = pg.querySelector('ul');
  ul.innerHTML =
    '<li style="--i:0"><div class="game" id="game"></div></li><li style="--i:1"><span id="ghud" style="color:#fff;font-weight:500"></span></li><li style="--i:2"><button class="pl" data-menu="1">Back to games</button></li>';
  const area = $('game'),
    best = ST.bests[g] || 0;
  if (g === 'fly') {
    // speed scoring: a firefly is worth up to 10 points if caught the moment it appears, down to 1 just before it fades.
    // every 5 catches in a row raise the multiplier (up to x5); a firefly that gets away or a tap on empty sky resets it.
    // fireflies come faster and fade sooner as the clock runs down, so there is no ceiling for quick hands.
    const LEN = 25;
    let sc = 0,
      t = LEN,
      streak = 0;
    const mult = () => Math.min(5, 1 + Math.floor(streak / 5)),
      h = () =>
        hud('Score ' + sc + '   ·   Combo x' + mult() + '   ·   Time ' + t + '   ·   Best ' + best),
      pop = (x, y, txt, miss) => {
        const s = document.createElement('i');
        s.className = 'fpop' + (miss ? ' miss' : '');
        s.textContent = txt;
        s.style.left = x;
        s.style.top = y;
        area.appendChild(s);
        setTimeout(() => s.remove(), 700);
      },
      spawn = () => {
        if (!G) return;
        const k = 1 - t / LEN, // 0 at the start, 1 at the end
          life = 2600 - 1100 * k,
          born = performance.now(),
          f = document.createElement('button');
        f.className = 'fly';
        f.setAttribute('aria-label', 'firefly');
        f.style.left = 8 + Math.random() * 84 + '%';
        f.style.top = 14 + Math.random() * 72 + '%';
        f.style.animationDuration = life + 'ms';
        f.onclick = (ev) => {
          ev.stopPropagation();
          if (f.dataset.done) return;
          f.dataset.done = 1;
          const speed = 1 - Math.min(1, (performance.now() - born) / life),
            pts = (1 + Math.round(9 * speed)) * mult();
          streak++;
          sc += pts;
          pop(f.style.left, f.style.top, '+' + pts);
          h();
          f.remove();
        };
        area.appendChild(f);
        G.to.push(
          setTimeout(() => {
            if (!f.isConnected) return;
            f.remove();
            if (streak) {
              streak = 0;
              h();
            }
          }, life),
        );
        G.sp = setTimeout(spawn, 700 - 380 * k);
      };
    area.onclick = (ev) => {
      if (!G || ev.target !== area) return;
      if (streak) pop(ev.offsetX + 'px', ev.offsetY + 'px', 'miss', true);
      streak = 0;
      h();
    };
    h();
    G = {
      to: [],
      iv: setInterval(() => {
        t--;
        h();
        if (t <= 0) endGame('fly', sc);
      }, 1000),
    };
    spawn();
  } else memGame(area, best);
}
function memGame(area, best) {
  const cols = ['#E0772B', '#3B4BFF', '#2E9E4F', '#D6336C'];
  let seq = [],
    pos = 0,
    accept = false;
  area.innerHTML =
    '<div class="pads">' +
    cols
      .map(
        (c, i) =>
          '<button class="pad" data-p="' +
          i +
          '" style="--c:' +
          c +
          '" aria-label="pad ' +
          (i + 1) +
          '"></button>',
      )
      .join('') +
    '</div>';
  const pads = [...area.querySelectorAll('.pad')];
  G = { to: [] };
  const later = (f, ms) => {
      if (G) G.to.push(setTimeout(f, ms));
    },
    flash = (i) => {
      pads[i].classList.add('on');
      setTimeout(() => pads[i].classList.remove('on'), 340);
    };
  const next = () => {
    accept = false;
    seq.push((Math.random() * 4) | 0);
    pos = 0;
    hud('Round ' + seq.length + '   ·   Best ' + best + '   ·   watch…');
    seq.forEach((v, k) => later(() => flash(v), 600 + k * 650));
    later(
      () => {
        accept = true;
        hud('Round ' + seq.length + '   ·   Best ' + best + '   ·   your turn');
      },
      600 + seq.length * 650,
    );
  };
  pads.forEach(
    (p, i) =>
      (p.onclick = (e) => {
        e.stopPropagation();
        if (!accept) return;
        flash(i);
        if (i !== seq[pos]) {
          accept = false;
          endGame('memory', seq.length - 1);
          return;
        }
        pos++;
        if (pos === seq.length) {
          accept = false;
          later(next, 700);
        }
      }),
  );
  next();
}
function endGame(g, sc) {
  stopGame();
  if (sc > (ST.bests[g] || 0)) {
    ST.bests[g] = sc;
    save();
  }
  const area = $('game');
  if (!area) return;
  hud('Best ' + ST.bests[g]);
  area.innerHTML =
    '<div class="end"><b>Score ' +
    sc +
    '</b><input class="nm" id="nm" maxlength="12" placeholder="your name" aria-label="your name" value="' +
    esc(ST.name) +
    '"><button class="pl" data-sub="' +
    g +
    '" data-score="' +
    sc +
    '">Submit to leaderboard</button><button class="pl" data-g="' +
    g +
    '" style="background:rgba(255,255,255,.25)">Play again</button></div>';
  area.querySelector('[data-sub]').dataset.score = sc;
}
async function submitScore(g) {
  const b = pg.querySelector('[data-sub]'),
    sc = +b.dataset.score,
    nm = ($('nm').value || 'anon').trim().slice(0, 12) || 'anon';
  ST.name = nm;
  save();
  b.disabled = true;
  b.textContent = 'Saving…';
  await lbPost(g, nm, sc);
  openPage('scores', null);
}
// audio (synthesised, off by default)
const VOL_CAP = 0.2; // the loudest it ever gets: 100% on the volume slider plays at this level
let AC = null,
  mg,
  wg,
  wf,
  rg,
  cg;
function audioInit() {
  if (AC) {
    AC.resume && AC.resume();
    audioUpdate();
    return;
  }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
  } catch (e) {
    AC = null;
    return;
  }
  mg = AC.createGain();
  mg.gain.value = 0;
  mg.connect(AC.destination);
  const noise = (len, brown) => {
    const b = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate),
      d = b.getChannelData(0);
    let l = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      l = brown ? (l + 0.02 * w) / 1.02 : w;
      d[i] = brown ? l * 3.5 : w;
    }
    return b;
  };
  const src = (buf, f1, type, q) => {
    const s = AC.createBufferSource();
    s.buffer = buf;
    s.loop = true;
    const f = AC.createBiquadFilter();
    f.type = type;
    f.frequency.value = f1;
    f.Q.value = q;
    const g = AC.createGain();
    g.gain.value = 0;
    s.connect(f);
    f.connect(g);
    g.connect(mg);
    s.start();
    return [f, g];
  };
  const a = src(noise(3, true), 450, 'bandpass', 0.6);
  wf = a[0];
  wg = a[1];
  const r = src(noise(2, false), 2500, 'highpass', 0.4);
  rg = r[1];
  cg = AC.createGain();
  cg.gain.value = 0;
  cg.connect(mg);
  AC.resume && AC.resume();
  audioUpdate();
}
function audioUpdate() {
  if (!AC) return;
  const t = AC.currentTime,
    on = ST.sound,
    wn = ws / 30,
    wet = S.weather !== 'none';
  mg.gain.setTargetAtTime(on ? ST.vol * VOL_CAP : 0, t, 0.4);
  wg.gain.setTargetAtTime(
    on ? (0.05 + 0.5 * wn + (wet ? 0.12 : 0)) * (S.night ? 0.8 : 1) : 0,
    t,
    0.8,
  );
  wf.frequency.setTargetAtTime(300 + 500 * wn + 150 * Math.sin(T * 0.01), t, 0.3);
  rg.gain.setTargetAtTime(on && S.weather === 'rain' ? 0.16 : 0, t, 0.8);
  cg.gain.setTargetAtTime(on && S.night && S.weather !== 'rain' ? 0.12 : 0, t, 0.8);
}
function chirp() {
  if (!AC || !ST.sound || !S.night || S.weather === 'rain') return;
  const o = AC.createOscillator(),
    g = AC.createGain(),
    t0 = AC.currentTime + 0.02,
    n = 3 + ((Math.random() * 3) | 0);
  o.frequency.value = 3200 + Math.random() * 600;
  g.gain.value = 0;
  o.connect(g);
  g.connect(cg);
  for (let i = 0; i < n; i++) {
    g.gain.setValueAtTime(0, t0 + i * 0.07);
    g.gain.linearRampToValueAtTime(0.3, t0 + i * 0.07 + 0.015);
    g.gain.linearRampToValueAtTime(0, t0 + i * 0.07 + 0.05);
  }
  o.start(t0);
  o.stop(t0 + n * 0.07 + 0.1);
}
setInterval(() => {
  if (Math.random() < 0.25) chirp();
}, 1500);
addEventListener(
  'pointerdown',
  () => {
    if (ST.sound && !AC) audioInit();
  },
  { once: true },
);
// joint
function sched() {
  clearTimeout(bt);
  if (lit) bt = setTimeout(out, 15000 + Math.random() * 12000);
}
function out() {
  lit = false;
  stage.classList.add('off');
}
function light() {
  lit = true;
  stage.classList.remove('off');
  burst(4);
  sched();
}
$('joint').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!lit) {
    light();
    return;
  }
  stage.classList.add('flare');
  setTimeout(() => stage.classList.remove('flare'), 500);
  burst(2);
});
sched();
// smoke strands, weather, fireflies, shooting stars
const strands = [],
  M = 270,
  ff = [],
  RD = [],
  SN = [];
const mk = (ttl, A) => ({
  pts: [],
  emit: true,
  main: ttl == null,
  ttl: ttl == null ? 1e9 : ttl,
  A: A || 1,
  ph: Math.random() * 6.28,
  w: 0.75 + Math.random() * 0.6,
});
function burst(n) {
  if (ST.smokeAmt <= 0) return;
  for (let i = 0; i < n; i++) strands.push(mk(45 + Math.random() * 50, 1.1));
}
function shoot() {
  star = {
    x: VW * (0.3 + 0.65 * Math.random()),
    y: VH * (0.04 + 0.22 * Math.random()),
    vx: -(7 + Math.random() * 4),
    vy: 3 + Math.random() * 2,
    life: 0,
  };
}
for (let i = 0; i < 22; i++)
  ff.push({
    x: Math.random(),
    y: 0.62 + Math.random() * 0.35,
    ph: Math.random() * 6.28,
    sp: 0.3 + Math.random() * 0.6,
  });
for (let i = 0; i < 190; i++)
  RD.push({
    x: Math.random(),
    y: Math.random(),
    l: 0.6 + Math.random() * 0.8,
    v: 0.012 + Math.random() * 0.01,
  });
for (let i = 0; i < 130; i++)
  SN.push({
    x: Math.random(),
    y: Math.random(),
    r: 1.2 + Math.random() * 2.2,
    v: 0.0016 + Math.random() * 0.0022,
    ph: Math.random() * 6.28,
  });
const fsp = document.createElement('canvas');
fsp.width = fsp.height = 32;
{
  const c = fsp.getContext('2d'),
    gr = c.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(235,255,150,1)');
  gr.addColorStop(0.25, 'rgba(190,255,90,.5)');
  gr.addColorStop(1, 'rgba(160,255,60,0)');
  c.fillStyle = gr;
  c.fillRect(0, 0, 32, 32);
}
stage.addEventListener('pointerenter', () => {
  hot = true;
  stage.classList.add('hot');
  if (lit && !S.page) burst(2);
});
stage.addEventListener('pointerleave', () => {
  hot = false;
  stage.classList.remove('hot');
  mx = my = -999;
});
stage.addEventListener('pointermove', (e) => {
  pmx = mx > -900 ? e.clientX - mx : 0;
  mx = e.clientX;
  my = e.clientY;
});
function frame() {
  T++;
  const rect = stage.getBoundingClientRect();
  W = rect.width;
  const sc = W / 560,
    wn = ws / 30;
  ws += ((S.wind ? 30 * ST.windAmt : 0) - ws) * 0.02;
  x1 += ws * 0.016;
  x2 += ws * 0.009;
  c1.style.backgroundPositionX = x1 + 'px';
  c2.style.backgroundPositionX = x2 + 'px';
  if (Math.random() < (lit ? 0.04 : 0.004)) hueT = 4 + Math.random() * 46;
  hue += (hueT - hue) * (lit ? 0.12 : 0.02);
  stage.style.setProperty('--h', hue.toFixed(1));
  if (T % (lit ? 3 : 24) == 0)
    stage.style.setProperty(
      '--b',
      (lit ? 0.8 + Math.random() * 0.5 : 0.55 + Math.random() * 0.15).toFixed(2),
    );
  if (T % 30 == 0) audioUpdate();
  ctx.clearRect(0, 0, VW, VH);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  // weather
  pr += ((S.weather !== 'none' ? 1 : 0) - pr) * 0.03;
  if (pr > 0.01) {
    const nc = S.night ? '190,210,255' : '235,245,255';
    if (wk === 'rain') {
      const sl = 0.06 + wn * 0.45;
      ctx.strokeStyle = 'rgba(' + nc + ',' + (0.55 * pr).toFixed(3) + ')';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (const d of RD.slice(0, Math.floor(RD.length * ST.wxAmt))) {
        d.y += d.v;
        d.x += (d.v * sl * VH) / VW;
        if (d.y > 1) {
          d.y = -0.05;
          d.x = Math.random();
        }
        if (d.x > 1.05) d.x -= 1.1;
        const x = d.x * VW,
          y = d.y * VH,
          l = 22 * d.l * sc * 1.2;
        ctx.moveTo(x, y);
        ctx.lineTo(x + l * sl, y + l);
      }
      ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(' + nc + ',' + (0.85 * pr).toFixed(3) + ')';
      ctx.beginPath();
      for (const f of SN.slice(0, Math.floor(SN.length * ST.wxAmt))) {
        f.y += f.v;
        f.x += Math.sin(T * 0.02 + f.ph) * 0.0007 + wn * 0.0016;
        if (f.y > 1) {
          f.y = -0.02;
          f.x = Math.random();
        }
        if (f.x > 1.03) f.x -= 1.06;
        const x = f.x * VW,
          y = f.y * VH,
          r = f.r * (0.7 + sc * 0.4);
        ctx.moveTo(x + r, y);
        ctx.arc(x, y, r, 0, 6.283);
      }
      ctx.fill();
    }
  }
  // smoke
  const want = Math.round((lit ? (hot ? 4 : 3) : 1) * ST.smokeAmt);
  let have = 0;
  for (const s of strands) if (s.main && s.emit) have++;
  while (have < want) {
    strands.push(mk(null, lit ? 0.9 : 0.38));
    have++;
  }
  if (have > want) {
    for (const s of strands)
      if (s.main && s.emit && have > want) {
        s.emit = false;
        have--;
      }
  }
  for (const s of strands) if (s.main && s.emit) s.A = lit ? (hot ? 1 : 0.9) : 0.38;
  const tr = tip.getBoundingClientRect(),
    tx0 = tr.left,
    ty0 = tr.top,
    spd = lit ? 1 : 0.55,
    col = S.night ? '215,228,255' : '255,255,255';
  for (let si = strands.length - 1; si >= 0; si--) {
    const s = strands[si];
    if (s.emit) {
      s.ttl--;
      if (s.ttl <= 0) s.emit = false;
      else
        s.pts.push({
          x: tx0 + Math.sin(s.ph) * 1.5 * sc,
          y: ty0,
          vx: (Math.random() - 0.5) * 0.25 - 0.14,
          vy: -(0.8 + Math.random() * 0.4) * spd * (s.main ? 1 : 1.5),
          age: 0,
        });
    }
    const P = s.pts;
    for (const p of P) {
      p.age++;
      const k = p.age / M,
        fa = 0.016 * (0.25 + k);
      p.vx +=
        Math.sin(p.y * 0.017 + T * 0.016 + s.ph) * fa +
        Math.sin(p.y * 0.043 - T * 0.011 + s.ph * 1.7) * fa * 0.6 +
        wn * 0.0014;
      p.vy -= 0.0032 * spd;
      if (p.vy < -1.7 * spd) p.vy = -1.7 * spd;
      p.vx *= 0.986;
      if (mx > -900) {
        const dx = p.x - mx,
          dy = p.y - my,
          d = Math.hypot(dx, dy),
          R = W * 0.16;
        if (d < R && d > 1) {
          const f = (1 - d / R) * 0.35;
          p.vx += (dx / d) * f + pmx * 0.003;
          p.vy += (dy / d) * f * 0.4;
        }
      }
      p.x += p.vx * sc;
      p.y += p.vy * sc;
    }
    while (P.length && P[0].age > M) P.shift();
    if (!s.emit && !P.length) {
      strands.splice(si, 1);
      continue;
    }
    for (let i = 1; i < P.length; i += 6) {
      const e = Math.min(P.length - 1, i + 6),
        q = P[e],
        k = q.age / M,
        al = Math.pow(Math.sin(Math.min(1, k) * Math.PI), 0.7) * s.A * (S.night ? 0.8 : 1);
      ctx.beginPath();
      ctx.moveTo(P[i - 1].x, P[i - 1].y);
      for (let j = i; j <= e; j++) ctx.lineTo(P[j].x, P[j].y);
      ctx.strokeStyle = 'rgba(' + col + ',' + (al * 0.12).toFixed(3) + ')';
      ctx.lineWidth = (6 + k * 16) * sc * s.w;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(' + col + ',' + (al * 0.5).toFixed(3) + ')';
      ctx.lineWidth = (1 + k * 2.6) * sc * s.w;
      ctx.stroke();
    }
  }
  // fireflies
  nf += ((S.night && ST.fireflies ? 1 : 0) - nf) * 0.02;
  if (nf > 0.02) {
    ctx.globalCompositeOperation = 'lighter';
    for (const f of ff) {
      f.x += Math.sin(T * 0.011 * f.sp + f.ph) * 0.0004 + wn * 0.0003;
      f.y += Math.cos(T * 0.013 * f.sp + f.ph) * 0.0004;
      if (f.x > 1.05) f.x = -0.05;
      if (f.x < -0.05) f.x = 1.05;
      ctx.globalAlpha =
        nf * (1 - 0.8 * pr) * (0.25 + 0.75 * Math.max(0, Math.sin(T * 0.04 * f.sp + f.ph * 3)));
      const r = 7 * (W / 560 + 0.4);
      ctx.drawImage(fsp, f.x * VW - r, f.y * VH - r, r * 2, r * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  }
  // shooting star
  if (!star && S.night && Math.random() < 0.0006) shoot();
  if (star) {
    star.life++;
    star.x += star.vx;
    star.y += star.vy;
    const a = Math.max(0, 1 - star.life / 70),
      tx2 = star.x - star.vx * 9,
      ty2 = star.y - star.vy * 9,
      gr = ctx.createLinearGradient(star.x, star.y, tx2, ty2);
    gr.addColorStop(0, 'rgba(255,255,255,' + a + ')');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = gr;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(star.x, star.y);
    ctx.lineTo(tx2, ty2);
    ctx.stroke();
    if (star.life > 70) star = null;
  }
  ctx.globalAlpha = 1;
  pmx *= 0.8;
  requestAnimationFrame(frame);
}

// tooltips + first-visit hint
const PT = {
    about: 'About me',
    now: 'Right now',
    skills: 'Skills',
    projects: 'Projects',
    music: 'Music',
    contact: 'Contact',
    guestbook: 'Guestbook',
    site: 'This site',
    secret: 'Games',
    settings: 'Settings',
  },
  AT = { wind: 'Wind on / off', night: 'Day / night', move: 'Move the cat' };
document.querySelectorAll('[data-page]').forEach((a) => (a.dataset.tip = PT[a.dataset.page] || ''));
document.querySelectorAll('[data-act]').forEach((a) => (a.dataset.tip = AT[a.dataset.act] || ''));
const tipEl = $('tip'),
  hintEl = $('hint'),
  coarse = matchMedia('(pointer:coarse)').matches;
function tipText(el) {
  return el.id === 'joint' ? (lit ? 'Take a puff' : 'Light it') : el.dataset.tip;
}
function placeTip(e) {
  tipEl.style.left =
    Math.max(8, Math.min(e.clientX + 14, innerWidth - tipEl.offsetWidth - 8)) + 'px';
  tipEl.style.top = Math.min(e.clientY + 20, innerHeight - tipEl.offsetHeight - 8) + 'px';
}
addEventListener('pointerover', (e) => {
  if (e.pointerType === 'touch') return;
  const el = e.target.closest && e.target.closest('[data-tip]');
  if (!el) {
    tipEl.classList.remove('on');
    return;
  }
  tipEl.textContent = tipText(el);
  placeTip(e);
  tipEl.classList.add('on');
});
addEventListener('pointermove', (e) => {
  if (tipEl.classList.contains('on')) placeTip(e);
});
addEventListener('pointerdown', () => {
  tipEl.classList.remove('on');
});
let touched = false;
addEventListener('pointerdown', () => {
  touched = true;
});
function showHint() {
  hintEl.textContent = coarse
    ? 'Tap the cat: its whiskers, eyes, ears, nose and paws each lead somewhere.'
    : 'Hover over the cat: its whiskers, eyes, ears, nose and paws each lead somewhere.';
  hintEl.classList.add('on');
  setTimeout(() => hintEl.classList.remove('on'), 7000);
}
if (!ST.hinted)
  setTimeout(() => {
    if (!S.page && !touched) {
      showHint();
      ST.hinted = true;
      save();
    }
  }, 5000);
VW = innerWidth;
VH = innerHeight;
size();
applyScene();
addEventListener('resize', size);
frame();
