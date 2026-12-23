(function () {
  var PE = makePackEngine(window.PACK_DATA), SL = PE.SL;
  var root = document.getElementById("papp");
  var FX = window.SDFX, PK = window.SDPark, SAVE = "sd.packs", landed = false;
  var P;
  var TIERNAME = { C: "Common", A: "All-Star", R: "Reliever of the Year", H: "Hall of Fame" };
  var LIMIT = window.PACK_DATA.limit || 10, LASTFILL = window.PACK_DATA.lastFill || { 1: 0.75, 2: 0.25, 3: 0.05 };
  function pct(k) { return Math.round(100 * (LASTFILL[k] || 0)); }
  /* cards that must fit different open spots: 1 per pack, need2 (default 1) in the next-to-last pack when 2+ spots are open */
  function needFor(leftIncl) { var o = openSlots().length; return leftIncl === 2 && o >= 2 ? Math.min(window.PACK_DATA.need2 || 1, o) : 1; }
  function fresh() { return { picks: [], pack: null, pending: null, stage: "sealed", packs: 0, left: LIMIT, done: false, forfeit: false, just: null, msg: "" }; }
  /* the draft in progress is kept on this device, so a reload or a closed tab picks up where it left off */
  function store() { try { if (P.done || !P.packs) localStorage.removeItem(SAVE); else localStorage.setItem(SAVE, JSON.stringify(P, function (k, v) { return k === "anim" || k === "turning" || k === "pop" || k === "zoom" ? undefined : v; })); } catch (e) {} }
  function restore() { try { var x = JSON.parse(localStorage.getItem(SAVE) || "null"); if (!x || !x.picks) return null; if (x.stage === "ripping") x.stage = "open"; x.busy = false; x.zoom = null; return x; } catch (e) { return null; } }
  /* binder key for a card: Hall of Fame cards belong to the decade of their season */
  function cardKey(c) { var M = window.CARD_IMG, k = c.t === "H" && c.y ? Math.floor(c.y / 10) * 10 + "|" + c.id : ""; if (k && M[k]) return k; k = c.dec + "|" + c.id; return M[k] ? k : ""; }
  function thumb(c) { var k = cardKey(c); return k ? encodeURIComponent(window.CARD_IMG[k].slice(2).split("|")[0]) : ""; }
  /* the next pack is dealt while it is still sealed, so its pictures can be ready before it opens */
  function preload(cards) { cards.forEach(function (c) { var f = thumb(c); if (f) { new Image().src = "cards/t/" + f; } }); }
  /* better-player odds: on by default, remembered in this browser when storage works */
  var SHOWODDS = true;
  try { SHOWODDS = window.localStorage.getItem("p162odds") !== "off"; } catch (e) {}
  function setOdds(on) { SHOWODDS = on; try { window.localStorage.setItem("p162odds", on ? "on" : "off"); } catch (e) {} }
  var OC = null;
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function openSlots() { var f = {}; P.picks.forEach(function (p) { f[p.slot] = 1; }); return SL.filter(function (s) { return !f[s]; }); }
  function drafted() { var d = {}; P.picks.forEach(function (p) { d[p.id] = 1; }); return d; }
  function lastName(n) { var w = n.split(" "), x = w[w.length - 1]; if (/^(Jr\.?|Sr\.?|II|III|IV)$/i.test(x) && w.length > 1) x = w[w.length - 2]; return x; }
  function rt(v) { var s = Number(v).toFixed(3); return s.charAt(0) === "0" ? s.slice(1) : s; }
  function tierLabel(c) { return c.t === "M" ? c.tag.split(",")[0] : TIERNAME[c.t]; }
  function takenCount() { return P.pack ? Object.keys(P.pack.taken).length : 0; }

  /* sealed wrapper for the decade of the pack about to be ripped; ids get a unique prefix per render */
  function packDec() { return P.pack && P.stage !== "sealed" ? P.pack.dec : (P.pending ? P.pending.dec : 1980); }
  function packSvg() {
    var dec = packDec(), s = window.SD_PACK && (window.SD_PACK[dec] || window.SD_PACK[1980]);
    return s ? s.replace(/__P__/g, "pk" + dec) : '<svg viewBox="0 0 240 340" class="foil"><rect x="18" y="16" width="204" height="310" rx="8" fill="#c9242b"/></svg>';
  }
  /* face-down card: that decade's cardboard back */
  function backCover(c) {
    var s = window.SD_BACK && (window.SD_BACK[P.pack.dec] || window.SD_BACK[1980]);
    if (!s) return '<div class="cover"></div>';
    s = s.replace(/__P__/g, "cb" + c.uid);
    if (!window.CARD_IMG) s = s.replace("<svg viewBox", '<svg preserveAspectRatio="none" viewBox');
    return '<div class="cover">' + s + '</div>';
  }
  function fmtS(c) {
    var st = c.s;
    if (c.k === "H") return [["H", st[0]], ["AVG", rt(st[1])], ["OBP", rt(st[2])], ["OPS", rt(st[3])], ["HR", st[4]], ["RBI", st[5]], ["SB", st[6]], ["R", st[7]], ["oWAR", st[8] == null ? "n/a" : st[8].toFixed(1)], ["dWAR", st[9] == null ? "n/a" : st[9].toFixed(1)]];
    return [["W", st[0]], ["L", st[1]], ["ERA", st[2].toFixed(2)], ["WHIP", st[3].toFixed(2)], ["SO", st[4]], ["SV", st[5]], ["WAR", st[6].toFixed(1)]];
  }
  function metal(c) { return c.t === "M" ? (/MVP/.test(c.tag) ? "mvp" : "cy") : { C: "base", A: "silver", R: "bronze", H: "gold" }[c.t]; }
  var IMGASP = { g: "848 / 1264", c: "1200 / 1390" }, imgFailed = {};
  function imgFor(c) {
    var M = window.CARD_IMG; if (!M || imgFailed[c.uid]) return null;
    var v = (c.t === "H" && c.y ? M[Math.floor(c.y / 10) * 10 + "|" + c.id] : null) || M[c.dec + "|" + c.id];
    if (!v) return null;
    var parts = v.slice(2).split("|"), dec = +(parts[0].split("_")[1] || "0s").slice(0, -1);
    return { src: (P && P.zoom ? "cards/" : "cards/t/") + encodeURIComponent(parts[0]), th: "cards/t/" + encodeURIComponent(parts[0]), kind: v.charAt(0), asp: IMGASP[v.charAt(0)], team: parts[1] || "", dec: dec };
  }
  function eraClass(dec) { return dec < 1940 ? "e1" : dec < 1960 ? "e2" : dec < 1980 ? "e3" : "e4"; }
  window.__cardImgFail = function (uid) { if (imgFailed[uid]) return; imgFailed[uid] = 1; if (P && P.pack) render(); };
  function frontHtml(c, best) {
    var im = imgFor(c);
    if (im && im.kind === "c") {
      var mt1 = metal(c), rare1 = c.t !== "C", posTxt = c.sl.join("/");
      return '<div class="fr hs m-' + mt1 + '"><div class="hsin ' + eraClass(im.dec) + '"><div class="hsart ' + (im.dec < 1940 ? "s1" : im.dec < 1970 ? "s2" : "s3") + '"><img src="' + im.src + '" alt="' + esc(c.n) + ' card" draggable="false" onerror="window.__cardImgFail(' + c.uid + ')"></div>' +
        '<div class="hstm"><span>' + esc(im.team) + '</span></div><div class="hsnm"><span class="hspos">' + esc(posTxt) + '</span><span class="hsname">' + esc(c.n.toUpperCase()) + '</span></div></div>' +
        (rare1 ? '<div class="ptag s-' + mt1 + '">' + esc(tierLabel(c)) + '</div>' : '') + '<div class="rtb">' + Math.round(best * 100) + '</div></div>';
    }
    if (im) {
      var mt0 = metal(c), rare0 = c.t !== "C";
      return '<div class="fr pic m-' + mt0 + '"><img src="' + im.src + '"' + (P.zoom ? ' style="background-image:url(' + im.th + ')"' : "") + ' width="848" height="1264" alt="' + esc(c.n) + ' card" draggable="false" onerror="window.__cardImgFail(' + c.uid + ')">' +
        (rare0 ? '<div class="ptag s-' + mt0 + '">' + esc(tierLabel(c)) + '</div>' : '') + '<div class="rtb">' + Math.round(best * 100) + '</div>' + (rare0 ? '<span class="holo h-' + mt0 + '"></span>' : "") + '</div>';
    }
    var A = window.PackArt, L = A.look(c, c.dec), mt = metal(c), hatTxt = A.lum(L.hat) > 150 ? "#1b1b1b" : "#fff";
    var pos = c.k === "H" ? c.p.split(",")[0] : c.k, rare = c.t !== "C";
    var sub = A.nick(c.tm) + " - " + (c.y ? String(c.y) + (c.t === "H" ? " best season" : "") : c.dec + "s avg");
    return '<div class="fr m-' + mt + '"><div class="in">' + A.portrait(c, c.dec) +
      (rare ? '<div class="splash s-' + mt + '"><span>' + esc(tierLabel(c)) + '</span></div>' : '') +
      '<div class="rtb' + (rare ? ' low' : '') + '">' + Math.round(best * 100) + '</div>' +
      '<div class="nm" style="background:' + L.hat + ';border-color:' + L.trim + '"><span class="ps" style="border-color:' + L.trim + ';color:' + (A.lum(L.hat) > 200 ? "#1b1b1b" : L.hat) + '">' + esc(pos) + '</span>' +
      '<span class="nmt"><b>' + esc(c.n.toUpperCase()) + '</b><i style="color:' + hatTxt + '">' + esc(sub) + '</i></span></div></div></div>';
  }
  function backHtml(c) {
    var st = fmtS(c), mt = metal(c), open = PE.openMap(openSlots());
    var slots = c.sl.map(function (s, j) { return '<span class="rs2' + (open[s] ? " on" : "") + '">' + s + ' ' + Math.round(c.r[j] * 100) + '</span>'; }).join("");
    return '<div class="bk era-' + P.pack.dec + ' m-' + mt + '"><div class="in2"><div class="bk-h"><b>' + esc(c.n.toUpperCase()) + '</b><span>' + esc(c.tm) + (c.lg === "NeL" ? " (Negro Leagues)" : c.lg === "NPB" ? " (Japan)" : "") + ' - ' + esc(c.p.split(",").join(", ")) + '</span></div>' +
      '<div class="bk-t">' + ((c.t === "C" || c.t === "A") ? esc(tierLabel(c)) + ' - ' : '') + esc(c.tag) + '</div>' +
      '<table class="bk-s"><tbody>' + st.map(function (x) { return '<tr><td>' + x[0] + '</td><td>' + x[1] + '</td></tr>'; }).join("") + '</tbody></table>' +
      '<div class="bk-r"><em>Ratings by spot</em>' + slots + '</div><div class="bk-f">' + P.pack.dec + 's pack. Per 162 games.' + (c.lg === "NeL" ? " Negro Leagues stats." : c.lg === "NPB" ? " NPB stats. No WAR on record." : "") + '</div></div></div>';
  }
  /* when this pack must fill a minimum, only offer spots that still let the rest of that minimum fit */
  function safeSlot(c, slot) {
    var need = P.pack.need || 1, rem = need - takenCount();
    if (rem <= 1) return true;
    var open = PE.openMap(openSlots()); delete open[slot];
    var rest = P.pack.cards.filter(function (x) { return x.uid !== c.uid && !P.pack.taken[x.uid]; });
    return PE.cover(rest, open).n >= rem - 1;
  }
  function cardHtml(c, i) {
    var open = PE.openMap(openSlots()), taken = P.pack.taken[c.uid], fit = PE.fitSlots(c, open), cs = P.pack.cs[c.uid] || 0;
    var best = 0; c.r.forEach(function (r, j) { if ((taken ? c.sl[j] === taken : open[c.sl[j]]) && r > best) best = r; });
    if (!best) best = Math.max.apply(null, c.r);
    var h = '<div class="cw' + (P.pack.anim && !FX.still() ? " fresh" : "") + (taken ? " took" : "") + '" style="--i:' + i + '"><div class="cs' + (P.pack.pop === c.uid ? " pop" : "") + '"' + (window.CARD_IMG ? ' style="aspect-ratio:848 / 1264"' : '') + ' data-pc="' + c.uid + '" role="button" tabindex="0" aria-label="' + (cs === 0 ? "Reveal card" : "Flip card") + '">';
    if (cs === 0) h += backCover(c);
    else if (cs === 1) h += frontHtml(c, best);
    else h += backHtml(c);
    if (cs > 0 && P.pack.fresh && P.pack.fresh[c.uid]) h += '<span class="newc">New</span>';
    h += '</div>';
    if (cs > 0) {
      if (taken) h += '<div class="pc-done">Drafted at ' + taken + '</div>';
      else if (!fit.length) h += '<div class="pc-none">No open spot</div>';
      else {
        h += picksHtml(c, fit);
      }
      h += '<div class="pc-hint">' + (cs === 1 ? "Tap card for stats" : "Tap card for front") + '</div>';
    }
    return h + '</div>';
  }

  /* draft buttons for card c at the open spots it fits; advice: under 50% chance of a better one later = draft now; 50-79 = toss-up; 80+ = can wait */
  function picksHtml(c, fit) {
    var ok = fit.filter(function (j) { return safeSlot(c, c.sl[j]); });
    return '<div class="pk-lbl">Draft at (rating there)</div><div class="picks">' + ok.map(function (j) {
      var rr = Math.round(c.r[j] * 100), lbl = 'Draft at ' + c.sl[j] + ', rating ' + rr;
      if (!OC) return '<div class="pick"><button class="draft" data-pt="' + c.uid + '" data-ps="' + c.sl[j] + '" aria-label="' + lbl + '"><b>' + c.sl[j] + '</b> <span>' + rr + '</span></button></div>';
      /* the button fills left to right with how strongly to take him now: full and green = a better one is unlikely, short and red = a better one is likely later */
      var o = PE.betterOdds(OC, c.sl[j], c.r[j], P.left), f = Math.max(0.08, 1 - o), hue = Math.round(120 * f);
      var v = o < 0.5 ? ["go", "Draft now", "A better one is unlikely"] : o < 0.8 ? ["mid", "Toss-up", "Could go either way"] : ["wait", "Can wait", "A better one is likely later"];
      return '<div class="pick ' + v[0] + '"><button class="draft meter" style="--f:' + Math.round(f * 100) + '%;--c:hsl(' + hue + ',62%,62%)" data-pt="' + c.uid + '" data-ps="' + c.sl[j] + '" aria-label="' + lbl + '. ' + v[1] + ': ' + v[2] + '"><b>' + c.sl[j] + '</b> <span>' + rr + '</span></button>' +
        '<span class="vd"><b>' + v[1] + '</b><i>' + v[2] + '</i></span></div>';
    }).join("") + '</div>';
  }
  /* phone portrait: cards sit three across, so a revealed card opens big in a zoom view instead of flipping in place */
  function compact() { return !!(window.matchMedia && window.matchMedia("all").matches); }
  function zoomHtml() {
    var c = P.pack && P.pack.cards.filter(function (x) { return String(x.uid) === String(P.zoom); })[0];
    if (!c) { P.zoom = null; return ""; }
    var open = PE.openMap(openSlots()), taken = P.pack.taken[c.uid], fit = PE.fitSlots(c, open), best = 0;
    c.r.forEach(function (r, j) { if ((taken ? c.sl[j] === taken : open[c.sl[j]]) && r > best) best = r; });
    if (!best) best = Math.max.apply(null, c.r);
    var h = '<div class="pzoom" role="dialog" aria-modal="true" aria-label="' + esc(c.n) + '"><div class="pzbox"><div class="cs pzcard tilt"' + (window.CARD_IMG ? ' style="aspect-ratio:848 / 1264"' : '') + ' data-pzf="1" role="button" tabindex="0" aria-label="Flip card">' +
      (P.zside ? backHtml(c) : frontHtml(c, best)) + '<span class="glare"></span></div>';
    if (taken) h += '<div class="pc-done">Drafted at ' + taken + '</div>';
    else if (!fit.length) h += '<div class="pc-none">No open spot</div>';
    else h += picksHtml(c, fit);
    return h + '<div class="pzbtns"><button class="btn" data-pa="zflip">' + (P.zside ? "Card front" : "Stats") + '</button><button class="btn" data-pa="zclose">Close</button></div></div></div>';
  }

  function sealedNote(left) {
    if (P.left === 1) {
      if (left > 3) return '<span class="last">Last pack:</span> 3 cards cannot fill ' + left + ' spots. Forfeit.';
      return '<span class="last">Last pack:</span> ' + pct(left) + '% chance to fill ' + (left === 1 ? 'your last spot' : 'all ' + left) + '. Empty spots forfeit.';
    }
    var before = P.left - 1, extra = left - before;
    if (left > 3 * P.left) return '<span class="last">Not enough packs left to finish.</span>';
    return (extra <= 0 ? 'On pace: 1 card per pack finishes before the last pack.' : 'To skip the last-pack gamble, take ' + extra + ' extra card' + (extra === 1 ? '' : 's') + ' (a 2nd or 3rd from a pack).') +
      ' Last pack odds: ' + pct(1) + '% to fill 1 spot, ' + pct(2) + '% for 2.';
  }
  function packPanel() {
    var n = P.picks.length, left = 11 - n, h = '<div class="spin"><div class="round"><span>Packs left <b>' + P.left + '</b> of ' + LIMIT + '</span><span>' + left + ' spot' + (left === 1 ? "" : "s") + ' to fill</span></div>';
    h += '<div class="pmeter" aria-hidden="true">' + Array.apply(null, Array(LIMIT)).map(function (_, i) { return '<i class="' + (i < P.left ? "on" : "") + '"></i>'; }).join("") + '</div>';
    var openNow = PE.openMap(openSlots());
    h += '<div class="slots" aria-label="Open spots">' + SL.map(function (sl) { return '<span class="' + (openNow[sl] ? "o" : "f") + '">' + sl + '</span>'; }).join("") + '</div>';
    h = h.replace('</span></div><div class="pmeter"', '</span><button class="mini sadv' + (SHOWODDS ? ' on' : '') + '" data-pa="odds" aria-pressed="' + SHOWODDS + '">Advice ' + (SHOWODDS ? 'on' : 'off') + '</button></div><div class="pmeter"');
    if (P.stage === "sealed") {
      if (!P.pending && P.left > 0) { P.pending = PE.dealPack(openSlots(), drafted(), Math.random, null, needFor(P.left), P.left === 1); preload(P.pending.cards); }
      h += '<div class="packbox"><div class="packbtn" id="packdrag" role="button" tabindex="0" aria-label="' + packDec() + 's pack. Swipe across the top to open">' + packSvg() + '<div class="swipe">Swipe the top to rip</div></div></div><div class="actions"><button class="btn go" data-pa="rip">Rip it open</button>' +
        '<p class="note">' + (P.msg ? '<span class="last">' + esc(P.msg) + '</span> ' : "") + sealedNote(left) + '</p></div>';
    } else if (P.stage === "ripping") {
      h += '<div class="packbox"><div class="packbtn rip"><span class="burst"></span>' + packSvg() + '</div></div><p class="note" style="text-align:center">Opening...</p>';
    } else {
      var hidden = P.pack.cards.some(function (c) { return !(P.pack.cs[c.uid]); });
      if (SHOWODDS && P.left > 0) { var gone = drafted(); P.pack.cards.forEach(function (c) { gone[c.id] = 1; }); OC = PE.oddsCtx(openSlots(), gone); } else OC = null;
      var inPack = P.pack.cards.filter(function (c) { return !P.pack.taken[c.uid]; });
      h += '<div class="banner">' + P.pack.dec + 's pack' + (P.left === 0 ? ' - last pack' : '') + '</div>';
      h += '<p class="legend lg-long">Buttons: spots he can play, rated 0 to 100 against all decades.' +
        (SHOWODDS && P.left > 0 ? ' %: chance of a better one later. <span class="go">Draft now</span> under 50%, <span class="mid">Toss-up</span> 50 to 79%, <span class="wait">Can wait</span> 80%+.' : '') + '</p>';
      h += '<p class="legend lg-short">' + (hidden ? 'Tap a card to reveal it. ' : 'Tap a card to see it big. ') + 'Buttons: spot and rating there' +
        (SHOWODDS && P.left > 0 ? '. Full and green: take him now. Short and red: a better one is likely later.' : '.') + '</p>';
      h += '<div class="cards">' + (inPack.length ? inPack.map(cardHtml).join("") : '<p class="note" style="text-align:center;width:100%">All 3 cards drafted.</p>') + '</div><div class="actions pact">';
      if (hidden) h += '<button class="btn" data-pa="revealall">Reveal all</button>';
      var k = takenCount(), lastPack = P.left === 0, fitsLeft = P.pack.cards.some(function (c) { return !P.pack.taken[c.uid] && PE.fitSlots(c, PE.openMap(openSlots())).length; });
      if (k > 0) h += '<button class="btn" data-pa="undo">Undo</button>';
      if (!lastPack) h += '<button class="btn go" data-pa="next">' + (k >= 1 ? 'Next pack' : 'Pass') + ' <small>(' + P.left + ' left)</small></button>';
      else h += '<button class="btn go" data-pa="finish">Finish draft</button>';
      var msg, need = P.pack.need || 1, rem = need - k, opn = openSlots().length;
      if (lastPack) {
        if (!fitsLeft && opn) msg = '<span class="last">' + (k ? 'No more cards fit your open spots.' : 'No card in this pack fits your open spot' + (opn === 1 ? '' : 's') + '.') + '</span> Finish to end the draft (forfeit: ' + opn + ' empty).';
        else if (rem > 1 && k > 0 && !fitsLeft) msg = 'Tap Undo and try a different spot.';
        else msg = 'Last pack: take what you need, then finish.';
      } else {
        var after = P.left - 1, extra = opn - after;
        msg = (k === 0 ? 'Take any that fit, or pass. Cards you leave are gone.' : 'Take more, or move on.') +
          (opn > 3 * P.left ? ' <span class="last">Not enough packs left to finish.</span>' : (extra -= (k === 0 ? 1 : 0)) <= 0 ? '' :
            ' To skip the last-pack gamble: ' + extra + ' extra card' + (extra === 1 ? '' : 's') + ' (a 2nd or 3rd from a pack).');
      }
      h += '</div><p class="note">' + msg + '</p>';
    }
    return h + '</div>';
  }

  function parkHtml() {
    var by = {}; P.picks.forEach(function (p) { by[p.slot] = p; });
    var ready = {};
    if (P.pack && P.stage === "open") { var om = PE.openMap(openSlots()); P.pack.cards.forEach(function (c) { if (!P.pack.taken[c.uid] && P.pack.cs[c.uid]) PE.fitSlots(c, om).forEach(function (j) { ready[c.sl[j]] = 1; }); }); }
    return PK.html(SL.map(function (s) {
      var p = by[s];
      if (p) return { s: s, name: lastName(p.name), full: p.name, sub: String(Math.round(p.r * 100)), file: p.file, cls: "mt-" + (p.mt || "base") + (P.just === s ? " just" : "") };
      return { s: s, cls: P.done ? "empty" : ready[s] ? "ready" : "", txt: P.done ? "Empty" : "Open" };
    }), P.done ? (P.forfeit ? "FORFEIT" : "FINAL") : "STACKED DECK", P.done && !P.forfeit ? "162 GAMES" : P.picks.length + " OF 11 IN", "pa");
  }

  function score() { return PE.score(P.picks.map(function (p) { return p.z; })); }
  function resultHtml() {
    if (P.forfeit) return '<div class="result"><div class="score"><div class="rec ff">FORFEIT</div><div class="tier">Roster incomplete</div>' +
      '<div class="sum">' + P.picks.length + ' of 11 spots filled with ' + LIMIT + ' packs</div></div>' +
      '<div class="actions"><button class="btn go" data-pa="again">Play again</button><button class="btn" data-pa="copy" id="pcopy">Copy text</button></div></div>';
    var w = PE.winsFromScore(score()), l = 162 - w, m = 0; P.picks.forEach(function (p) { m += p.r; }); m = m / P.picks.length * 100;
    return '<div class="result">' + (P.best ? '<div class="banner">New personal best</div>' : "") + '<div class="score" id="pscore"><div class="rec">' + w + '<i>-</i>' + l + '</div><div class="tier">' + PE.tier(w) + '</div>' +
      '<div class="sum">Lineup rating ' + m.toFixed(1) + ' out of 100 - ' + P.packs + ' of ' + LIMIT + ' packs used</div></div>' +
      '<div class="actions"><button class="btn go" data-pa="again">Play again</button><button class="btn" data-pa="share" id="pshare">Share</button><button class="btn" data-pa="copy" id="pcopy">Copy text</button></div></div>';
  }
  function tableHtml() {
    var by = {}; P.picks.forEach(function (p) { by[p.slot] = p; });
    var rows = SL.map(function (s) {
      var p = by[s];
      if (!p) return '<tr><td><b>' + s + '</b></td><td><span class="sub">Empty</span></td><td class="n">-</td></tr>';
      return '<tr><td><b>' + s + '</b></td><td>' + esc(p.name) + '<span class="sub">' + esc(p.tierLabel) + ', ' + esc(p.tag) + ', ' + p.dec + 's pack</span></td><td class="n">' + Math.round(p.r * 100) + '</td></tr>';
    }).join("");
    return '<div class="scroll"><table><thead><tr><th>Spot</th><th>Player</th><th class="n">Rating</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
  }
  function resultText() {
    var by = {}; P.picks.forEach(function (p) { by[p.slot] = p; });
    var head = P.forfeit ? "Stacked Deck Packs: FORFEIT (" + P.picks.length + " of 11 spots filled)" : (function () { var w = PE.winsFromScore(score()); return "Stacked Deck Packs: " + w + "-" + (162 - w) + " (" + PE.tier(w) + ")"; })();
    return head + "\n" + SL.map(function (s) { var p = by[s]; if (!p) return s + " (empty)"; return s + " " + p.name + " (" + p.tierLabel + ", " + p.dec + "s)"; }).join("\n");
  }

  /* local build: check once that the card images load from the folder next to this file */
  if (window.CARD_IMG) {
    var k0 = Object.keys(window.CARD_IMG)[0], v0 = window.CARD_IMG[k0], pr = new Image();
    pr.onload = function () { window.__imgOK = true; if (P) render(); };
    pr.onerror = function () { window.__imgOK = false; if (P) render(); };
    pr.src = "cards/t/" + encodeURIComponent(v0.slice(2).split("|")[0]);
  }
  function render() {
    var head = '<div class="top"><h1 class="brand">' + (window.SD_LOGO || 'Stacked Deck') + '<small>Packs</small></h1><span class="topb"><button class="mini' + (SHOWODDS ? ' on' : '') + '" data-pa="odds" aria-pressed="' + SHOWODDS + '">Advice: ' + (SHOWODDS ? 'on' : 'off') + '</button><button class="mini" data-pa="help">How it works</button></span></div>';
    if (window.CARD_IMG) head += window.__imgOK === false ? '<p class="imgnote bad">Your card images are not loading, so cards use the built-in drawings. Open <b>index.html</b> from the <b>Stacked Deck</b> folder in Chrome or Edge, with the <b>cards</b> folder next to it.</p>' :
      (window.__imgOK ? '<p class="imgnote ok">Your card images are on.</p>' : '<p class="imgnote">Checking your card images...</p>');
    var main = P.done ? resultHtml() : packPanel(), tbl = P.done ? tableHtml() : "";
    root.innerHTML = head + (PK.wide.matches ? PK.cols(main + tbl, parkHtml()) : main + parkHtml() + tbl) + (P.zoom && P.stage === "open" ? zoomHtml() : "");
    document.documentElement.classList.toggle("pz-on", !!(P.zoom && P.stage === "open"));
    if (P.stage !== "ripping") store();
    if (landed) { landed = false; if (!P.forfeit) FX.season(document.getElementById("pscore"), PE.winsFromScore(score())); else FX.snd("aww"); }
    if (P.pack && P.pack.anim) { var pk = P.pack; setTimeout(function () { pk.anim = false; }, 2400); }
  }
  function wrap() {
    landed = true; var w = P.forfeit ? null : PE.winsFromScore(score());
    P.best = window.SDProf.finish({ m: "p", w: w, t: w == null ? "Roster incomplete" : PE.tier(w), decs: P.picks.map(function (p) { return p.dec; }), packs: P.packs });
  }
  /* a card is turned face up: sound, binder entry, and a moment for the rare ones */
  function reveal(c) {
    var isNew = window.SDProf.pull(cardKey(c), c.t === "H"); if (isNew) P.pack.fresh[c.uid] = 1;
    if (c.t === "H") { FX.confetti(110, ["#ffe27a", "#f4b73a", "#fff7da", "#c79a1c"]); FX.hap([20, 40, 60]); FX.note({ icon: '<img src="cards/t/' + thumb(c) + '" alt="">', kick: "Hall of Fame", text: c.n, snd: "legend", cls: "gold" }); }
    else if (c.t === "M" || c.t === "R") FX.snd("rare");
  }
  function deal() {
    if (P.left <= 0 || P.stage !== "sealed") return;
    P.left--; P.packs++;
    var d = P.pending || PE.dealPack(openSlots(), drafted(), Math.random, null, needFor(P.left + 1), P.left === 0);
    P.pending = null;
    P.pack = { dec: d.dec, cards: d.cards, taken: {}, cs: {}, anim: true, pop: null, need: d.need, order: [] };
    P.pack.fresh = {}; preload(P.pack.cards);
    P.stage = "ripping"; store(); render(); FX.snd("rip"); FX.hap([10, 30, 20]);
    setTimeout(function () { P.stage = "open"; render(); }, FX.still() ? 0 : 1100);
  }
  function act(a) {
    if (a !== "rip" && a !== "revealall" && a !== "zflip") FX.snd("tap");
    if (a === "rip" && P.stage === "sealed" && P.left > 0) deal();
    else if (a === "undo" && P.stage === "open" && P.pack.order.length) { var u = P.pack.order.pop(); delete P.pack.taken[u]; P.picks.pop(); render(); }
    else if (a === "finish" && P.stage === "open" && P.left === 0) { P.zoom = null; P.done = true; P.forfeit = openSlots().length > 0; P.stage = "sealed"; P.pack = null; wrap(); render(); window.scrollTo(0, 0); }
    else if (a === "next" && P.stage === "open" && P.left > 0 && !P.busy) { P.zoom = null; P.pack = null; P.stage = "sealed"; P.msg = ""; render(); window.scrollTo(0, 0); }
    else if (a === "odds") { setOdds(!SHOWODDS); render(); }
    else if (a === "zclose") { P.zoom = null; render(); }
    else if (a === "zflip" && P.zoom) { P.zside = !P.zside; FX.snd("flip"); render(); }
    else if (a === "share") {
      var by = {}, w = PE.winsFromScore(score()); P.picks.forEach(function (p) { by[p.slot] = p; });
      window.SDProf.share({ mode: "Rip Packs draft", rec: w + "-" + (162 - w), tier: PE.tier(w), text: "I went " + w + "-" + (162 - w) + " in Stacked Deck Rip Packs.", spots: SL.map(function (s) { var p = by[s]; return { s: s, name: lastName(p.name), sub: p.dec + "s, " + Math.round(p.r * 100), file: p.file }; }) }, document.getElementById("pshare"));
    }
    else if (a === "revealall" && P.pack) { P.pack.anim = false; 
      var hid = P.pack.cards.filter(function (c) { return !P.pack.cs[c.uid]; }), pk = P.pack;
      if (FX.still()) { hid.forEach(function (c) { pk.cs[c.uid] = 1; reveal(c); }); render(); }
      else hid.forEach(function (c, i) { setTimeout(function () { if (P.pack === pk && !pk.cs[c.uid]) flip(c.uid); }, i * 260); });
    }
    else if (a === "again") { P = fresh(); render(); window.scrollTo(0, 0); }
    else if (a === "help") document.getElementById("phelp").showModal();
    else if (a === "copy") { var t = resultText(), b = document.getElementById("pcopy"); try { navigator.clipboard.writeText(t).then(function () { b.textContent = "Copied"; }); } catch (e) { b.textContent = "Copy failed"; } }
  }
  function take(uid, slot) {
    if (P.stage !== "open" || !P.pack || P.busy) return;
    var c = P.pack.cards.filter(function (x) { return String(x.uid) === String(uid); })[0];
    if (!c || P.pack.taken[c.uid] || !P.pack.cs[c.uid]) return;
    var open = PE.openMap(openSlots()); if (!open[slot]) return;
    if (P.zoom) { P.zoom = null; var zv = root.querySelector(".pzoom"); if (zv) zv.remove(); document.documentElement.classList.remove("pz-on"); }
    var j = c.sl.indexOf(slot); if (j < 0) return;
    var commit = function () {
      P.busy = false;
      P.picks.push({ slot: slot, id: c.id, name: c.n, dec: P.pack.dec, tag: c.tag, tierLabel: tierLabel(c), r: c.r[j], z: c.z[j], file: thumb(c), mt: metal(c) }); FX.snd("draft"); FX.hap(15);
      P.pack.taken[c.uid] = slot; P.pack.order.push(c.uid); P.pack.anim = false; P.just = slot;
      if (P.picks.length >= SL.length) { P.done = true; P.stage = "sealed"; wrap(); }
      render(); P.just = null;
    };
    var el = root.querySelector('[data-pc="' + c.uid + '"]'), cw = el && el.closest(".cw");
    if (cw && !FX.still()) { P.busy = true; cw.classList.add("fly"); setTimeout(commit, 330); } else commit();
  }
  function flip(uid) {
    if (P.stage !== "open" || !P.pack) return;
    var el = root.querySelector('[data-pc="' + uid + '"]'); P.pack.anim = false;
    var cur = P.pack.cs[uid] || 0, nxt = cur === 0 ? 1 : (cur === 1 ? 2 : 1);
    if (cur > 0 && compact()) { P.zoom = uid; P.zside = false; FX.snd("flip"); render(); return; }
    var cd = P.pack.cards.filter(function (x) { return String(x.uid) === String(uid); })[0], pk = P.pack; if (pk.turning && pk.turning[uid]) return; (pk.turning = pk.turning || {})[uid] = 1; FX.snd("flip");
    var go = function () { if (P.pack !== pk) return; delete pk.turning[uid]; pk.cs[uid] = nxt; pk.pop = uid; if (nxt === 1 && cur === 0) reveal(cd); render(); pk.pop = null; };
    if (el && !FX.still()) { el.classList.add("swap"); setTimeout(go, 220); } else go();
  }
  /* swipe to rip: drag the foil top sideways */
  var drag = null;
  PK.onWide(function () { if (P && P.stage !== "ripping") render(); });
  root.addEventListener("pointerdown", function (e) {
    var pk = e.target.closest("#packdrag"); if (!pk || P.stage !== "sealed") return;
    drag = { x: e.clientX, w: pk.getBoundingClientRect().width, top: pk.querySelector(".pk-top"), dx: 0 };
    try { pk.setPointerCapture(e.pointerId); } catch (x) {}
    pk.classList.add("dragging");
  });
  root.addEventListener("pointermove", function (e) {
    if (!drag) return;
    drag.dx = Math.max(0, e.clientX - drag.x);
    drag.top.style.transform = "translate(" + drag.dx + "px," + (-drag.dx * 0.18) + "px) rotate(" + (drag.dx * 0.1) + "deg)";
  });
  function endDrag() {
    if (!drag) return;
    var d = drag; drag = null;
    var pk = root.querySelector("#packdrag"); if (pk) pk.classList.remove("dragging");
    if (d.dx > d.w * 0.4) deal(); else { d.top.style.transform = ""; }
  }
  root.addEventListener("pointerup", endDrag); root.addEventListener("pointercancel", endDrag);
  root.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && P.zoom) { act("zclose"); return; }
    if ((e.key === "Enter" || e.key === " ") && e.target.closest("#packdrag")) { e.preventDefault(); act("rip"); }
    else if ((e.key === "Enter" || e.key === " ") && e.target.dataset && e.target.dataset.pc) { e.preventDefault(); flip(e.target.dataset.pc); }
  });
  document.addEventListener("click", function (e) {
    if (e.target.classList && e.target.classList.contains("pzoom")) { act("zclose"); return; }
    if (e.target.closest("[data-pzf]") && root.contains(e.target) && !e.target.closest("button")) { act("zflip"); return; }
    var cc = e.target.closest("[data-pc]");
    if (cc && root.contains(cc) && !e.target.closest("button")) { flip(cc.dataset.pc); return; }
    var t = e.target.closest("[data-pa],[data-pt]");
    if (root.hidden || !t || !root.contains(t)) return;
    if (t.dataset.pa) act(t.dataset.pa); else take(t.dataset.pt, t.dataset.ps);
  });
  document.getElementById("phelpClose").addEventListener("click", function () { document.getElementById("phelp").close(); });
  document.getElementById("ghelpClose").addEventListener("click", function () { document.getElementById("ghelp").close(); });
  window.__packStart = function () { if (!P) { P = restore() || fresh(); render(); if (P.pack) preload(P.pack.cards); } };
  window.__packNew = function () { P = fresh(); render(); };
})();