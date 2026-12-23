(function () {
  function el(id) { return document.getElementById(id); }
  var V = { home: el("home"), classic: el("app"), packs: el("papp"), gm: el("gmhost"), club: el("club"), settings: el("settings") };
  var TITLE = { classic: "Classic", packs: "Rip Packs", gm: "GM Simulator", club: "Clubhouse", settings: "Settings" };
  var cur = "home";
  var INFO = {
    data: ["Data sources", "<p>Classic stats come from the Lahman Baseball Database and Baseball-Reference WAR, seasons 1910 to 2025 (2020 excluded), American and National Leagues only. A card shows a player's average per 162 games with that team in that decade, or his career year.</p><p>Pack mode adds Negro Leagues stars (1920s to 1940s) and Japanese stars from NPB (1960s to 1990s), scaled to 162 games.</p><p>The GM Simulator uses Lahman seasons 1980 to 2025, real draft results from the MLB Stats API (licensed for individual, non-commercial use) and the Chadwick Baseball Bureau register to link players.</p><p>The Lahman Baseball Database is shared under a Creative Commons Attribution-ShareAlike 3.0 license.</p><p>Stacked Deck is not affiliated with Major League Baseball, the MLB Players Association or any team.</p>"],
    privacy: ["Privacy", "<p>Stacked Deck does not collect, store or share personal information. There are no accounts, ads, analytics or tracking.</p><p>Game settings, drafts in progress, your card binder, records and awards are saved only on this device. GM Simulator leagues are saved on this device too. Clearing this site's browser data deletes them.</p>"],
    terms: ["Terms of use", "<p>Stacked Deck is a free game for entertainment. There are no purchases, prizes or wagers.</p><p>Stats come from the public sources listed under Data sources and may contain errors.</p>"],
    support: ["Support", "<p>Questions, or a stat that looks wrong? Open an issue on <a href=\"https://github.com/themileyfamily/stacked-deck/issues\" target=\"_blank\" rel=\"noopener\">the Stacked Deck page on GitHub</a>.</p>"]
  };
  /* ---- files for each mode load when it is opened, or quietly in the background once the home screen is up ---- */
  var VER = window.SD_VER || "", got = {};
  function url(f) { return f + (VER && location.protocol !== "file:" ? "?v=" + VER : ""); }
  function script(f) {
    return got[f] || (got[f] = new Promise(function (ok, no) {
      var sc = document.createElement("script"); sc.src = url(f); sc.async = false;
      sc.onload = function () { ok(); }; sc.onerror = function () { delete got[f]; sc.remove(); no(); };
      document.head.appendChild(sc);
    }));
  }
  var FILES = {
    club: ["js/cards-data.js"],
    classic: ["js/cards-data.js", "js/classic-data.js", "js/classic-engine.js", "js/classic.js"],
    packs: ["js/cards-data.js", "js/pack-art.js", "js/pack-data.js", "js/pack-engine.js", "js/packs.js"],
    gm: ["js/cards-data.js", "gm-data.js", "gm.js"]
  };
  function need(m) { return Promise.all((FILES[m] || []).map(script)); }
  function warm() {
    var c = navigator.connection; if (c && (c.saveData || /2g/.test(c.effectiveType || ""))) return;
    /* a mode the player has already tapped gets the whole connection first */
    need(cur).then(function () { return need("packs"); }).then(function () { return need("classic"); }).then(function () {
      /* GM data is the biggest file: fetch it into the browser cache without running it */
      FILES.gm.slice(1).forEach(function (f) { if (got[f]) return; var l = document.createElement("link"); l.rel = "prefetch"; l.href = url(f); document.head.appendChild(l); });
    }).catch(function () {});
  }

  function saved(k) { try { return JSON.parse(localStorage.getItem(k) || "null"); } catch (e) { return null; } }
  function renderHome() {
    var c = saved("sd.classic"), p = saved("sd.packs"), h = "";
    if (c && c.picks) h += '<div class="resume"><p><b>Classic</b> round ' + (c.picks.length + 1) + ' of 11</p><div class="rbtns"><button class="rnew" data-new="classic">New</button><button class="rgo" data-go="classic">Resume</button></div></div>';
    if (p && p.picks) h += '<div class="resume"><p><b>Rip Packs</b> ' + p.left + (p.left === 1 ? ' pack' : ' packs') + ' left</p><div class="rbtns"><button class="rnew" data-new="packs">New</button><button class="rgo" data-go="packs">Resume</button></div></div>';
    el("resume").innerHTML = h;
    var F = window.SDProf, b = F.best(), top = Math.max(b.c == null ? -1 : b.c, b.p == null ? -1 : b.p);
    el("clubstat").textContent = F.owned() + top + F.awards() < 0 ? "Card binder, records and awards" : F.owned() + " of " + F.total() + " cards" + (top >= 0 ? ", best " + top + "-" + (162 - top) : "") + (F.awards() ? ", " + F.awards() + (F.awards() === 1 ? " award" : " awards") : "");
  }
  function loading(v) {
    var L = el("loading"), t0 = Date.now(); L.hidden = false; L.innerHTML = '<div class="ldball" aria-hidden="true"></div><p>' + TITLE[v] + '</p><div class="ldbar"><i></i></div>';
    return function (bad) { if (bad) { L.innerHTML = '<p>' + TITLE[v] + ' could not load. Check your connection.</p><button class="btn go" data-retry="' + v + '">Try again</button>'; } else L.hidden = true; return Date.now() - t0; };
  }
  function enter(v) {
    if (v === "gm" && window.SDGM) { window.SDGM.enter(); return; }
    var ready = FILES[v].every(function (f) { return got[f] && got[f].ok; });
    var done = ready ? function () {} : loading(v); V[v].hidden = !ready;
    need(v).then(function () {
      FILES[v].forEach(function (f) { got[f].ok = true; }); if (cur !== v) return;
      done(); V[v].hidden = false;
      if (v === "packs") window.__packStart(); else if (v === "club") window.SDProf.open();
    }, function () { if (cur === v) done(true); });
  }
  /* the GM's back button on its Leagues screen returns here */
  window.SDHOME = function () { if (history.state && history.state.v === "gm") { try { history.back(); return; } catch (e) {} } show("home", false); };
  function show(v, push) {
    if (!V[v]) v = "home";
    if (cur === "gm" && v !== "gm" && window.SDGM) window.SDGM.leave();
    cur = v; el("loading").hidden = true;
    Object.keys(V).forEach(function (k) { V[k].hidden = k !== v; });
    V[v].classList.remove("enter"); void V[v].offsetWidth; V[v].classList.add("enter");
    el("nav").hidden = v === "home" || v === "gm";
    el("navTitle").textContent = TITLE[v] || "";
    el("navHelp").style.visibility = v === "classic" || v === "packs" ? "" : "hidden";
    if (FILES[v]) enter(v);
    if (v === "home") renderHome();
    if (v === "settings") sets();
    if (push) { try { history.pushState({ v: v }, ""); } catch (e) {} }
    window.scrollTo(0, 0);
  }
  function sets() { Array.prototype.forEach.call(document.querySelectorAll("[data-set-fx]"), function (i) { i.checked = !!window.SDFX.get(i.dataset.setFx); }); }
  el("settings").addEventListener("change", function (e) { var k = e.target.dataset && e.target.dataset.setFx; if (k) { window.SDFX.put(k, e.target.checked); if (k === "hap" && e.target.checked) window.SDFX.hap(30); } });
  /* first visit to a mode: a three-step guide; the full rules stay behind the ? button */
  function sheet(id) { var d = el(id); if (d.showModal) d.showModal(); else d.setAttribute("open", ""); d.scrollTop = 0; }
  window.addEventListener("popstate", function (e) { show((e.state && e.state.v) || "home", false); });
  try { history.replaceState({ v: "home" }, ""); } catch (e) {}
  el("navBack").addEventListener("click", function () { if (history.state && history.state.v && history.state.v !== "home") { try { history.back(); return; } catch (e) {} } show("home", false); });
  el("navHelp").addEventListener("click", function () { sheet(cur === "packs" ? "phelp" : "help"); });
  el("infoClose").addEventListener("click", function () { el("info").close(); });
  /* start loading as the finger goes down, not when it lifts */
  document.addEventListener("pointerdown", function (e) { var t = e.target.closest("[data-go]"); if (t) need(t.dataset.go).catch(function () {}); }, { passive: true });
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-go],[data-rules],[data-info],[data-new],[data-retry]");
    if (!t) return;
    window.SDFX.snd("tap");
    if (t.dataset.go) show(t.dataset.go, true);
    else if (t.dataset.retry) show(t.dataset.retry, false);
    else if (t.dataset.new) { var m = t.dataset.new; try { localStorage.removeItem("sd." + m); } catch (x) {} if (m === "packs" ? window.__packNew : window.__classicNew) (m === "packs" ? window.__packNew : window.__classicNew)(); show(m, true); }
    else if (t.dataset.rules) sheet({ packs: "phelp", gm: "ghelp" }[t.dataset.rules] || "help");
    else if (t.dataset.info) { var x = INFO[t.dataset.info]; el("infoT").textContent = x[0]; el("infoB").innerHTML = x[1]; el("info").showModal(); }
  });
  el("viewer").addEventListener("click", function (e) { if (!e.target.closest(".tilt")) el("viewer").close(); });
  show("home", false);
  document.removeEventListener("click", window.SD_WAIT);
  if (window.SD_TAP) { window.SD_TAP.classList.remove("wait"); window.SD_TAP.click(); window.SD_TAP = null; }
  /* a short pause first, so a player who taps a mode right away has the connection to themselves */
  setTimeout(function () { if (window.requestIdleCallback) requestIdleCallback(warm, { timeout: 2000 }); else warm(); }, 700);
  /* offline play and instant repeat loads, on the hosted site only */
  if ("serviceWorker" in navigator && location.protocol === "https:" && /github\.io$/.test(location.hostname)) navigator.serviceWorker.register("sw.js").catch(function () {});
})();
