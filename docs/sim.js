/* Hordakapu - játéklogika. Nincs benne kép, hang vagy DOM, ezért Node alatt is tesztelhető.
   x: az út szélessége méterben (-5..5), z: távolság a csapat előtt. */
const Sim = (() => {
  const R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const HALF = 5, FAR = 95, SPEED = 8.5, GAP = 27, BOSSZ = 20, MAXN = 250, CHARGE = 30;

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
    brute: { hp: 11, v: 1.4, w: 1.05, bite: 6, coin: 6 },
    elite: { hp: 38, v: 1.1, w: 1.7, bite: 9, coin: 25 },
    cata: { hp: 15, v: 1.2, w: 1.15, bite: 8, coin: 14 },
    skull: { hp: .7, v: 8.5, w: .6, bite: 4, coin: 1 },
    boss: { hp: 1, v: 3.5, w: 2.1, bite: 0, coin: 50 } };

  /* Csak az okosabb zombik követik a csapatot, a többi a saját sávjában megy egyenesen, és ki lehet kerülni */
  const CHASE = { runner: 2, brute: 1.5, elite: 1.8, skull: 2.8 }, LUNGE = 7, GAPW = 1.7; // LUNGE méteren belül már nem fordulnak utánad, így félre lehet ugrani
  // GAPW: ennyi szabad hely marad a horda résének mindkét oldalán
  const BOSSES = ['Hentes', 'Savköpő', 'Bika', 'Nekromanta'];
  /* Idézés: minden legyőzött főellenség egy darabot ejt, PARTS darabtól idézhető. A töltést a zombik pontjai adják (PTS), pályák között megmarad. */
  const PARTS = 10, SNEED = 600, PTS = { walker: 1, runner: 1, skull: 1, bomber: 2, spitter: 2, shield: 2, brute: 5, cata: 5, elite: 10, boss: 10 };
  const SUMMONS = [
    { p: 'Bárdszilánk', d: 'Leugrik a csapat elé, és háromszor lecsap a hordára' },
    { p: 'Savmirigy', d: 'Becsapódik, és maró savtavat hagy maga után' },
    { p: 'Szarvdarab', d: 'Becsapódik, aztán végigrohan az úton, és mindent letapos' },
    { p: 'Lélekkő', d: 'Becsapódik, megdermeszti a hordát, és 10 elesettet visszahoz' }];

  /* Minden fejlesztés a bázis egyik épületében van: b az épület, g a menüpont. open: az első szint megnyitás. */
  const sec = x => String(Math.round(x * 10) / 10).replace('.', ',') + ' mp';
  const UPS = [
    { b: 'bar', g: 'Csapat', k: 'squad', n: 'Kezdő csapat', d: l => `${5 + l} fővel indulsz`, max: 30, base: 40 },
    { b: 'bar', g: 'Csapat', k: 'armor', n: 'Tüskék', d: l => l ? `Felnyársalja, aki nekimegy. ${l * BARB} sima zombit bír ki` : 'Felnyársalja a zombit, ami nekimegy, aztán széttörik', max: 10, base: 90, mul: 1.45 },
    { b: 'bar', g: 'Katonák', k: 'gren', n: 'Gránátos', d: l => `${sec(7 - Math.max(1, l) * .7)}-enként kézigránátot dob`, max: 5, base: 400, mul: 1.6, open: 1 },
    { b: 'bar', g: 'Katonák', k: 'sani', n: 'Szanitéc', d: l => `${sec(10 - Math.max(1, l))}-enként +1 fő`, max: 5, base: 700, mul: 1.6, open: 1 },
    { b: 'bar', g: 'Katonák', k: 'pajzs', n: 'Pajzsos', d: l => `${sec(8 - Math.max(1, l) * .8)}-enként javít a tüskéken, ha nincs, újat épít`, max: 5, base: 1000, mul: 1.6, open: 1 },
    { b: 'bar', g: 'Katonák', k: 'lang', n: 'Lángszórós', d: l => `${Math.round(10 + Math.max(1, l))} méteren belül mindent felgyújt`, max: 5, base: 1400, mul: 1.6, open: 1 },
    { b: 'bar', g: 'Katonák', k: 'dron', n: 'Drónos', d: l => `A drónja magától lövi a legközelebbi zombit. Erő: ${Math.max(1, l)}`, max: 5, base: 1900, mul: 1.6, open: 1 },
    { b: 'smith', g: 'Erő', k: 'dmg', n: 'Sebzés', d: l => `+${l * 10}% sebzés minden fegyverrel`, max: 40, base: 40 },
    { b: 'smith', g: 'Erő', k: 'rate', n: 'Tűzgyorsaság', d: l => `+${l * 5}% tempó`, max: 20, base: 55 },
    { b: 'smith', g: 'Fegyverek', k: 'gun', n: 'Kezdő fegyver', d: l => `Ezzel indulsz: ${GUNS[l].n}`, max: 2, base: 900, mul: 4 },
    ...GUNS.map((w, i) => ({ b: 'smith', g: 'Fegyverek', k: 'g' + i, n: w.n, d: l => `+${l * 8}% sebzés ezzel a fegyverrel`, max: 10, base: 50 + i * 25, mul: 1.4 })),
    { b: 'hosp', g: '', k: 'slowT', n: 'Adrenalin: idő', d: l => `A lassítás ${sec(2 + l * .5)}-ig tart pályánként`, max: 6, base: 120, mul: 1.5 },
    { b: 'hosp', g: '', k: 'slowP', n: 'Adrenalin: erő', d: l => l > 4 ? 'A csapat teljesen megáll' : `A csapat ${50 + l * 10}%-kal lassul`, max: 5, base: 150, mul: 1.6 },
    { b: 'hosp', g: '', k: 'hosp', n: 'Elsősegély', d: l => `-${l * 3}% veszteség`, max: 10, base: 180, mul: 1.5 },
    { b: 'hosp', g: '', k: 'rev', n: 'Újraélesztés', d: l => l ? `Pályánként egyszer ${5 + l * 5} fő feláll, ha mindenki elesett` : 'Ha mindenki elesik, egyszer felállnak', max: 5, base: 500, mul: 1.7 },
    { b: 'tower', g: 'Gránát', k: 'nade', n: 'Robbanóerő', d: l => `+${l * 30}% erő minden gránátnak`, max: 20, base: 35 },
    { b: 'tower', g: 'Gránát', k: 'tower', n: 'Utánpótlás', d: l => `A gránát ${l * 6}%-kal gyorsabban tölt`, max: 10, base: 140, mul: 1.5 },
    { b: 'tower', g: 'Gránát', k: 'loot', n: 'Felderítés', d: l => `+${l * 8}% érme`, max: 15, base: 60 },
    { b: 'tower', g: 'Fajták', k: 'mega', n: 'Nagy bomba', d: l => `${20 + Math.max(1, l) * 8}%-kal nagyobb körben robban`, max: 5, base: 400, mul: 1.6, open: 1 },
    { b: 'tower', g: 'Fajták', k: 'clus', n: 'Repeszbomba', d: l => `${4 + Math.max(1, l)} kisebb bombára esik szét`, max: 5, base: 800, mul: 1.6, open: 1 },
    { b: 'tower', g: 'Fajták', k: 'ice', n: 'Fagygránát', d: l => `${sec(2 + Math.max(1, l) * .4)}-re megfagyasztja a zombikat`, max: 5, base: 1100, mul: 1.6, open: 1 },
    { b: 'tower', g: 'Fajták', k: 'nap', n: 'Napalm', d: l => `${sec(3 + Math.max(1, l) * .5)}-ig égő tűzfal marad utána`, max: 5, base: 1500, mul: 1.6, open: 1 }];
  const UNITS = UPS.filter(u => u.g === 'Katonák').map(u => u.k), NADES = UPS.filter(u => u.g === 'Fajták').map(u => u.k);
  const BASE = [{ k: 'bar', n: 'Laktanya', g: ['Csapat', 'Katonák', 'Hősök', 'Idézés'] }, { k: 'smith', n: 'Fegyverkovács', g: ['Erő', 'Fegyverek'] }, { k: 'hosp', n: 'Kórház', g: [''] }, { k: 'tower', n: 'Őrtorony', g: ['Gránát', 'Fajták'] }];
  /* Az épület 1-10 szintje abból jön, mennyi fejlesztés készült el benne */
  const blevel = (k, up) => { const a = UPS.filter(u => u.b === k); return 1 + Math.floor(9 * Math.sqrt(a.reduce((s, u) => s + (up[u.k] || 0) / u.max, 0) / a.length)); };
  /* A menetben lévő különleges katonák: a hős után sorban, minden 10 fő eggyel többet enged */
  const squadOf = (n, up) => UNITS.filter(k => up[k] > 0).slice(0, Math.max(0, men(n) - 1));
  const cost = (u, l) => Math.round(u.base * (u.mul || 1.27) ** l / 5) * 5;

  /* Hősök: l a hős szintje (1-5). Az at pályától ingyen jár, előbb érméért nyitható. */
  const HEROES = [
    { k: 'kapitany', n: 'Kapitány', at: 1, c: 0, d: l => `${2 + l} fővel többel indul. ${17 - l} mp-enként rohamot vezényel: 4 mp-ig +50% tempó`, cd: l => 17 - l },
    { k: 'tuzmester', n: 'Tűzmester', at: 4, c: 400, d: l => `A gránát ${30 + l * 10}%-kal gyorsabban tölt, és ${l * 15}%-kal nagyobbat robban` },
    { k: 'doki', n: 'Doki', at: 7, c: 800, d: l => `Az elesettek ${15 + l * 5}%-át visszahozza, és minden 20. zombi után +1 fő`, cd: () => 3 },
    { k: 'vadasz', n: 'Vadász', at: 11, c: 1400, d: l => `${10 + l * 2}% esély háromszoros sebzésre. ${7.5 - l * .5} mp-enként mesterlövés a legerősebb zombira`.replace('.', ','), cd: l => 7.5 - l * .5 },
    { k: 'raketas', n: 'Rakétás', at: 15, c: 2400, d: l => `${6.5 - l * .5} mp-enként három rakétát lő a hordára`.replace('.', ','), cd: l => 6.5 - l * .5 },
    { k: 'szikra', n: 'Szikra', at: 20, c: 4000, d: l => `4 mp-enként láncvillám csap ${4 + l * 2} zombiba`, cd: () => 4 }];
  const heroCost = l => Math.round(250 * 1.9 ** (l - 1) / 10) * 10, HMAX = 5;

  /* Napi kihívás: minden nap más pálya és más szabály */
  const MODS = [
    { k: 'rush', n: 'Futóverseny', d: 'Minden zombi fut, de kevesebbet bír' },
    { k: 'giants', n: 'Óriások napja', d: 'Minden második hordával jön egy Óriás' },
    { k: 'boom', n: 'Robbanékony', d: 'Minden harmadik zombi robban' },
    { k: 'glass', n: 'Üvegágyú', d: 'Kétszeres sebzés, de kétszeres veszteség' },
    { k: 'iron', n: 'Vasfegyelem', d: 'Nincs fegyver az úton, de +80% sebzéssel indulsz' },
    { k: 'stakes', n: 'Nagy tét', d: 'Minden kapu duplán számít, a mínuszos is' }];
  const daily = (day, lvl) => { const r = rng(day * 7919 + 77); r(); return { day, l: clamp(lvl - 1, 2, 25), mod: MODS[Math.floor(r() * 997 + day) % MODS.length], boss: Math.floor(r() * 4), biome: Math.floor(r() * 4) }; };

  const PERKS = {
    dmg: { n: 'Kemény lövedék', d: '+25% sebzés' },
    rate: { n: 'Gyors kéz', d: '+20% tűzgyorsaság' },
    pierce: { n: 'Átütés', d: 'A lövedék eggyel több zombin megy át' },
    crit: { n: 'Gyenge pont', d: '+12% esély háromszoros sebzésre' },
    boom: { n: 'Robbanó hegy', d: '+4% esély, hogy a találat robban' },
    frost: { n: 'Dermesztés', d: 'A találat lelassítja a zombikat' },
    medic: { n: 'Toborzó', d: 'Minden 25. legyőzött zombi után +1 fő' },
    armor: { n: 'Tüskék', d: 'Erős tüskesor a csapat elé' },
    gate: { n: 'Szerencsés kapu', d: 'A pluszos kapuk 30%-kal többet adnak' },
    squad: { n: 'Erősítés', d: 'Azonnal +10 fő' } };

  function rng(s) { return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const RESEED = { 5: 3, 6: 4, 7: 5, 9: 4, 10: 5, 11: 4, 12: 7, 13: 6, 14: 7, 15: 6, 16: 7, 17: 8, 18: 3, 19: 7, 20: 1, 21: 9, 22: 8, 23: 6, 24: 3, 26: 4, 27: 3, 28: 8, 29: 8, 30: 4, 32: 3 }; // a test/palyak.js választotta
  const hardOf = l => 1.15 + 1.05 * (l - 1) + .075 * (l - 1) ** 2;
  const slotsOf = l => Math.min(17, 11 + Math.floor(l / 2));

  /* Katapult: a CATA. pályától jön. A köve követi a csapatot, pajzzsal hárítható (GUARD mp-ig tartható).
     Ha a pajzs a becsapódás előtti PARRY mp-en belül emelkedik fel, a kő visszarepül. */
  const CATA = 10, GUARD = 1, PARRY = .22, TAP = .32, REST = .9;
  /* Halálkor az aktuális menet érméi kupacban ott maradnak (pile). Felvéve robban, és INV mp-ig sebezhetetlen a csapat.
     Távirányító (ritka zsákmány, REMOTE esély): RESCUE mp múlva helikopter viszi ki a csapatot, addig nem halhat meg, de pénzt sem kap. */
  /* Zsákbamacska: a végtelen módban BAGM méterenként egy, főellenség után ezüst, minden harmadik után arany. Messzebb jobbak: 0 vászon, 1 ezüst, 2 arany.
     Az esélyek sorban: fejlesztés, távirányító, a maradék érme. cap: legfeljebb ennyit érő fejlesztés lehet benne. */
  const BAGM = 400, BAGS = [
    { n: 'Vászonzsák', up: .3, heli: 0, cap: 350, c: l => 60 + l * 12 },
    { n: 'Ezüstzsák', up: .5, heli: .04, cap: 1000, c: l => 140 + l * 25 },
    { n: 'Aranyzsák', up: .65, heli: .1, cap: 2500, c: l => 300 + l * 50 }];
  function unbag(t, up, lvl, r = R) {
    const B = BAGS[t], k = r(), a = UPS.filter(u => (up[u.k] || 0) < u.max && cost(u, up[u.k] || 0) <= B.cap);
    if (k < B.up && a.length) { a.sort((x, y) => cost(x, up[x.k] || 0) - cost(y, up[y.k] || 0)); return { up: a[Math.floor(a.length * (1 - r() ** (1 + t)))] ?? a[a.length - 1] }; } // a jobb zsákban gyakoribb a drága
    return k >= B.up && k < B.up + B.heli ? { heli: 1 } : { c: Math.round(B.c(lvl) * (.7 + r() * .6) / 5) * 5 };
  }
  const BARB = 4; // a tüskék életereje szintenként
  const INV = 1.2, REMOTE = .15, RESCUE = 5;
  /* Egy szakasz (27 m) tartalma. Ugyanaz a pálya mindig ugyanazt adja, hogy tanulható legyen. */
  function slot(l, i, endless, day) {
    const r = rng(day ? day * 7919 + i * 104729 + 31 : (l + (RESEED[l] || 0) * 1000) * 7919 + i * 104729 + (endless ? 555 : 13)), ev = [], at = 12 + i * GAP, j = endless ? i % 15 : i;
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
      ev.push({ at, t: 'horde', i: j, le, n: Math.min(62, Math.round((8 + j * 2.7 + le * 1.1) * (sp === 'shield' ? .62 : sp === 'spitter' ? .8 : sp === 'runner' ? .92 : 1))), x: (r() - .5) * 5, form: ['blob', 'wall', 'column', 'blob'][Math.floor(r() * 4)],
        sp, br: le >= 2 && j > 4 ? Math.floor(r() * (1.5 + le * .13)) : j === 10 ? 1 : 0 });
      if (i % 3 === 2) trap(ev, r, at + 10, le, j, i === 2 || i === 8 ? 'wall' : null);
      if (j === 7 && le >= 3) ev.push({ at: at + 4, t: 'elite', i: j, le });
      if (i % 3 === 1) {
        const side = r() < .5 ? -1 : 1;
        if (j % 6 === 1) { const pr = at; ev.push({ at: at + 12, t: 'crate', k: 'gun', x: side * 2.7, i: j, le, up: 1, pr }, { at: at + 12, t: 'crate', k: 'gun', x: -side * 2.7, i: j, le, up: 2, pr }); } // kettő közül csak az egyik fegyver szerezhető meg
        else ev.push({ at: at + 12, t: 'crate', k: 'squad', x: side * 3.2, i: j, le });
        if (r() < .65) ev.push({ at: at + 6, t: 'crate', k: 'bomb', x: -side * (1 + r() * 2.5), i: j, le });
      }
    }
    if (le >= CATA && (i % 6 === 4 || le > 20 && i % 6 === 1 && i > 1)) ev.push({ at: at + 8, t: 'cata', le, i: j, x: i % 4 ? 2.6 : -2.6 });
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
  // A csapat létszáma szám, az úton minden megkezdett 10 főt egy katona jelöl, legfeljebb tízen
  const POS = [[0, 1], [-.78, .45], [.78, .45], [0, -.05], [-1.3, -.3], [1.3, -.3], [-.55, -.85], [.55, -.85], [-1.35, -1.25], [1.35, -1.25]];
  const men = n => n <= 0 ? 0 : Math.min(POS.length, Math.ceil(n / 10));
  const radius = n => .55 + Math.sqrt(Math.max(0, men(n) - 1)) * .3;
  const emit = (t, o) => fx.push({ t, ...o });

  function create(l, up, hero, opt = {}) {
    up = { ...Object.fromEntries(UPS.map(u => [u.k, 0])), ...up }; const hl = opt.hl || 1, day = opt.daily || null, n = 5 + up.squad + (hero === 'kapitany' ? 2 + hl : 0), c = slotsOf(l);
    G = { l, up, hero, hl, day, mod: day ? day.mod.k : '', cd: 4, rush: 0, hurtN: 0, rockets: [], gp: 0, slow: 2 + up.slowT * .5, slowM: 2 + up.slowT * .5, sl: false, nt: up[opt.nt] ? opt.nt : 'frag', fires: [], ut: {}, rev: 0, endless: !!opt.endless, demo: !!opt.demo, slots: c, next: 0, ev: [], len: 12 + c * GAP + 22, dist: 0, t: 0, x: 0, tx: 0,
      n, peak: n, got: n, lost: 0, gun: up.gun || 0, fire: 0, foes: [], gates: [], crates: [], obs: [], sq: 1, queue: [], waves: [], blades: [], beam: null, last: '', shots: [], spots: [], bomb: null, charge: CHARGE, kills: 0, coins: 0,
      boss: false, bossKills: 0, won: false, over: 0, warn: null, atk: 2.5, rage: 0, perks: {}, choose: null, inv: 0, safe: 0, pile: opt.pile ? { ...opt.pile, z: 1e3 } : null, bagN: 0, ex: 0, out: false, remote: 0, gu: -1, gcd: 0, hold: false, sum: opt.sum ?? -1, sp: opt.sp || 0, al: null, drops: [], armor: up.armor * BARB, armorM: up.armor * BARB, hard: hardOf(l), why: '' };
    fx = []; return G;
  }
  const load = g => { G = g; G.obs ??= []; G.sq ??= 1; G.queue ??= []; G.waves ??= []; G.blades ??= []; G.beam ??= null; G.hl ??= 1; G.cd ??= 4; G.rush ??= 0; G.hurtN ??= 0; G.rockets ??= []; G.gp ??= 0; G.mod ??= ''; for (const u of UPS) G.up[u.k] ??= 0; G.slowM ??= 2; G.slow ??= 2; G.nt ??= 'frag'; G.fires ??= []; G.ut ??= {}; G.armorM ??= Math.max(G.armor, (G.up.armor || 0) * BARB); G.inv ??= 0; G.safe ??= 0; G.pile ??= null; G.ex ??= 0; G.bagN ??= Math.floor(G.dist / BAGM); G.remote ??= 0; G.gu ??= -1; G.gcd ??= 0; G.hold = false; G.sum ??= -1; G.sp ??= 0; G.al ??= null; G.drops ??= []; fx = []; id = 1 + Math.max(0, ...G.foes.map(f => f.id)); return G; };
  const P = k => G.perks[k] || 0;

  function foe(k, x, z, hp, o) { G.foes.push({ id: id++, k, x, z, hp, max: hp, s: R() * 9, hit: 0, cold: 0, ice: 0, burn: 0, ...o }); }
  const hp0 = e => (2.1 + e.i * .6 + e.i * e.i * .05) * hardOf(e.le);
  function spawn(e) {
    const hard = e.le ? hardOf(e.le) : G.hard;
    if (e.t === 'gate') { const dbl = G.mod === 'stakes' ? 2 : 1, b = q0 => { const q = q0.op === '+' ? { ...q0, v: q0.v * dbl } : q0; return ({ ...q, v0: q.v, p: 0, hit: 0 }); }; G.gates.push({ id: id++, z: FAR, a: b(e.a), b: b(e.b), mv: e.mv, hid: e.hid, ph: e.ph, c: 0 }); return; }
    if (e.t === 'trap') { G.obs.push({ id: id++, ...e, z: FAR, x: 0, tick: 0 }); return; }
    if (e.t === 'bribe') { const h = hp0(e) ; foe('brute', e.side * 2.6, FAR + 4, h * FOES.brute.hp); for (let i = 0; i < 6; i++) foe('walker', e.side * (1.2 + R() * 3), FAR + R() * 5, h); G.crates.push({ id: id++, k: 'squad', x: e.side * 2.6, z: FAR, hp: Math.round((20 + e.i * 11) * hard), max: Math.round((20 + e.i * 11) * hard), v: 9 + e.i, hit: 0 }); return; }
    if (e.t === 'elite') { foe('elite', 0, FAR + 6, hp0(e) * FOES.elite.hp); emit('elite', {}); return; }
    if (e.t === 'cata') { const h = hp0(e) * FOES.cata.hp; foe('cata', e.x, FAR + 4, h, { atk: 1, stay: 9 }); emit('cata', {}); return; }
    if (e.t === 'perk') { const a = Object.keys(PERKS).filter(k => !(k === 'frost' && P('frost')) && !(k === 'pierce' && P('pierce') > 2)); G.choose = []; while (G.choose.length < 3) G.choose.push(a.splice(Math.floor(R() * a.length), 1)[0]); return; }
    if (e.t === 'crate') { if (e.k === 'gun' && G.mod === 'iron') { if (e.up === 2) return; e = { ...e, k: 'squad' }; } const hp = Math.round((e.k === 'bomb' ? 6 : 20 + e.i * 11) * hard * (e.k === 'gun' ? e.up === 2 ? 2.1 : .9 : 1)); G.crates.push({ id: id++, up: e.up, pr: e.pr, k: e.k, x: e.x, z: FAR, hp, max: hp, v: 3 + Math.round(e.i * .5), hit: 0 }); return; }
    const hp = hp0(e), gap = (e.x > 0 ? -1 : 1) * (1.6 + Math.abs(e.x) * .6);
    for (let i = 0; i < e.n; i++) {
      let x, z;
      if (e.form === 'wall') { const c = 9; x = -4.4 + (i % c) * 1.1 + (R() - .5) * .5; z = Math.floor(i / c) * 1.5 + R() * .5; }
      else if (e.form === 'column') { x = e.x + (i % 3 - 1) * 1 + (R() - .5) * .4; z = Math.floor(i / 3) * 1.25 + R() * .5; }
      else { x = e.x + (R() + R() - 1) * 4; z = R() * 13; }
      let k = 'walker';
      if (e.sp === 'runner' && i % 3 === 1) k = 'runner'; else if (e.sp === 'bomber' && i % 7 === 3) k = 'bomber'; else if (e.sp === 'shield' && i % 4 === 1) k = 'shield'; else if (e.sp === 'spitter' && i % 9 === 4) k = 'spitter';
      if (G.mod === 'rush' && k === 'walker') k = 'runner'; if (G.mod === 'boom' && i % 3 === 1) k = 'bomber';
      if (G.mod === 'rush' && i % 4 === 3) continue;
      if (!CHASE[k] && Math.abs(x - gap) < GAPW) x = gap > 0 ? gap - GAPW - R() * 2.5 : gap + GAPW + R() * 2.5; // a rés üres marad
      foe(k, clamp(x, -4.6, 4.6), FAR + z, hp * FOES[k].hp * (G.mod === 'rush' ? .7 : 1), { atk: 1 + R() * 1.5 });
    }
    if (G.mod === 'giants' && e.i % 3 === 2) foe('elite', e.x * .5, FAR + 9, hp * FOES.elite.hp * .3);
    for (let i = 0; i < e.br; i++) foe('brute', (R() - .5) * 7, FAR + 8 + R() * 6, hp * FOES.brute.hp);
  }
  function spawnBoss() {
    G.boss = true; G.rage = 0; G.atk = .8; G.last = ''; G.warn = null; G.spots = [];
    const le = G.endless ? 1 + G.next * .3 : G.l, b = G.day ? G.day.boss : (G.endless ? G.bossKills : G.l - 1) % 4;
    const last = le < 4 ? 0 : Math.min(36, 9 + le); // legalább ennyi másodpercnyi tűzerőt kibír, hogy az erős csapat se lője szét azonnal
    G.hard = hardOf(le); foe('boss', 0, FAR, Math.max(dps() * last, (1600 + le * 130) * G.hard * (1 - Math.min(.35, le * .05)) * [1, 1, .74, .85][b] * (.7 + G.n / 70)), // nagyobb csapat ellen szívósabb
      { b, mode: 'walk', wave: 0 }); emit('boss', { b });
  }

  function lose(n, why) {
    if (n <= 0 || G.over || G.inv > 0 || G.ex > 0) return; n = Math.max(1, Math.round(n * (1 - G.up.hosp * .03) * (G.mod === 'glass' ? 2 : 1)));
    n = Math.min(n, G.n); G.n -= n; G.lost += n; G.hurtN += n; emit('lose', { n, x: G.x });
    if (G.n <= 0 && G.up.rev && !G.rev) { G.rev = 1; G.n = 5 + G.up.rev * 5; emit('revive', { x: G.x }); for (const f of G.foes) if (f.z < 14 && f.k !== 'boss' && f.k !== 'elite') kill(f); return; }
    if (G.n <= 0) { G.over = .001; G.won = false; G.why = why; emit('dead', {}); }
  }
  /* Tüskék (G.armor = életereje, a játékos csak a kopást látja): aki nekimegy, felnyársalja, és annyit kopik, amennyit az harapna.
     Visszaadja, mennyi harapás jut át. Csak az ellen véd, ami nekimegy: lövedék, csapda és rossz kapu ellen nem. */
  function stab(f, n) {
    if (!(G.armor > 0)) return n; const free = G.inv > 0 || G.ex > 0, a = Math.min(G.armor, n); if (!free) G.armor -= a; emit('stab', { x: f.x, z: f.z, k: f.k });
    if (f.k === 'boss') hurt(f, f.max * .03 * a / n); else if (f.k === 'elite') hurt(f, f.max * .4 * a / n); else if (a >= n) kill(f);
    if (G.armor <= 0) { G.armor = 0; emit('snap', { x: G.x }); } return n - a;
  }
  function gain(n) { const a = Math.min(MAXN - G.n, Math.round(n)); G.n += a; G.got += a; G.peak = Math.max(G.peak, G.n); emit('gain', { n: a, x: G.x }); }
  function kill(f) {
    if (f.dead) return; f.dead = 1; G.kills++;
    if (G.sum >= 0 && G.sp < SNEED) { G.sp = Math.min(SNEED, G.sp + PTS[f.k]); if (G.sp >= SNEED) emit('ready', {}); }
    G.charge = Math.min(CHARGE, G.charge + (G.hero === 'tuzmester' ? 1.3 + G.hl * .1 : 1) * (1 + G.up.tower * .06));
    if (!G.ex) G.coins += FOES[f.k].coin * (1 + G.up.loot * .08);
    if (G.hero === 'doki' && G.kills % 20 === 0) gain(1);
    if (P('medic') && G.kills % Math.round(25 / P('medic')) === 0) gain(1);
    if (f.k === 'elite') gain(8);
    emit('kill', { k: f.k, b: f.b, x: f.x, z: f.z, s: f.s });
    if (f.k === 'bomber') blast(f.x, f.z, 2.6, 5 * G.hard * (1 + G.dist / 250), true);
    if (f.k === 'boss') {
      G.warn = G.beam = null; G.spots = []; G.queue = []; G.waves = []; G.blades = []; G.bossKills++; G.obs = []; G.crates = G.crates.filter(c => c.k !== 'totem');
      for (const o of G.foes) if (!o.dead) { o.dead = 1; emit('kill', { k: o.k, x: o.x, z: o.z, s: o.s }); }
      if (G.endless) { G.boss = false; gain(10); G.slow = G.slowM; } else { G.over = .001; G.won = true; }
      G.drops.push(f.b); if (R() < REMOTE) { G.remote++; emit('remote', { x: f.x, z: f.z }); } if (G.endless) { G.safe = G.coins; emit('bag', { b: G.bossKills % 3 ? 1 : 2, boss: 1, x: f.x, z: f.z }); } // a végtelen módban minden főellenség után biztonságba kerül a pénz
      emit('bossdead', { x: f.x, z: f.z, b: f.b });
    }
  }
  function hurt(f, d) { if (f.dead) return; if (f.sh) { f.hit = .03; return; } f.hp -= d; f.hit = .09; if (f.hp <= 0) kill(f); }
  function blast(x, z, r, d, soft) {
    emit('blast', { x, z, r, soft });
    for (const f of G.foes) if (!f.dead && Math.hypot(f.x - x, f.z - z) < r + FOES[f.k].w) hurt(f, d);
    for (const c of G.crates) if (!c.dead && Math.hypot(c.x - x, c.z - z) < r) crack(c, d);
  }
  const offer = c => { const t = G.gun + G.gp + (c.up || 1), m = GUNS.length - 1; return { g: Math.min(m, t), p: Math.max(0, t - m) }; }; // a plazmavető után pluszok jönnek
  const pw = () => GUNS[G.gun].dmg * (1 + G.up.dmg * .1) * (1 + G.up['g' + G.gun] * .08) * (1 + P('dmg') * .25) * (1 + G.gp * .15) * (G.mod === 'glass' ? 2 : G.mod === 'iron' ? 1.8 : 1) * Math.pow(G.n, .9) * 1.18;
  const tempo = () => GUNS[G.gun].rate * (1 + G.up.rate * .05) * (1 + P('rate') * .2) * (G.rush > 0 ? 1.5 : 1);
  const dps = () => pw() * tempo() * GUNS[G.gun].pel; // a csapat másodpercenkénti sebzése
  /* Különleges katonák: mindegyik magától teszi a dolgát */
  function units(dt) {
    G.flame = false; const a = squadOf(G.n, G.up); if (!a.length) return; const D = dps(), near = G.foes.filter(f => !f.dead && f.z > 1 && f.z < 44);
    for (const k of a) {
      const l = G.up[k], p = POS[a.indexOf(k) + 1]; let t = (G.ut[k] ?? 2) - dt;
      if (k === 'lang') { const z = 10 + l, c = near.filter(f => f.z < z && !f.sh && Math.abs(f.x - G.x) < 2.8 + (f.k === 'boss' ? 1 : 0)); G.flame = c.length > 0; if (t <= 0 && c.length) { t = .15; for (const f of c) { f.burn = .4; hurt(f, D * .15 * (.16 + l * .05)); } } }
      if (k === 'gren' && t <= 0 && near.length) { t = 7 - l * .7; const f = near[Math.floor(R() * near.length)]; G.rockets.push({ g: 1, x0: G.x + p[0], x: f.x, z: Math.max(3, f.z - 3), t: 0, T: .7, d: D * (.5 + l * .1) }); emit('throw', {}); }
      if (k === 'sani' && t <= 0) { t = 10 - l; gain(1); }
      if (k === 'pajzs' && t <= 0) { t = 8 - l * .8; if (G.armor < 8 + l * 4) { G.armor += 2; G.armorM = Math.max(G.armorM, G.armor, 8 + l * 4); emit('guard', { x: G.x + p[0], z: p[1] }); } }
      if (k === 'dron' && t <= 0 && near.length) { const f = near.reduce((a, b) => b.z < a.z ? b : a); t = .35; if (!f.sh) { emit('zap', { x0: G.x + p[0], z0: p[1], x: f.x, z: f.z }); hurt(f, D * .35 * (.14 + l * .05)); } }
      G.ut[k] = Math.max(t, -1); if (G.over) return;
    }
  }
  /* Gránátfajták */
  function burst(b) {
    const T = G.nt, l = G.up[T] || 0, D = 20 * (1 + G.up.nade * .3) * (G.hero === 'tuzmester' ? 1 + G.hl * .15 : 1) * G.hard * (1 + G.dist / 200);
    blast(b.x, b.z, T === 'mega' ? 5.5 * (1.2 + l * .08) : T === 'ice' ? 7 : 5.5, D * (T === 'mega' ? 1.15 + l * .1 : T === 'frag' ? 1 : .6));
    if (T === 'clus') for (let i = 0; i < 4 + l; i++) { const a = i / (4 + l) * 6.28 + R(); G.rockets.push({ g: 1, x0: b.x, z0: b.z, x: clamp(b.x + Math.cos(a) * 3.6, -4.6, 4.6), z: Math.max(2, b.z + Math.sin(a) * 5), t: -R() * .3, T: .45, d: D * .4 }); }
    if (T === 'ice') { emit('freeze', { x: b.x, z: b.z }); for (const f of G.foes) if (!f.dead && Math.abs(f.z - b.z) < 13) f.ice = f.cold = (2 + l * .4) * (f.k === 'boss' ? .5 : 1); }
    if (T === 'nap') G.fires.push({ x: b.x, z: b.z, r: 4.2, t: 3 + l * .5, tick: 0, d: D * (.07 + l * .015) });
  }
  /* Idézett főellenség: fentről érkezik (t < FALL), becsapódik, elvégzi a saját támadását, aztán elugrik */
  const FALL = .75, STAY = [2.6, 1.9, 3, 1.9];
  function summon() {
    if (!G || G.sum < 0 || G.sp < SNEED || G.al || G.over || G.choose || !G.foes.some(f => f.z > 0 && f.z < 48)) return false;
    G.sp = 0; G.al = { b: G.sum, t: 0, x: clamp(G.x, -2, 2), z: 9, y: 34, n: 0 }; emit('summon', { b: G.sum }); return true;
  }
  function smash(a, k) {
    const le = G.endless ? 1 + G.next * .3 : G.l, D = hardOf(le) * (60 + Math.min(G.dist, 500) * .5) * k; emit('land', { x: a.x, z: a.z, b: a.b, n: a.n });
    for (const f of G.foes) if (!f.dead && f.z > -2 && f.z < 30) hurt(f, f.k === 'boss' ? f.max * .12 * k : D);
    for (const c of G.crates) if (!c.dead && c.k !== 'gun' && c.z > 0 && c.z < 26) crack(c, D); // a fegyverek közül a játékos választ
  }
  function ally(dt) {
    const a = G.al; if (!a) return; const t0 = a.t; a.t += dt; const at = s => t0 < s && a.t >= s;
    a.y = a.t < FALL ? 34 * (1 - (a.t / FALL) ** 2) : a.b !== 2 && a.t > STAY[a.b] - .5 ? (a.t - STAY[a.b] + .5) ** 2 * 130 : 0;
    if (at(FALL)) {
      smash(a, 1); if (G.over) return;
      if (a.b === 1) for (const z of [11, 21]) G.fires.push({ acid: 1, x: 0, z, r: 6, t: 5, tick: .2, d: hardOf(G.endless ? 1 + G.next * .3 : G.l) * (6 + Math.min(G.dist, 500) * .05) });
      if (a.b === 3) { gain(10); emit('freeze', { x: a.x, z: 16 }); for (const f of G.foes) if (!f.dead && f.z < 40) f.ice = f.cold = f.k === 'boss' ? 1.5 : 3.5; }
    }
    if (a.b === 0) for (const s of [1.3, 1.85]) if (at(s)) { a.n++; smash(a, .6); if (G.over) return; }
    if (a.b === 2 && a.t > 1.35) { a.z += 32 * dt; for (const f of G.foes) if (!f.dead && !f.ram && Math.abs(f.z - a.z) < 2.5) { f.ram = 1; hurt(f, f.k === 'boss' ? f.max * .1 : hardOf(G.endless ? 1 + G.next * .3 : G.l) * (90 + Math.min(G.dist, 500) * .6)); if (G.over) return; } }
    if (a.t >= STAY[a.b]) { G.al = null; for (const f of G.foes) delete f.ram; }
  }
  const rescue = () => { if (!G || G.over || G.choose || G.ex) return false; G.ex = RESCUE; emit('rescue', { x: G.x }); return true; };
  function loot(dt) {
    G.inv = Math.max(0, G.inv - dt);
    if (G.ex > 0 && (G.ex -= dt) <= 0) { G.ex = .001; G.over = .001; G.out = true; emit('lift', { x: G.x }); return; }
    if (G.endless && !G.ex && G.dist >= (G.bagN + 1) * BAGM) { G.bagN++; emit('bag', { b: G.dist > 1500 ? 1 : 0, x: G.x, z: 9 }); }
    const p = G.pile; if (!p) return; p.z = p.d - G.dist; if (p.z > FAR) return;
    for (const o of G.obs) if (o.k === 'wall' && p.x * o.side > -.8 && p.z > o.z - 1 && p.z < o.z + o.len + 1) p.x = -o.side * 2.5; else if (o.k === 'split' && Math.abs(p.x) < 1.2 && p.z > o.z - 1 && p.z < o.z + o.len + 1) p.x = p.x < 0 ? -2.5 : 2.5; // ne legyen fal alatt
    if (p.z < .8 && Math.abs(G.x - p.x) < 1.3 + radius(G.n) * .8) {
      G.pile = null; G.coins += p.c; G.inv = INV; emit('soul', { x: p.x, z: Math.max(0, p.z), n: p.c }); const D = hardOf(G.endless ? 1 + G.next * .3 : G.l) * (70 + Math.min(G.dist, 500) * .6);
      for (const f of G.foes) if (!f.dead && f.z < 24) hurt(f, f.k === 'boss' ? f.max * .1 : D); for (const c of G.crates) if (!c.dead && c.k !== 'gun' && c.z > 0 && c.z < 18) crack(c, D);
    } else if (p.z < -3) { G.pile = null; emit('soullost', { n: p.c, x: p.x }); }
  }
  function guard(on) {
    if (!on) { if (G) G.hold = false; return; }
    if (!G || G.over || G.choose || G.hold || G.gu >= 0 || G.gcd > 0) return; G.hold = true; G.gu = 0; emit('guardup', { x: G.x });
  }
  /* A katapult köve odaért: kivédve, visszaverve, vagy betalált */
  function rockHit(s, rad) {
    if (Math.abs(G.x - s.x) >= s.r + rad * .85) { emit('blast', { x: s.x, z: 0, r: 1.8, soft: 1 }); return; }
    if (G.gu < 0) { emit('blast', { x: s.x, z: 0, r: 2.2, soft: 1 }); lose(s.n, 'Eltalált a katapult.'); return; }
    if (G.gu > PARRY) { emit('block', { x: G.x }); return; }
    const f = G.foes.find(f => f.id === s.by && !f.dead) || G.foes.filter(f => !f.dead && f.z > 4).sort((a, b) => b.max - a.max)[0]; G.gcd = 0; G.gu = Math.max(G.gu, GUARD - .15); emit('parry', { x: G.x });
    G.rockets.push({ back: 1, id: f?.id, x0: G.x, x: f ? f.x : G.x, z: f ? f.z : 40, t: 0, T: .55, d: hardOf(G.endless ? 1 + G.next * .3 : G.l) * 60 });
  }
  const slowOn = on => { if (G && !G.over && !G.choose) { const w = G.sl; G.sl = !!on && G.slow > 0; if (G.sl && !w) emit('slow', {}); } return !!G?.sl; }; // a lassítás darabokban is elhasználható
  /* A hős képessége magától indul, amikor letelt az ideje és van célpont */
  function ability(dt) {
    G.rush -= dt; units(dt); if (G.over) return; const H = HEROES.find(h => h.k === G.hero);
    for (const q of G.rockets) { q.t += dt / q.T; if (q.back) { const f = G.foes.find(f => f.id === q.id); if (f) { q.x = f.x; q.z = f.z; } if (q.t >= 1 && f) hurt(f, f.k === 'boss' ? f.max * .05 : f.max * 1.01); } if (q.t >= 1) { q.dead = 1; blast(q.x, q.z, 2.7, q.d, true); } } G.rockets = G.rockets.filter(q => !q.dead);
    if (!H?.cd || (G.cd -= dt) > 0) return; const k = G.hero, D = dps(), near = G.foes.filter(f => !f.dead && !f.sh && f.z > 2 && f.z < 48);
    if (k === 'doki') { const n = Math.floor(G.hurtN * (.15 + G.hl * .05)); if (n > 0) { G.hurtN = 0; gain(n); emit('heal', { x: G.x }); } G.cd = H.cd(G.hl); return; }
    if (!near.length) return; G.cd = H.cd(G.hl);
    if (k === 'kapitany') { G.rush = 4; emit('rush', { x: G.x }); }
    if (k === 'vadasz') { const f = near.reduce((a, b) => b.hp > a.hp ? b : a); emit('snipe', { x0: G.x, x: f.x, z: f.z }); hurt(f, D * 1.1); }
    if (k === 'raketas') { near.sort((a, b) => b.max - a.max); for (let i = 0; i < 3; i++) { const f = i ? near[Math.floor(R() * near.length)] : near[0]; G.rockets.push({ x0: G.x + (i - 1) * .7, x: f.x, z: Math.max(3, f.z - 2), t: -i * .15, T: .55, d: D * .32 }); } emit('throw', {}); }
    if (k === 'szikra') { near.sort((a, b) => a.z - b.z); const c = near.slice(0, 4 + G.hl * 2); emit('bolt', { p: [[G.x, 0], ...c.map(f => [f.x, f.z])] }); for (const f of c) hurt(f, D * (c.length < 3 ? .7 : .3)); }
  }
  function crack(c, d) {
    if (c.dead) return; c.hp -= d; c.hit = .09; if (c.hp > 0) return; c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z });
    if (c.k === 'bomb') blast(c.x, c.z, 4.6, 14 * G.hard * (1 + G.dist / 250));
    else if (c.k === 'totem') { if (!G.crates.some(o => o.k === 'totem' && !o.dead)) { const b = G.foes.find(f => f.k === 'boss'); if (b) b.sh = false; emit('unshield', {}); } }
    else if (c.k === 'squad') gain(c.v);
    else { const t = offer(c); G.gun = t.g; G.gp = t.p; emit('gun', { g: t.g, p: t.p, x: c.x, z: c.z }); for (const o of G.crates) if (o !== c && !o.dead && o.pr === c.pr && o.k === 'gun') { o.dead = 1; emit('melt', { x: o.x, z: o.z }); } }
  }
  function nade() {
    if (!G || G.charge < CHARGE || G.bomb || G.over || G.choose) return false;
    let best = null, bs = -1e9;
    for (const f of G.foes) if (f.z > 3 && f.z < 50) { let s = f.k === 'boss' ? (f.sh ? -5 : 20) : f.k === 'elite' ? 12 : f.k === 'cata' ? 14 : f.k === 'brute' ? 6 : 0; for (const o of G.foes) if (Math.abs(o.x - f.x) < 4 && Math.abs(o.z - f.z) < 4) s++; s -= f.z * .1; if (s > bs) { bs = s; best = f; } }
    if (!best) return false;
    G.charge = 0; G.bomb = { x0: G.x, x: best.x, z: Math.max(3, best.z - (best.k === 'boss' ? 0 : 3)), t: 0 }; emit('throw', {}); return true;
  }
  function pick(k) {
    if (!G.choose) return; G.choose = null; G.perks[k] = P(k) + 1;
    if (k === 'armor') { G.armor += 20; G.armorM = Math.max(G.armorM, G.armor); } if (k === 'squad') gain(10); emit('perk', { k });
  }
  const label = (q, hid) => hid ? '?' : q.op === 'x' ? '×' + q.v : q.op === '/' ? '/' + q.v : (q.v >= 0 ? '+' : '-') + Math.abs(q.v);
  const good = q => q.op === 'x' || q.op === '+' && q.v >= 0;
  const after = (q, n) => q.op === 'x' ? n * q.v : q.op === '/' ? Math.ceil(n / q.v) : n + (q.v > 0 ? Math.round(q.v * (1 + .3 * P('gate'))) : q.v);

  function step(dt, dir = 0) {
    if (G.choose) return;
    G.t += dt;
    const boss = G.foes.find(f => f.k === 'boss' && !f.dead);
    if (G.sl) { G.slow = Math.max(0, G.slow - dt); if (G.slow <= 0) { G.sl = false; emit('slowend', {}); } }
    const brake = G.sl ? .5 + G.up.slowP * .1 : 0, bt = dt * (1 - brake * .6); // a megállt arénában a főellenség lassul, legfeljebb 60%-kal
    const v = (1 - brake) * (G.over ? 0 : boss ? (boss.mode === 'walk' ? SPEED * clamp((boss.z - BOSSZ) / 20, 0, 1) : 0) : SPEED);
    G.v = v; G.dist += v * dt;
    if (G.over) { if (G.al && (G.al.y += dt * 30) > 40) G.al = null; G.over += dt; for (const f of G.foes) if (!G.won) f.z = Math.max(-3, f.z - FOES[f.k].v * dt * .5); G.foes = G.foes.filter(f => !f.dead); G.shots = []; return; }

    while (G.next < (G.endless ? 1e9 : G.slots) && 12 + G.next * GAP <= G.dist + GAP && !(G.endless && G.next && G.next % 15 === 0 && G.bossKills < G.next / 15)) G.ev.push(...slot(G.l, G.next++, G.endless, G.day?.day));
    G.ev.sort((a, b) => a.at - b.at);
    while (G.ev.length && G.ev[0].at <= G.dist) spawn(G.ev.shift());
    // A főellenség csak üres pályára jöhet: se fal, se kapu, se láda ne ragadjon az arénában
    const clear = !G.obs.length && !G.gates.length && !G.crates.length;
    if (!G.boss && !G.ev.length && clear && (G.endless ? G.next % 15 === 0 && G.bossKills < G.next / 15 && !G.foes.some(f => f.z > 40) : G.next >= G.slots && G.dist > G.len)) spawnBoss();

    G.tx += dir * (G.boss ? 14 : 11) * dt;
    const rad = radius(G.n), lim = HALF - Math.min(1.5, rad * 1.05); G.tx = clamp(G.tx, -lim, lim);
    let tight = false;
    for (const o of G.obs) if (o.in && o.z + o.len > -rad * .6) { tight = true; const c = o.k === 'wall' ? -o.side * 2.55 : o.lock * 2.6; G.tx = clamp(G.tx, c - .7, c + .7); }
    G.sq += clamp((tight ? .7 : 1) - G.sq, -2.5 * dt, 2.5 * dt);
    const px = G.x; G.x += clamp(G.tx - G.x, -17 * dt, 17 * dt); G.vx = (G.x - px) / dt;

    // lövés
    loot(dt); if (G.over) return; ally(dt); if (G.over) return; ability(dt); if (G.over) return;
    if (G.gu >= 0) { G.gu += dt; if (G.gu >= GUARD || !G.hold && G.gu > TAP) { G.gu = -1; G.gcd = REST; G.hold = false; } } else G.gcd -= dt;
    const w = GUNS[G.gun], st = clamp(G.n, 6, 13), rate = tempo(), dmg = pw() / st;
    const crit = P('crit') * .12 + (G.hero === 'vadasz' ? .1 + G.hl * .02 : 0);
    if (G.gu < 0) G.fire += dt * st * rate; // felemelt pajzzsal nem lőnek
    while (G.fire >= 1) {
      G.fire--; const p = POS[Math.floor(R() * men(G.n))], c = R() < crit;
      for (let i = 0; i < w.pel; i++) G.shots.push({ x: G.x + p[0] * G.sq, z: p[1] + .8, tx: G.x + (R() - .5) * .4, vx: w.pel > 1 ? (i - 1) * 1.7 : 0, d: dmg * (c ? 3 : 1), c, p: (w.pierce || 0) + P('pierce'), g: G.gun, h: 0 });
      emit('shot', { x: G.x + p[0] * G.sq, z: p[1] + .8, g: G.gun });
    }
    const cell = []; for (const f of G.foes) if (f.z < 62 && f.z > -2) (cell[Math.floor(f.z) + 2] ??= []).push(f); // zombik méterenkénti rekeszekben
    for (const s of G.shots) {
      const z0 = s.z; s.z += 62 * dt; s.tx += s.vx * dt; s.x += (s.tx - s.x) * Math.min(1, dt * 13); // a csapat tüze egyetlen sugárba fut össze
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
      scan: for (let c = Math.max(0, Math.floor(z0 - .4) + 2), e = Math.floor(s.z + .4) + 2; c <= e; c++) for (const f of cell[c] || []) if (!f.dead && f.id !== s.h && f.z > z0 - .4 && f.z < s.z + .4 && Math.abs(f.x - s.x) < FOES[f.k].w + .2) {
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
      if (!c.dead && c.z < rad * .8 && c.z > -1 && Math.abs(c.x - G.x) < rad * .8 + .5) { c.dead = 1; emit('crate', { k: c.k, x: c.x, z: c.z, bad: 1 }); if (c.k === 'bomb') emit('blast', { x: c.x, z: c.z, r: 3 }); lose(c.k === 'bomb' ? 4 + Math.round(G.n * .12) : 2 + Math.round(G.n * .1), 'Nekimentél egy ládának.'); }
    }
    // akadályok
    for (const o of G.obs) {
      if (o.k === 'pool') { o.t -= dt; if (o.t <= 0) o.dead = 1; else if (Math.abs(G.x - o.x) < o.r + rad * .65 && (o.tick -= dt) <= 0) { o.tick = .45; lose(1 + Math.round(G.n * .03), 'Savban álltál.'); } continue; }
      o.z -= v * dt; if (o.k === 'saw') o.x = Math.sin(o.ph + G.t * o.sp) * 3.5;
      if ((o.k === 'wall' || o.k === 'split') && !o.in && o.z < rad * .7) {
        o.in = true; o.lock = G.x < 0 ? -1 : 1;
        if (o.k === 'wall') { const over = clamp((G.x * o.side + rad * .75) / 2.5, 0, 1); if (over > 0) { emit('crash', { x: o.side * 1.5, z: o.z }); lose(Math.round(over * (3 + G.n * .3)), 'Nekimentél a falnak.'); } }
        else if (Math.abs(G.x) < .5) { emit('crash', { x: 0, z: o.z }); lose(2 + Math.round(G.n * .08), 'Nekimentél az elválasztónak.'); }
      }
      if (o.k === 'saw' && Math.abs(o.z) < .8 + rad * .7 && Math.abs(G.x - o.x) < 1 + rad * .8 && (o.tick -= dt) <= 0) { o.tick = .18; emit('saw', { x: o.x, z: o.z }); lose(1 + Math.round(G.n * .045), 'Elkapott a fűrész.'); }
      if (o.k === 'spike' && !o.in && o.z < .3) { o.in = true; const d = Math.abs(G.x - o.gap) - (2.3 - rad * .75); if (d > 0) { emit('saw', { x: G.x, z: 0 }); lose(2 + Math.round(G.n * Math.min(.3, .1 + d * .08)), 'Tüskékbe léptél.'); } }
      if (G.over) break;
    }
    G.obs = G.obs.filter(o => !o.dead && (o.k === 'pool' || o.z + (o.len || 1) > -12));
    // zombik
    for (const f of G.foes) {
      if (f.dead) continue; const T = FOES[f.k]; f.hit -= dt; f.cold -= dt; f.ice -= dt; f.burn -= dt; const slow = f.ice > 0 && f.k !== 'boss' ? .06 : f.cold > 0 ? (f.k === 'boss' ? .85 : .55) : 1;
      if (f.k === 'boss') { bossStep(f, v, f.mode === 'walk' ? dt : f.ice > 0 ? bt * .4 : bt, slow, rad); if (G.over) break; continue; }
      const stand = f.k === 'spitter' && f.z < 26 && f.z > 12;
      if (f.k === 'cata' && f.z < 40 && f.stay > 0) { // tartja a távolságot, és onnan lő
        f.stay -= dt; if (f.ice <= 0 && (f.atk -= dt) <= 0 && !G.spots.some(s => s.rock && s.t > .5)) { f.atk = 3.1; spot(G.x, 1.5, 1.7, 3 + Math.round(G.n * .15), f); Object.assign(G.spots[G.spots.length - 1], { rock: 1, by: f.id, follow: 1, lock: .4 }); emit('fling', { x: f.x, z: f.z }); }
      } else f.z -= (v + T.v * slow * (stand ? .2 : 1)) * dt;
      if (f.k === 'spitter' && f.z < 42 && f.z > 9 && (f.atk -= dt) <= 0) { f.atk = 3.2; f.spit = .4; spot(G.x + (R() - .5) * 1.5, 1.35, 1.25, 2 + Math.round(G.n * .05), f); }
      if (f.spit > 0) f.spit -= dt;
      if (f.z < 32 && CHASE[f.k] && (f.z > LUNGE || f.k === 'skull')) f.x += clamp(G.x - f.x, -1, 1) * CHASE[f.k] * slow * dt;
      for (const o of G.obs) { const w = T.w + .2; if (o.k === 'wall' && !CHASE[f.k] && f.x * o.side > -w * .5 && f.z > o.z + o.len - 1 && f.z < o.z + o.len + 2) f.z = Math.max(f.z, o.z + o.len + .6); // a sima zombi elakad a fal mögött, nem a szabad sávba kerül
        else if (o.k === 'wall' && f.z > o.z - 1 && f.z < o.z + o.len + 2 && f.x * o.side > -w) f.x -= o.side * Math.min(9 * dt, f.x * o.side + w); else if (o.k === 'split' && f.z > o.z && f.z < o.z + o.len) { const q = f.x < 0 ? -1 : 1; if (Math.abs(f.x) < w) f.x = q * w; } }
      if (f.z < rad * .9 + (G.armor > 0 ? 1.5 : 0) && f.z > -rad && Math.abs(f.x - G.x) < rad * .9 + T.w * .5) {
        const bite = f.k === 'elite' ? 6 + Math.round(G.n * .3) : T.bite, left = stab(f, bite); if (f.dead) continue;
        if (f.k === 'bomber') emit('blast', { x: f.x, z: f.z, r: 2.4, soft: 1 });
        f.dead = 1; emit('bite', { k: f.k, x: f.x, z: f.z, s: f.s }); lose(left, 'A horda áttört.'); if (G.over) break;
      } else if (f.z < -9) f.dead = 1;
    }
    for (const s of G.spots) { s.t -= boss ? bt : dt; if (s.follow && s.t > s.lock) { s.x = clamp(s.x + clamp(G.x - s.x, -12 * dt, 12 * dt), -4.4, 4.4); s.t0 = G.t; } if (s.t <= 0 && s.rock && !s.dead) { s.dead = 1; rockHit(s, rad); if (G.over) break; } if (s.t <= 0 && !s.dead) { s.dead = 1; emit('splash', { x: s.x, r: s.r }); if (Math.abs(G.x - s.x) < s.r + rad * .85) lose(s.n, s.why || 'Eltalált a sav.'); if (s.pool && G.obs.filter(o => o.k === 'pool').length < 2) G.obs.push({ id: id++, k: 'pool', x: s.x, z: 0, r: 1.1, t: 2.4, tick: .5 }); // legfeljebb 2 tócsa, hogy mindig legyen kiút
      } }
    if (G.warn) { G.warn.t -= bt; }
    if (G.bomb) { G.bomb.t += dt * 1.9; G.bomb.z = Math.max(2, G.bomb.z - v * dt * .5); if (G.bomb.t >= 1) { const b = G.bomb; G.bomb = null; burst(b); } }
    for (const q of G.fires) { q.t -= dt; q.z -= v * dt; if ((q.tick -= dt) <= 0) { q.tick = .25; for (const f of G.foes) if (!f.dead && !f.sh && Math.hypot(f.x - q.x, (f.z - q.z) * .8) < q.r + FOES[f.k].w * .5) { f.burn = .5; hurt(f, q.d); } } } G.fires = G.fires.filter(q => q.t > 0 && q.z > -8);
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
    if (a === 'waves' || a === 'stomp') { let g = clamp(G.x + (R() < .5 ? -1 : 1) * 2.8, -3, 3); for (let i = 0; i < 2 + more; i++) { G.waves.push({ g, z: f.z - 1, wait: .25 + i * .85 * k, v: 15, t0: G.t, b: f.b }); if (f.b === 2 && G.l > 12 && i) G.blades.push({ x: f.x, aim: 0, z: f.z, wait: .25 + (i + .45) * .85 * k, v: 26, k: 'rocks', t0: 0 }); g = clamp(g + (g > 0 ? -1 : g < 0 ? 1 : R() < .5 ? -1 : 1) * (2.2 + R() * 1.8), -3, 3); } }
    if (a === 'beam') { const side = G.x > 0 ? 1 : -1; G.beam = { side, x: side * 4.8, end: -side * .45, wait: Math.max(.8, 1.05 * k), v: 4.6 / k, t0: G.t, tick: 0 }; }
    if (a === 'leap' || a === 'curse') { const T = 1.5 * k; spot(G.x, 1.9, T, bite(.24), f); Object.assign(G.spots[G.spots.length - 1], { follow: 1, lock: Math.max(.5, .88 - G.l * .04), red: f.b === 0 ? 1 : 2, why: f.b === 0 ? 'A Hentes rád ugrott.' : 'Eltalált az átok.' }); if (a === 'leap') { f.mode = 'jump'; f.jt = T; f.JT = T; emit('roar', {}); } }
    if (a === 'skulls') for (let i = 0; i < 4 + more * 2 + Math.min(4, Math.floor(G.l / 5)); i++) foe('skull', clamp((i % 2 ? 1 : -1) * (1 + R() * 3.4), -4.5, 4.5), f.z - 1 + i * 1.6, 5 * G.hard);
    if (a === 'charge' || a === 'chain') { f.chain = (a === 'chain' ? 1 + more : 0) + (G.l > 12 ? 1 : 0) + (G.l > 17 && f.mad ? 1 : 0); G.warn = warnAt(G.x, .85 * k); }
    if (a === 'rain') { // a savesőben mindig van elérhető száraz hely
      const C = [-3.4, -2.5, -1.5, -.5, .5, 1.5, 2.5, 3.4].filter(c => Math.abs(c - G.x) > 2.9), ok = C.filter(c => !G.obs.some(o => o.k === 'pool' && Math.abs(o.x - c) < 2.4)), T = ok.length ? ok : C, safe = T[Math.floor(R() * T.length)] ?? 3.4; f.spit = .5;
      for (let i = 0; i < 3 + more; i++) { let sx = G.x; if (i) for (let t = 0; t < 12; t++) { sx = (R() - .5) * 8.6; if (Math.abs(sx - safe) > 2.8) break; sx = G.x; } spot(sx, 1.4, (1.05 + i * .12) * k, bite(.15), f); G.spots[G.spots.length - 1].pool = f.mad || G.l > 8; }
    }
    if (G.rage % 3 === 0) { const n = 6 + Math.min(14, G.l), z = f.b === 3 ? 6 : 3; for (let i = 0; i < n; i++) foe(G.l > 2 && i % 4 === 0 ? 'runner' : G.l > 5 && i % 9 === 5 ? 'bomber' : 'walker', clamp(f.x + (R() - .5) * 8, -4.6, 4.6), f.z + z + R() * 6, 7 * G.hard); if (f.b === 3) emit('raise', { x: f.x, z: f.z + 5 }); }
  }
  /* Repülő és mozgó veszélyek; igaz, amíg bármelyik aktív */
  function hazards(f, dt, rad) {
    for (const w of G.waves) { if (w.wait > 0) { w.wait -= dt; if (w.wait <= 0) { w.t0 = G.t; emit('wave', { x: f.x, z: f.z }); } continue; } w.z -= w.v * dt; if (!w.did && w.z < 0) { w.did = 1; if (Math.abs(G.x - w.g) > 2.05) { emit('saw', { x: G.x, z: 0 }); lose(bite(.17), 'Elsodort a lökéshullám.'); } } }
    for (const b of G.blades) { if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { b.aim = clamp(G.x, -4.2, 4.2); b.x0 = b.x = f.x; b.z0 = b.z = f.z - 1; b.t0 = G.t; emit('throw', {}); } continue; } b.z -= b.v * dt; const p = clamp((b.z0 - b.z) / 7, 0, 1); b.x = b.x0 + (b.aim - b.x0) * p; if (!b.did && b.z < rad * .5) { b.did = 1; if (Math.abs(G.x - b.aim) < .7 + rad * .6) { emit('saw', { x: b.aim, z: 0 }); lose(bite(.12), b.k === 'cleavers' ? 'Eltalált a bárd.' : b.k === 'rocks' ? 'Eltalált a szikla.' : 'Eltalált a savlövedék.'); } } }
    const B = G.beam; if (B) { if (B.wait > 0) { B.wait -= dt; if (B.wait <= 0) emit('beam', {}); } else { B.x -= B.side * B.v * dt; if (Math.abs(G.x - B.x) < .8 + rad * .65 && (B.tick -= dt) <= 0) { B.tick = .2; emit('saw', { x: G.x, z: 0 }); lose(1 + Math.round(G.n * .06), 'Megégetett a savsugár.'); } if ((B.x - B.end) * B.side < 0) G.beam = null; } }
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
      if (!f.did && f.z < rad) { f.did = 1; emit('slam', { x: f.x, z: 0 }); if (Math.abs(G.x - f.x) < 1.8 + rad * .75) { lose(stab(f, bite(G.l > 12 ? .3 : .24)), 'A Bika legázolt.'); if (f.dead) return; }; }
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
        let h = false; for (const x of [w.x, w.x2]) if (x !== undefined) { emit('slam', { x, z: 1 }); if (Math.abs(G.x - x) < 1.7 + rad * .75) h = true; }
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
    const hot = G.foes.filter(f => f.z < 20).length > 12 || G.foes.some(f => f.k === 'elite' && f.z < 16) || G.boss && G.warn?.x2 !== undefined; if (hot !== G.sl) slowOn(hot);
    if (G.sp >= SNEED && (G.boss || hot)) summon();
    guard(G.spots.some(s => s.rock && s.t < .5));
    if (G.choose) { const o = ['squad', 'dmg', 'rate', 'pierce', 'crit', 'gate', 'boom', 'armor', 'medic', 'frost']; return pick(o.find(k => G.choose.includes(k))); }
    const q = G.gates.find(q => !q.used && q.z > 0), sp = G.spots; let x = null;
    const ob = G.obs.find(o => o.k !== 'pool' && !o.in && o.z < 17 && o.z > -2);
    const B = G.foes.find(f => f.k === 'boss' && f.mode !== 'walk'), seen = o => G.t - o.t0 > REACT, haz = [];
    if (B || sp.length) {
      if (G.warn && seen(G.warn)) { haz.push([G.warn.x, 2.95]); if (G.warn.x2 !== undefined) haz.push([G.warn.x2, 2.95]); }
      if (B && B.mode === 'charge') haz.push([B.x, 3.1]);
      for (const s of G.spots) if (!s.rock && seen(s)) haz.push([s.x, s.r + 1.3]); for (const o of G.obs) if (o.k === 'pool') haz.push([o.x, 2.1]);
      for (const b of G.blades) if (b.wait <= 0 && !b.did && seen(b)) haz.push([b.aim, 2.2]);
      const w = G.waves.find(w => w.wait <= 0 && !w.did && seen(w)); if (w) haz.push([w.g, -1.5]);
      if (G.beam && seen(G.beam)) for (let c = G.beam.x; (c - G.beam.end) * G.beam.side > -1; c -= G.beam.side) haz.push([c, 2]);
    }
    if (haz.length) { let b = 1e9; for (let c = -3.5; c <= 3.5; c += .25) { let m = Math.abs(c - G.x) * .05; for (const [h, r] of haz) { const d = Math.abs(c - h); m += r > 0 ? Math.max(0, r - d) * 3 : Math.max(0, d + r) * 3; } if (m < b) { b = m; x = c; } } }
    else if (ob && !(q && q.z < ob.z)) { x = ob.k === 'wall' ? -ob.side * 2.55 : ob.k === 'spike' ? clamp(ob.gap, -3.5, 3.5) : ob.k === 'split' ? ob.side * (G.n > 25 ? 2.6 : -2.6) : Math.sin(ob.ph + (G.t + Math.max(0, ob.z) / SPEED) * ob.sp) > 0 ? -3.5 : 3.5; }
    else if (q && q.z < 45) x = q.hid ? (q.id % 2 ? -2.5 : 2.5) : after(q.a, G.n) >= after(q.b, G.n) ? Math.min(-2.3, q.c - 1.2) : Math.max(2.3, q.c + 1.2);
    else {
      let m = 1e9; for (const f of G.foes) if (f.z < m && f.z > 0) { m = f.z; x = f.x; }
      let c = G.crates.find(c => c.k !== 'bomb' && c.z < 48 && c.z > 0); if (c?.pr) { const a = G.crates.filter(o => o.pr === c.pr && !o.dead), big = a.find(o => o.up === 2), T = (c.z - 4) / (SPEED + 1); c = big && big.hp < dps() * T * .75 ? big : a.find(o => o.up === 1) || big; } if (c && m > 14) x = c.z < 7 ? (c.pr ? 0 : c.x > 0 ? -2.5 : 2.5) : c.x;
      const tt = G.crates.find(c => c.k === 'totem'); if (tt && m > 9) x = tt.x;
      const b = G.crates.find(c => c.z < 9 && c.z > 0); if (b && x !== null && Math.abs(b.x - x) < 3) x = b.x > 0 ? b.x - 4 : b.x + 4;
    }
    if (!haz.length && !(ob && ob.z < 8) && !(q && q.z < 5)) { // ha a közeli zombikat nem tudja kilőni, átmegy a résen
      const nr = G.foes.filter(f => f.z > -1 && f.z < 15 && f.k !== 'boss'), T = Math.max(.3, Math.min(...nr.map(f => f.z)) / SPEED);
      if (nr.length > 2 && nr.reduce((s, f) => s + f.hp, 0) > dps() * (T + .7)) { const w = radius(G.n) * .9 + .5; let b = 1e9; for (let c = -3.9; c <= 3.9; c += .3) { let m = Math.abs(c - G.x) * .25; for (const f of nr) { const d = Math.abs(f.x - c); if (d < w) m += FOES[f.k].bite * (1.3 - f.z / 20); } for (const k of G.crates) if (k.z < 15 && k.z > 0 && Math.abs(k.x - c) < w + .5) m += 8; if (m < b) { b = m; x = c; } } }
    }
    const pl = G.pile; if (pl && pl.z < 20 && pl.z > -1 && !haz.length && !(ob && ob.z < pl.z) && !(q && q.z < pl.z)) x = pl.x;
    if (x !== null) G.tx = x; if (G.foes.filter(f => f.z < 30).length > 14 || G.boss && G.charge >= CHARGE) nade();
  }
  return { HALF, FAR, SPEED, BOSSZ, men, CHARGE, GUNS, FOES, CHASE, BOSSES, PARTS, SNEED, SUMMONS, FALL, summon, guard, BAGS, BAGM, unbag, rescue, RESCUE, INV, CATA, GUARD, PARRY, REST, UPS, HEROES, heroCost, HMAX, BASE, UNITS, NADES, blevel, squadOf, slowOn, MODS, daily, offer, dps, PERKS, POS, cost, radius, rng, clamp, create, load, step, nade, pick, pilot, stars, label, good, after,
    get G() { return G; }, drain() { const f = fx; fx = []; return f; } };
})();
if (typeof module !== 'undefined') module.exports = Sim;
