/* Sound, haptics, confetti, reels and the season finish. Shared by every mode.
   Sounds are synthesized with Web Audio, so there are no audio files to download. */
window.SDFX = (function () {
  var KEY = "sd.set", set = { snd: 1, hap: 1, mot: 1 };
  try { var sv = JSON.parse(localStorage.getItem(KEY) || "{}"); Object.keys(set).forEach(function (k) { if (k in sv) set[k] = sv[k]; }); } catch (e) {}
  var mq = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)");
  function still() { return !set.mot || !!(mq && mq.matches); }
  function applyMotion() { document.documentElement.classList.toggle("still", still()); }
  applyMotion(); if (mq && mq.addEventListener) mq.addEventListener("change", applyMotion);
  function put(k, v) { set[k] = v ? 1 : 0; try { localStorage.setItem(KEY, JSON.stringify(set)); } catch (e) {} applyMotion(); if (k === "snd" && v) snd("draft"); }

  /* ---- audio ---- */
  var ac = null, out = null, noiseBuf = null;
  function wake() {
    var A = window.AudioContext || window.webkitAudioContext; if (!A || !set.snd) return null;
    if (!ac) {
      ac = new A(); out = ac.createGain(); out.gain.value = 0.55;
      var c = ac.createDynamicsCompressor(); out.connect(c); c.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state !== "running") ac.resume();
    return ac;
  }
  /* browsers only allow sound after a touch or key press */
  ["pointerdown", "keydown"].forEach(function (n) { document.addEventListener(n, wake, { passive: true, capture: true }); });
  document.addEventListener("visibilitychange", function () { if (ac && document.hidden && ac.state === "running") ac.suspend(); });
  function env(t, peak, a, d) { var g = ac.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); g.connect(out); return g; }
  function tone(f, at, d, peak, type, f2) { var t = ac.currentTime + at, o = ac.createOscillator(); o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); o.connect(env(t, peak, 0.006, d)); o.start(t); o.stop(t + d + 0.05); }
  function noise(at, d, peak, type, f, f2, q, a) {
    var t = ac.currentTime + at, s = ac.createBufferSource(), b = ac.createBiquadFilter(); s.buffer = noiseBuf; s.loop = true;
    b.type = type; b.Q.value = q || 0.8; b.frequency.setValueAtTime(f, t); if (f2) b.frequency.exponentialRampToValueAtTime(f2, t + d);
    s.connect(b); b.connect(env(t, peak, a || 0.004, d)); s.start(t, Math.random() * 0.5); s.stop(t + d + (a || 0) + 0.05);
  }
  function organ(notes, at, step, d, peak) { notes.forEach(function (n, i) { [1, 2, 3].forEach(function (h) { tone(n * h, at + i * step, d, peak / (h * h), "triangle"); }); }); }
  var S = {
    tap: function () { tone(520, 0, 0.05, 0.10, "triangle"); },
    tick: function () { noise(0, 0.018, 0.22, "bandpass", 2600, 0, 3); },
    stop: function () { tone(150, 0, 0.12, 0.5, "sine", 70); noise(0, 0.05, 0.35, "bandpass", 1400, 0, 1.5); },
    rip: function () { noise(0, 0.42, 0.5, "bandpass", 1400, 6200, 0.7, 0.05); noise(0.1, 0.3, 0.25, "highpass", 4000); },
    flip: function () { noise(0, 0.07, 0.3, "bandpass", 1800, 4200, 0.9, 0.01); tone(300, 0.04, 0.05, 0.12, "triangle"); },
    draft: function () { tone(523, 0, 0.12, 0.22, "triangle"); tone(784, 0.08, 0.2, 0.22, "triangle"); },
    rare: function () { [784, 988, 1175, 1568].forEach(function (f, i) { tone(f, i * 0.07, 0.45, 0.16, "sine"); }); },
    legend: function () { [523, 659, 784, 1047, 1319, 1568].forEach(function (f, i) { tone(f, i * 0.075, 0.7, 0.16, "sine"); tone(f * 2, i * 0.075, 0.4, 0.05, "sine"); }); crowd(0.25, 1.6, 0.28); },
    bat: function () { noise(0, 0.045, 0.9, "bandpass", 1900, 900, 1.2); tone(950, 0, 0.05, 0.35, "square", 380); },
    mitt: function () { noise(0, 0.06, 0.6, "lowpass", 900, 300, 0.8); },
    crowd: function () { crowd(0, 1.5, 0.3); },
    roar: function () { crowd(0, 3, 0.55); },
    aww: function () { noise(0, 1, 0.2, "bandpass", 700, 330, 1.2, 0.15); },
    win: function () { organ([392, 523, 659, 784, 659, 784], 0, 0.14, 0.24, 0.2); crowd(0.5, 2.6, 0.4); },
    charge: function () { organ([392, 523, 659, 784], 0, 0.13, 0.16, 0.2); organ([659], 0.66, 0.1, 0.16, 0.2); organ([784], 0.8, 0.1, 0.6, 0.22); },
    unlock: function () { [659, 880, 1319].forEach(function (f, i) { tone(f, i * 0.09, 0.35, 0.18, "triangle"); }); }
  };
  function crowd(at, d, peak) { noise(at, d, peak, "bandpass", 620, 900, 0.5, d * 0.25); noise(at, d, peak * 0.5, "bandpass", 1500, 1900, 0.7, d * 0.3); }
  function snd(n) { if (!set.snd || !S[n]) return; try { if (wake()) S[n](); } catch (e) {} }
  function hap(p) { if (set.hap && navigator.vibrate) try { navigator.vibrate(p); } catch (e) {} }

  /* ---- confetti: one short-lived canvas, removed when the last piece lands ---- */
  function confetti(n, colors) {
    if (still()) return;
    var c = document.createElement("canvas"), x = c.getContext("2d"), r = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight, P = [], i, t0 = performance.now(), last = t0;
    c.className = "confetti"; c.width = W * r; c.height = H * r; c.setAttribute("aria-hidden", "true"); (document.querySelector("dialog[open]") || document.body).appendChild(c); x.scale(r, r);
    colors = colors || ["#f4b73a", "#fff3cf", "#e0523f", "#4f8fe0", "#5cc58a"];
    for (i = 0; i < n; i++) { var L = i % 2; P.push({ x: L ? W : 0, y: H * 0.62, vx: (L ? -1 : 1) * (120 + Math.random() * W * 0.9), vy: -(380 + Math.random() * H * 0.75), a: Math.random() * 6, va: (Math.random() - 0.5) * 14, w: 6 + Math.random() * 6, h: 8 + Math.random() * 8, c: colors[i % colors.length] }); }
    (function step(now) {
      var dt = Math.min(0.04, (now - last) / 1000), live = 0; last = now; x.clearRect(0, 0, W, H);
      P.forEach(function (p) { p.vy += 900 * dt; p.vx *= 1 - 1.3 * dt; if (p.vy > 230) p.vy = 230; p.x += p.vx * dt; p.y += p.vy * dt; p.a += p.va * dt; if (p.y < H + 20) live++;
        x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.scale(1, Math.cos(p.a * 1.7)); x.fillStyle = p.c; x.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); x.restore(); });
      if (live && now - t0 < 6000) requestAnimationFrame(step); else c.remove();
    })(t0);
  }

  /* ---- reel: rolls a strip of labels through a window and lands on the last one ---- */
  function reel(el, items, ms, done) {
    var h = el.offsetHeight, strip = document.createElement("span"), n = items.length - 1, t0 = 0, seen = 0, fin = false;
    el.classList.add("rolling"); el.style.height = h + "px"; strip.className = "strip";
    strip.innerHTML = items.map(function (x) { return '<span style="height:' + h + 'px">' + x + "</span>"; }).join("");
    el.textContent = ""; el.appendChild(strip);
    function end() { if (fin) return; fin = true; strip.style.transform = "translateY(" + (-n * h) + "px)"; snd("stop"); hap(12); var b = el.closest(".reel"); if (b) { b.classList.remove("live"); b.classList.add("hit"); } done(); }
    requestAnimationFrame(function step(now) {
      if (fin || !el.isConnected) return;
      if (!t0) t0 = now; var u = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - u, 3), over = u > 0.86 ? Math.sin((u - 0.86) / 0.14 * Math.PI) * 0.16 : 0;
      var k = e * n + over; strip.style.transform = "translate3d(0," + (-k * h) + "px,0)";
      if (Math.floor(k) > seen) { seen = Math.floor(k); snd("tick"); }
      if (u >= 1) end(); else requestAnimationFrame(step);
    });
    return end;
  }

  /* ---- season finish: plays the 162 games out on the scoreboard, then stamps the final record ---- */
  function season(box, w, done) {
    var rec = box.querySelector(".rec"), tier = box.querySelector(".tier"), sum = box.querySelector(".sum"), html = rec.innerHTML, fin = false;
    function end(quiet) {
      if (fin) return; fin = true; rec.innerHTML = html; box.classList.remove("playing"); box.classList.add("stamped"); if (tick) tick.textContent = "Final";
      if (!quiet) { snd(w >= 95 ? "win" : w >= 82 ? "charge" : w >= 70 ? "crowd" : "aww"); hap(w >= 95 ? [20, 40, 20, 40, 60] : 20); if (w >= 95) confetti(w >= 116 ? 170 : 100); }
      setTimeout(function () { hold(false); }, quiet ? 0 : 900);
      if (done) done();
    }
    /* deal the wins across the schedule so the climb looks like a real season */
    var g = [], i, j, x; for (i = 0; i < 162; i++) g.push(i < w ? 1 : 0); for (i = 161; i > 0; i--) { j = Math.floor(Math.random() * (i + 1)); x = g[i]; g[i] = g[j]; g[j] = x; }
    var pts = [0], s = 0, lo = 0, hi = 0; g.forEach(function (v) { s += v ? 1 : -1; pts.push(s); lo = Math.min(lo, s); hi = Math.max(hi, s); });
    var R = Math.max(12, hi - lo), Y = function (v) { return (54 - (v - lo) / R * 48).toFixed(1); };
    var line = pts.map(function (v, k) { return (k ? "L" : "M") + (k / 162 * 300).toFixed(1) + " " + Y(v); }).join("");
    var d = document.createElement("div"); d.className = "szn"; d.innerHTML = '<div class="sznh"><span>Games over .500</span><b>April</b></div><svg viewBox="0 0 300 60" preserveAspectRatio="none" aria-hidden="true"><path d="M0 ' + Y(0) + 'H300" class="z"/><path d="' + line + '" class="l" pathLength="1" style="stroke-dasharray:1;stroke-dashoffset:0"/></svg>';
    box.appendChild(d); var path = d.querySelector(".l"), tick = d.querySelector("b");
    if (still()) { end(true); return function () {}; }
    box.classList.add("playing"); path.style.strokeDashoffset = 1;
    var MO = ["April", "May", "June", "July", "August", "September"], T = 2600, t0 = 0, lastN = -1, cw = 0, at = 0, lm = 0;
    requestAnimationFrame(function step(now) {
      if (fin) return; if (!box.isConnected) { hold(false); return; } if (!t0) t0 = now;
      var u = Math.min(1, (now - t0) / T), n = Math.min(162, Math.floor((u < 1 ? (1 - Math.pow(1 - u, 1.8)) : 1) * 162));
      if (n !== lastN) { while (at < n) cw += g[at++]; rec.innerHTML = cw + "<i>-</i>" + (n - cw); path.style.strokeDashoffset = 1 - n / 162; var m = Math.min(5, Math.floor(n / 27)); if (m !== lm) { lm = m; snd("tick"); } tick.textContent = MO[m]; lastN = n; }
      if (u < 1) requestAnimationFrame(step); else end();
    });
    box.addEventListener("click", function () { end(); }, { once: true });
    return end;
  }

  /* ---- banner for big pulls and achievements ---- */
  var q = [], showing = false, held = false;
  function note(o) { q.push(o); if (!showing && !held) next(); }
  /* awards wait until the season has played out, so they don't give the record away */
  function hold(on) { held = on; if (!on && !showing) next(); }
  function next() {
    if (held) { showing = false; return; }
    var o = q.shift(); if (!o) { showing = false; return; } showing = true;
    var d = document.createElement("div"); d.className = "sdnote " + (o.cls || ""); d.setAttribute("role", "status");
    d.innerHTML = '<span class="ni">' + (o.icon || "") + '</span><span class="nt"><small></small><b></b></span>'; d.querySelector("small").textContent = o.kick || ""; d.querySelector("b").textContent = o.text;
    document.body.appendChild(d); snd(o.snd || "unlock"); requestAnimationFrame(function () { requestAnimationFrame(function () { d.classList.add("on"); }); });
    setTimeout(function () { d.classList.remove("on"); setTimeout(function () { d.remove(); next(); }, 260); }, 2600);
  }
  /* card tilt: the enlarged card follows the finger, and foil cards catch the light */
  document.addEventListener("pointermove", function (e) {
    var c = e.target.closest && e.target.closest(".tilt"); if (!c || still()) return;
    var b = c.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
    c.style.setProperty("--rx", (-y * 16).toFixed(1) + "deg"); c.style.setProperty("--ry", (x * 20).toFixed(1) + "deg"); c.style.setProperty("--gx", (x * 100 + 50).toFixed(0) + "%"); c.style.setProperty("--gy", (y * 100 + 50).toFixed(0) + "%");
  }, { passive: true });
  document.addEventListener("pointerout", function (e) { var c = e.target.closest && e.target.closest(".tilt"); if (c && !(e.relatedTarget && c.contains(e.relatedTarget))) ["--rx", "--ry"].forEach(function (k) { c.style.removeProperty(k); }); });
  return { snd: snd, hap: hap, get: function (k) { return set[k]; }, put: put, still: still, confetti: confetti, reel: reel, season: season, note: note, hold: hold };
})();
