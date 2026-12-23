(function () {
  var E = makeEngine(window.GAME_DATA), SL = E.SL, T = E.T;
  var app = document.getElementById("app");
  var FX = window.SDFX, PK = window.SDPark, SAVE = "sd.classic", JUST = null, landed = false;
  var S;
  var SORTS = [["AUTO", "Sort: sWAR"], ["AVG", "Batting average"], ["OBP", "On-base %"], ["HR", "Home runs"], ["R", "Runs"], ["RBI", "RBI"], ["SB", "Stolen bases"], ["dWAR", "Defensive WAR"],
               ["W", "Wins"], ["ERA", "ERA"], ["IP", "Innings pitched"], ["SO", "Strikeouts"], ["SV", "Saves"]];
  var ASC = { ERA: 1 };
  function fv(v) { return (v >= 0 ? "+" : "") + Number(v).toFixed(1); }
  function fresh() { return { dv: window.GAME_DATA.ver, picks: [], cur: -1, boosted: false, tl: 2, dl: 2, bl: 1, ll: 1, lotto: null, filter: "ALL", sort: "AUTO", asc: false, q: "", last: "", spinning: false, done: false, view: "roster" }; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  /* the draft in progress is kept on this device, so a reload or a closed tab picks up where it left off */
  function store() { try { if (S.done || !(S.picks.length || S.cur >= 0 || S.lotto)) localStorage.removeItem(SAVE); else localStorage.setItem(SAVE, JSON.stringify(S)); } catch (e) {} }
  function artOf(ti, pid) { var t = T[ti]; return PK.art(t[1], pid, [t[0], t[2]]); }
  function openSlots() { var f = {}; S.picks.forEach(function (p) { f[p.slot] = 1; }); return SL.filter(function (s) { return !f[s]; }); }
  function drafted() { var d = {}; S.picks.forEach(function (p) { d[p.pid] = 1; }); return d; }
  function rpOnly() { var o = openSlots(); return o.length === 1 && o[0] === "RP"; }
  function dec(ti) { return T[ti][1] + "s"; }
  function lastName(n) {
    var w = n.split(" "), x = w[w.length - 1];
    if (/^(Jr\.?|Sr\.?|II|III|IV)$/i.test(x) && w.length > 1) x = w[w.length - 2];
    return x;
  }
  function hasAnyPick() { return S.cur < 0 || E.candidates(S.cur, openSlots(), drafted(), S.boosted).length > 0; }

  function spinHtml() {
    var n = S.picks.length + 1, has = S.cur >= 0, t = has ? T[S.cur] : null, busy = S.spinning, L = S.lotto;
    var h = '<div class="spin"><div class="round"><span>Round <b>' + n + '</b> of 11</span><span>' + (11 - S.picks.length) + ' to draft</span></div>' +
      '<div class="prog" aria-hidden="true">' + SL.map(function (s, i) { return '<i' + (i < S.picks.length ? ' class="on"' : '') + '></i>'; }).join("") + '</div>';
    var tk = "Team", tv = "- - -", dk = "Decade", dv = "----", tc = "", dc = "";
    if (has) { tk = "Team" + (t[6] ? " - " + esc(t[6]) : ""); tv = esc(t[2]); dv = dec(S.cur); }
    else if (L) {
      var b = T[L.base];
      if (L.dim === "decade") { tv = "?"; dk = "Locked"; dv = dec(L.base); dc = " locked"; }
      else { tk = "Franchise locked"; tv = esc(b[2]); dv = "?"; tc = " locked"; }
    }
    h += '<div class="reels"><div class="col"><div class="reel' + tc + '" id="reelT"><span class="k">' + tk + '</span><span class="v" id="reelTv">' + tv + '</span></div>' +
         '<button class="rs" data-act="team"' + (has && S.tl && !busy ? "" : " disabled") + '>Respin (' + S.tl + ')</button></div>' +
         '<div class="col"><div class="reel dec' + dc + '" id="reelD"><span class="k">' + dk + '</span><span class="v" id="reelDv">' + dv + '</span></div>' +
         '<button class="rs" data-act="decade"' + (has && S.dl && !busy ? "" : " disabled") + '>Respin (' + S.dl + ')</button></div></div>';
    if (has && S.boosted) h += '<div class="banner">Career year view</div>';
    var lot = '<button class="btn boost lotto" data-act="lotto"' + (S.ll && !busy ? "" : " disabled") + '>Lotto spin (' + (S.ll || 0) + ')</button>';
    h += '<div class="actions">';
    if (L) {
      h += '<button class="btn go" data-act="lottoOpen"' + (busy ? " disabled" : "") + '>' + (L.dim === "decade" ? "Pick your team" : "Pick your decade") + '</button>';
      h += '<p class="note">' + (L.dim === "decade" ? "Lotto spin locked the decade. Pick any team from it." : "Lotto spin locked the franchise. Pick any of its decades.") + ' Players show after you lock it in.</p>';
    } else if (!has) {
      h += '<button class="btn go" data-act="spin"' + (busy ? " disabled" : "") + '>Spin</button>' + lot;
      h += '<p class="note">' + (S.last ? '<span class="last">' + esc(S.last) + '</span> ' : "") + (rpOnly() ? "Last spot is RP. This spin lands on a team with a 20-save reliever." : "Spin for a team and decade.") + '</p>';
    } else {
      h += '<button class="btn boost" data-act="boost"' + (S.bl && !S.boosted && !busy ? "" : " disabled") + '>Career year boost (' + S.bl + ')</button>';
      h += '<p class="note">Respins last the whole draft. Team respin keeps the decade. Decade respin keeps the team.</p>' + lot;
    }
    h += '</div>';
    if (has && !hasAnyPick()) h += '<div class="actions"><button class="btn go" data-act="free">Free spin</button><p class="note">No one on this roster fits your open spots. This spin is free.</p></div>';
    return h + '</div>';
  }

  function rosterCtl() {
    var open = openSlots();
    var f = S.filter; if (f !== "ALL" && open.indexOf(f) < 0) f = S.filter = "ALL";
    var h = '<div class="rctl"><div class="chips" role="group" aria-label="Filter by position"><button class="chip" data-filter="ALL" aria-pressed="' + (f === "ALL") + '">All</button>' +
      open.map(function (s) { return '<button class="chip" data-filter="' + s + '" aria-pressed="' + (f === s) + '">' + s + '</button>'; }).join("") + '</div>' +
      '<input class="in" id="q" type="search" placeholder="Search" value="' + esc(S.q) + '" aria-label="Search players">' +
      '<div class="rline"><select class="sel" id="sortSel" aria-label="Sort by">' + SORTS.map(function (x) { return '<option value="' + x[0] + '"' + (S.sort === x[0] ? " selected" : "") + '>' + x[1] + '</option>'; }).join("") + '</select>' +
      '<button class="dir" data-act="dir" aria-label="Sort direction"' + (S.sort === "AUTO" ? " disabled" : "") + '>' + (S.asc ? "Low-High" : "High-Low") + '</button></div>' +
      '<div class="cnt" id="cnt"></div></div>';
    return h;
  }
  function rowsHtml() {
    var open = openSlots(), f = S.filter, q = S.q.trim().toLowerCase();
    var list = E.candidates(S.cur, open, drafted(), S.boosted, false).filter(function (c) {
      return (f === "ALL" || c.elig.indexOf(f) >= 0) && (!q || c.name.toLowerCase().indexOf(q) >= 0);
    });
    var live = list.length;
    var k = S.sort, dir = S.asc ? 1 : -1;
    var KIND = { H: 0, SP: 1, RP: 2 }, AKEY = { H: "OPS", SP: "W", RP: "SV" };
    list.sort(function (a, b) {
      if (a.dead !== b.dead) return a.dead ? 1 : -1;
      if (k === "AUTO") return (b.impact - a.impact) || (b.best - a.best);
      var av = a.num[k], bv = b.num[k];
      if (av == null && bv == null) return b.best - a.best;
      if (av == null) return 1; if (bv == null) return -1;
      return (av - bv) * dir || (b.best - a.best);
    });
    var h = "";
    if (!list.length) h = '<div class="empty">No players match. Change the position filter or search.</div>';
    list.forEach(function (c) {
      var slots = c.elig.filter(function (s) { return f === "ALL" || s === f; });
      var on = k === "AUTO" ? "IMPACT" : k;
      h += '<div class="row' + (c.dead ? " dead" : "") + '"><div class="rrh">' + PK.face(artOf(S.cur, c.pid), c.name) + '<div class="rnm"><div class="name">' + esc(c.name) + '</div><div class="meta">' + esc(c.pos) + ' - ' + esc(c.tag) + (c.dead ? ' - ' + esc(c.why) : "") + '</div></div>' +
        '<div class="rsw' + (on === "IMPACT" ? " on" : "") + '"><span>sWAR</span><b>' + fv(c.impact) + '</b></div></div>' +
        '<div class="stats" style="--n:' + c.stats.length + '">' +
        c.stats.map(function (x) { return '<div class="stat' + (x[0] === on ? " on" : "") + '"><span>' + (x[2] || x[0]) + '</span><b>' + x[1] + '</b></div>'; }).join("") + '</div>' +
        (slots.length ? '<div class="picks"><span class="rdl">Draft at</span>' + slots.map(function (s) { return '<button class="draft" data-pick="' + c.pid + '" data-slot="' + s + '" aria-label="Draft ' + esc(c.name) + ' at ' + s + '">' + s + '</button>'; }).join("") + '</div>' : '') + '</div>';
    });
    return { html: h, n: live, total: list.length };
  }
  function rosterHtml() {
    if (S.cur < 0 || S.spinning) return "";
    return '<div class="roster">' + rosterCtl() + '<div class="rlist" id="rlist"></div></div>';
  }
  function fillList() {
    var el = document.getElementById("rlist"); if (!el) return;
    var r = rowsHtml(); el.innerHTML = r.html;
    var c = document.getElementById("cnt"); if (c) c.textContent = r.n + (r.n === 1 ? " player fits" : " players fit") + " your open spots - " + T[S.cur][2] + " " + dec(S.cur);
  }

  function parkHtml() {
    var by = {}; S.picks.forEach(function (p) { by[p.slot] = p; });
    var ready = {};
    if (S.cur >= 0 && !S.done) E.candidates(S.cur, openSlots(), drafted(), S.boosted).forEach(function (c) { c.elig.forEach(function (s) { ready[s] = 1; }); });
    var n = S.picks.length, h = PK.html(SL.map(function (s) {
      var p = by[s];
      if (p) return { s: s, name: lastName(p.name), full: p.name, sub: p.year ? String(p.year) : p.dec, file: p.file, cls: JUST === s ? "just" : "" };
      return { s: s, tap: !S.done, cls: (ready[s] ? "ready" : "") + (S.filter === s ? " sel" : ""), txt: ready[s] ? "Players" : "Open" };
    }), S.done ? "FINAL" : "STACKED DECK", S.done ? "162 GAMES" : n + " OF 11 IN", "ca");
    return h + (S.done ? "" : '<p class="hint">' + (S.cur < 0 ? (n ? "Spin again to fill the next spot." : "Your lineup fills in here as you draft.") : "Tap a glowing position to see who can play it.") + '</p>');
  }

  /* results page: box score of the 11 picks, team totals, and the stat lines of typical 81-81 and 162-0 teams */
  var PAR = window.GAME_DATA.par || null, LOW = { ERA: 1 };
  function r3(v) { if (v == null || isNaN(v)) return "-"; var s = Number(v).toFixed(3); return s.charAt(0) === "0" ? s.slice(1) : s; }
  function n0(v) { return v == null || isNaN(v) ? "-" : String(Math.round(v)); }
  function n1(v) { return v == null || isNaN(v) ? "-" : Number(v).toFixed(1); }
  function n2(v) { return v == null || isNaN(v) ? "-" : Number(v).toFixed(2); }
  function kindOf(p) { return p.kind || (p.slot === "SP" || p.slot === "RP" ? p.slot : "H"); }
  function teamLine() {
    var H = [], P = [];
    S.picks.forEach(function (p) { if (p.num) (kindOf(p) === "H" ? H : P).push(p.num); });
    function sum(A, k) { var s = 0; A.forEach(function (x) { s += +x[k] || 0; }); return s; }
    var ip = sum(P, "IP"), er = 0; P.forEach(function (x) { er += (+x.ERA || 0) * (+x.IP || 0) / 9; });
    return { AVG: H.length ? sum(H, "AVG") / H.length : null, OBP: H.length ? sum(H, "OBP") / H.length : null, HR: sum(H, "HR"), R: sum(H, "R"), RBI: sum(H, "RBI"), SB: sum(H, "SB"), dWAR: sum(H, "dWAR"),
      W: sum(P, "W"), L: sum(P, "L"), ERA: ip ? er * 9 / ip : null, IP: ip, SO: sum(P, "SO"), SV: sum(P, "SV") };
  }
  var HC = [["AVG", r3], ["OBP", r3], ["HR", n0], ["R", n0], ["RBI", n0], ["SB", n0], ["dWAR", n1]];
  var PC = [["W-L", function (x) { return n0(x.W) + "-" + n0(x.L); }], ["ERA", function (x) { return n2(x.ERA); }], ["IP", function (x) { return n0(x.IP); }], ["SO", function (x) { return n0(x.SO); }], ["SV", function (x) { return n0(x.SV); }]];
  function better(k, t, ref) {
    if (!ref) return false;
    if (k === "W-L") return (t.W - t.L) > (ref.W - ref.L);
    if (t[k] == null || ref[k] == null) return false;
    return LOW[k] ? t[k] < ref[k] : t[k] > ref[k];
  }
  function resultHtml() {
    var G = 0;
    S.picks.forEach(function (p) { G += p.gain; });
    var w = E.winsFromGain(G), l = 162 - w, t = teamLine();
    return '<div class="result">' + (S.best ? '<div class="banner">New personal best</div>' : "") + '<div class="score" id="cscore"><div class="rec">' + w + '<i>-</i>' + l + '</div><div class="tier">' + E.tier(w) + '</div>' +
      '<div class="sum">' + r3(t.AVG) + ' AVG, ' + n0(t.HR) + ' HR, ' + n0(t.R) + ' R, ' + n2(t.ERA) + ' ERA</div></div>' +
      '<div class="actions"><button class="btn go" data-act="again">Play again</button><button class="btn" data-act="share" id="shareBtn">Share</button><button class="btn" data-act="copy" id="copyBtn">Copy text</button></div></div>';
  }
  function winsNow() { var G = 0; S.picks.forEach(function (p) { G += p.gain; }); return E.winsFromGain(G); }
  function pcell(p) {
    return '<td class="pl"><b>' + esc(lastName(p.name)) + '</b><span class="sub"><span class="bp">' + p.slot + '</span> ' + esc(p.team) + ' ' + (p.year ? p.year : p.dec) + '</span></td>';
  }
  function boxHtml() {
    var by = {}; S.picks.forEach(function (p) { by[p.slot] = p; });
    var t = teamLine(), p81 = PAR && PAR["81"], p162 = PAR && PAR["162"];
    var hs = SL.filter(function (s) { return s !== "SP" && s !== "RP" && by[s]; }), ps = ["SP", "RP"].filter(function (s) { return by[s]; });
    function refH(lab, ref) { return '<tr class="ref"><td class="pl">' + lab + '</td>' + HC.map(function (c) { return '<td>' + c[1](ref[c[0]]) + '</td>'; }).join("") + '</tr>'; }
    function refP(lab, ref) { return '<tr class="ref"><td class="pl">' + lab + '</td>' + PC.map(function (c) { return '<td>' + c[1](ref) + '</td>'; }).join("") + '</tr>'; }
    var h = '<div class="bxw"><div class="scroll"><table class="bx"><thead><tr><th class="pl">Hitters</th>' + HC.map(function (c) { return '<th>' + c[0] + '</th>'; }).join("") + '</tr></thead><tbody>';
    hs.forEach(function (s) { var p = by[s], x = p.num || {}; h += '<tr>' + pcell(p) + HC.map(function (c) { return '<td>' + c[1](x[c[0]]) + '</td>'; }).join("") + '</tr>'; });
    h += '</tbody><tfoot><tr class="tot"><td class="pl">Your team</td>' + HC.map(function (c) { return '<td' + (better(c[0], t, p81) ? ' class="up"' : '') + '>' + c[1](t[c[0]]) + '</td>'; }).join("") + '</tr>' +
      (p81 ? refH("81-81 team", p81) : "") + (p162 ? refH("162-0 team", p162) : "") + '</tfoot></table></div>';
    h += '<div class="scroll"><table class="bx"><thead><tr><th class="pl">Pitchers</th>' + PC.map(function (c) { return '<th>' + c[0] + '</th>'; }).join("") + '</tr></thead><tbody>';
    ps.forEach(function (s) { var p = by[s], x = p.num || {}; h += '<tr>' + pcell(p) + PC.map(function (c) { return '<td>' + (p.num ? c[1](x) : "-") + '</td>'; }).join("") + '</tr>'; });
    h += '</tbody><tfoot><tr class="tot"><td class="pl">Your staff</td>' + PC.map(function (c) { return '<td' + (better(c[0], t, p81) ? ' class="up"' : '') + '>' + c[1](t) + '</td>'; }).join("") + '</tr>' +
      (p81 ? refP("81-81 team", p81) : "") + (p162 ? refP("162-0 team", p162) : "") + '</tfoot></table></div>';
    return h + '<p class="bxnote">Stats are per 162 games. Team AVG and OBP average your 9 hitters; staff ERA is weighted by innings. Amber totals beat a typical 81-81 team in this game. The 81-81 and 162-0 lines are the median stats of those teams across 20,000 baseline drafts (one team and one decade respin each).</p></div>';
  }
  function resultText() {
    var G = 0; S.picks.forEach(function (p) { G += p.gain; });
    var w = E.winsFromGain(G), by = {}, t = teamLine(); S.picks.forEach(function (p) { by[p.slot] = p; });
    return "Stacked Deck: " + w + "-" + (162 - w) + " (" + E.tier(w) + ")\n" +
      "Hitters: " + r3(t.AVG) + " AVG, " + r3(t.OBP) + " OBP, " + n0(t.HR) + " HR, " + n0(t.R) + " R, " + n0(t.RBI) + " RBI, " + n0(t.SB) + " SB\n" +
      "Pitchers: " + n0(t.W) + "-" + n0(t.L) + ", " + n2(t.ERA) + " ERA, " + n0(t.IP) + " IP, " + n0(t.SO) + " SO, " + n0(t.SV) + " SV\n" + SL.map(function (s) {
      var p = by[s]; return s + " " + p.name + " (" + p.team + ", " + (p.year ? p.year : p.dec) + ")";
    }).join("\n");
  }

  function segHtml() {
    var n = E.candidates(S.cur, openSlots(), drafted(), S.boosted).length, lin = S.view === "lineup";
    return '<div class="seg" role="tablist" aria-label="Roster or lineup"><button role="tab" data-view="roster" aria-selected="' + !lin + '">Roster<span>' + n + '</span></button>' +
      '<button role="tab" data-view="lineup" aria-selected="' + lin + '">Your lineup<span>' + S.picks.length + '/11</span></button></div>';
  }
  function render() {
    var head = '<div class="top"><h1 class="brand">' + (window.SD_LOGO || 'Stacked Deck') + '</h1><button class="mini" data-act="help">How it works</button></div>';
    var body;
    /* iPad on its side and desktop: work on the left, your ballpark always in view on the right */
    var wide = PK.wide.matches;
    if (wide) { if (!S.done) S.view = "roster"; body = PK.cols(S.done ? resultHtml() + boxHtml() : spinHtml() + rosterHtml(), parkHtml()); }
    else if (S.done) body = resultHtml() + boxHtml() + parkHtml();
    else if (S.cur < 0 || S.spinning) body = spinHtml() + parkHtml();
    else body = spinHtml() + segHtml() + (S.view === "lineup" ? parkHtml() : rosterHtml());
    app.innerHTML = head + body;
    fillList(); JUST = null; if (!S.spinning) store();
    if (landed) { landed = false; var w0 = winsNow(); FX.season(document.getElementById("cscore"), w0); }
    try { if (window.claude && window.claude.hot) window.claude.hot.snapshot(function () { return JSON.parse(JSON.stringify(S)); }); } catch (e) {}
  }

  /* mode: "both" spins team and decade, "team" spins only the team (decade locked), "decade" spins only the decade (team locked).
     The result is saved before the reels start, so reloading mid-spin can't change it. */
  var skip = null;
  function some(pool, n, f) { var a = []; for (var i = 0; i < n; i++) a.push(f(T[pool[Math.floor(Math.random() * pool.length)]])); return a; }
  var ALLT = T.map(function (_, i) { return i; }), teamTxt = function (t) { return esc(t[2]); }, decTxt = function (t) { return t[1] + "s"; };
  function animate(final, mode) {
    var from = S.cur;
    S.cur = final; S.spinning = false; store(); S.spinning = true; S.cur = from;
    var finish = function () { skip = null; S.cur = final; S.spinning = false; render(); };
    var tv = document.getElementById("reelTv"), dv = document.getElementById("reelDv");
    if (FX.still() || !tv) { finish(); return; }
    var tPool = mode === "team" && from >= 0 ? ALLT.filter(function (i) { return T[i][1] === T[from][1]; }) : ALLT;
    var dPool = mode === "decade" && from >= 0 ? ALLT.filter(function (i) { return T[i][0] === T[from][0]; }) : ALLT;
    if (mode !== "decade") { document.getElementById("reelT").classList.add("live"); var tk = document.querySelector("#reelT .k"); if (tk) tk.textContent = "Team"; }
    if (mode !== "team") document.getElementById("reelD").classList.add("live");
    var ros = app.querySelector(".roster"); if (ros) ros.style.display = "none";
    Array.prototype.forEach.call(app.querySelectorAll(".spin button"), function (b) { b.disabled = true; });
    var left = mode === "both" ? 2 : 1, ends = [], stop = function () { if (--left === 0) setTimeout(finish, 260); };
    if (mode !== "decade") ends.push(FX.reel(tv, [tv.textContent].concat(some(tPool, 15, teamTxt), [teamTxt(T[final])]), 950, stop));
    if (mode !== "team") ends.push(FX.reel(dv, [dv.textContent].concat(some(dPool, mode === "both" ? 21 : 15, decTxt), [decTxt(T[final])]), mode === "both" ? 1350 : 950, stop));
    skip = function () { ends.forEach(function (f) { f(); }); };
  }

  function act(a) {
    if (S.spinning) return;
    var rp = rpOnly();
    FX.snd("tap");
    if (a === "spin" || a === "free") { S.boosted = false; S.last = ""; S.view = "roster"; animate(E.spinAny(rp, Math.random), "both"); }
    else if (a === "team" && S.tl) { S.tl--; S.boosted = false; animate(E.rerollTeam(S.cur, rp, Math.random), "team"); }
    else if (a === "decade" && S.dl) { S.dl--; S.boosted = false; animate(E.rerollDecade(S.cur, rp, Math.random), "decade"); }
    else if (a === "boost" && S.bl && !S.boosted) { S.bl--; S.boosted = true; render(); }
    else if (a === "lotto" && S.ll && !S.lotto) startLotto();
    else if (a === "lottoOpen" && S.lotto) openLotto();
    else if (a === "dir") { S.asc = !S.asc; render(); }
    else if (a === "again") { S = fresh(); render(); window.scrollTo(0, 0); }
    else if (a === "share") {
      var by = {}, w = winsNow(); S.picks.forEach(function (p) { by[p.slot] = p; });
      window.SDProf.share({ mode: "Classic draft", rec: w + "-" + (162 - w), tier: E.tier(w), text: "I went " + w + "-" + (162 - w) + " in Stacked Deck.", spots: SL.map(function (s) { var p = by[s]; return { s: s, name: lastName(p.name), sub: p.team + " " + (p.year ? p.year : p.dec), file: p.file }; }) }, document.getElementById("shareBtn"));
    }
    else if (a === "help") { var d = document.getElementById("help"); if (d.showModal) d.showModal(); else d.setAttribute("open", ""); }
    else if (a === "copy") {
      var b = document.getElementById("copyBtn");
      try { navigator.clipboard.writeText(resultText()).then(function () { b.textContent = "Copied"; }, function () { b.textContent = "Copy blocked"; }); } catch (e) { b.textContent = "Copy blocked"; }
    }
  }

  function pick(pid, slot) {
    if (S.spinning || S.cur < 0 || !slot) return;
    var c = E.candidates(S.cur, openSlots(), drafted(), S.boosted).filter(function (x) { return x.pid === pid; })[0];
    if (!c || c.elig.indexOf(slot) < 0) return;
    var nm = {}; Object.keys(c.num).forEach(function (k) { if (k !== "sWAR") nm[k] = c.num[k]; });
    S.picks.push({ slot: slot, pid: pid, name: c.name, kind: c.kind, num: nm, team: T[S.cur][2], dec: dec(S.cur), year: c.year, basis: c.tag, war: c.vals[slot], gain: E.gainOf(c, slot), d: T[S.cur][1], file: artOf(S.cur, pid) }); JUST = slot; FX.snd("draft"); FX.hap(15);
    S.last = "Drafted " + c.name + " at " + slot + ".";
    S.cur = -1; S.boosted = false; S.filter = "ALL"; S.q = "";
    if (S.picks.length >= SL.length) {
      S.done = true; landed = true;
      var w = winsNow(); S.best = window.SDProf.finish({ m: "c", w: w, t: E.tier(w), decs: S.picks.map(function (p) { return p.d; }), pure: S.tl === 2 && S.dl === 2 && S.bl === 1 && S.ll === 1 });
    }
    render();
    window.scrollTo(0, 0);
  }

  PK.onWide(function () { if (S && !S.spinning) render(); });
  app.addEventListener("click", function (e) { if (skip && e.target.closest(".reels")) skip(); });
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-act],[data-pick],[data-slot],[data-filter],[data-view]");
    if (!t || app.hidden) return;
    if (t.dataset.act) act(t.dataset.act);
    else if (t.dataset.pick) pick(t.dataset.pick, t.dataset.slot);
    else if (t.dataset.filter) { S.filter = t.dataset.filter; render(); }
    else if (t.dataset.view) { S.view = t.dataset.view; render(); }
    else if (t.dataset.slot) {
      if (S.spinning || S.cur < 0) return;
      S.filter = t.dataset.slot; S.view = "roster"; render();
      var r = document.querySelector(".roster"); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: FX.still() ? "auto" : "smooth", block: "start" });
    }
  });
  document.addEventListener("input", function (e) {
    if (e.target.id === "q") { S.q = e.target.value; fillList(); }
  });
  document.addEventListener("change", function (e) {
    if (e.target.id === "sortSel") { S.sort = e.target.value; S.asc = !!ASC[S.sort]; render(); }
  });
  document.getElementById("helpClose").addEventListener("click", function () { document.getElementById("help").close(); });

  /* Lotto spin (once per game): locks the team or the decade at random; the player scrolls the other and locks it in.
     Team choices stay in the locked decade; decade choices stay with the locked franchise (earlier and later homes included).
     Only team-decades with a player who fits an open spot are listed. */
  var LD = document.getElementById("lotto"), WL = document.getElementById("wlist"), WH = 44, wq = false;
  function fitsAny(i, open, dr) { return E.candidates(i, open, dr, false).length > 0; }
  function startLotto() {
    var rp = rpOnly(), open = openSlots(), dr = drafted(), ti = -1;
    for (var k = 0; k < 60 && ti < 0; k++) { var x = E.spinAny(rp, Math.random); if (fitsAny(x, open, dr)) ti = x; }
    if (ti < 0) return;
    var dim = Math.random() < 0.5 ? "decade" : "team", opts = [];
    T.forEach(function (t, i) {
      if (rp && t[5] !== 1) return;
      if (dim === "decade" ? t[1] !== T[ti][1] : t[0] !== T[ti][0]) return;
      if (fitsAny(i, open, dr)) opts.push(i);
    });
    opts.sort(function (a, b) { return dim === "decade" ? (T[a][2] < T[b][2] ? -1 : T[a][2] > T[b][2] ? 1 : 0) : T[a][1] - T[b][1]; });
    S.ll--; S.boosted = false; S.cur = -1; S.last = ""; S.lotto = { dim: dim, base: ti, opts: opts, sel: ti };
    S.spinning = true; render();
    var L = S.lotto, el = document.getElementById(dim === "decade" ? "reelDv" : "reelTv"), box = document.getElementById(dim === "decade" ? "reelD" : "reelT");
    S.spinning = false; store(); S.spinning = true;
    function done() { skip = null; S.spinning = false; render(); openLotto(); }
    if (FX.still() || !el) { done(); return; }
    box.classList.add("live");
    var txt = dim === "decade" ? decTxt : teamTxt;
    skip = FX.reel(el, [el.textContent].concat(some(ALLT, 15, txt), [txt(T[ti])]), 1000, function () { setTimeout(done, 260); });
  }
  function wmark(k) {
    var L = S.lotto; if (!L || !L.opts.length) return;
    k = Math.max(0, Math.min(L.opts.length - 1, k)); if (L.sel !== L.opts[k]) FX.snd("tick"); L.sel = L.opts[k];
    Array.prototype.forEach.call(WL.querySelectorAll(".wi"), function (b, j) { var on = j === k; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
    var t = T[L.sel]; document.getElementById("lottoLock").textContent = "Lock in " + t[2] + " " + t[1] + "s";
  }
  function openLotto() {
    var L = S.lotto; if (!L || !LD) return;
    var b = T[L.base];
    document.getElementById("lottoMsg").innerHTML = L.dim === "decade"
      ? 'The decade is locked: <b>' + dec(L.base) + '</b>. Scroll to the team you want, then lock it in.'
      : 'The franchise is locked: <b>' + esc(b[2]) + '</b>, with its earlier and later homes. Scroll to the decade you want, then lock it in.';
    WL.innerHTML = '<div class="wpad"></div>' + L.opts.map(function (i, k) {
      var t = T[i];
      return '<button type="button" class="wi" role="option" aria-selected="false" data-wi="' + k + '">' +
        (L.dim === "decade" ? '<b>' + esc(t[2]) + '</b><span>' + esc(t[6] || "") + '</span>' : '<b>' + t[1] + 's</b><span>' + esc(t[2]) + (t[6] ? ' - ' + esc(t[6]) : '') + '</span>') + '</button>';
    }).join("") + '<div class="wpad"></div>';
    if (!LD.open) { if (LD.showModal) LD.showModal(); else LD.setAttribute("open", ""); }
    var k = Math.max(0, L.opts.indexOf(L.sel)); WL.scrollTop = k * WH; wmark(k);
  }
  if (LD && WL) {
    WL.addEventListener("scroll", function () { if (wq) return; wq = true; window.requestAnimationFrame(function () { wq = false; wmark(Math.round(WL.scrollTop / WH)); }); }, { passive: true });
    WL.addEventListener("click", function (e) {
      var b = e.target.closest("[data-wi]"); if (!b) return;
      var k = +b.dataset.wi; wmark(k);
      try { WL.scrollTo({ top: k * WH, behavior: FX.still() ? "auto" : "smooth" }); } catch (x) { WL.scrollTop = k * WH; }
    });
    WL.addEventListener("keydown", function (e) {
      if (!S.lotto || (e.key !== "ArrowDown" && e.key !== "ArrowUp")) return;
      e.preventDefault(); var k = S.lotto.opts.indexOf(S.lotto.sel) + (e.key === "ArrowDown" ? 1 : -1);
      k = Math.max(0, Math.min(S.lotto.opts.length - 1, k)); WL.scrollTop = k * WH; wmark(k);
    });
    document.getElementById("lottoLock").addEventListener("click", function () {
      var L = S.lotto; if (!L) return;
      S.cur = L.sel; S.lotto = null; S.view = "roster"; S.filter = "ALL"; S.q = "";
      LD.close(); render();
      var r = app.querySelector(".roster"); if (r && r.scrollIntoView) r.scrollIntoView({ behavior: FX.still() ? "auto" : "smooth", block: "start" });
    });
    LD.addEventListener("cancel", function (e) { e.preventDefault(); });
    window.addEventListener("popstate", function () { if (LD.open) LD.close(); });
  }

  /* back-to-top: shows once the sort and filter controls scroll out of view */
  (function () {
    var btn = document.getElementById("toTop"), queued = false;
    if (!btn) return;
    function check() {
      queued = false;
      var ctl = app.hidden ? null : app.querySelector(".rctl"), show = false;
      if (ctl) { var b = ctl.getBoundingClientRect(); show = b.bottom < 0; }
      if (btn.hidden === show) btn.hidden = !show;
    }
    function queue() { if (!queued) { queued = true; window.requestAnimationFrame(check); } }
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue, { passive: true });
    document.addEventListener("click", function () { setTimeout(queue, 0); });
    btn.addEventListener("click", function () {
      var r = app.querySelector(".roster");
      if (r && r.scrollIntoView) r.scrollIntoView({ behavior: FX.still() ? "auto" : "smooth", block: "start" });
    });
  })();

  function start(data) {
    S = (data && data.picks) ? data : fresh();
    S.spinning = false;
    if (!S.view) S.view = "roster";
    if (S.ll == null) S.ll = 1;
    if (S.lotto === undefined) S.lotto = null;
    if (S.dv !== window.GAME_DATA.ver) { S.cur = -1; S.lotto = null; S.boosted = false; S.dv = window.GAME_DATA.ver; }
    render();
  }
  window.__classicNew = function () { S = fresh(); render(); };
  var saved = null; try { saved = JSON.parse(localStorage.getItem(SAVE) || "null"); } catch (e) {}
  if (window.claude && window.claude.hot && window.claude.hot.ready) window.claude.hot.ready(function (d) { start(d && d.picks ? d : saved); });
  else start((window.claude && window.claude.hot && window.claude.hot.data) || saved || {});
})();
