/* The clubhouse: card binder, draft records and achievements. Everything is saved on this device only. */
window.SDProf = (function () {
  var KEY = "sd.prof", D = { v: 1, cards: {}, hist: [], ach: {}, n: { c: 0, p: 0 }, best: {}, gm: {} };
  try { var x = JSON.parse(localStorage.getItem(KEY) || "null"); if (x && x.v === 1) Object.keys(D).forEach(function (k) { if (x[k] != null) D[k] = x[k]; }); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) {} }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  function total() { return window.CARD_IMG ? Object.keys(window.CARD_IMG).length : 958; }
  function owned() { return Object.keys(D.cards).length; }
  var DEC = [1910, 1920, 1930, 1940, 1950, 1960, 1970, 1980, 1990, 2000, 2010, 2020];

  /* id: [name, how to earn it, progress function (0 to 1) or null] */
  var ACH = [
    ["first", "Opening Day", "Finish your first draft", null],
    ["win", "Winning season", "Finish a draft over .500", null],
    ["w100", "Century club", "Win 100 games in a draft", null],
    ["w117", "Best ever", "Win 117, one more than any real team", null],
    ["w162", "Perfect season", "Go 162-0", null],
    ["pure", "No help needed", "Win 90 in Classic with no respins, boost or lotto spin", null],
    ["fast", "Quick hands", "Fill a Rip Packs lineup in 6 packs or fewer", null],
    ["eras", "Time traveler", "Draft players from 9 different decades in one lineup", null],
    ["same", "Of an era", "Draft 5 players from one decade in one lineup", null],
    ["hof", "First legend", "Pull a Hall of Fame card", null],
    ["c50", "Shoebox", "Collect 50 cards", function () { return owned() / 50; }],
    ["c250", "Collector", "Collect 250 cards", function () { return owned() / 250; }],
    ["c500", "Card shop", "Collect 500 cards", function () { return owned() / 500; }],
    ["call", "The full set", "Collect every card", function () { return owned() / total(); }],
    ["d25", "Regular", "Finish 25 drafts", function () { return (D.n.c + D.n.p) / 25; }],
    ["ring", "Ring ceremony", "Win the World Series in GM Simulator", null],
    ["ring3", "Dynasty", "Win 3 World Series in GM Simulator", function () { return Object.keys(D.gm).length / 3; }]
  ];
  var MEDAL = '<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true"><path d="M9 2h5l3 9h-5zM23 2h-5l-3 9h5z" fill="#c9443a"/><circle cx="16" cy="20" r="10" fill="#f4b73a"/><circle cx="16" cy="20" r="7.4" fill="none" stroke="#9a6d12" stroke-width="1.4"/><path d="M16 14.6l1.7 3.4 3.7.5-2.7 2.6.7 3.7-3.4-1.8-3.4 1.8.7-3.7-2.7-2.6 3.7-.5z" fill="#9a6d12"/></svg>';
  function earn(id) { if (D.ach[id]) return; D.ach[id] = Date.now(); var a = ACH.filter(function (z) { return z[0] === id; })[0]; if (a) window.SDFX.note({ icon: MEDAL, kick: "Achievement", text: a[1] }); }
  /* a card was turned over in Rip Packs; returns true when it is new to the binder */
  function pull(key, hof) {
    if (!key) return false; var isNew = !D.cards[key]; D.cards[key] = (D.cards[key] || 0) + 1; var n = owned();
    if (hof) earn("hof"); if (n >= 50) earn("c50"); if (n >= 250) earn("c250"); if (n >= 500) earn("c500"); if (n >= total()) earn("call");
    save(); return isNew;
  }
  /* o: { m: "c" or "p", w: wins or null for a forfeit, t: tier, decs: [decade per pick], pure, packs }; returns true for a new best */
  function finish(o) {
    window.SDFX.hold(o.w != null); D.n[o.m]++; var b = D.best[o.m], rec = o.w != null && (b == null || o.w > b); if (rec) D.best[o.m] = o.w;
    D.hist.unshift({ m: o.m, w: o.w, t: o.t, at: Date.now() }); D.hist = D.hist.slice(0, 200);
    earn("first");
    if (o.w != null) {
      if (o.w >= 82) earn("win"); if (o.w >= 100) earn("w100"); if (o.w >= 117) earn("w117"); if (o.w >= 162) earn("w162");
      if (o.m === "c" && o.pure && o.w >= 90) earn("pure"); if (o.m === "p" && o.packs <= 6) earn("fast");
      var c = {}; o.decs.forEach(function (d) { c[d] = (c[d] || 0) + 1; }); var ks = Object.keys(c);
      if (ks.length >= 9) earn("eras"); if (ks.some(function (k) { return c[k] >= 5; })) earn("same");
    }
    if (D.n.c + D.n.p >= 25) earn("d25");
    save(); return rec && b != null;
  }
  function ring(key) { if (D.gm[key]) return; D.gm[key] = 1; earn("ring"); if (Object.keys(D.gm).length >= 3) earn("ring3"); save(); }

  /* ---- view ---- */
  var seg = "binder", dec = 1910, root = document.getElementById("club");
  function nameOf(f) { var p = f.replace(/\.webp$/, "").split("_"); return p.slice(2, -1).filter(function (w) { return !/^[a-z]{3}$/.test(w); }).join(" "); }
  function keysFor(d) { return Object.keys(window.CARD_IMG).filter(function (k) { return +k.split("|")[0] === d; }).sort(function (a, b) { return last(a) < last(b) ? -1 : 1; }); }
  function last(k) { return k.split("|")[1]; }
  function fileOf(k) { return window.CARD_IMG[k].slice(2).split("|")[0]; }
  function binder() {
    var n = owned(), t = total(), ks = keysFor(dec), have = ks.filter(function (k) { return D.cards[k]; }).length;
    var h = '<div class="bnd"><div class="bndn"><b>' + n + '</b><span>of ' + t + ' cards</span></div><div class="bar2"><i style="width:' + (n / t * 100).toFixed(1) + '%"></i></div><p class="note">' + (n ? "Every card you turn over in Rip Packs goes in the binder." : "Rip a pack to start your collection. Every card you turn over goes in the binder.") + "</p></div>";
    h += '<div class="decs" role="tablist" aria-label="Decade">' + DEC.map(function (d) { var a = keysFor(d), g = a.filter(function (k) { return D.cards[k]; }).length; return '<button role="tab" aria-selected="' + (d === dec) + '" data-dec="' + d + '">' + d + 's<small>' + g + "/" + a.length + "</small></button>"; }).join("") + "</div>";
    h += '<h2 class="gh">' + dec + "s: " + have + " of " + ks.length + '</h2><div class="sheet9">' + ks.map(function (k) {
      var f = fileOf(k), c = D.cards[k];
      return c ? '<button class="bc" data-card="' + esc(k) + '" aria-label="' + esc(nameOf(f)) + '"><img src="cards/t/' + encodeURIComponent(f) + '" alt="" loading="lazy" decoding="async">' + (c > 1 ? "<i>x" + c + "</i>" : "") + "</button>" : '<span class="bc no" aria-label="' + esc(nameOf(f)) + ', not collected"><b>' + esc(nameOf(f)) + "</b></span>";
    }).join("") + "</div>";
    return h;
  }
  function records() {
    var name = { c: "Classic", p: "Rip Packs" }, h = '<div class="recs">';
    ["c", "p"].forEach(function (m) { var a = D.hist.filter(function (z) { return z.m === m && z.w != null; }), avg = a.length ? Math.round(a.reduce(function (s, z) { return s + z.w; }, 0) / a.length) : null, b = D.best[m];
      h += '<div class="recc"><small>' + name[m] + " best</small><b>" + (b == null ? "-" : b + "-" + (162 - b)) + "</b><span>" + D.n[m] + " draft" + (D.n[m] === 1 ? "" : "s") + (avg == null ? "" : ", average " + avg + " wins") + "</span></div>"; });
    h += "</div>";
    var L = D.hist.slice(0, 20).reverse();
    if (L.length > 1) h += '<h2 class="gh">Wins in your last ' + L.length + ' drafts</h2><div class="hbars" role="img" aria-label="' + L.map(function (z) { return z.w == null ? "forfeit" : z.w; }).join(", ") + '"><span class="h81"></span>' + L.map(function (z) { return '<i class="' + (z.w == null ? "ff" : z.w >= 100 ? "hi" : z.w >= 82 ? "ok" : "") + '" style="height:' + Math.max(3, (z.w || 0) / 162 * 100).toFixed(0) + '%"></i>'; }).join("") + '</div><p class="note">The dashed line is 81 wins.</p>';
    h += '<h2 class="gh">Recent drafts</h2>';
    h += D.hist.length ? '<div class="group">' + D.hist.slice(0, 12).map(function (z) { return '<div class="cell"><span>' + (z.w == null ? "Forfeit" : z.w + "-" + (162 - z.w)) + '<small class="hs">' + name[z.m] + ", " + new Date(z.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }) + "</small></span><small>" + esc(z.t) + "</small></div>"; }).join("") + "</div>" : '<div class="empty">Finish a draft and your record shows here.</div>';
    return h;
  }
  function achs() {
    var got = ACH.filter(function (a) { return D.ach[a[0]]; }).length;
    return '<div class="bnd"><div class="bndn"><b>' + got + "</b><span>of " + ACH.length + ' earned</span></div><div class="bar2"><i style="width:' + (got / ACH.length * 100).toFixed(1) + '%"></i></div></div><div class="achs">' + ACH.slice().sort(function (a, b) { return !!D.ach[b[0]] - !!D.ach[a[0]]; }).map(function (a) {
      var on = D.ach[a[0]], p = !on && a[3] ? Math.min(1, a[3]()) : 0;
      return '<div class="ach' + (on ? " on" : "") + '">' + MEDAL + "<div><b>" + a[1] + "</b><span>" + a[2] + "</span>" + (p ? '<div class="bar2"><i style="width:' + (p * 100).toFixed(0) + '%"></i></div>' : "") + "</div></div>"; }).join("") + "</div>";
  }
  function render() {
    root.innerHTML = '<div class="seg s3" role="tablist">' + [["binder", "Binder"], ["records", "Records"], ["achs", "Awards"]].map(function (s) { return '<button role="tab" aria-selected="' + (seg === s[0]) + '" data-club="' + s[0] + '">' + s[1] + "</button>"; }).join("") + "</div>" + { binder: binder, records: records, achs: achs }[seg]();
    var on = root.querySelector('.decs [aria-selected="true"]'); if (on) on.parentNode.scrollLeft = on.offsetLeft - on.parentNode.clientWidth / 2 + on.offsetWidth / 2;
  }
  root.addEventListener("click", function (e) {
    var t = e.target.closest("[data-club],[data-dec],[data-card]"); if (!t) return;
    if (t.dataset.club) { seg = t.dataset.club; render(); window.scrollTo(0, 0); }
    else if (t.dataset.dec) { dec = +t.dataset.dec; render(); }
    else { var f = fileOf(t.dataset.card), d = document.getElementById("viewer"); d.querySelector(".tilt").innerHTML = '<img src="cards/' + encodeURIComponent(f) + '" style="background-image:url(cards/t/' + encodeURIComponent(f) + ')" alt="' + esc(nameOf(f)) + ' card"><span class="glare"></span>'; d.querySelector("p").textContent = nameOf(f) + ", " + t.dataset.card.split("|")[0] + "s" + (D.cards[t.dataset.card] > 1 ? ". Pulled " + D.cards[t.dataset.card] + " times." : "."); window.SDFX.snd("flip"); d.showModal(); }
  });
  function open(s) { if (s) seg = s; if (seg === "binder") { var c = DEC.filter(function (d) { return keysFor(d).some(function (k) { return D.cards[k]; }); }); if (c.length && !keysFor(dec).some(function (k) { return D.cards[k]; })) dec = c[0]; } render(); }

  /* ---- share image: record, tier and the 11 players on one picture ---- */
  function share(o, btn) {
    var c = document.createElement("canvas"), x = c.getContext("2d"), W = c.width = 1080, H = c.height = 1350, label = btn.textContent;
    btn.disabled = true; btn.textContent = "Making image";
    function finishBtn(t) { btn.disabled = false; btn.textContent = t; setTimeout(function () { if (btn.isConnected) btn.textContent = label; }, 2200); }
    var imgs = o.spots.map(function (s) { return s.file ? new Promise(function (r) { var i = new Image(); i.onload = function () { r(i); }; i.onerror = function () { r(null); }; i.src = "cards/t/" + s.file; }) : Promise.resolve(null); });
    Promise.all(imgs.concat(document.fonts ? [document.fonts.load('900 80px "Big Shoulders Display"'), document.fonts.load('600 30px Barlow'), document.fonts.load('500 26px Barlow')] : [])).then(function (im) {
      var g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, "#1f4a34"); g.addColorStop(0.5, "#0f2319"); g.addColorStop(1, "#081009"); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.textAlign = "center"; x.fillStyle = "#eef0e6"; x.font = '900 58px "Big Shoulders Display", Impact, sans-serif'; x.fillText("STACKED DECK", W / 2, 88);
      x.fillStyle = "#9bb0a2"; x.font = '600 30px Barlow, Arial, sans-serif'; x.fillText(o.mode, W / 2, 132);
      x.fillStyle = "#f4b73a"; x.font = '900 270px "Big Shoulders Display", Impact, sans-serif'; x.fillText(o.rec, W / 2, 375);
      x.fillStyle = "#eef0e6"; x.font = '800 58px "Big Shoulders Display", Impact, sans-serif'; x.fillText(o.tier.toUpperCase(), W / 2, 450);
      var cw = 150, ch = 196, gap = 18, y0 = 500;
      o.spots.forEach(function (s, i) {
        var row = i < 6 ? 0 : 1, n = row ? o.spots.length - 6 : 6, k = row ? i - 6 : i, X = (W - (n * cw + (n - 1) * gap)) / 2 + k * (cw + gap), Y = y0 + row * 380, m = im[i];
        x.fillStyle = "#1b3428"; x.fillRect(X, Y, cw, ch);
        if (m) { var fa = window.SDPark.at(s.file), sw = m.width * 0.5, sh = sw * ch / cw; x.drawImage(m, Math.max(0, Math.min(m.width - sw, fa[0] * m.width - sw / 2)), Math.max(0, fa[1] * m.height - sh * 0.42), sw, sh, X, Y, cw, ch); } else { x.fillStyle = "#9bb0a2"; x.font = '900 80px "Big Shoulders Display", Impact, sans-serif'; x.fillText(s.name ? s.name.charAt(0) : "-", X + cw / 2, Y + 126); }
        x.strokeStyle = "#f4b73a"; x.lineWidth = 4; x.strokeRect(X, Y, cw, ch);
        x.fillStyle = "#f4b73a"; x.font = '900 34px "Big Shoulders Display", Impact, sans-serif'; x.fillText(s.s, X + cw / 2, Y + ch + 42);
        x.fillStyle = "#eef0e6"; x.font = '600 25px Barlow, Arial, sans-serif'; x.fillText(s.name || "Empty", X + cw / 2, Y + ch + 76, cw + 10);
        x.fillStyle = "#9bb0a2"; x.font = '500 21px Barlow, Arial, sans-serif'; x.fillText(s.sub || "", X + cw / 2, Y + ch + 104, cw + 10);
      });
      x.fillStyle = "#9bb0a2"; x.font = '500 26px Barlow, Arial, sans-serif'; x.fillText("Stack the deck. Win it all.", W / 2, H - 40);
      c.toBlob(function (b) {
        if (!b) return finishBtn("Share failed");
        var f = new File([b], "stacked-deck.png", { type: "image/png" });
        if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], text: o.text }).then(function () { finishBtn("Shared"); }, function () { finishBtn(label); });
        else { var a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "stacked-deck.png"; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000); finishBtn("Image saved"); }
      }, "image/png");
    }).catch(function () { finishBtn("Share failed"); });
  }
  return { pull: pull, finish: finish, ring: ring, open: open, share: share, owned: owned, total: total, best: function () { return D.best; }, has: function (k) { return !!D.cards[k]; }, awards: function () { return Object.keys(D.ach).length; }, nAwards: ACH.length };
})();
