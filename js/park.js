/* The ballpark both draft modes share: a night game with stands, lights, a scoreboard and your lineup as cards on the field. */
window.SDPark = (function () {
  /* chip centers in the 1000 x 1070 field; DH sits by the dugout and RP in the bullpen */
  var POS = { CF: [500, 300], LF: [215, 420], RF: [785, 420], SS: [345, 590], "2B": [655, 590], "3B": [150, 735], "1B": [850, 735], SP: [500, 742], C: [500, 962], DH: [165, 962], RP: [835, 962] };
  var LG = function (x) { var h = '<g transform="translate(' + x + ' 0)"><rect x="-5" y="70" width="10" height="150" fill="#22362c"/><rect x="-46" y="34" width="92" height="42" rx="5" fill="#1b2c24"/>'; for (var r = 0; r < 2; r++) for (var c = 0; c < 5; c++) h += '<circle cx="' + (-36 + c * 18) + '" cy="' + (46 + r * 18) + '" r="6.4" fill="#fffbe6"/>'; return h + '<ellipse cx="0" cy="56" rx="150" ry="100" fill="url(#pkGlow)"/></g>'; };
  var SVG = '<svg viewBox="0 0 1000 1070" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs>' +
    '<linearGradient id="pkSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0a1430"/><stop offset=".6" stop-color="#1b2f4d"/><stop offset="1" stop-color="#3b4a58"/></linearGradient>' +
    '<radialGradient id="pkGlow"><stop offset="0" stop-color="#fffbe0" stop-opacity=".55"/><stop offset="1" stop-color="#fffbe0" stop-opacity="0"/></radialGradient>' +
    '<radialGradient id="pkLit" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="#fff7cf" stop-opacity=".22"/><stop offset=".6" stop-color="#fff7cf" stop-opacity=".04"/><stop offset="1" stop-color="#04110a" stop-opacity=".42"/></radialGradient>' +
    '<pattern id="pkFans" width="66" height="36" patternUnits="userSpaceOnUse"><rect width="66" height="36" fill="#16241f"/>' +
    [[6, 8, "#c9584a"], [17, 9, "#e8dcc0"], [28, 8, "#4b78b8"], [39, 9, "#d9a441"], [50, 8, "#e8dcc0"], [61, 9, "#8d6a4a"], [11, 26, "#e8dcc0"], [22, 27, "#7a94a8"], [33, 26, "#c9584a"], [44, 27, "#e8dcc0"], [55, 26, "#5a8f6a"], [1, 27, "#4b78b8"]].map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="4" fill="' + p[2] + '" opacity=".72"/>'; }).join("") + '<path d="M0 17.5H66M0 35.5H66" stroke="#0c1713" stroke-width="2"/></pattern>' +
    '<pattern id="pkMow" width="120" height="120" patternUnits="userSpaceOnUse" patternTransform="rotate(45 500 960)"><rect width="120" height="120" fill="#2b7a43"/><rect width="60" height="120" fill="#348a4e"/></pattern>' +
    '<linearGradient id="pkDirt" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b57a4c"/><stop offset="1" stop-color="#9a6239"/></linearGradient>' +
    '<clipPath id="pkF"><path d="M500 985 L22 507 Q500 -105 978 507 Z"/></clipPath></defs>' +
    '<rect width="1000" height="1070" fill="url(#pkSky)"/><path d="M0 330 Q500 -10 1000 330 V1070 H0Z" fill="url(#pkFans)"/><path d="M0 330 Q500 -10 1000 330" fill="none" stroke="#2a3f35" stroke-width="10"/>' +
    '<path d="M0 420 Q500 60 1000 420" fill="none" stroke="#0d1814" stroke-width="12"/>' + LG(120) + LG(880) +
    '<g><rect x="352" y="26" width="296" height="104" rx="10" fill="#0a120e" stroke="#35504a" stroke-width="6"/><rect x="430" y="130" width="12" height="60" fill="#22362c"/><rect x="558" y="130" width="12" height="60" fill="#22362c"/><text x="500" y="70" text-anchor="middle" font-family="Big Shoulders Display,Impact,sans-serif" font-weight="900" font-size="38" letter-spacing="4" fill="#f4b73a">__T1__</text><text x="500" y="112" text-anchor="middle" font-family="Big Shoulders Display,Impact,sans-serif" font-weight="800" font-size="32" letter-spacing="5" fill="#eef0e6">__T2__</text></g>' +
    '<path d="M500 1010 L0 510 Q500 -140 1000 510 Z" fill="#12402a"/><path d="M0 510 Q500 -140 1000 510" fill="none" stroke="#e8c14a" stroke-width="5"/>' +
    '<path d="M500 985 L22 507 Q500 -105 978 507 Z" fill="url(#pkMow)"/><path d="M22 507 Q500 -105 978 507" fill="none" stroke="url(#pkDirt)" stroke-width="64" clip-path="url(#pkF)"/>' +
    '<rect y="985" width="1000" height="85" fill="#24663a"/><path d="M0 505 L500 1005 L1000 505 V1070 H0Z" fill="#24663a"/>' +
    '<g clip-path="url(#pkF)"><circle cx="500" cy="775" r="318" fill="url(#pkDirt)"/></g><path d="M500 905 L668 737 L500 569 L332 737Z" fill="url(#pkMow)"/>' +
    '<circle cx="500" cy="958" r="96" fill="url(#pkDirt)"/><circle cx="500" cy="742" r="44" fill="url(#pkDirt)"/>' +
    '<path d="M500 985 L22 507 M500 985 L978 507" stroke="#f7f4e8" stroke-width="5" fill="none"/>' +
    '<g fill="#fffdf4"><rect x="697" y="723" width="28" height="28" transform="rotate(45 711 737)"/><rect x="486" y="512" width="28" height="28" transform="rotate(45 500 526)"/><rect x="275" y="723" width="28" height="28" transform="rotate(45 289 737)"/><path d="M484 968h32v14l-16 14-16-14z"/></g>' +
    '<g fill="none" stroke="#f7f4e8" stroke-width="3" opacity=".9"><rect x="424" y="930" width="50" height="86"/><rect x="526" y="930" width="50" height="86"/></g>' +
    '<rect width="1000" height="1070" fill="url(#pkLit)"/></svg>';
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/"/g, "&quot;"); }
  /* image for a player in a decade; fr (a list of franchise codes) limits it to a card of the same franchise */
  function art(dec, id, fr) {
    var k = dec + "|" + id, f = window.CARD_IMG && window.CARD_IMG[k]; if (!f) return "";
    if (fr && fr.indexOf(window.CARD_FR[k]) < 0) return "";
    return encodeURIComponent(f.slice(2).split("|")[0]);
  }
  var INK = ["#6d3b2e", "#2f4f7a", "#3f6246", "#7a5a24", "#54406e", "#2d6470"];
  /* CARD_FACE holds where the face is on each card (percent across, percent down), so round portraits center on it */
  var AT = null;
  function at(file) {
    var k, f = decodeURIComponent(file); if (!AT) { AT = {}; for (k in window.CARD_FACE || {}) if (window.CARD_IMG[k]) AT[window.CARD_IMG[k].slice(2).split("|")[0]] = window.CARD_FACE[k]; }
    var v = AT[f] || "5025"; return [+v.slice(0, 2) / 100, +v.slice(2) / 100];
  }
  function pic(file) { var a = at(file), Z = 270, H = 507 / 340; return '<img src="cards/t/' + file + '" alt="" loading="lazy" decoding="async" draggable="false" style="left:' + (50 - a[0] * Z).toFixed(1) + "%;top:" + (52 - a[1] * Z * H).toFixed(1) + '%">'; }
  function face(file, name, cls) {
    if (file) return '<span class="face ' + (cls || "") + '">' + pic(file) + "</span>";
    var w = String(name).replace(/ (Jr|Sr)\.?$| (II|III|IV)$/i, "").split(" "), n = 0, i; for (i = 0; i < name.length; i++) n += name.charCodeAt(i);
    return '<span class="face none ' + (cls || "") + '" style="background:' + INK[n % INK.length] + '"><i>' + esc(w[0].charAt(0) + (w.length > 1 ? w[w.length - 1].charAt(0) : "")) + "</i></span>";
  }
  /* id: a prefix that keeps the two ballparks on the page from sharing gradient ids
     spots: [{ s: slot, name, sub, file, cls, tap }], t1 and t2: scoreboard lines */
  function html(spots, t1, t2, id) {
    return '<div class="park">' + SVG.replace(/\bpk(Sky|Glow|Lit|Fans|Mow|Dirt|F)\b/g, id + "$1").replace("__T1__", esc(t1)).replace("__T2__", esc(t2)) + spots.map(function (p) {
      var xy = POS[p.s], st = "left:" + xy[0] / 10 + "%;top:" + (xy[1] / 10.7).toFixed(2) + "%", tag = p.tap ? "button" : "div";
      if (p.name) return '<div class="chip2 filled ' + (p.cls || "") + '" style="' + st + '">' + face(p.file, p.full || p.name) + '<b class="cp">' + p.s + '</b>' + (p.sub ? '<em class="cr">' + esc(p.sub) + "</em>" : "") + '<span class="cn">' + esc(p.name) + "</span></div>";
      return "<" + tag + ' class="chip2 open ' + (p.cls || "") + '" style="' + st + '"' + (p.tap ? ' data-slot="' + p.s + '" aria-label="Open ' + p.s + '"' : "") + '><span class="slot">' + p.s + '</span><span class="cn">' + esc(p.txt || "Open") + "</span></" + tag + ">";
    }).join("") + "</div>";
  }
  /* wide screens (iPad on its side, desktop) get two columns */
  var wide = window.matchMedia("(min-width: 1000px)");
  function cols(a, b) { return '<div class="cols"><div class="colA">' + a + '</div><div class="colB">' + b + "</div></div>"; }
  function onWide(f) { if (wide.addEventListener) wide.addEventListener("change", f); else wide.addListener(f); }
  return { wide: wide, onWide: onWide, cols: cols, html: html, face: face, art: art, pic: pic, at: at };
})();
