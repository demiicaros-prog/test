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
    boss: { hp: 1, v: 3.5, w: 2.1, bite: 0, coin: 50 } };

  const BOSSES = ['Hentes', 'Savköpő', 'Bika'];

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
  const RESEED = { 17: 3, 23: 1, 25: 2, 26: 1, 27: 2 }; // ezek a pályák az egyensúlyteszten túl nehéznek bizonyultak
  const hardOf = l => 1 + .25 * (l - 1) + .014 * (l - 1) ** 2;
  const slotsOf = l => Math.min(17, 11 + Math.floor(l / 2));

  /* Egy szakasz (27 m) tartalma. Ugyanaz a pálya mindig ugyanazt adja, hogy tanulható legyen. */
  function slot(l, i, endless) {
    const r = rng((l + (RESEED[l] || 0) * 1000) * 7919 + i * 104729 + (endless ? 555 : 13)), ev = [], at = 12 + i * GAP, j = endless ? i % 15 : i;
    const le = endless ? 1 + i * .45 : l;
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
      ev.push({ at, t: 'gate', a, b });
      if (j === 3 || j === 9) ev.push({ at: at + 15, t: 'perk' });
    } else {
      const mix = [];
      if (le >= 2) mix.push('runner'); if (le >= 3) mix.push('bomber'); if (le >= 5) mix.push('spitter'); if (le >= 7) mix.push('shield');
      const sp = mix.length && r() < .75 ? mix[Math.floor(r() * mix.length)] : null;
      ev.push({ at, t: 'horde', i: j, le, n: Math.min(64, Math.round((7 + j * 2.5 + le * 1.3) * (sp === 'shield' ? .62 : sp === 'spitter' ? .8 : sp === 'runner' ? .92 : 1))), x: (r() - .5) * 5, form: ['blob', 'wall', 'column', 'blob'][Math.floor(r() * 4)],
        sp, br: le >= 2 && j > 4 ? Math.floor(r() * (1.5 + le * .2)) : j === 10 ? 1 : 0 });
      if (i % 3 === 1) {
        const side = r() < .5 ? -1 : 1;
        ev.push({ at: at + 12, t: 'crate', k: j % 6 === 1 ? 'gun' : 'squad', x: side * 3.2, i: j, le });
        if (r() < .65) ev.push({ at: at + 6, t: 'crate', k: 'bomb', x: -side * (1 + r() * 2.5), i: j, le });
      }
    }
    return ev;
  }

  let G, fx = [], id = 1;
  const POS = Array.from({ length: SHOWN }, (_, i) => { const a = i * 2.39996, r = Math.sqrt(i) * .43; return [Math.cos(a) * r, Math.sin(a) * r * 1.1]; });
  const radius = n => .45 + Math.sqrt(Math.min(n, SHOWN)) * .38;
  const emit = (t, o) => fx.push({ t, ...o });

  function create(l, up, hero, opt = {}) {
    const n = 5 + up.squad + (hero === 'kapitany' ? 3 : 0), c = slotsOf(l);
    G = { l, up: { ...up }, hero, endless: !!opt.endless, demo: !!opt.demo, slots: c, next: 0, ev: [], len: 12 + c * GAP + 22, dist: 0, t: 0, x: 0, tx: 0,
      n, peak: n, got: n, lost: 0, gun: up.gun || 0, fire: 0, foes: [], gates: [], crates: [], shots: [], spots: [], bomb: null, charge: CHARGE, kills: 0, coins: 0,
      boss: false, bossKills: 0, won: false, over: 0, warn: null, atk: 2.5, rage: 0, perks: {}, choose: null, armor: 0, hard: hardOf(l), why: '' };
    fx = []; return G;
  }
  const load = g => { G = g; fx = []; id = 1 + Math.max(0, ...G.foes.map(f => f.id)); return G; };
  const P = k => G.perks[k] || 0;

  function foe(k, x, z, hp, o) { G.foes.push({ id: id++, k, x, z, hp, max: hp, s: R() * 9, hit: 0, cold: 0, ...o }); }
  function spawn(e) {
    const hard = e.le ? hardOf(e.le) : G.hard;
    if (e.t === 'gate') { const b = q => ({ ...q, v0: q.v, p: 0, hit: 0 }); G.gates.push({ id: id++, z: FAR, a: b(e.a), b: b(e.b) }); return; }
    if (e.t === 'perk') { const a = Object.keys(PERKS).filter(k => !(k === 'frost' && P('frost')) && !(k === 'pierce' && P('pierce') > 2)); G.choose = []; while (G.choose.length < 3) G.choose.push(a.splice(Math.floor(R() * a.length), 1)[0]); return; }
    if (e.t === 'crate') { const hp = Math.round((e.k === 'bomb' ? 6 : 20 + e.i * 11) * hard); G.crates.push({ id: id++, k: e.k, x: e.x, z: FAR, hp, max: hp, v: 3 + Math.round(e.i * .5), hit: 0 }); return; }
    const hp = (1.9 + e.i * .5 + e.i * e.i * .035) * hard;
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
    G.boss = true; G.rage = 0; G.atk = 2; G.warn = null;
    const le = G.endless ? 1 + G.next * .45 : G.l, b = (G.endless ? G.bossKills : G.l - 1) % 3;
    G.hard = hardOf(le); foe('boss', 0, FAR, (640 + le * 95) * G.hard * (b === 2 ? .85 : 1), { b, mode: 'walk' }); emit('boss', { b });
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
    emit('kill', { k: f.k, b: f.b, x: f.x, z: f.z, s: f.s });
    if (f.k === 'bomber') blast(f.x, f.z, 2.6, 5 * G.hard * (1 + G.dist / 250), true);
    if (f.k === 'boss') {
      G.warn = null; G.spots = []; G.bossKills++;
      for (const o of G.foes) if (!o.dead) { o.dead = 1; emit('kill', { k: o.k, x: o.x, z: o.z, s: o.s }); }
      if (G.endless) { G.boss = false; gain(10); } else { G.over = .001; G.won = true; }
      emit('bossdead', { x: f.x, z: f.z });
    }
  }
  function hurt(f, d) { if (f.dead) return; f.hp -= d; f.hit = .09; if (f.hp <= 0) kill(f); }
  function blast(x, z, r, d, soft) {
    emit('blast', { x, z, r, soft });
    for (const f of G.foes) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + FOES[f.k].w) hurt(f, d);
    for (const c of G.crates) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r) crack(c, d);
  }
  function crack(c, d) {
    if (c.dead) return; c.hp -= d; c.hit = .09; if (c.hp > 0) return; c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z });
    if (c.k === 'bomb') blast(c.x, c.z, 4.6, 14 * G.hard * (1 + G.dist / 250));
    else if (c.k === 'squad') gain(c.v);
    else if (G.gun < GUNS.length - 1) { G.gun++; emit('gun', { g: G.gun, x: c.x, z: c.z }); } else gain(6);
  }
  function nade() {
    if (!G || G.charge < CHARGE || G.bomb || G.over || G.choose) return false;
    let best = null, bs = -1e9;
    for (const f of G.foes) if (f.z > 3 && f.z < 50) { let s = f.k === 'boss' ? 20 : f.k === 'brute' ? 6 : 0; for (const o of G.foes) if (Math.abs(o.x - f.x) < 4 && Math.abs(o.z - f.z) < 4) s++; s -= f.z * .1; if (s > bs) { bs = s; best = f; } }
    if (!best) return false;
    G.charge = 0; G.bomb = { x0: G.x, x: best.x, z: Math.max(3, best.z - (best.k === 'boss' ? 0 : 3)), t: 0 }; emit('throw', {}); return true;
  }
  function pick(k) {
    if (!G.choose) return; G.choose = null; G.perks[k] = P(k) + 1;
    if (k === 'armor') G.armor += 12; if (k === 'squad') gain(10); emit('perk', { k });
  }
  const label = q => q.op === 'x' ? '×' + q.v : q.op === '/' ? '/' + q.v : (q.v >= 0 ? '+' : '-') + Math.abs(q.v);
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
    if (!G.boss && !G.ev.length && (G.endless ? G.next % 15 === 0 && G.bossKills < G.next / 15 && !G.foes.some(f => f.z > 40) : G.next >= G.slots && G.dist > G.len)) spawnBoss();

    G.tx += dir * 11 * dt;
    const rad = radius(G.n), lim = HALF - Math.min(1.5, rad * .6); G.tx = clamp(G.tx, -lim, lim);
    const px = G.x; G.x += clamp(G.tx - G.x, -17 * dt, 17 * dt); G.vx = (G.x - px) / dt;

    // lövés
    const w = GUNS[G.gun], st = Math.min(G.n, 13), rate = w.rate * (1 + G.up.rate * .05) * (1 + P('rate') * .2);
    const dmg = w.dmg * (1 + G.up.dmg * .1) * (1 + P('dmg') * .25) * Math.pow(G.n, .9) * 1.18 / st;
    const crit = P('crit') * .12 + (G.hero === 'vadasz' ? .12 : 0);
    G.fire += dt * st * rate;
    while (G.fire >= 1) {
      G.fire--; const p = POS[Math.floor(R() * Math.min(G.n, SHOWN))], c = R() < crit;
      for (let i = 0; i < w.pel; i++) G.shots.push({ x: G.x + p[0], z: p[1] + .8, vx: (R() - .5) * 1.2 + (w.pel > 1 ? (i - 1) * 3.6 : 0), d: dmg * (c ? 3 : 1), c, p: (w.pierce || 0) + P('pierce'), g: G.gun, h: 0 });
      emit('shot', { x: G.x + p[0], z: p[1] + .8, g: G.gun });
    }
    const foes = G.foes.filter(f => f.z < 62);
    for (const s of G.shots) {
      const z0 = s.z; s.z += 62 * dt; s.x += s.vx * dt;
      if (s.z > 58 || Math.abs(s.x) > HALF + 1) { s.dead = 1; continue; }
      for (const q of G.gates) {
        if (q.used || s.q === q.id || q.z < z0 - .3 || q.z > s.z + .3) continue; s.q = q.id; // a lövedék átmegy a kapun, de egy kaput csak egyszer növel
        const h = s.x < 0 ? q.a : q.b;
        if (h.op === '+') { h.p += s.d; h.hit = .09; const need = (5 + G.dist * .11) * G.hard, cap = h.v0 + 5 + Math.abs(h.v0) * .7; while (h.p >= need) { h.p -= need; if (h.v < cap) { h.v++; if (h.v === 0) h.v = 1; emit('tick', { x: s.x, z: q.z }); } } }
      }
      if (s.dead) continue;
      for (const c of G.crates) if (!c.dead && Math.abs(c.x - s.x) < .95 && c.z > z0 - .5 && c.z < s.z + .5) { crack(c, s.d); s.dead = 1; break; }
      if (s.dead) continue;
      for (const f of foes) if (!f.dead && f.id !== s.h && f.z > z0 - .4 && f.z < s.z + .4 && Math.abs(f.x - s.x) < FOES[f.k].w) {
        if (P('frost')) f.cold = 1.6;
        if (P('boom') && R() < P('boom') * .04) blast(f.x, f.z, 1.9, s.d * 2.5, true);
        emit('hit', { x: s.x, z: f.z - .3, k: f.k, c: s.c }); hurt(f, s.d);
        if (s.p > 0) { s.p--; s.h = f.id; } else s.dead = 1; break;
      }
      if (G.over) break;
    }
    // kapuk
    for (const q of G.gates) {
      q.z -= v * dt; if (q.a.hit > 0) q.a.hit -= dt; if (q.b.hit > 0) q.b.hit -= dt;
      if (!q.used && q.z <= .3) {
        q.used = 1; const h = G.x < 0 ? q.a : q.b, d = Math.min(MAXN, after(h, G.n)) - G.n; q.took = h === q.a ? -1 : 1; emit('gate', { good: d >= 0, x: q.took * 2.5 });
        if (d >= 0) gain(d); else lose(-d, 'Rossz kapun mentél át.');
      }
    }
    for (const c of G.crates) {
      c.z -= v * dt; c.hit -= dt;
      if (!c.dead && c.z < rad * .8 && c.z > -1 && Math.abs(c.x - G.x) < rad * .8 + .6) { c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z, bad: 1 }); if (c.k === 'bomb') emit('blast', { x: c.x, z: c.z, r: 3 }); lose(c.k === 'bomb' ? 4 + Math.round(G.n * .12) : 2 + Math.round(G.n * .1), 'Nekimentél egy ládának.'); }
    }
    // zombik
    for (const f of G.foes) {
      if (f.dead) continue; const T = FOES[f.k]; f.hit -= dt; f.cold -= dt; const slow = f.cold > 0 ? (f.k === 'boss' ? .85 : .55) : 1;
      if (f.k === 'boss') { bossStep(f, v, dt, slow, rad); if (G.over) break; continue; }
      const stand = f.k === 'spitter' && f.z < 26 && f.z > 12;
      f.z -= (v + T.v * slow * (stand ? .2 : 1)) * dt;
      if (f.k === 'spitter' && f.z < 42 && f.z > 9 && (f.atk -= dt) <= 0) { f.atk = 3.2; f.spit = .4; spot(G.x + (R() - .5) * 1.5, 1.35, 1.25, 2 + Math.round(G.n * .05), f); }
      if (f.spit > 0) f.spit -= dt;
      if (f.z < 32) f.x += clamp(G.x - f.x, -1, 1) * (f.k === 'brute' ? 1.6 : 2.3) * slow * dt;
      if (f.z < rad * .9 && f.z > -rad && Math.abs(f.x - G.x) < rad * .9 + T.w * .5) {
        if (f.k === 'bomber') emit('blast', { x: f.x, z: f.z, r: 2.4, soft: 1 });
        f.dead = 1; emit('bite', { k: f.k, x: f.x, z: f.z, s: f.s }); lose(T.bite, 'A horda áttört.'); if (G.over) break;
      } else if (f.z < -9) f.dead = 1;
    }
    for (const s of G.spots) { s.t -= dt; if (s.t <= 0 && !s.dead) { s.dead = 1; emit('splash', { x: s.x, r: s.r }); if (Math.abs(G.x - s.x) < s.r + rad * .4) lose(s.n, 'Eltalált a sav.'); } }
    if (G.warn) { G.warn.t -= dt; }
    if (G.bomb) { G.bomb.t += dt * 1.9; G.bomb.z = Math.max(2, G.bomb.z - v * dt * .5); if (G.bomb.t >= 1) { const b = G.bomb; G.bomb = null; blast(b.x, b.z, 5.5, 20 * (1 + G.up.nade * .3) * G.hard * (1 + G.dist / 200)); } }
    G.shots = G.shots.filter(s => !s.dead); G.foes = G.foes.filter(f => !f.dead); G.crates = G.crates.filter(c => !c.dead && c.z > -10); G.gates = G.gates.filter(q => q.z > -10); G.spots = G.spots.filter(s => !s.dead);
  }
  function spot(x, r, t, n, f) { G.spots.push({ x: clamp(x, -4.4, 4.4), r, t, T: t, n, fx: f.x, fz: f.z, boss: f.k === 'boss' }); emit('spit', {}); }
  function bossStep(f, v, dt, slow, rad) {
    if (f.mode === 'walk') { f.z -= (v * .6 + 3.5) * dt; if (f.z <= BOSSZ) { f.z = BOSSZ; f.mode = 'idle'; } return; }
    if (f.mode === 'charge') {
      f.z -= 34 * dt;
      if (!f.did && f.z < rad) { f.did = 1; emit('slam', { x: f.x, z: 0 }); if (Math.abs(G.x - f.x) < 1.8 + rad * .35) lose(4 + Math.round(G.n * .26), 'A Bika legázolt.'); }
      if (f.z < -14) { f.mode = 'back'; f.z = 62; f.x = 0; } return;
    }
    if (f.mode === 'back') { f.z -= 17 * dt; if (f.z <= BOSSZ) { f.z = BOSSZ; f.mode = 'idle'; } return; }
    if (!G.warn) f.x += clamp(G.x * .5 - f.x, -1, 1) * dt * slow;
    if (G.warn) {
      if (f.b === 2) f.x += clamp(G.warn.x - f.x, -1, 1) * dt * 5;
      if (G.warn.t <= 0) {
        const c = G.warn.x; G.warn = null;
        if (f.b === 2) { f.mode = 'charge'; f.did = 0; f.x = c; emit('roar', {}); }
        else { emit('slam', { x: c, z: 1 }); if (Math.abs(G.x - c) < 1.7 + rad * .35) lose(3 + Math.round(G.n * .22), 'A Hentes eltalált.'); }
      } return;
    }
    if ((G.atk -= dt * slow) > 0) return;
    G.rage++; G.atk = Math.max(.75, 2.3 - G.rage * .13);
    if (f.b === 1) { const k = Math.min(4, 2 + Math.floor(G.rage / 4)); f.spit = .5; spot(G.x, 1.4, 1.3, 2 + Math.round(G.n * .15), f); for (let i = 1; i < k; i++) spot((R() - .5) * 8.6, 1.4, 1.3 + i * .18, 2 + Math.round(G.n * .15), f); }
    else G.warn = { x: clamp(G.x, -3.4, 3.4), t: f.b === 2 ? 1.25 : 1.15, T: f.b === 2 ? 1.25 : 1.15 };
    if (G.rage % 2 === 0) for (let i = 0; i < 5 + Math.min(10, G.l); i++) foe(G.l > 2 && i % 4 === 0 ? 'runner' : 'walker', clamp(f.x + (R() - .5) * 8, -4.6, 4.6), f.z + 3 + R() * 6, 6 * G.hard);
  }
  const stars = () => !G.won ? 0 : G.lost <= G.got * .18 ? 3 : G.lost <= G.got * .42 ? 2 : 1;

  /* Egyszerű robotjátékos: a menü hátterében és a tesztben játszik */
  function pilot() {
    if (G.choose) { const o = ['squad', 'dmg', 'rate', 'pierce', 'crit', 'gate', 'boom', 'armor', 'medic', 'frost']; return pick(o.find(k => G.choose.includes(k))); }
    const q = G.gates.find(q => !q.used && q.z > 0), sp = G.spots.filter(s => s.t < 1.1); let x = null;
    if (G.warn) x = G.warn.x > 0 ? G.warn.x - 4.4 : G.warn.x + 4.4;
    else if (sp.length) { let b = -1; for (let c = -3.5; c <= 3.5; c += .5) { const m = Math.min(...sp.map(s => Math.abs(s.x - c))) - Math.abs(c - G.x) * .1; if (m > b) { b = m; x = c; } } }
    else if (q && q.z < 45) x = after(q.a, G.n) >= after(q.b, G.n) ? -2.3 : 2.3;
    else {
      let m = 1e9; for (const f of G.foes) if (f.z < m && f.z > 0) { m = f.z; x = f.x; }
      const c = G.crates.find(c => c.k !== 'bomb' && c.z < 48 && c.z > 0); if (c && m > 14) x = c.z < 10 ? (c.x > 0 ? -2.5 : 2.5) : c.x;
      const b = G.crates.find(c => c.z < 9 && c.z > 0); if (b && x !== null && Math.abs(b.x - x) < 3) x = b.x > 0 ? b.x - 4 : b.x + 4;
    }
    if (x !== null) G.tx = x; if (G.foes.filter(f => f.z < 30).length > 14 || G.boss && G.charge >= CHARGE) nade();
  }
  return { HALF, FAR, SPEED, BOSSZ, SHOWN, CHARGE, GUNS, FOES, BOSSES, UPS, HEROES, PERKS, POS, cost, radius, rng, clamp, create, load, step, nade, pick, pilot, stars, label, good, after,
    get G() { return G; }, drain() { const f = fx; fx = []; return f; } };
})();
if (typeof module !== 'undefined') module.exports = Sim;
