/* Pack-mode engine: pack dealing, fit guarantee, scoring. Pure logic, no DOM. */
function makePackEngine(D) {
  var SL = ["C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH", "SP", "RP"];
  var TIERS = ["C", "A", "M", "R", "H"], RANK = { C: 0, A: 1, M: 2, R: 3, H: 4 };
  var ODDS = D.odds || { C: 0.62, A: 0.24, M: 0.08, R: 0.04, H: 0.02 };
  var DECS = Object.keys(D.cards).map(Number).sort(function (a, b) { return a - b; });
  var DW = D.dw;

  function ndtri(p) {
    var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
      b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
      c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
      d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
    if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    if (p > 0.97575) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
    q = p - 0.5; r = q * q;
    return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
  }
  var Z = function (r) { return ndtri(Math.min(0.995, Math.max(0.005, r))); };

  var POOL = {};   /* POOL[dec][tier] = cards */
  var uid = 0;
  DECS.forEach(function (dec) {
    POOL[dec] = {};
    TIERS.forEach(function (t) {
      POOL[dec][t] = (D.cards[dec][t] || []).map(function (c) {
        c.uid = uid++; c.dec = dec;
        c.sl = c.k === "H" ? c.p.split(",").concat(["DH"]) : [c.k];
        c.z = c.r.map(Z);
        return c;
      });
    });
  });

  /* card weights inside a tier: c.w is the card's draw weight from the Final Pack Deck (Legend 0.8, Star 1, Common 1,
     times 0.6 for a starting pitcher; no c.w means 1). With kindW set, Common, All-Star and Hall of Fame cards are also drawn so hitters, starters and relievers
     show up at kindW shares in a full decade (a decade with few relievers deals few relievers). MVP/Cy Young and
     Reliever of the Year cards stay uniform. No kindW: every card in a tier is equally likely. */
  var KW = D.kindW || null, KWT = { C: 1, A: 1, H: 1 }, NREF = {};
  TIERS.forEach(function (t) {
    NREF[t] = {};
    DECS.forEach(function (dec) { var n = {}; POOL[dec][t].forEach(function (c) { n[c.k] = (n[c.k] || 0) + 1; }); for (var k in n) NREF[t][k] = Math.max(NREF[t][k] || 0, n[k]); });
  });
  function cwt(c) { return (KW && KWT[c.t] ? (KW[c.k] || 0) / (NREF[c.t][c.k] || 1) : 1) * (c.w == null ? 1 : c.w); }
  /* packs lean toward open spots: a card that fits an open spot other than DH is drawn FITB times as often (D.fitBoost, 1 = off) */
  var FITB = D.fitBoost || 1;
  function fitsReal(c, open) { for (var i = 0; i < c.sl.length; i++) if (c.sl[i] !== "DH" && open[c.sl[i]]) return true; return false; }
  function owt(open) { return FITB === 1 ? cwt : function (c) { return cwt(c) * (fitsReal(c, open) ? FITB : 1); }; }
  function fitSlots(c, open) { var o = []; for (var i = 0; i < c.sl.length; i++) if (open[c.sl[i]]) o.push(i); return o; }
  function fits(c, open) { return fitSlots(c, open).length > 0; }
  function bestSlot(c, open) {
    var bi = -1, bz = -1e9;
    for (var i = 0; i < c.sl.length; i++) if (open[c.sl[i]] && c.z[i] > bz) { bz = c.z[i]; bi = i; }
    return bi < 0 ? null : { slot: c.sl[bi], z: bz, r: c.r[bi] };
  }
  function openMap(openList) { var m = {}; openList.forEach(function (s) { m[s] = 1; }); return m; }
  function wdraw(items, w, rnd) {
    var s = 0, i; for (i = 0; i < items.length; i++) s += w(items[i]);
    var u = rnd() * s; for (i = 0; i < items.length; i++) { u -= w(items[i]); if (u <= 0) return items[i]; }
    return items[items.length - 1];
  }

  /* most open slots the cards can fill at once (each card one slot, no slot twice); also returns that assignment */
  function cover(cards, open) {
    var best = { n: 0, as: [] };
    (function go(i, used, as) {
      if (as.filter(Boolean).length > best.n) best = { n: as.filter(Boolean).length, as: as.slice() };
      if (i >= cards.length) return;
      go(i + 1, used, as.concat([null]));
      cards[i].sl.forEach(function (s) { if (open[s] && !used[s]) { var u2 = {}; for (var k in used) u2[k] = 1; u2[s] = 1; go(i + 1, u2, as.concat([s])); } });
    })(0, {}, []);
    return best;
  }
  function coverage(dec, open, drafted) {
    var got = {};
    TIERS.forEach(function (t) { POOL[dec][t].forEach(function (c) { if (!drafted[c.id]) c.sl.forEach(function (s) { if (open[s]) got[s] = 1; }); }); });
    return Object.keys(got).length;
  }
  /* open: list of open slot names; drafted: {playerID: 1}; need: cards in this pack that must fit different open spots (pack limit).
     Rarity is rolled first at the fixed odds; fit swaps keep the rolled tier when they can. */
  /* last pack: with k open spots it can fill all of them with probability LASTFILL[k] (75% / 25% / 5% for 1 / 2 / 3). Otherwise at most k-1 fit. */
  var LASTFILL = D.lastFill || { 1: 0.75, 2: 0.25, 3: 0.05 };
  function dealPack(openList, drafted, rnd, stat, need, last) {
    var open = openMap(openList), r = null, k = openList.length, full = true, cap = 3;
    if (last) {
      full = rnd() < (LASTFILL[k] || 0);
      if (full) { need = Math.min(k, 3); cap = 3; } else { cap = Math.min(k - 1, 3); need = cap; }
    }
    for (var tr = 0; tr < 12; tr++) { r = deal1(openList, drafted, rnd, stat, need, last); if (cover(r.cards, open).n >= r.need) break; if (stat) stat.retries = (stat.retries || 0) + 1; }
    if (last && !full) {
      for (var g = 0; g < 6 && cover(r.cards, open).n > cap; g++) {
        var cv = cover(r.cards, open), idx = []; cv.as.forEach(function (s, i) { if (s) idx.push(i); });
        var i0 = idx[Math.floor(rnd() * idx.length)], c0 = r.cards[i0], t0 = c0.t, has = {}; r.cards.forEach(function (c) { has[c.id] = 1; });
        var order = TIERS.slice().sort(function (a2, b2) { return Math.abs(RANK[a2] - RANK[t0]) - Math.abs(RANK[b2] - RANK[t0]) || RANK[a2] - RANK[b2]; }), rep = null;
        for (var j = 0; j < order.length && !rep; j++) {
          var cand = POOL[r.dec][order[j]].filter(function (c) { return !drafted[c.id] && !has[c.id] && !fits(c, open); });
          if (cand.length) rep = wdraw(cand, cwt, rnd);
        }
        if (!rep) break;
        r.cards[i0] = rep;
      }
    }
    r.full = cover(r.cards, open).n >= Math.min(k, 3) && k <= 3;
    r.last = !!last;
    return r;
  }
  function deal1(openList, drafted, rnd, stat, need, last) {
    var open = openMap(openList), decs = DECS;
    need = Math.max(last ? 0 : 1, Math.min(need == null ? 1 : need, openList.length, 3));
    if ((openList.length <= 3 && need > 0) || need > 1) {
      decs = DECS.filter(function (dec) { return coverage(dec, open, drafted) >= need; });
      if (!decs.length) decs = DECS.filter(function (dec) { return coverage(dec, open, drafted) >= 1; });
    }
    var dec = wdraw(decs, function (d) { return DW[d] || 1; }, rnd), W = owt(open);
    var avail = TIERS.filter(function (t) { return POOL[dec][t].some(function (c) { return !drafted[c.id]; }); });
    var pack = [], used = {};
    function pickFrom(t, slotWanted) {
      var cand = POOL[dec][t].filter(function (c) { return !drafted[c.id] && !used[c.id] && (!slotWanted || c.sl.indexOf(slotWanted) >= 0); });
      return cand.length ? wdraw(cand, W, rnd) : null;
    }
    for (var n = 0; n < 3; n++) {
      var t = wdraw(avail, function (x) { return ODDS[x]; }, rnd), c = pickFrom(t, null);
      if (!c) { var alt = avail.filter(function (x) { return POOL[dec][x].some(function (z) { return !drafted[z.id] && !used[z.id]; }); }); if (!alt.length) break; t = alt[0]; c = pickFrom(t, null); }
      if (stat) stat.rolled[t] = (stat.rolled[t] || 0) + 1;
      used[c.id] = 1; pack.push(c);
    }
    var swapped = false, fallback = false, guard = 0;
    while (guard++ < 4) {
      var cv = cover(pack, open);
      if (cv.n >= need) break;
      var filled = {}; cv.as.forEach(function (s) { if (s) filled[s] = 1; });
      var want = openList.filter(function (s) { return !filled[s]; });
      var k = -1; for (var i = 0; i < pack.length; i++) if (!cv.as[i]) { k = i; break; }
      if (k < 0) break;
      var t0 = pack[k].t, order = TIERS.slice().sort(function (a, b) { return Math.abs(RANK[a] - RANK[t0]) - Math.abs(RANK[b] - RANK[t0]) || RANK[a] - RANK[b]; });
      delete used[pack[k].id];
      var rep = null, rt = null;
      for (var j = 0; j < order.length && !rep; j++) for (var w = 0; w < want.length && !rep; w++) { var w2 = want[(w + Math.floor(rnd() * want.length)) % want.length]; rep = pickFrom(order[j], w2); rt = order[j]; }
      if (!rep) { used[pack[k].id] = 1; break; }
      pack[k] = rep; used[rep.id] = 1; swapped = true; if (rt !== t0) fallback = true;
      if (stat) { stat.swaps = (stat.swaps || 0) + 1; if (rt !== t0) stat.fallbacks = (stat.fallbacks || 0) + 1; }
    }
    return { dec: dec, cards: pack, swapped: swapped, fallback: fallback, need: need };
  }

  /* Better-player odds (beginner aid). Chance that a card rated above r at slot s turns up in the packs still to
     come, if s stays open. left = packs after this one; the final one is the last pack. Uses the deal odds (decade
     weight, tier odds, card weight) on undrafted cards. Before the last pack: 3 independent cards per pack, plus
     the fit guarantee (a pack with no fitting card gets one for a random open spot). Last pack: chance it brings
     a card for s, times the share of s cards rated above r. An estimate, not an exact count. */
  var LASTSEE = D.lastSee || 0.68;
  function oddsCtx(openList, drafted) {
    var open = openMap(openList), sdw = 0, pi = [], F = 0, W = owt(open);
    DECS.forEach(function (dec) { sdw += DW[dec] || 1; });
    DECS.forEach(function (dec) {
      var av = TIERS.filter(function (t) { return POOL[dec][t].some(function (c) { return !drafted[c.id]; }); }), so = 0;
      av.forEach(function (t) { so += ODDS[t]; });
      av.forEach(function (t) {
        var cs = POOL[dec][t].filter(function (c) { return !drafted[c.id]; }), sw = 0;
        cs.forEach(function (c) { sw += W(c); });
        if (!sw) return;
        var base = (DW[dec] || 1) / sdw * ODDS[t] / so / sw;
        cs.forEach(function (c) { var p = base * W(c); pi.push([c, p]); if (fits(c, open)) F += p; });
      });
    });
    return { pi: pi, F: F, m: openList.length };
  }
  function betterOdds(ctx, s, r, left) {
    if (left <= 0) return 0;
    var q = 0, f = 0;
    for (var i = 0; i < ctx.pi.length; i++) {
      var c = ctx.pi[i][0], j = c.sl.indexOf(s);
      if (j < 0) continue;
      f += ctx.pi[i][1];
      if (c.r[j] > r) q += ctx.pi[i][1];
    }
    if (!f || !q) return 0;
    var T = q / f, pn = Math.min(1, 1 - Math.pow(1 - q, 3) + Math.pow(1 - ctx.F, 3) / Math.max(1, ctx.m) * T), pl = LASTSEE * T;
    return 1 - Math.pow(1 - pn, left - 1) * (1 - pl);
  }

  function score(zs) { var s = 0; zs.forEach(function (z) { s += z; }); return s / zs.length; }
  function winsFromScore(S) {
    var gk = D.gk, wk = D.wk, w;
    if (S <= gk[0]) w = wk[0] + (S - gk[0]) * (wk[1] - wk[0]) / (gk[1] - gk[0]);
    else if (S >= gk[gk.length - 1]) w = wk[wk.length - 1];
    else { var i = 1; while (gk[i] < S) i++; w = wk[i - 1] + (S - gk[i - 1]) * (wk[i] - wk[i - 1]) / (gk[i] - gk[i - 1]); }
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
  return { SL: SL, TIERS: TIERS, DECS: DECS, ODDS: ODDS, dealPack: dealPack, cover: cover, fits: fits, fitSlots: fitSlots, bestSlot: bestSlot, openMap: openMap, score: score, winsFromScore: winsFromScore, tier: tier, Z: Z, oddsCtx: oddsCtx, betterOdds: betterOdds, cwt: cwt, __pool: POOL };
}
if (typeof module !== "undefined") module.exports = makePackEngine;

