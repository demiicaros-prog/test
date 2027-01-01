/* Hordakapu - játéklogika. Nincs benne kép, hang vagy DOM, ezért Node alatt is tesztelhető.
   x: az út szélessége méterben (-5..5), z: távolság a csapat előtt. */
const Sim = (() => {
  const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const HALF = 5, FAR = 95, SPEED = 8.5, GAP = 27, BOSSZ = 20, MAXN = 250, SHOWN = 48, CHARGE = 30;

  const GUNS = [
    { n: 'Pisztoly', dmg: 1, rate: 3, pel: 1 },
    { n: 'Géppisztoly', dmg: .8, rate: 4.7, pel: 1 },
    { n: 'Sörétes', dmg: .72, rate: 2.5, pel: 3 },
    { n: 'Gépfegyver', dmg: 1, rate: 6.6, pel: 1 },
    { n: 'Plazmavető', dmg: 1.25, rate: 6.6, pel: 1, pierce: 1 }];

  const FOES = {
    walker: { hp: 1, v: 2.2, w: .55, bite: 1, coin: 1 },
    runner: { hp: .6, v: 5.6, w: .5, bite: 1, coin: 1 },
    bomber: { hp: 1.4, v: 3, w: .65, bite: 5, coin: 2 },
    shield: { hp: 4.2, v: 1.9, w: .7, bite: 2, coin: 3 },
    spitter: { hp: 3, v: 1.7, w: .65, bite: 2, coin: 3 },
    brute: { hp: 11, v: 1.4, w: 1.05, bite: 8, coin: 6 },
    elite: { hp: 38, v: 1.1, w: 1.7, bite: 9, coin: 25 },
    skull: { hp: .7, v: 8.5, w: .6, bite: 4, coin: 1 },
    boss: { hp: 1, v: 3.5, w: 2.1, bite: 0, coin: 50 } };

  const BOSSES = ['Hentes', 'Savköpő', 'Bika', 'Nekromanta'];

  const UPS = [
    { k: 'squad', n: 'Csapat', d: l => `${5 + l} katonával indulsz`, max: 20, base: 40 },
    { k: 'dmg', n: 'Sebzés', d: l => `+${l * 10}% sebzés`, max: 40, base: 40 },
    { k: 'rate', n: 'Tűzgyorsaság', d: l => `+${l * 5}% tempó`, max: 20, base: 55 },
    { k: 'nade', n: 'Gránát', d: l => `+${l * 30}% robbanóerő`, max: 20, base: 35 },
    { k: 'loot', n: 'Zsákmány', d: l => `+${l * 8}% érme`, max: 15, base: 60 },
    { k: 'gun', n: 'Fegyverraktár', d: l => `Kezdő: ${GUNS[l].n}`, max: 2, base: 900, mul: 4 }];
  const cost = (u, l) => Math.round(u.base * (u.mul || 1.27) ** l / 5) * 5;

  const HEROES = [
    { k: 'kapitany', n: 'Kapitány', d: '3 katonával többel indul', at: 1 },
    { k: 'tuzmester', n: 'Tűzmester', d: 'A gránát 40%-kal gyorsabban tölt', at: 4 },
    { k: 'doki', n: 'Doki', d: 'Minden 20. legyőzött zombi után új katona', at: 7 },
    { k: 'vadasz', n: 'Vadász', d: '12% esély háromszoros sebzésre', at: 11 }];

  const PERKS = {
    dmg: { n: 'Kemény lövedék', d: '+25% sebzés' },
    rate: { n: 'Gyors kéz', d: '+20% tűzgyorsaság' },
    pierce: { n: 'Átütés', d: 'A lövedék eggyel több zombin megy át' },
    crit: { n: 'Gyenge pont', d: '+12% esély háromszoros sebzésre' },
    boom: { n: 'Robbanó hegy', d: '+4% esély, hogy a találat robban' },
    frost: { n: 'Dermesztés', d: 'A találat lelassítja a zombikat' },
    medic: { n: 'Toborzó', d: 'Minden 25. legyőzött zombi után új katona' },
    armor: { n: 'Páncélzat', d: 'A következő 12 veszteséget elnyeli' },
    gate: { n: 'Szerencsés kapu', d: 'A pluszos kapuk 30%-kal többet adnak' },
    squad: { n: 'Erősítés', d: 'Azonnal +10 katona' } };

  function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const RESEED = { 6: 10, 8: 2, 9: 4, 10: 9, 11: 7, 12: 1, 14: 9, 15: 10, 16: 5, 17: 3, 18: 6, 19: 2, 20: 9, 22: 9, 23: 10, 24: 10, 25: 4, 27: 5, 28: 3, 29: 1, 30: 1 }; // a test/palyak.js választotta
  const hardOf = l => 1 + .42 * (l - 1) + .004 * (l - 1) ** 2 - Math.max(0, l - 24) * .45;
  const slotsOf = l => Math.min(17, 11 + Math.floor(l / 2));

  /* Egy szakasz (27 m) tartalma. Ugyanaz a pálya mindig ugyanazt adja, hogy tanulható legyen. */
  function slot(l, i, endless) {
    const r = rng((l + (RESEED[l] || 0) * 1000) * 7919 + i * 104729 + (endless ? 555 : 13)), ev = [], at = 12 + i * GAP, j = endless ? i % 15 : i;
    const le = endless ? 1 + i * .3 : l;
    if (i % 3 === 0) {
      const plus = m => ({ op: '+', v: Math.round(3 + r() * 1.5 + m * .3 + Math.min(le, 14) * .15) });
      const minus = m => ({ op: '+', v: -Math.round(3 + r() * 5 + m * .5) });
      let a = plus(j), b; const k = r();
      if (i === 0) b = minus(0);
      else if (j === 6 || (j === 12 && k < .4)) { b = { op: 'x', v: 2 }; a = plus(j + 8); }
      else if (k < .3) b = { op: '/', v: 2 };
      else if (k < .55 && j === 9) { a = minus(j * .4); b = minus(j + 3); }
      else if (k < .7) b = plus(j + 2);
      else b = minus(j);
      if (r() < .5) [a, b] = [b, a];
      const mv = le >= 4 && i > 3 && r() < .35 ? .8 + r() * .6 : 0, hid = le >= 6 && i > 3 && !mv && r() < .35;
      ev.push({ at, t: 'gate', a, b, mv, hid, ph: r() * 6 });
      if (le >= 3 && i > 0 && r() < Math.min(.85, .3 + le * .05)) trap(ev, r, at + 12, le, j, le >= 5 && r() < .35 ? 'split' : null);
      if (j === 3 || j === 9) ev.push({ at: at + 15, t: 'perk' });
    } else {
      const mix = [];
      if (le >= 2) mix.push('runner'); if (le >= 3) mix.push('bomber'); if (le >= 5) mix.push('spitter'); if (le >= 7) mix.push('shield');
      const sp = mix.length && r() < .75 ? mix[Math.floor(r() * mix.length)] : null;
      ev.push({ at, t: 'horde', i: j, le, n: Math.min(64, Math.round((7 + j * 2.5 + le * 1.3) * (sp === 'shield' ? .62 : sp === 'spitter' ? .8 : sp === 'runner' ? .92 : 1))), x: (r() - .5) * 5, form: ['blob', 'wall', 'column', 'blob'][Math.floor(r() * 4)],
        sp, br: le >= 2 && j > 4 ? Math.floor(r() * (1.5 + le * .2)) : j === 10 ? 1 : 0 });
      if (i % 3 === 2) trap(ev, r, at + 10, le, j, i === 2 || i === 8 ? 'wall' : null);
      if (j === 7 && le >= 3) ev.push({ at: at + 4, t: 'elite', i: j, le });
      if (i % 3 === 1) {
        const side = r() < .5 ? -1 : 1;
        ev.push({ at: at + 12, t: 'crate', k: j % 6 === 1 ? 'gun' : 'squad', x: side * 3.2, i: j, le });
        if (r() < .65) ev.push({ at: at + 6, t: 'crate', k: 'bomb', x: -side * (1 + r() * 2.5), i: j, le });
      }
    }
    return ev;
  }

  /* Akadályok: fal (csak az egyik oldal járható), útelágazás, fűrész, tüske */
  function trap(ev, r, at, le, i, k) {
    k = k || (le < 2 ? 'wall' : ['wall', 'saw', 'spike', 'wall', 'saw'][Math.floor(r() * 5)]); const side = r() < .5 ? -1 : 1, e = { at, t: 'trap', k, side, le, i, ph: r() * 6.28 };
    if (k === 'wall') e.len = 6 + Math.min(4, Math.floor(le / 3));
    if (k === 'split') { e.len = 15; ev.push({ at: at + 7, t: 'bribe', side, le, i }); }
    if (k === 'spike') { e.len = 1.6; e.gap = (r() - .5) * 6; }
    if (k === 'saw') e.sp = 1.1 + Math.min(1, le * .05);
    ev.push(e); if (k === 'saw' && le >= 8) ev.push({ ...e, at: at + 5, ph: e.ph + 3.14 });
  }

  let G, fx = [], id = 1;
  const POS = Array.from({ length: SHOWN }, (_, i) => { const a = i * 2.39996, r = Math.sqrt(i) * .43; return [Math.cos(a) * r, Math.sin(a) * r * 1.1]; });
  const radius = n => .45 + Math.sqrt(Math.min(n, SHOWN)) * .38;
  const emit = (t, o) => fx.push({ t, ...o });

  function create(l, up, hero, opt = {}) {
    const n = 5 + up.squad + (hero === 'kapitany' ? 3 : 0), c = slotsOf(l);
    G = { l, up: { ...up }, hero, endless: !!opt.endless, demo: !!opt.demo, slots: c, next: 0, ev: [], len: 12 + c * GAP + 22, dist: 0, t: 0, x: 0, tx: 0,
      n, peak: n, got: n, lost: 0, gun: up.gun || 0, fire: 0, foes: [], gates: [], crates: [], obs: [], sq: 1, queue: [], waves: [], blades: [], beam: null, last: '', shots: [], spots: [], bomb: null, charge: CHARGE, kills: 0, coins: 0,
      boss: false, bossKills: 0, won: false, over: 0, warn: null, atk: 2.5, rage: 0, perks: {}, choose: null, armor: 0, hard: hardOf(l), why: '' };
    fx = []; return G;
  }
  const load = g => { G = g; G.obs ??= []; G.sq ??= 1; G.queue ??= []; G.waves ??= []; G.blades ??= []; G.beam ??= null; fx = []; id = 1 + Math.max(0, ...G.foes.map(f => f.id)); return G; };
  const P = k => G.perks[k] || 0;

  function foe(k, x, z, hp, o) { G.foes.push({ id: id++, k, x, z, hp, max: hp, s: R() * 9, hit: 0, cold: 0, ...o }); }
  const hp0 = e => (2.1 + e.i * .6 + e.i * e.i * .05) * hardOf(e.le);
  function spawn(e) {
    const hard = e.le ? hardOf(e.le) : G.hard;
    if (e.t === 'gate') { const b = q => ({ ...q, v0: q.v, p: 0, hit: 0 }); G.gates.push({ id: id++, z: FAR, a: b(e.a), b: b(e.b), mv: e.mv, hid: e.hid, ph: e.ph, c: 0 }); return; }
    if (e.t === 'trap') { G.obs.push({ id: id++, ...e, z: FAR, x: 0, tick: 0 }); return; }
    if (e.t === 'bribe') { const h = hp0(e) ; foe('brute', e.side * 2.6, FAR + 4, h * FOES.brute.hp); for (let i = 0; i < 6; i++) foe('walker', e.side * (1.2 + R() * 3), FAR + R() * 5, h); G.crates.push({ id: id++, k: 'squad', x: e.side * 2.6, z: FAR, hp: Math.round((20 + e.i * 11) * hard), max: Math.round((20 + e.i * 11) * hard), v: 9 + e.i, hit: 0 }); return; }
    if (e.t === 'elite') { foe('elite', 0, FAR + 6, hp0(e) * FOES.elite.hp); emit('elite', {}); return; }
    if (e.t === 'perk') { const a = Object.keys(PERKS).filter(k => !(k === 'frost' && P('frost')) && !(k === 'pierce' && P('pierce') > 2)); G.choose = []; while (G.choose.length < 3) G.choose.push(a.splice(Math.floor(R() * a.length), 1)[0]); return; }
    if (e.t === 'crate') { const hp = Math.round((e.k === 'bomb' ? 6 : 20 + e.i * 11) * hard); G.crates.push({ id: id++, k: e.k, x: e.x, z: FAR, hp, max: hp, v: 3 + Math.round(e.i * .5), hit: 0 }); return; }
    const hp = hp0(e);
    for (let i = 0; i < e.n; i++) {
      let x, z;
      if (e.form === 'wall') { const c = 9; x = -4.4 + (i % c) * 1.1 + (R() - .5) * .5; z = Math.floor(i / c) * 1.5 + R() * .5; }
      else if (e.form === 'column') { x = e.x + (i % 3 - 1) * 1 + (R() - .5) * .4; z = Math.floor(i / 3) * 1.25 + R() * .5; }
      else { x = e.x + (R() + R() - 1) * 4; z = R() * 13; }
      let k = 'walker';
      if (e.sp === 'runner' && i % 2) k = 'runner'; else if (e.sp === 'bomber' && i % 7 === 3) k = 'bomber'; else if (e.sp === 'shield' && i % 4 === 1) k = 'shield'; else if (e.sp === 'spitter' && i % 9 === 4) k = 'spitter';
      foe(k, clamp(x, -4.6, 4.6), FAR + z, hp * FOES[k].hp, { atk: 1 + R() * 1.5 });
    }
    for (let i = 0; i < e.br; i++) foe('brute', (R() - .5) * 7, FAR + 8 + R() * 6, hp * FOES.brute.hp);
  }
  function spawnBoss() {
    G.boss = true; G.rage = 0; G.atk = .8; G.last = ''; G.warn = null; G.spots = [];
    const le = G.endless ? 1 + G.next * .3 : G.l, b = (G.endless ? G.bossKills : G.l - 1) % 4;
    G.hard = hardOf(le); foe('boss', 0, FAR, (1600 + le * 130) * G.hard * [1, 1, .9, .85][b] * (.7 + G.n / 70), // nagyobb csapat ellen szívósabb
      { b, mode: 'walk', wave: 0 }); emit('boss', { b });
  }

  function lose(n, why) {
    if (n <= 0 || G.over) return;
    if (G.armor > 0) { const a = Math.min(G.armor, n); G.armor -= a; n -= a; emit('armor', { n: a }); if (n <= 0) return; }
    n = Math.min(n, G.n); G.n -= n; G.lost += n; emit('lose', { n, x: G.x });
    if (G.n <= 0) { G.over = .001; G.won = false; G.why = why; emit('dead', {}); }
  }
  function gain(n) { const a = Math.min(MAXN - G.n, Math.round(n)); G.n += a; G.got += a; G.peak = Math.max(G.peak, G.n); emit('gain', { n: a, x: G.x }); }
  function kill(f) {
    if (f.dead) return; f.dead = 1; G.kills++;
    G.charge = Math.min(CHARGE, G.charge + (G.hero === 'tuzmester' ? 1.4 : 1));
    G.coins += FOES[f.k].coin * (1 + G.up.loot * .08);
    if (G.hero === 'doki' && G.kills % 20 === 0) gain(1);
    if (P('medic') && G.kills % Math.round(25 / P('medic')) === 0) gain(1);
    if (f.k === 'elite') gain(8);
    emit('kill', { k: f.k, b: f.b, x: f.x, z: f.z, s: f.s });
    if (f.k === 'bomber') blast(f.x, f.z, 2.6, 5 * G.hard * (1 + G.dist / 250), true);
    if (f.k === 'boss') {
      G.warn = G.beam = null; G.spots = []; G.queue = []; G.waves = []; G.blades = []; G.bossKills++; G.obs = []; G.crates = G.crates.filter(c => c.k !== 'totem');
      for (const o of G.foes) if (!o.dead) { o.dead = 1; emit('kill', { k: o.k, x: o.x, z: o.z, s: o.s }); }
      if (G.endless) { G.boss = false; gain(10); } else { G.over = .001; G.won = true; }
      emit('bossdead', { x: f.x, z: f.z });
    }
  }
  function hurt(f, d) { if (f.dead) return; if (f.sh) { f.hit = .03; return; } f.hp -= d; f.hit = .09; if (f.hp <= 0) kill(f); }
  function blast(x, z, r, d, soft) {
    emit('blast', { x, z, r, soft });
    for (const f of G.foes) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + FOES[f.k].w) hurt(f, d);
    for (const c of G.crates) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r) crack(c, d);
  }
  function crack(c, d) {
    if (c.dead) return; c.hp -= d; c.hit = .09; if (c.hp > 0) return; c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z });
    if (c.k === 'bomb') blast(c.x, c.z, 4.6, 14 * G.hard * (1 + G.dist / 250));
    else if (c.k === 'totem') { if (!G.crates.some(o => o.k === 'totem' && !o.dead)) { const b = G.foes.find(f => f.k === 'boss'); if (b) b.sh = false; emit('unshield', {}); } }
    else if (c.k === 'squad') gain(c.v);
    else if (G.gun < GUNS.length - 1) { G.gun++; emit('gun', { g: G.gun, x: c.x, z: c.z }); } else gain(6);
  }
  function nade() {
    if (!G || G.charge < CHARGE || G.bomb || G.over || G.choose) return false;
    let best = null, bs = -1e9;
    for (const f of G.foes) if (f.z > 3 && f.z < 50) { let s = f.k === 'boss' ? (f.sh ? -5 : 20) : f.k === 'elite' ? 12 : f.k === 'brute' ? 6 : 0; for (const o of G.foes) if (Math.abs(o.x - f.x) < 4 && Math.abs(o.z - f.z) < 4) s++; s -= f.z * .1; if (s > bs) { bs = s; best = f; } }
    if (!best) return false;
    G.charge = 0; G.bomb = { x0: G.x, x: best.x, z: Math.max(3, best.z - (best.k === 'boss' ? 0 : 3)), t: 0 }; emit('throw', {}); return true;
  }
  function pick(k) {
    if (!G.choose) return; G.choose = null; G.perks[k] = P(k) + 1;
    if (k === 'armor') G.armor += 12; if (k === 'squad') gain(10); emit('perk', { k });
  }
  const label = (q, hid) => hid ? '?' : q.op === 'x' ? '×' + q.v : q.op === '/' ? '/' + q.v : (q.v >= 0 ? '+' : '-') + Math.abs(q.v);
  const good = q => q.op === 'x' || q.op === '+' && q.v >= 0;
  const after = (q, n) => q.op === 'x' ? n * q.v : q.op === '/' ? Math.ceil(n / q.v) : n + (q.v > 0 ? Math.round(q.v * (1 + .3 * P('gate'))) : q.v);

  function step(dt, dir = 0) {
    if (G.choose) return;
    G.t += dt;
    const boss = G.foes.find(f => f.k === 'boss' && !f.dead);
    const v = G.over ? 0 : boss ? (boss.mode === 'walk' ? SPEED * clamp((boss.z - BOSSZ) / 20, 0, 1) : 0) : SPEED;
    G.v = v; G.dist += v * dt;
    if (G.over) { G.over += dt; for (const f of G.foes) if (!G.won) f.z = Math.max(-3, f.z - FOES[f.k].v * dt * .5); G.foes = G.foes.filter(f => !f.dead); G.shots = []; return; }

    while (G.next < (G.endless ? 1e9 : G.slots) && 12 + G.next * GAP <= G.dist + GAP && !(G.endless && G.next && G.next % 15 === 0 && G.bossKills < G.next / 15)) G.ev.push(...slot(G.l, G.next++, G.endless));
    G.ev.sort((a, b) => a.at - b.at);
    while (G.ev.length && G.ev[0].at <= G.dist) spawn(G.ev.shift());
    // A főellenség csak üres pályára jöhet: se fal, se kapu, se láda ne ragadjon az arénában
    const clear = !G.obs.length && !G.gates.length && !G.crates.length;
    if (!G.boss && !G.ev.length && clear && (G.endless ? G.next % 15 === 0 && G.bossKills < G.next / 15 && !G.foes.some(f => f.z > 40) : G.next >= G.slots && G.dist > G.len)) spawnBoss();

    G.tx += dir * (G.boss ? 14 : 11) * dt;
    const rad = radius(G.n), lim = HALF - Math.min(1.5, rad * .6); G.tx = clamp(G.tx, -lim, lim);
    let tight = false;
    for (const o of G.obs) if (o.in && o.z + o.len > -rad * .6) { tight = true; const c = o.k === 'wall' ? -o.side * 2.55 : o.lock * 2.6; G.tx = clamp(G.tx, c - .7, c + .7); }
    G.sq += clamp((tight ? .7 : 1) - G.sq, -2.5 * dt, 2.5 * dt);
    const px = G.x; G.x += clamp(G.tx - G.x, -17 * dt, 17 * dt); G.vx = (G.x - px) / dt;

    // lövés
    const w = GUNS[G.gun], st = Math.min(G.n, 13), rate = w.rate * (1 + G.up.rate * .05) * (1 + P('rate') * .2);
    const dmg = w.dmg * (1 + G.up.dmg * .1) * (1 + P('dmg') * .25) * Math.pow(G.n, .9) * 1.18 / st;
    const crit = P('crit') * .12 + (G.hero === 'vadasz' ? .12 : 0);
    G.fire += dt * st * rate;
    while (G.fire >= 1) {
      G.fire--; const p = POS[Math.floor(R() * Math.min(G.n, SHOWN))], c = R() < crit;
      for (let i = 0; i < w.pel; i++) G.shots.push({ x: G.x + p[0] * G.sq, z: p[1] + .8, vx: (R() - .5) * 1.2 + (w.pel > 1 ? (i - 1) * 3.6 : 0), d: dmg * (c ? 3 : 1), c, p: (w.pierce || 0) + P('pierce'), g: G.gun, h: 0 });
      emit('shot', { x: G.x + p[0] * G.sq, z: p[1] + .8, g: G.gun });
    }
    const cell = []; for (const f of G.foes) if (f.z < 62 && f.z > -2) (cell[Math.floor(f.z) + 2] ??= []).push(f); // zombik méterenkénti rekeszekben
    for (const s of G.shots) {
      const z0 = s.z; s.z += 62 * dt; s.x += s.vx * dt;
      if (s.z > 58 || Math.abs(s.x) > HALF + 1) { s.dead = 1; continue; }
      for (const q of G.gates) {
        if (q.used || s.q === q.id || q.z < z0 - .3 || q.z > s.z + .3) continue; s.q = q.id; // a lövedék átmegy a kapun, de egy kaput csak egyszer növel
        const h = s.x < q.c ? q.a : q.b;
        if (h.op === '+') { h.p += s.d; h.hit = .09; const need = (5 + G.dist * .11) * G.hard, cap = h.v0 + 5 + Math.abs(h.v0) * .7; while (h.p >= need) { h.p -= need; if (h.v < cap) { h.v++; if (h.v === 0) h.v = 1; emit('tick', { x: s.x, z: q.z }); } } }
      }
      for (const o of G.obs) if (o.k === 'wall' && s.x * o.side > .15 && o.z < s.z && o.z + o.len > z0) { s.dead = 1; emit('hit', { x: s.x, z: o.z - .2, k: 'wall' }); }
      if (s.dead) continue;
      for (const c of G.crates) if (!c.dead && Math.abs(c.x - s.x) < .95 && c.z > z0 - .5 && c.z < s.z + .5) { crack(c, s.d); s.dead = 1; break; }
      if (s.dead) continue;
      scan: for (let c = Math.max(0, Math.floor(z0 - .4) + 2), e = Math.floor(s.z + .4) + 2; c <= e; c++) for (const f of cell[c] || []) if (!f.dead && f.id !== s.h && f.z > z0 - .4 && f.z < s.z + .4 && Math.abs(f.x - s.x) < FOES[f.k].w) {
        if (P('frost')) f.cold = 1.6;
        if (P('boom') && R() < P('boom') * .04) blast(f.x, f.z, 1.9, s.d * 2.5, true);
        emit('hit', { x: s.x, z: f.z - .3, k: f.k, c: s.c }); hurt(f, s.d);
        if (s.p > 0) { s.p--; s.h = f.id; } else s.dead = 1; break scan;
      }
      if (G.over) break;
    }
    // kapuk
    for (const q of G.gates) {
      q.z -= v * dt; if (q.mv) q.c = Math.sin(q.ph + G.t * q.mv) * 2.1; if (q.hid && q.z < 17) { q.hid = false; emit('reveal', { z: q.z }); } if (q.a.hit > 0) q.a.hit -= dt; if (q.b.hit > 0) q.b.hit -= dt;
      if (!q.used && q.z <= .3) {
        q.used = 1; const h = G.x < q.c ? q.a : q.b, d = Math.min(MAXN, after(h, G.n)) - G.n; q.took = h === q.a ? -1 : 1; emit('gate', { good: d >= 0, x: q.took * 2.5 });
        if (d >= 0) gain(d); else lose(-d, 'Rossz kapun mentél át.');
      }
    }
    for (const c of G.crates) {
      c.z -= v * dt; c.hit -= dt;
      if (!c.dead && c.z < rad * .8 && c.z > -1 && Math.abs(c.x - G.x) < rad * .8 + .6) { c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z, bad: 1 }); if (c.k === 'bomb') emit('blast', { x: c.x, z: c.z, r: 3 }); lose(c.k === 'bomb' ? 4 + Math.round(G.n * .12) : 2 + Math.round(G.n * .1), 'Nekimentél egy ládának.'); }
    }
    // akadályok
    for (const o of G.obs) {
      if (o.k === 'pool') { o.t -= dt; if (o.t <= 0) o.dead = 1; else if (Math.abs(G.x - o.x) < o.r + rad * .3 && (o.tick -= dt) <= 0) { o.tick = .45; lose(1 + Math.round(G.n * .03), 'Savban álltál.'); } continue; }
      o.z -= v * dt; if (o.k === 'saw') o.x = Math.sin(o.ph + G.t * o.sp) * 3.5;
      if ((o.k === 'wall' || o.k === 'split') && !o.in && o.z < rad * .7) {
        o.in = true; o.lock = G.x < 0 ? -1 : 1;
        if (o.k === 'wall') { const over = clamp((G.x * o.side + rad * .35) / 2.5, 0, 1); if (over > 0) { emit('crash', { x: o.side * 1.5, z: o.z }); lose(Math.round(over * (3 + G.n * .3)), 'Nekimentél a falnak.'); } }
        else if (Math.abs(G.x) < .5) { emit('crash', { x: 0, z: o.z }); lose(2 + Math.round(G.n * .08), 'Nekimentél az elválasztónak.'); }
      }
      if (o.k === 'saw' && Math.abs(o.z) < .8 + rad * .7 && Math.abs(G.x - o.x) < 1 + rad * .5 && (o.tick -= dt) <= 0) { o.tick = .18; emit('saw', { x: o.x, z: o.z }); lose(1 + Math.round(G.n * .045), 'Elkapott a fűrész.'); }
      if (o.k === 'spike' && !o.in && o.z < .3) { o.in = true; const d = Math.abs(G.x - o.gap) - (2.3 - rad * .35); if (d > 0) { emit('saw', { x: G.x, z: 0 }); lose(2 + Math.round(G.n * Math.min(.3, .1 + d * .08)), 'Tüskékbe léptél.'); } }
      if (G.over) break;
    }
    G.obs = G.obs.filter(o => !o.dead && (o.k === 'pool' || o.z + (o.len || 1) > -12));
    // zombik
    for (const f of G.foes) {
      if (f.dead) continue; const T = FOES[f.k]; f.hit -= dt; f.cold -= dt; const slow = f.cold > 0 ? (f.k === 'boss' ? .85 : .55) : 1;
      if (f.k === 'boss') { bossStep(f, v, dt, slow, rad); if (G.over) break; continue; }
      const stand = f.k === 'spitter' && f.z < 26 && f.z > 12;
      f.z -= (v + T.v * slow * (stand ? .2 : 1)) * dt;
      if (f.k === 'spitter' && f.z < 42 && f.z > 9 && (f.atk -= dt) <= 0) { f.atk = 3.2; f.spit = .4; spot(G.x + (R() - .5) * 1.5, 1.35, 1.25, 2 + Math.round(G.n * .05), f); }
      if (f.spit > 0) f.spit -= dt;
      if (f.z < 32) f.x += clamp(G.x - f.x, -1, 1) * (f.k === 'brute' ? 1.6 : 2.3) * slow * dt;
      for (const o of G.obs) { const w = T.w + .2; if (o.k === 'wall' && f.z > o.z - 1 && f.z < o.z + o.len + 2 && f.x * o.side > -w) f.x -= o.side * Math.min(9 * dt, f.x * o.side + w); else if (o.k === 'split' && f.z > o.z && f.z < o.z + o.len) { const q = f.x < 0 ? -1 : 1; if (Math.abs(f.x) < w) f.x = q * w; } }
      if (f.z < rad * .9 && f.z > -rad && Math.abs(f.x - G.x) < rad * .9 + T.w * .5) {
        if (f.k === 'bomber') emit('blast', { x: f.x, z: f.z, r: 2.4, soft: 1 });
        f.dead = 1; emit('bite', { k: f.k, x: f.x, z: f.z, s: f.s }); lose(f.k === 'elite' ? 6 + Math.round(G.n * .3) : T.bite, 'A horda áttört.'); if (G.over) break;
      } else if (f.z < -9) f.dead = 1;
    }
    for (const s of G.spots) { s.t -= dt; if (s.follow && s.t > s.lock) { s.x = clamp(s.x + clamp(G.x - s.x, -12 * dt, 12 * dt), -4.4, 4.4); s.t0 = G.t; } if (s.t <= 0 && !s.dead) { s.dead = 1; emit('splash', { x: s.x, r: s.r }); if (Math.abs(G.x - s.x) < s.r + rad * .4) lose(s.n, s.why || 'Eltalált a sav.'); if (s.pool && G.obs.filter(o => o.k === 'pool').length < 2) G.obs.push({ id: id++, k: 'pool', x: s.x, z: 0, r: 1.1, t: 2.4, tick: .5 }); // legfeljebb 2 tócsa, hogy mindig legyen kiút
      } }
    if (G.warn) { G.warn.t -= dt; }
    if (G.bomb) { G.bomb.t += dt * 1.9; G.bomb.z = Math.max(2, G.bomb.z - v * dt * .5); if (G.bomb.t >= 1) { const b = G.bomb; G.bomb = null; blast(b.x, b.z, 5.5, 20 * (1 + G.up.nade * .3) * G.hard * (1 + G.dist / 200)); } }
    G.shots = G.shots.filter(s => !s.dead); G.foes = G.foes.filter(f => !f.dead); G.crates = G.crates.filter(c => !c.dead && c.z > -10); G.gates = G.gates.filter(q => q.z > -10); G.spots = G.spots.filter(s => !s.dead);
  }
  function spot(x, r, t, n, f) { G.spots.push({ t0: G.t, x: clamp(x, -4.4, 4.4), r, t, T: t, n, fx: f.x, fz: f.z, boss: f.k === 'boss' }); emit('spit', {}); }
  /* ---- Főellenségek ----
     Mindegyiknek saját támadáskészlete van. Egyszerre egy támadás fut, kettő között rövid szünettel,
     és mindegyik kikerülhető: marad elérhető biztonságos hely. */
  const ATTACKS = [
    ['slam', 'combo', 'cleavers', 'leap', 'double'],
    ['rain', 'globs', 'beam', 'waves'],
    ['charge', 'stomp', 'rocks', 'chain'],
    ['double', 'waves', 'skulls', 'curse']];
  const pace = f => Math.max(.56, .93 - G.l * .018) * (f.mad ? .86 : 1);
  const bite = p => 3 + Math.round(G.n * p);
  const warnAt = (x, T, x2) => ({ x: clamp(x, -3.4, 3.4), x2, t: T, T, t0: G.t });
  const LANES = [-3.3, 0, 3.3], lane = x => LANES.reduce((a, b) => Math.abs(b - x) < Math.abs(a - x) ? b : a);

  function attack(f) {
    const all = ATTACKS[f.b], know = all.slice(0, Math.min(all.length, (G.l < 5 ? 3 : 4) + (f.mad ? 1 : 0) + (G.l > 8 ? 1 : 0))).filter(a => a !== G.last), a = know[Math.floor(R() * know.length)];
    const k = pace(f), more = (f.mad ? 1 : 0) + (G.l > 9 ? 1 : 0); G.last = a; G.rage++; emit('attack', { a, b: f.b });
    if (a === 'slam') G.warn = warnAt(G.x, .95 * k);
    if (a === 'combo') { G.warn = warnAt(G.x, .85 * k); for (let i = 0; i < 2 + more; i++) G.queue.push({ T: Math.max(.58, .7 * k) }); }
    if (a === 'double') { const go = i => { const me = lane(G.x), o = LANES.filter(x => x !== me); return [me, o[Math.floor(R() * 2)]]; }, [x, x2] = go(); G.warn = warnAt(x, 1.15 * k, x2); for (let i = 0; i < more; i++) G.queue.push({ T: 1.05 * k, two: 1 }); }
    if (a === 'cleavers' || a === 'globs' || a === 'rocks') for (let i = 0; i < 3 + more; i++) G.blades.push({ x: f.x, aim: 0, z: f.z, wait: .35 + i * .55 * k, v: 24 + Math.min(8, G.l * .5), k: a, t0: 0 });
    if (a === 'waves' || a === 'stomp') { let g = clamp(G.x + (R() < .5 ? -1 : 1) * 2.8, -3, 3); for (let i = 0; i < 2 + more; i++) { G.waves.push({ g, z: f.z - 1, wait: .25 + i * .85 * k, v: 15, t0: G.t, b: f.b }); g = clamp(g + (g > 0 ? -1 : g < 0 ? 1 : R() < .5 ? -1 : 1) * (2.2 + R() * 1.8), -3, 3); } }
    if (a === 'beam') { const side = G.x > 0 ? 1 : -1; G.beam = { side, x: side * 4.8, end: -side * .45, wait: Math.max(.8, 1.05 * k), v: 4.6 / k, t0: G.t, tick: 0 }; }
    if (a === 'leap' || a === 'curse') { const T = 1.5 * k; spot(G.x, 1.9, T, bite(.24), f); Object.assign(G.spots[G.spots.length - 1], { follow: 1, lock: Math.max(.5, .88 - G.l * .04), red: f.b === 0 ? 1 : 2, why: f.b === 0 ? 'A Hentes rád ugrott.' : 'Eltalált az átok.' }); if (a === 'leap') { f.mode = 'jump'; f.jt = T; f.JT = T; emit('roar', {}); } }
    if (a === 'skulls') for (let i = 0; i < 4 + more * 2 + Math.min(4, Math.floor(G.l / 5)); i++) foe('skull', clamp((i % 2 ? 1 : -1) * (1 + R() * 3.4), -4.5, 4.5), f.z - 1 + i * 1.6, 5 * G.hard);
    if (a === 'charge' || a === 'chain') { f.chain = a === 'chain' ? 1 + more : 0; G.warn = warnAt(G.x, .85 * k); }
    if (a === 'rain') { // a savesőben mindig van elérhető száraz hely
      const C = [-3.4, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.4].filter(c => Math.abs(c - G.x) > 2.9), ok = C.filter(c => !G.obs.some(o => o.k === 'pool' && Math.abs(o.x - c) < 2.4)), T = ok.length ? ok : C, safe = T[Math.floor(R() * T.length)] ?? 3.4; f.spit = .5;
      for (let i = 0; i < 3 + more; i++) { let sx = G.x; if (i) for (let t = 0; t < 12; t++) { sx = (R() - .5) * 8.6; if (Math.abs(sx - safe) > 2.8) break; sx = G.x; } spot(sx, 1.4, (1.05 + i * .12) * k, bite(.15), f); G.spots[G.spots.length - 1].pool = f.mad || G.l > 8; }
    }
    if (G.rage % 3 === 0) { const n = 6 + Math.min(14, G.l), z = f.b === 3 ? 6 : 3; for (let i = 0; i < n; i++) foe(G.l > 2 && i % 4 === 0 ? 'runner' : G.l > 5 && i % 9 === 5 ? 'bomber' : 'walker', clamp(f.x + (R() - .5) * 8, -4.6, 4.6), f.z + z + R() * 6, 7 * G.hard); if (f.b === 3) emit('raise', { x: f.x, z: f.z + 5 }); }
  }
  /* Repülő és mozgó veszélyek; igaz, amíg bármelyik aktív */
  function hazards(f, dt, rad) {
    for (const w of G.waves) { if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0) { w.t0 = G.t; emit('wave', { x: f.x, z: f.z }); } continue; } w.z -= w.v * dt; if (!w.did && w.z < 0) { w.did = 1; if (Math.abs(G.x - w.g) > 2.05) { emit('saw', { x: G.x, z: 0 }); lose(bite(.17), 'Elsodort a lökéshullám.'); } } }
    for (const b of G.blades) { if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { b.aim = clamp(G.x, -4.2, 4.2); b.x0 = b.x = f.x; b.z0 = b.z = f.z - 1; b.t0 = G.t; emit('throw', {}); } continue; } b.z -= b.v * dt; const p = clamp((b.z0 - b.z) / 7, 0, 1); b.x = b.x0 + (b.aim - b.x0) * p; if (!b.did && b.z < rad * .5) { b.did = 1; if (Math.abs(G.x - b.aim) < .85 + rad * .4) { emit('saw', { x: b.aim, z: 0 }); lose(bite(.12), b.k === 'cleavers' ? 'Eltalált a bárd.' : b.k === 'rocks' ? 'Eltalált a szikla.' : 'Eltalált a savlövedék.'); } } }
    const B = G.beam; if (B) { if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) emit('beam', {}); } else { B.x -= B.side * B.v * dt; if (Math.abs(G.x - B.x) < .8 + rad * .3 && (B.tick -= dt) <= 0) { B.tick = .2; emit('saw', { x: G.x, z: 0 }); lose(1 + Math.round(G.n * .06), 'Megégetett a savsugár.'); } if ((B.x - B.end) * B.side < 0) G.beam = null; } }
    G.waves = G.waves.filter(w => w.z > -8); G.blades = G.blades.filter(b => b.z > -8);
    return !!(G.warn || G.queue.length || G.waves.length || G.blades.length || G.beam || G.spots.length);
  }
  function bossStep(f, v, dt, slow, rad) {
    if (f.mode === 'walk') { f.z -= (v * .6 + 3.5) * dt; if (f.z <= BOSSZ) { f.z = BOSSZ; f.mode = 'idle'; } return; }
    const busy = hazards(f, dt, rad); if (G.over || f.dead) return;
    if (f.mode === 'jump') { f.jt -= dt; const p = 1 - f.jt / f.JT; f.y = Math.min(26, p * 60); if (f.jt < .22) { f.z = 2; f.y = f.jt * 110; const s = G.spots.find(s => s.follow); if (s) f.x = s.x; } if (f.jt <= 0) { f.y = 0; f.z = 2; f.mode = 'land'; f.jt = .45; emit('slam', { x: f.x, z: 1 }); } return; }
    if (f.mode === 'land') { if ((f.jt -= dt) <= 0) f.mode = 'hop'; return; }
    if (f.mode === 'hop') { f.z += 30 * dt; f.y = Math.max(0, Math.sin(clamp((f.z - 2) / (BOSSZ - 2), 0, 1) * 3.14) * 5); if (f.z >= BOSSZ) { f.z = BOSSZ; f.y = 0; f.mode = 'idle'; } return; }
    if (f.mode === 'charge') {
      f.z -= 36 * dt;
      if (!f.did && f.z < rad) { f.did = 1; emit('slam', { x: f.x, z: 0 }); if (Math.abs(G.x - f.x) < 1.8 + rad * .35) lose(bite(.24), 'A Bika legázolt.'); }
      if (f.z < -14) { f.mode = 'back'; f.z = 62; f.x = 0; } return;
    }
    if (f.mode === 'back') { f.z -= 38 * dt; if (f.z <= BOSSZ) { f.z = BOSSZ; f.mode = 'idle'; if (f.chain > 0) { f.chain--; G.warn = warnAt(G.x, .75 * pace(f)); } } return; }
    if (!f.mad && f.hp < f.max * .5) { f.mad = true; emit('mad', { x: f.x, z: f.z, b: f.b }); }
    if (f.b === 3 && !f.sh && f.wave < 3 && f.hp < f.max * [1.1, .66, .33][f.wave]) { // kristályok védik: előbb azokat kell szétlőni
      f.wave++; f.sh = true; emit('shield', { x: f.x, z: f.z });
      for (const x of [-3.2, 0, 3.2]) { const hp = Math.round(f.max * .045); G.crates.push({ id: id++, k: 'totem', x, z: 12.5, hp, max: hp, hit: 0 }); }
    }
    if (!G.warn) f.x += clamp(G.x * .5 - f.x, -1, 1) * dt * slow * 1.6;
    else {
      if (f.b === 2) f.x += clamp(G.warn.x - f.x, -1, 1) * dt * 8;
      if (G.warn.t <= 0) {
        const w = G.warn; G.warn = null;
        if (f.b === 2) { f.mode = 'charge'; f.did = 0; f.x = w.x; emit('roar', {}); return; }
        let h = false; for (const x of [w.x, w.x2]) if (x !== undefined) { emit('slam', { x, z: 1 }); if (Math.abs(G.x - x) < 1.7 + rad * .35) h = true; }
        if (h) lose(bite(.2), f.b === 3 ? 'Eltalált a Nekromanta átka.' : 'A Hentes eltalált.');
        const q = G.queue.shift(); if (q) { if (q.two) { const me = lane(G.x), o = LANES.filter(x => x !== me); G.warn = warnAt(me, q.T, o[Math.floor(R() * 2)]); } else G.warn = warnAt(G.x, q.T); }
      } return;
    }
    if (busy) { G.atk = Math.max(.3, .95 - G.l * .025) * (f.mad ? .65 : 1); return; }
    if ((G.atk -= dt * slow) <= 0) attack(f);
  }
  const stars = () => !G.won ? 0 : G.lost <= G.got * .18 ? 3 : G.lost <= G.got * .42 ? 2 : 1;

  /* Egyszerű robotjátékos: a menü hátterében és a tesztben játszik */
  const REACT = .28; // másodperc, ennyi idő után vesz észre egy támadást
  function pilot() {
    if (G.choose) { const o = ['squad', 'dmg', 'rate', 'pierce', 'crit', 'gate', 'boom', 'armor', 'medic', 'frost']; return pick(o.find(k => G.choose.includes(k))); }
    const q = G.gates.find(q => !q.used && q.z > 0), sp = G.spots; let x = null;
    const ob = G.obs.find(o => o.k !== 'pool' && !o.in && o.z < 17 && o.z > -2);
    const B = G.foes.find(f => f.k === 'boss' && f.mode !== 'walk'), seen = o => G.t - o.t0 > REACT, haz = [];
    if (B || sp.length) {
      if (G.warn && seen(G.warn)) { haz.push([G.warn.x, 2.95]); if (G.warn.x2 !== undefined) haz.push([G.warn.x2, 2.95]); }
      if (B && B.mode === 'charge') haz.push([B.x, 3.1]);
      for (const s of G.spots) if (seen(s)) haz.push([s.x, s.r + 1.3]); for (const o of G.obs) if (o.k === 'pool') haz.push([o.x, 2.1]);
      for (const b of G.blades) if (b.wait <= 0 && !b.did && seen(b)) haz.push([b.aim, 2.2]);
      const w = G.waves.find(w => w.wait <= 0 && !w.did && seen(w)); if (w) haz.push([w.g, -1.5]);
      if (G.beam && seen(G.beam)) for (let c = G.beam.x; (c - G.beam.end) * G.beam.side > -1; c -= G.beam.side) haz.push([c, 2]);
    }
    if (haz.length) { let b = 1e9; for (let c = -3.5; c <= 3.5; c += .25) { let m = Math.abs(c - G.x) * .05; for (const [h, r] of haz) { const d = Math.abs(c - h); m += r > 0 ? Math.max(0, r - d) * 3 : Math.max(0, d + r) * 3; } if (m < b) { b = m; x = c; } } }
    else if (ob && !(q && q.z < ob.z)) { x = ob.k === 'wall' ? -ob.side * 2.55 : ob.k === 'spike' ? clamp(ob.gap, -3.5, 3.5) : ob.k === 'split' ? ob.side * (G.n > 25 ? 2.6 : -2.6) : Math.sin(ob.ph + (G.t + Math.max(0, ob.z) / SPEED) * ob.sp) > 0 ? -3.5 : 3.5; }
    else if (q && q.z < 45) x = q.hid ? (q.id % 2 ? -2.5 : 2.5) : after(q.a, G.n) >= after(q.b, G.n) ? Math.min(-2.3, q.c - 1.2) : Math.max(2.3, q.c + 1.2);
    else {
      let m = 1e9; for (const f of G.foes) if (f.z < m && f.z > 0) { m = f.z; x = f.x; }
      const c = G.crates.find(c => c.k !== 'bomb' && c.z < 48 && c.z > 0); if (c && m > 14) x = c.z < 10 ? (c.x > 0 ? -2.5 : 2.5) : c.x;
      const tt = G.crates.find(c => c.k === 'totem'); if (tt && m > 9) x = tt.x;
      const b = G.crates.find(c => c.z < 9 && c.z > 0); if (b && x !== null && Math.abs(b.x - x) < 3) x = b.x > 0 ? b.x - 4 : b.x + 4;
    }
    if (x !== null) G.tx = x; if (G.foes.filter(f => f.z < 30).length > 14 || G.boss && G.charge >= CHARGE) nade();
  }
  return { HALF, FAR, SPEED, BOSSZ, SHOWN, CHARGE, GUNS, FOES, BOSSES, UPS, HEROES, PERKS, POS, cost, radius, rng, clamp, create, load, step, nade, pick, pilot, stars, label, good, after,
    get G() { return G; }, drain() { const f = fx; fx = []; return f; } };
})();
if (typeof module !== 'undefined') module.exports = Sim;
