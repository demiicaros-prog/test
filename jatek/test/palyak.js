/* Elrendezés-kereső: minden pályához olyat választ, amelyen a robotjátékos nyerési aránya a célhoz legközelebb esik.
   Futtatás: node jatek/test/palyak.js 5 12   (az eredmény a sim.js RESEED táblájába kerül) */
const fs = require('fs'), src = fs.readFileSync(__dirname + '/../sim.js', 'utf8'), [a, b] = process.argv.slice(2).map(Number);
for (let l = a; l <= b; l++) {
  const goal = l < 3 ? 1 : l < 5 ? .9 : l < 10 ? .75 : .55; let best = [9];
  for (let c = 0; c < 11 && best[0] > .1; c++) {
    const m = { exports: {} }; new Function('module', src.replace(/const RESEED = \{[^}]*\}/, `const RESEED = {${l}:${c}}`))(m); const S = m.exports, u = Math.round(l * .6), v = Math.round(l * .22), N = 12; let w = 0;
    for (let r = 0; r < N; r++) { S.create(l, { squad: Math.min(20, u + 1), dmg: u, rate: Math.min(20, Math.max(0, u - 2)), nade: Math.min(20, u + 1), loot: 0, gun: l > 12 ? 1 : 0, armor: v, g1: v, g3: v, hosp: v, tower: v, slowT: Math.min(6, v), slowP: Math.min(5, v), gren: Math.min(4, l >> 2), sani: Math.min(4, l >> 3), lang: l > 15 ? 2 : 0, clus: l > 9 ? 2 : 0 }, S.HEROES.filter(h => h.at <= l)[r % S.HEROES.filter(h => h.at <= l).length].k, { nt: "clus" }); for (let i = 0; i < 60 * 240 && S.G.over < .1; i++) { S.pilot(); S.step(1 / 60); S.drain(); } w += S.G.won; }
    const d = Math.abs(w / N - goal); if (d < best[0]) best = [d, c, w / N];
  }
  console.log(l, best[1], Math.round(best[2] * 100) + '%');
}
