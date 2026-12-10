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
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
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
  ws = calm ? 0 : 30,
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
  wind: !calm,
  pos: 0,
  alt: false,
  page: null,
  face: false,
  burn: true,
  weather: 'none',
};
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
  if (!open || !ST.anim || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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
      applyCat();
    }
  }),
);
function markCur(id) {
  document.querySelectorAll('.cur').forEach((x) => x.classList.remove('cur'));
  if (id)
    document.querySelectorAll('[data-page="' + id + '"]').forEach((x) => x.classList.add('cur'));
}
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
    else if (id === 'secret') buildMenu(ul);
    else if (id === 'scores') buildScores(ul);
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
    '[data-k],[data-w],[data-g],[data-go],[data-sub],[data-menu],[data-hint],[data-kind],#csend',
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
  else if (b.dataset.sub) submitScore(b.dataset.sub);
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
          '"><div class="board"><h3>' +
          GAMES[g] +
          '</h3><ol id="lb-' +
          g +
          '"><li>loading…</li></ol></div></li>',
      )
      .join('') +
    '<li class="full" style="--i:2"><span class="note">' +
    (lbOn()
      ? 'Scores are shared with everyone.'
      : 'Showing scores from this device only. Connect a free database to share the leaderboard.') +
    '</span></li>' +
    '<li class="full" style="--i:3"><div class="row"><span>Play a game</span><button class="pl" data-go="secret">Games</button></div></li>';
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
const KINDS = [
  ['hi', 'Say hi'],
  ['work', 'Work together'],
  ['game', 'The game'],
  ['else', 'Something else'],
];
// placeholder text for the message box, one list per topic button. A new one is picked
// every time a button is clicked, cycling through the whole list before repeating.
const PROMPTS = {
  hi: [
    'Say hi, tell me how your day is going…',
    'Just wanted to say hello? Go for it…',
    'Drop a hello, the cat is listening…',
    'How did you end up on this hill?…',
    'Say something nice. Or weird. Both work…',
    'Tell me your favourite thing about this site…',
    'Hi! What brings you to this grassy corner of the internet?…',
    'Wave hello in text form…',
    'Tell me a fun fact about yourself…',
    'Write a hello the cat would approve of…',
    'What’s the best thing that happened to you today?…',
    'Say hi like you mean it…',
    'Leave a little hello on the hill…',
    'What made you click this button?…',
    'Tell me what you had for breakfast. I’m curious…',
    'A friendly hello goes a long way…',
    'Say hi from wherever you are in the world…',
    'Got a joke? I could use one…',
    'What’s your favourite cloud shape?…',
    'Introduce yourself, the cat already did…',
    'Hi there, stranger. Or friend? Tell me…',
    'What’s on your mind right now?…',
    'Say hello and make the cat’s day…',
    'Recommend me a song while you’re here…',
    'Tell me which part of the site you liked most…',
    'Say hi. No pressure. Okay, a little pressure…',
    'Cats or dogs? Choose wisely…',
    'What’s the weather like where you are?…',
    'Hello in any language is welcome…',
    'Tell me something that made you smile this week…',
    'A quick hello, a long story, anything goes…',
    'Share your favourite snack. For science…',
    'What would you name this cat?…',
    'Hi! Did you find all the secrets yet?…',
    'Leave a note for future me to read…',
    'Tell me where you found this site…',
    'Say hi before the clouds roll away…',
    'Hello, fellow internet traveller. Speak…',
    'Write the friendliest message you can think of…',
    'What’s your go-to comfort movie?…',
    'Pop in and say hello…',
    'Tell me your favourite game of all time…',
    'Hi! What are you working on lately?…',
    'Got a compliment for the cat? It accepts those…',
    'Say hi and tell me your favourite season…',
    'The cat is waving. Wave back…',
    'Recommend me a book, I’m learning to love reading…',
    'Tell me the last thing that made you laugh…',
    'Hello! Rate this hill out of ten…',
    'Say hi. The cat promises not to judge…',
  ],
  work: [
    'Tell me about your project…',
    'What would you like to build together?…',
    'Describe your idea, big or small…',
    'Got a project that needs an extra pair of hands?…',
    'What are you working on, and how can I help?…',
    'Pitch me your idea in a few sentences…',
    'Tell me about the team and what you need…',
    'Need a game made? Tell me everything…',
    'What’s the dream project? Describe it…',
    'Share your idea, the cat signs an NDA…',
    'What problem are you trying to solve?…',
    'Tell me about the job, the role and the vibe…',
    'Looking for a collaborator? Tell me more…',
    'What’s the timeline and the plan?…',
    'Describe the project like you’re telling a friend…',
    'What kind of help are you looking for?…',
    'Got a game jam coming up? Let’s team up…',
    'Tell me what you’re building and why it matters…',
    'Need someone eager to learn and create? Tell me more…',
    'What would a great result look like for you?…',
    'Share your idea before someone else has it…',
    'Is it a game, a website, or something new?…',
    'What skills are you looking for?…',
    'Tell me about the project. Deadlines welcome…',
    'Need fresh eyes on something? Describe it…',
    'Tell me your idea, I’ll bring the enthusiasm…',
    'Let’s make something cool. What’s the plan?…',
    'Describe your project in three words. Then more words…',
    'What’s the budget, the scope, the vibe?…',
    'Looking for an intern or junior dev? Tell me about it…',
    'Tell me what you need and when you need it…',
    'Got a wild idea? Those are my favourite…',
    'What’s the first step of your project?…',
    'Tell me about your studio or company…',
    'Describe the project and I’ll tell you if I can help…',
    'Working on a game? I’m listening…',
    'What made you think of me for this?…',
    'Tell me the idea, the cat will keep it secret…',
    'Need a teammate? Tell me about the team…',
    'What are you hoping to make together?…',
    'Describe it like a movie trailer. In a world…',
    'Tell me how you think we could work together…',
    'What’s the project, and where can I see more?…',
    'Need help bringing an idea to life? Start here…',
    'What does your project need most right now?…',
    'Tell me about the role, I’m all ears…',
    'Let’s collaborate. What do you have in mind?…',
    'Share the details, big picture first…',
    'Tell me about your idea and how you found me…',
    'Got work? Tell me what it is…',
  ],
  game: [
    'What do you think of The Tower of Babel so far?…',
    'Got feedback on the game? Lay it on me…',
    'Found a bug? Tell me where it lives…',
    'Which enemy do you hate the most?…',
    'Ideas for a new weapon? Spill…',
    'Tell me how far you made it up the tower…',
    'What should I add to the game next?…',
    'Describe your best run…',
    'Describe your worst run. I want to hear the pain…',
    'Is the game too hard, too easy or just right?…',
    'Got an idea for a boss fight?…',
    'Tell me what you would change about the game…',
    'What’s your favourite upgrade?…',
    'Suggest an item. Make it ridiculous…',
    'How did you find out about the game?…',
    'Tell me what made you rage quit…',
    'Any ideas for new rooms or floors?…',
    'What would make the game more fun?…',
    'Rate the game out of ten. Be honest…',
    'Tell me which part of the tower felt best…',
    'Did you find a secret? Don’t tell everyone…',
    'Pitch me an enemy design…',
    'What music would fit the game?…',
    'How long have you been playing?…',
    'Tell me about a moment that surprised you…',
    'Got a question about the game? Ask away…',
    'What other games does it remind you of?…',
    'Found something broken? Tell me how…',
    'Suggest a new character or class…',
    'What would you name the final boss?…',
    'Tell me your favourite build…',
    'Is anything confusing in the game?…',
    'How does the game feel on your device?…',
    'Want to playtest? Tell me a bit about you…',
    'Describe the game in one sentence. Go…',
    'What made you keep playing?…',
    'Tell me what you think of the art style…',
    'Got ideas for the story? I’m listening…',
    'Which floor gave you the most trouble?…',
    'Suggest a power-up that would break the game…',
    'Tell me what felt unfair. I can take it…',
    'What would you add to the tower’s top floor?…',
    'Got a speedrun time to brag about?…',
    'Tell me what you think of the controls…',
    'Did anything crash? Tell me what happened…',
    'Describe your dream feature for the game…',
    'Tell me about your favourite roguelikes…',
    'Which room would you redesign?…',
    'Got a name idea for a new enemy?…',
    'Tell me everything. The cat loves game talk…',
  ],
  else: [
    'Anything goes, write it down…',
    'Surprise me…',
    'Tell me something random…',
    'Got a question? Ask anything…',
    'Write whatever is on your mind…',
    'Something else? Something weird? Go…',
    'Tell me a story, any story…',
    'Ask me anything. Within reason…',
    'Got a recommendation? I’ll take it…',
    'Write me a mystery message…',
    'Tell me something I don’t know…',
    'Share a thought, a tip, a link, anything…',
    'What’s your hot take of the day?…',
    'Tell me your weirdest talent…',
    'Got an opinion about this site? Share it…',
    'Ask the cat a question…',
    'Write a riddle for me to solve…',
    'Tell me about your favourite rabbit hole online…',
    'What would you do if you were this cat?…',
    'Got feedback that fits nowhere else? Here…',
    'Tell me a secret. The cat won’t tell…',
    'Write the first sentence of a novel…',
    'What’s something you learned this week?…',
    'Pineapple on pizza? Defend your answer…',
    'Tell me your favourite word and why…',
    'Share a shower thought…',
    'What would you put on top of this hill?…',
    'Tell me your favourite website besides this one…',
    'Write a tiny poem. Rhyming optional…',
    'Ask me about anything I’ve made…',
    'What should I learn next?…',
    'Tell me your best life advice…',
    'Got a cool idea for this site? Share it…',
    'Write anything, the cat reads it all…',
    'Tell me about something you’re excited about…',
    'What’s the most underrated thing ever?…',
    'Tell me something that made your week…',
    'Share a link you think I’d like…',
    'Describe your perfect day…',
    'What’s a song stuck in your head right now?…',
    'Write a message from the future…',
    'Tell me a fun fact about anything…',
    'What’s your favourite thing about the internet?…',
    'Ask a question nobody else would ask…',
    'Tell me what you’d build if you could build anything…',
    'Leave a random thought on the hill…',
    'Write something the clouds can carry away…',
    'Tell me about your favourite place in the world…',
    'What’s one thing everyone should try once?…',
    'Whatever it is, I’m listening…',
  ],
};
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
// contact errors: many variations of each. They're shuffled and shown one by one,
// so every message is used once before any repeats. Add or remove lines freely.
const OOPS = {
  short: [
    'Write a little something first.',
    'The cat needs a few more words than that.',
    'A tiny bit longer, please?',
    'That’s a bit short. Say a little more?',
    'Bold of you to send nothing. I respect it. Still no.',
    'The cat stared at your message. Then at me. We’re both confused.',
    'Even a haiku has more syllables than that.',
    'I’ve seen longer messages on a fortune cookie.',
    'Short and sweet is nice. This is just short.',
    'The paper plane refuses to fly empty.',
    'Is this a test? You passed. Now write something.',
    'Mysterious. Too mysterious. Add some words.',
    'That’s not a message, that’s a sneeze.',
    'The cat yawned. Give it something to read.',
    'A whole keyboard and you picked one key?',
    'My inbox is hungry. Feed it more letters.',
    'Less is more, but not this much less.',
    'Words: 0. Vibes: immaculate. Still need words.',
    'You can do better. I believe in you.',
    'Ah yes, the silent treatment.',
    'I can’t reply to telepathy. Yet.',
    'The cat says “meow”. Even that’s longer.',
    'Your message is on a diet. Let it eat.',
    'Minimalism has gone too far.',
    'Typing is free, I promise.',
    'Nice try, keyboard cat.',
    'Even a tweet needs more than that.',
    'This plane needs cargo before takeoff.',
    'Shy? Me too. Write anyway.',
    'I need at least two letters. I’m not picky.',
    'Plot twist: the message was empty all along.',
    'The grass is greener when you write more.',
    'Did your keyboard fall asleep?',
    'A message so short it got lost in the grass.',
    'The cat tried to read that and fell asleep halfway. Halfway through one letter.',
    'Not enough words to start a rumour.',
    'The clouds are waiting for something to carry.',
    'Even “hi” has two letters. Just saying.',
    'You hit send before the good part.',
    'Short messages make the cat suspicious.',
    'I’ve had longer conversations with my toaster.',
    'Your story ended before it began.',
    'Brevity is the soul of wit, but this is the ghost of it.',
    'That’s a very compact message. Unpack it a bit.',
    'Missing: one message. Last seen in your head.',
    'More words please, the cat is bored.',
    'Too short to fold into a paper plane.',
    'Even the clouds have more to say.',
    'The suspense is killing me. Keep typing.',
    'A message of few words. Try a few more.',
    'I zoomed in. Still couldn’t find the message.',
    'Error 404: words not found.',
  ],
  soon: [
    'One moment, you just sent one.',
    'Easy there, give it a few seconds.',
    'The paper plane is still flying. Try again in a moment.',
    'Hold on, your last note is still on its way.',
    'Whoa, speedy fingers. Take a breath.',
    'The cat is still reading your last one.',
    'Patience, young grasshopper.',
    'My inbox needs a second to catch its breath.',
    'Slow down, this isn’t a race. Well, it’s not anymore.',
    'You’re sending faster than the wind can carry.',
    'The paper planes are stuck in traffic.',
    'One at a time, the cat only has two paws.',
    'Cooldown active. Go stretch your legs.',
    'Hold your horses. Or cats.',
    'I appreciate the enthusiasm. Wait 30 seconds.',
    'Your last message hasn’t even landed yet.',
    'The cat says: chill.',
    'Spam detected. Just kidding. Mostly. Wait a bit.',
    'Easy, tiger. Give it half a minute.',
    'Too fast! The clouds can’t keep up.',
    'Take a sip of water. Then try again.',
    'The mail carrier is out of breath.',
    'Wait a moment. Good things take time.',
    'You again? Already? I’m flattered.',
    'Hang on, my inbox is still blushing from the last one.',
    'Message overload! Give it a few seconds.',
    'The cat is pretending it didn’t see that. Try again soon.',
    'Patience is a virtue. So is waiting 30 seconds.',
    'Hold up, the runway is still busy.',
    'Your enthusiasm is noted. Your timing, less so.',
    'Even the wind needs a break sometimes.',
    'Slow and steady wins the race.',
    'I’m still unfolding your last paper plane.',
    'The cat is napping. Try again in a moment.',
    'Don’t worry, I got the last one. Promise.',
    'Breathe in. Breathe out. Now send.',
    'Speed limit: one message per 30 seconds.',
    'The clouds need to reload.',
    'You’re typing faster than I can read.',
    'Woah there, keyboard warrior.',
    'Give the inbox a moment, it’s not a vending machine.',
    'Rate limit reached. The cat has spoken.',
    'Your plane is still in the air. Let it land.',
    'Just a moment. The cat is stamping your last letter.',
    'Easy, the grass can only hold so many paper planes.',
    'Let’s give the last one some time to shine.',
    'Too quick! Even the cat blinked.',
    'Hold that thought for a few seconds.',
    'Patience. The cat waited nine lives for this.',
    'Your next message is loading. In about 30 seconds.',
  ],
  fail: [
    'That didn’t go through. Try again?',
    'Hmm, the plane crashed. One more try?',
    'Something went wrong. Mind sending it again?',
    'The wind blew it off course. Try again?',
    'Oops, that one got lost. Give it another go?',
    'The paper plane hit a tree. Try again?',
    'The cat knocked it off the table. Classic. Try again?',
    'My inbox sneezed. Can you send that again?',
    'The internet tripped over a cable. One more time?',
    'Houston, we have a problem. Try again?',
    'That message took a wrong turn at the clouds.',
    'The carrier pigeon unionized. Try again?',
    'Lost in the clouds. Literally. Try again?',
    'The server is having a moment. Try once more?',
    'Your message went on vacation. Send another?',
    'Well, that didn’t work. Let’s pretend it never happened and retry.',
    'A gust of wind stole your message. Try again?',
    'The cat sat on the router. Try again?',
    'Your message bounced like a rubber ball.',
    'Plot twist: it didn’t send. Try again?',
    'That one crash-landed in the grass.',
    'Error. The cat is investigating. Try again?',
    'The tubes of the internet are clogged. Try again?',
    'Something broke and it’s probably not your fault.',
    'Failed to send. The cat blames the dog.',
    'Turbulence! Your plane didn’t make it. Try again?',
    'Uh oh, it got stuck in a cloud.',
    'Your message is in the void now. Send another?',
    'The universe said no. Ask again?',
    'Connection hiccup. Give it another shot?',
    'My bad, the inbox was napping. Try again?',
    'It fell off the hill. Try again?',
    'That one didn’t stick the landing.',
    'Try turning it off and on again. Or just press send again.',
    'Something went sideways. Try again?',
    'The plane ran out of fuel. Refuel and retry?',
    'That went nowhere. Like my New Year’s resolutions.',
    'The message missed the mailbox. Aim again?',
    'Even the best planes crash sometimes. Try again?',
    'Oops. Technology. Try again?',
    'The wifi gods are angry. Try again?',
    'It’s not you, it’s me. Try again?',
    'That one got tangled in the cat’s tail.',
    'Your message is playing hide and seek. Send another?',
    'Delivery failed. The cat ate the stamp.',
    'The clouds ate it. Try again?',
    'That didn’t land. Check your connection and try again?',
    'The internet blinked. Try again?',
    'Hmm, nothing happened. Well, something bad happened. Try again?',
    'A mysterious force intercepted your message. Try again?',
  ],
};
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
    clearInterval(G.sp);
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
    r(0, 'fly', 'Firefly catch', 'Tap the fireflies for 25 seconds') +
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
    let sc = 0,
      t = 25;
    const h = () => hud('Score ' + sc + '   ·   Time ' + t + '   ·   Best ' + best);
    h();
    G = {
      iv: setInterval(() => {
        t--;
        h();
        if (t <= 0) endGame('fly', sc);
      }, 1000),
      sp: setInterval(() => {
        const f = document.createElement('button');
        f.className = 'fly';
        f.setAttribute('aria-label', 'firefly');
        f.style.left = 8 + Math.random() * 84 + '%';
        f.style.top = 14 + Math.random() * 72 + '%';
        f.onclick = (ev) => {
          ev.stopPropagation();
          sc++;
          h();
          f.remove();
        };
        area.appendChild(f);
        setTimeout(() => f.remove(), 2600);
      }, 700),
    };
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
  mg.gain.setTargetAtTime(on ? ST.vol : 0, t, 0.4);
  wg.gain.setTargetAtTime(
    on ? (0.05 + 0.5 * wn + (wet ? 0.12 : 0)) * (S.night ? 0.8 : 1) : 0,
    t,
    0.8,
  );
  wf.frequency.setTargetAtTime(300 + 500 * wn + 150 * Math.sin(T * 0.01), t, 0.3);
  rg.gain.setTargetAtTime(on && S.weather === 'rain' ? 0.28 : 0, t, 0.8);
  cg.gain.setTargetAtTime(on && S.night && S.weather !== 'rain' ? 0.55 : 0, t, 0.8);
}
function chirp() {
  if (!AC || !ST.sound || !S.night || S.weather === 'rain') return;
  const o = AC.createOscillator(),
    g = AC.createGain(),
    t0 = AC.currentTime + 0.02,
    n = 3 + ((Math.random() * 3) | 0);
  o.frequency.value = 4200 + Math.random() * 1000;
  g.gain.value = 0;
  o.connect(g);
  g.connect(cg);
  for (let i = 0; i < n; i++) {
    g.gain.setValueAtTime(0, t0 + i * 0.07);
    g.gain.linearRampToValueAtTime(0.5, t0 + i * 0.07 + 0.015);
    g.gain.linearRampToValueAtTime(0, t0 + i * 0.07 + 0.05);
  }
  o.start(t0);
  o.stop(t0 + n * 0.07 + 0.1);
}
setInterval(() => {
  if (Math.random() < 0.6) chirp();
}, 650);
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
  if (S.burn && lit) bt = setTimeout(out, 15000 + Math.random() * 12000);
}
function out() {
  lit = false;
  stage.classList.add('off');
}
function light() {
  lit = true;
  stage.classList.remove('off');
  if (!calm) burst(4);
  sched();
}
$('joint').addEventListener('click', (e) => {
  e.stopPropagation();
  if (!lit) {
    light();
    return;
  }
  S.burn = !S.burn;
  stage.classList.add('flare');
  setTimeout(() => stage.classList.remove('flare'), 500);
  if (!calm) burst(S.burn ? 2 : 5);
  if (S.burn) sched();
  else clearTimeout(bt);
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
  if (lit && !calm && !S.page) burst(2);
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
  ws += ((S.wind && !calm ? 30 * ST.windAmt : 0) - ws) * 0.02;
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
  if (!star && S.night && !calm && Math.random() < 0.0006) shoot();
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
  return el.id === 'joint'
    ? lit
      ? S.burn
        ? 'Auto burnout: on'
        : 'Auto burnout: off'
      : 'Light it'
    : el.dataset.tip;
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
