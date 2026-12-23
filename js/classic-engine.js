/* Draft engine: spins, rerolls, boost, scoring. Pure logic, no DOM. */
function makeEngine(D) {
  /* card basis: average of his best 3 seasons with that team in that decade (all of them if fewer) */
  function basis(n) { return (n > 3 ? "Best 3 of " + n + " seasons" : n === 1 ? "1 season" : "Avg of " + n + " seasons") + ", per 162 G"; }
  var SL = D.slots, T = D.T, NT = T.length, MED = {};
  SL.forEach(function (s) { MED[s] = 0; });
  var byTi = [];
  for (var i = 0; i < NT; i++) byTi.push({ H: [], SP: [], RP: [] });
  D.H.forEach(function (r) { byTi[r[2]].H.push(r); });
  D.SP.forEach(function (r) { byTi[r[2]].SP.push(r); });
  D.RP.forEach(function (r) { byTi[r[2]].RP.push(r); });

  function mk(ix, w) {
    if (!ix.length) return { ix: ix, c: [] };
    var c = [], s = 0;
    ix.forEach(function (i) { s += w(i); c.push(s); });
    return { ix: ix, c: c.map(function (x) { return x / s; }) };
  }
  function range(f) { var o = []; for (var i = 0; i < NT; i++) if (f(i)) o.push(i); return o; }
  var P = function (i) { return T[i][3]; }, TW = function (i) { return T[i][4]; };
  var ALL = { 0: mk(range(function () { return true; }), P), 1: mk(range(function (i) { return T[i][5] === 1; }), P) };
  var decs = {}, frs = {};
  T.forEach(function (t) { decs[t[1]] = 1; frs[t[0]] = 1; });
  var BYDEC = {}, BYFR = {};
  Object.keys(decs).forEach(function (d) { [0, 1].forEach(function (rp) { BYDEC[d + "|" + rp] = mk(range(function (i) { return T[i][1] == d && (!rp || T[i][5] === 1); }), TW); }); });
  Object.keys(frs).forEach(function (f) { [0, 1].forEach(function (rp) { BYFR[f + "|" + rp] = mk(range(function (i) { return T[i][0] === f && (!rp || T[i][5] === 1); }), P); }); });

  function draw(pool, rnd) {
    var u = rnd(), c = pool.c, lo = 0, hi = c.length - 1;
    while (lo < hi) { var m = (lo + hi) >> 1; if (c[m] < u) lo = m + 1; else hi = m; }
    return pool.ix[lo];
  }
  function drawDifferent(pool, cur, rnd) {
    if (pool.ix.length < 2) return cur;
    var x = cur, n = 0;
    while (x === cur && n++ < 50) x = draw(pool, rnd);
    return x;
  }
  function spinAny(rpOnly, rnd) { return draw(ALL[rpOnly ? 1 : 0], rnd); }
  function rerollTeam(ti, rpOnly, rnd) { return drawDifferent(BYDEC[T[ti][1] + "|" + (rpOnly ? 1 : 0)], ti, rnd); }
  function rerollDecade(ti, rpOnly, rnd) { return drawDifferent(BYFR[T[ti][0] + "|" + (rpOnly ? 1 : 0)], ti, rnd); }

  var HPOS = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"];
  function fmt(v, n) { return Number(v).toFixed(n); }
  function nf(v, n) { return (v === null || v === undefined || isNaN(v)) ? "-" : Number(v).toFixed(n); }
  function obp(v) { var s = Number(v).toFixed(3); return s.charAt(0) === "0" ? s.slice(1) : s; }  /* rate stat: .341 or 1.012 */

  /* Candidates on a board. open: array of slot names. drafted: object of pid -> true. */
  function candidates(ti, open, drafted, boosted, incl) {
    var out = [], b = byTi[ti], isOpen = {};
    open.forEach(function (s) { isOpen[s] = 1; });
    b.H.forEach(function (r) {
      var dr = !!drafted[r[0]];
      if (dr && !incl) return;
      var elig = [], vals = {};
      var war = boosted ? r[23] : r[13], owar = boosted ? r[21] : r[11];
      var ps = r[3].split(","), rt = boosted ? r[29] : r[28], nat = {};
      ps.forEach(function (p, k) { nat[p] = rt[k]; });
      nat.DH = rt[ps.length];
      if (!dr) {
        ps.forEach(function (p) { if (p !== "DH" && isOpen[p]) { elig.push(p); vals[p] = nat[p]; } });
        if (isOpen.DH) { elig.push("DH"); vals.DH = nat.DH; }
      }
      if (!elig.length && !incl) return;
      var sx = boosted
        ? { AVG: r[26], OBP: r[16], HR: r[17], R: r[20], RBI: r[18], SB: r[19], dWAR: r[22] }
        : { AVG: r[24], OBP: r[6], HR: r[7], R: r[10], RBI: r[8], SB: r[9], dWAR: r[12] };
      out.push({
        dead: !elig.length, why: dr ? "Already drafted" : "All of his positions are filled",
        nat: nat, pid: r[0], name: r[1], kind: "H", pos: r[3].split(",").join(", "), elig: elig, vals: vals,
        tag: boosted ? r[14] + " career year" : basis(r[4]),
        stats: [["AVG", obp(sx.AVG)], ["OBP", obp(sx.OBP)], ["HR", fmt(sx.HR, 0)], ["R", fmt(sx.R, 0)], ["RBI", fmt(sx.RBI, 0)], ["SB", fmt(sx.SB, 0)], ["dWAR", fmt(sx.dWAR, 1)]],
        war: war, owar: owar, year: boosted ? r[14] : 0,
        num: sx
      });
    });
    [["SP", b.SP], ["RP", b.RP]].forEach(function (kp) {
      var k = kp[0];
      if (!isOpen[k] && !incl) return;
      kp[1].forEach(function (r) {
        var dr = !!drafted[r[0]];
        if (dr && !incl) return;
        var war = boosted ? r[18] : r[10], rt = boosted ? r[20] : r[19], vals = {}, live = isOpen[k] && !dr;
        if (live) vals[k] = rt;
        var px = boosted
          ? { W: r[12], L: r[13], ERA: r[14], IP: r[22], SO: r[16], SV: r[17] }
          : { W: r[4], L: r[5], ERA: r[6], IP: r[21], SO: r[8], SV: r[9] };
        var st = [["W", fmt(px.W, 0) + "-" + fmt(px.L, 0), "W-L"], ["ERA", fmt(px.ERA, 2)], ["IP", nf(px.IP, 0)], ["SO", fmt(px.SO, 0)]];
        if (k === "RP") st.push(["SV", fmt(px.SV, 0)]); else delete px.SV;
        out.push({
          dead: !live, why: dr ? "Already drafted" : "Position filled",
          nat: (function () { var o = {}; o[k] = rt; return o; })(), pid: r[0], name: r[1], kind: k, pos: k, elig: live ? [k] : [], vals: vals,
          tag: boosted ? r[11] + " career year" : basis(r[3]),
          stats: st, war: war, year: boosted ? r[11] : 0,
          num: px
        });
      });
    });
    out.forEach(function (c) {
      var sl = c.elig.length ? c.elig : Object.keys(c.nat);
      c.impact = -1e9;
      sl.forEach(function (s) { if (c.nat[s] > c.impact) c.impact = c.nat[s]; });
      c.swar = c.impact; c.num.sWAR = c.impact;
    });
    out.forEach(function (c) {
      c.best = -1e9;
      c.elig.forEach(function (s) { var g = c.vals[s] - MED[s]; if (g > c.best) c.best = g; });
    });
    out.sort(function (a, b) { return b.best - a.best; });
    return out;
  }
  function gainOf(c, slot) { return c.vals[slot] - MED[slot]; }

  function winsFromGain(G) {
    var gk = D.gk, wk = D.wk, w;
    if (G <= gk[0]) w = wk[0] + (G - gk[0]) * (wk[1] - wk[0]) / (gk[1] - gk[0]);
    else if (G >= gk[gk.length - 1]) w = wk[wk.length - 1];
    else {
      var i = 1; while (gk[i] < G) i++;
      w = wk[i - 1] + (G - gk[i - 1]) * (wk[i] - wk[i - 1]) / (gk[i] - gk[i - 1]);
    }
    return Math.max(0, Math.min(162, Math.round(w)));
  }
  function tier(w) {
    if (w >= 162) return "Perfect season";
    if (w >= 150) return "Elite";
    if (w >= 140) return "Exceptional";
    if (w >= 120) return "Very well drafted";
    if (w >= 100) return "Contender";
    if (w >= 81) return "Winning record";
    return "Losing record";
  }
  return { SL: SL, T: T, MED: MED, spinAny: spinAny, rerollTeam: rerollTeam, rerollDecade: rerollDecade,
           candidates: candidates, gainOf: gainOf, winsFromGain: winsFromGain, tier: tier };
}
if (typeof module !== "undefined") module.exports = makeEngine;

