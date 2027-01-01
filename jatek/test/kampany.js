/* Egyensúlyteszt: a robotjátékos végigjátssza a kampányt, közben a legolcsóbb fejlesztést veszi.
   Futtatás: node jatek/test/kampany.js [pályák száma] */
const S = require('../sim.js'), N = +process.argv[2] || 20, RUNS = +process.argv[3] || 2;
function play(l, up, hero, o, bot = true) { S.create(l, up, hero, o); let i = 0; for (; i < 60 * 900 && S.G.over < .1; i++) { if (bot) S.pilot(); S.step(1 / 60); S.drain(); } return { ...S.G, sec: i / 60, st: S.stars() }; }
const zero = { squad: 0, dmg: 0, rate: 0, nade: 0, loot: 0, gun: 0, mine: 0, bar: 0, smith: 0, hosp: 0, tower: 0 };
console.log('Magára hagyott csapat az 1. pályán nyer-e:', play(1, zero, 'kapitany', {}, false).won);
const rows = Array.from({ length: N }, () => []);
for (let r = 0; r < RUNS; r++) {
  const up = { ...zero }; let coins = 0;
  for (let l = 1; l <= N; l++) for (let t = 1; t <= 40; t++) {
    const g = play(l, up, S.HEROES.filter(h => h.at <= l)[r % S.HEROES.filter(h => h.at <= l).length].k);
    coins += Math.round(g.coins) + (g.won ? 40 + l * 20 + g.st * 15 : 0);
    for (;;) { const b = [...S.UPS, ...S.BASE].filter(u => u.k !== 'mine' && up[u.k] < u.max).sort((a, b) => S.cost(a, up[a.k]) - S.cost(b, up[b.k]))[0]; if (!b || S.cost(b, up[b.k]) > coins) break; coins -= S.cost(b, up[b.k]); up[b.k]++; }
    if (g.won || t === 40) { rows[l - 1].push({ t, n: g.n, peak: g.peak, sec: g.sec, st: g.st, d: up.dmg, c: g.coins }); break; }
  }
}
const av = (a, k) => (a.reduce((s, x) => s + x[k], 0) / a.length).toFixed(1);
console.log('pálya próba maradt csúcs mp csillag sebzés-szint érme');
rows.forEach((a, i) => console.log(i + 1, ...['t', 'n', 'peak', 'sec', 'st', 'd', 'c'].map(k => av(a, k))));
console.log('Végtelen mód távolságai:', ...[0, 5, 10].map(u => { const g = play(1, { ...zero, squad: u, dmg: u, rate: u, nade: u }, 'kapitany', { endless: true }); return `${Math.round(g.dist)} m (${g.bossKills} főellenség)`; }));
