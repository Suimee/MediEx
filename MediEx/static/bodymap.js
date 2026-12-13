/* =====================================================================
   MediEx - Body map picker (drop-in, loaded by run.py)
   Click a body area -> pick the pain / swelling / rash symptoms for it.
   Uses the location symptoms that exist in your dataset, e.g.
   "do you feel pain somewhere? - temple(l)".
   ===================================================================== */
(function () {
  "use strict";

  // needs the original app.js functions
  if (typeof state === "undefined" || typeof addSymptom !== "function" ||
      typeof removeSymptom !== "function") return;

  var doc = document;
  function q(sel, root) { return (root || doc).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function h(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ------------------------------------------------------------ styles ---- */
  var CSS = [
    ".bm-open{display:inline-flex;align-items:center;gap:8px;margin-top:12px;font:inherit;font-weight:600;font-size:.9rem;",
    "  padding:9px 16px;border-radius:12px;cursor:pointer;color:var(--brand-dark,#0a6a78);background:var(--brand-soft,rgba(14,143,160,.12));",
    "  border:1.5px solid var(--brand,#0e8fa0);transition:all .18s}",
    ".bm-open:hover{transform:translateY(-1px);box-shadow:0 8px 18px -10px var(--brand,#0e8fa0)}",
    ".bm-open[hidden]{display:none}",
    ".bm-overlay{position:fixed;inset:0;z-index:100;display:flex;align-items:center;justify-content:center;padding:18px;",
    "  background:rgba(8,14,24,.55);-webkit-backdrop-filter:blur(5px);backdrop-filter:blur(5px);animation:bmFade .18s ease}",
    ".bm-overlay[hidden]{display:none}",
    "@keyframes bmFade{from{opacity:0}to{opacity:1}}",
    "@keyframes bmPop{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}",
    ".bm-modal{width:min(980px,100%);max-height:calc(100vh - 36px);display:flex;flex-direction:column;overflow:hidden;",
    "  background:var(--solid,#fff);color:var(--text,#122033);border:1px solid var(--line,#dde5ee);border-radius:24px;",
    "  box-shadow:0 40px 80px -30px rgba(0,0,0,.6);animation:bmPop .25s cubic-bezier(.2,.7,.2,1)}",
    ".bm-head{display:flex;align-items:center;gap:12px;padding:16px 20px;border-bottom:1px solid var(--line,#dde5ee)}",
    ".bm-head h3{margin:0;font-size:1.15rem;font-weight:800;letter-spacing:-.02em;flex:1}",
    ".bm-seg{display:inline-flex;padding:3px;border-radius:12px;background:var(--bar-bg,rgba(110,130,165,.2))}",
    ".bm-seg button{font:inherit;font-size:.85rem;font-weight:600;padding:6px 14px;border:0;border-radius:9px;cursor:pointer;",
    "  background:transparent;color:var(--muted,#58697d);transition:all .15s}",
    ".bm-seg button.on{background:var(--solid,#fff);color:var(--brand-dark,#0a6a78);box-shadow:0 2px 8px rgba(0,0,0,.12)}",
    ".bm-x{width:36px;height:36px;border-radius:50%;border:1px solid var(--line,#dde5ee);background:transparent;cursor:pointer;",
    "  font-size:1.2rem;line-height:1;color:var(--text,#122033)}",
    ".bm-x:hover{border-color:var(--brand,#0e8fa0)}",
    ".bm-body{display:grid;grid-template-columns:minmax(230px,320px) 1fr;gap:6px;overflow:hidden;flex:1;min-height:0}",
    ".bm-figure{padding:14px 10px 14px 20px;display:flex;flex-direction:column;align-items:center;justify-content:center;",
    "  background:radial-gradient(circle at 50% 35%,var(--brand-soft,rgba(14,143,160,.12)),transparent 70%)}",
    ".bm-svg{width:100%;max-height:min(62vh,520px);height:auto}",
    ".bm-tip{margin:6px 0 0;font-size:.8rem;color:var(--muted,#58697d);text-align:center}",
    ".bm-svg .zone{cursor:pointer;outline:none}",
    ".bm-svg .s{fill:var(--brand-soft,rgba(14,143,160,.15));stroke:var(--brand,#0e8fa0);stroke-width:1.3;",
    "  transition:fill .18s,stroke .18s,transform .18s}",
    ".bm-svg .zone:hover .s,.bm-svg .zone:focus-visible .s{fill:rgba(14,165,183,.38)}",
    ".bm-svg .zone.active .s{fill:rgba(99,102,241,.38);stroke:#6366f1;stroke-width:2.2}",
    ".bm-svg .zone.has .s{fill:rgba(14,165,183,.85);stroke:#0a6a78}",
    ".bm-svg .zone.has.active .s{fill:rgba(99,102,241,.85);stroke:#4f46e5}",
    ".bm-svg .zone.off{pointer-events:none;opacity:.3}",
    ".bm-svg .eyes{fill:var(--text,#122033);opacity:.55;pointer-events:none}",
    ".bm-badge{pointer-events:none}",
    ".bm-badge circle{fill:#e11d48;stroke:#fff;stroke-width:1.5}",
    ".bm-badge text{fill:#fff;font:700 9px system-ui,sans-serif;text-anchor:middle;dominant-baseline:central}",
    ".bm-panel{padding:18px 22px 18px 14px;overflow:auto;min-height:260px}",
    ".bm-panel h4{margin:0 0 2px;font-size:1.25rem;font-weight:800;letter-spacing:-.02em}",
    ".bm-sub{margin:0 0 14px;color:var(--muted,#58697d);font-size:.88rem}",
    ".bm-empty{display:grid;place-items:center;text-align:center;height:100%;color:var(--muted,#58697d);padding:30px 10px}",
    ".bm-empty .big{font-size:2.6rem;margin-bottom:6px}",
    ".bm-group{margin-bottom:16px}",
    ".bm-group h5{margin:0 0 8px;font-size:.78rem;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted,#58697d)}",
    ".bm-chips{display:flex;flex-wrap:wrap;gap:8px}",
    ".bm-chip{font:inherit;font-size:.86rem;padding:7px 13px;border-radius:999px;cursor:pointer;color:var(--text,#122033);",
    "  background:var(--solid,#fff);border:1.5px solid var(--line,#dde5ee);transition:all .15s}",
    ".bm-chip:hover{border-color:var(--brand,#0e8fa0);transform:translateY(-1px)}",
    ".bm-chip.on{color:#fff;border-color:transparent;background:var(--grad,linear-gradient(135deg,#0ea5b7,#6366f1));",
    "  box-shadow:0 6px 14px -6px rgba(14,165,183,.8)}",
    ".bm-chip.on::before{content:'\\2713  '}",
    ".bm-foot{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:14px 20px;border-top:1px solid var(--line,#dde5ee)}",
    ".bm-count{flex:1;font-size:.9rem;color:var(--muted,#58697d)}",
    ".bm-count b{color:var(--text,#122033)}",
    ".bm-btn{font:inherit;font-weight:600;font-size:.9rem;padding:10px 18px;border-radius:12px;cursor:pointer;",
    "  border:1px solid var(--line,#dde5ee);background:var(--solid,#fff);color:var(--text,#122033);transition:all .15s}",
    ".bm-btn:hover{border-color:var(--brand,#0e8fa0)}",
    ".bm-btn.primary{border:0;color:#fff;background:var(--grad,linear-gradient(135deg,#0ea5b7,#6366f1));",
    "  box-shadow:0 10px 20px -10px rgba(14,165,183,.9)}",
    ".bm-btn.primary:hover{filter:brightness(1.08)}",
    "@media (max-width:760px){",
    "  .bm-overlay{padding:0;align-items:flex-end}",
    "  .bm-modal{max-height:94vh;border-radius:22px 22px 0 0}",
    "  .bm-body{grid-template-columns:1fr;overflow:auto}",
    "  .bm-figure{padding:10px}",
    "  .bm-svg{max-height:300px}",
    "  .bm-panel{padding:10px 18px 18px;overflow:visible;min-height:0}}",
    "@media (prefers-reduced-motion:reduce){.bm-overlay,.bm-modal{animation:none}}"
  ].join("\n");
  var styleEl = h("style");
  styleEl.textContent = CSS;
  doc.head.appendChild(styleEl);

  /* --------------------------------------------------- data definitions ---- */
  // which kinds of location symptoms exist in the dataset
  var TYPES = [
    { id: "pain",     re: /^do you feel pain somewhere\? - (.+)$/,
      title: "Where does it hurt?" },
    { id: "radiate",  re: /^does the pain radiate to another location\? - (.+)$/,
      title: "Does the pain spread here?" },
    { id: "swelling", re: /^where is the swelling located\? - (.+)$/,
      title: "Is anything swollen here?" },
    { id: "affected", re: /^where is the affected region located\? - (.+)$/,
      title: "Rash or skin problem here?" }
  ];

  // body areas -> which region names belong to them
  var ZONES = {
    head:          { name: "Head",              re: /top of the head|forehead|temple|occiput|back of head/ },
    face:          { name: "Face & mouth",      re: /\beye\b|\bear\b|\bnose\b|cheek|\bchin\b|\bjaw\b|mouth|\blip\b|gum|commissure|palace|tongue/ },
    neck:          { name: "Neck & throat",     re: /neck|cervical|thyroid|trachea|pharynx|tonsil/ },
    shoulder:      { name: "Shoulder",          re: /shoulder/ },
    chest:         { name: "Chest",             re: /upper chest|lower chest|breast|side of the chest/ },
    upperback:     { name: "Upper back",        re: /scapula|thoracic spine|posterior chest wall/ },
    lowerback:     { name: "Lower back & side", re: /lumbar|flank/ },
    abdomen_upper: { name: "Upper belly",       re: /epigastric|hypochondrium/ },
    abdomen_lower: { name: "Lower belly",       re: /belly|iliac fossa|flank/ },
    pelvis:        { name: "Pelvic area",       re: /pubis|penis|scrotum|testicle|labia/ },
    arm:           { name: "Upper arm",         re: /biceps|triceps/ },
    hand:          { name: "Wrist & hand",      re: /wrist|finger|thumb/ },
    hip:           { name: "Hip",               re: /\bhip\b/ },
    buttock:       { name: "Buttock",           re: /buttock/ },
    thigh:         { name: "Thigh",             re: /thigh/ },
    knee:          { name: "Knee",              re: /knee|popliteal/ },
    leg:           { name: "Lower leg",         re: /calf|tibia/ },
    foot:          { name: "Ankle & foot",      re: /ankle|foot|sole|toe/ }
  };

  // simple mannequin shapes: [zone, tag, attributes]
  var FRONT = [
    ["shoulder", "ellipse", { cx: 66, cy: 96, rx: 17, ry: 13 }],
    ["shoulder", "ellipse", { cx: 134, cy: 96, rx: 17, ry: 13 }],
    ["arm", "rect", { x: 48, y: 108, width: 17, height: 50, rx: 8.5 }],
    ["arm", "rect", { x: 135, y: 108, width: 17, height: 50, rx: 8.5 }],
    ["hand", "rect", { x: 42, y: 161, width: 16, height: 54, rx: 8 }],
    ["hand", "rect", { x: 142, y: 161, width: 16, height: 54, rx: 8 }],
    ["neck", "rect", { x: 91, y: 62, width: 18, height: 21, rx: 7 }],
    ["head", "ellipse", { cx: 100, cy: 36, rx: 25, ry: 29 }],
    ["face", "ellipse", { cx: 100, cy: 43, rx: 16, ry: 19 }],
    ["chest", "rect", { x: 78, y: 85, width: 44, height: 48, rx: 14 }],
    ["abdomen_upper", "rect", { x: 80, y: 135, width: 40, height: 24, rx: 8 }],
    ["abdomen_lower", "rect", { x: 80, y: 161, width: 40, height: 28, rx: 8 }],
    ["pelvis", "rect", { x: 87, y: 191, width: 26, height: 16, rx: 8 }],
    ["hip", "ellipse", { cx: 73, cy: 205, rx: 13, ry: 13 }],
    ["hip", "ellipse", { cx: 127, cy: 205, rx: 13, ry: 13 }],
    ["thigh", "rect", { x: 76, y: 217, width: 22, height: 68, rx: 11 }],
    ["thigh", "rect", { x: 102, y: 217, width: 22, height: 68, rx: 11 }],
    ["knee", "ellipse", { cx: 87, cy: 295, rx: 11, ry: 10 }],
    ["knee", "ellipse", { cx: 113, cy: 295, rx: 11, ry: 10 }],
    ["leg", "rect", { x: 77, y: 308, width: 20, height: 64, rx: 10 }],
    ["leg", "rect", { x: 103, y: 308, width: 20, height: 64, rx: 10 }],
    ["foot", "ellipse", { cx: 87, cy: 391, rx: 13, ry: 8 }],
    ["foot", "ellipse", { cx: 113, cy: 391, rx: 13, ry: 8 }]
  ];
  var BACK = [
    ["shoulder", "ellipse", { cx: 66, cy: 96, rx: 17, ry: 13 }],
    ["shoulder", "ellipse", { cx: 134, cy: 96, rx: 17, ry: 13 }],
    ["arm", "rect", { x: 48, y: 108, width: 17, height: 50, rx: 8.5 }],
    ["arm", "rect", { x: 135, y: 108, width: 17, height: 50, rx: 8.5 }],
    ["hand", "rect", { x: 42, y: 161, width: 16, height: 54, rx: 8 }],
    ["hand", "rect", { x: 142, y: 161, width: 16, height: 54, rx: 8 }],
    ["neck", "rect", { x: 91, y: 62, width: 18, height: 21, rx: 7 }],
    ["head", "ellipse", { cx: 100, cy: 36, rx: 25, ry: 29 }],
    ["upperback", "rect", { x: 78, y: 85, width: 44, height: 50, rx: 14 }],
    ["lowerback", "rect", { x: 80, y: 137, width: 40, height: 40, rx: 10 }],
    ["buttock", "ellipse", { cx: 88, cy: 197, rx: 14, ry: 16 }],
    ["buttock", "ellipse", { cx: 112, cy: 197, rx: 14, ry: 16 }],
    ["thigh", "rect", { x: 76, y: 217, width: 22, height: 68, rx: 11 }],
    ["thigh", "rect", { x: 102, y: 217, width: 22, height: 68, rx: 11 }],
    ["knee", "ellipse", { cx: 87, cy: 295, rx: 11, ry: 10 }],
    ["knee", "ellipse", { cx: 113, cy: 295, rx: 11, ry: 10 }],
    ["leg", "rect", { x: 77, y: 308, width: 20, height: 64, rx: 10 }],
    ["leg", "rect", { x: 103, y: 308, width: 20, height: 64, rx: 10 }],
    ["foot", "ellipse", { cx: 87, cy: 391, rx: 13, ry: 8 }],
    ["foot", "ellipse", { cx: 113, cy: 391, rx: 13, ry: 8 }]
  ];
  var VIEWS = { front: FRONT, back: BACK };

  /* -------------------------------------------------------------- data ---- */
  var data = null;        // zoneId -> { pain:[], radiate:[], swelling:[], affected:[] }
  var total = 0;

  function prettyRegion(raw) {
    var side = "";
    var m = raw.match(/\((l|r)\)$/);
    if (m) { side = m[1] === "l" ? "left" : "right"; raw = raw.replace(/\((l|r)\)$/, ""); }
    raw = raw.trim();
    raw = raw.charAt(0).toUpperCase() + raw.slice(1);
    return side ? raw + " · " + side : raw;
  }

  function buildData() {
    if (data || !state.all.length) return !!data;
    var d = {};
    Object.keys(ZONES).forEach(function (z) {
      d[z] = { pain: [], radiate: [], swelling: [], affected: [] };
    });
    total = 0;
    state.all.forEach(function (sym) {
      for (var t = 0; t < TYPES.length; t++) {
        var m = TYPES[t].re.exec(sym.label);
        if (!m) continue;
        var region = m[1];
        if (region === "nowhere" || region === "na") return;
        var used = false;
        Object.keys(ZONES).forEach(function (z) {
          if (ZONES[z].re.test(region)) {
            d[z][TYPES[t].id].push({ sym: sym, text: prettyRegion(region) });
            used = true;
          }
        });
        if (used) total++;
        return;
      }
    });
    Object.keys(d).forEach(function (z) {
      TYPES.forEach(function (t) {
        d[z][t.id].sort(function (a, b) { return a.text.localeCompare(b.text); });
      });
    });
    data = d;
    return true;
  }

  function zoneItems(z) {
    var o = data[z], all = [];
    TYPES.forEach(function (t) { all = all.concat(o[t.id]); });
    return all;
  }
  function isOn(sym) {
    return state.selected.some(function (x) { return x.id === sym.id; });
  }
  function zoneSelectedCount(z) {
    return zoneItems(z).filter(function (it) { return isOn(it.sym); }).length;
  }
  function allMapSymptoms() {
    var seen = {}, list = [];
    Object.keys(data).forEach(function (z) {
      zoneItems(z).forEach(function (it) {
        if (!seen[it.sym.id]) { seen[it.sym.id] = 1; list.push(it.sym); }
      });
    });
    return list;
  }

  /* ----------------------------------------------------------- the modal ---- */
  var view = "front", activeZone = null, built = false;
  var overlay, svgBox, panel, countEl, openBtn, segFront, segBack, closeBtn, lastFocus = null;

  function attrs(o) {
    return Object.keys(o).map(function (k) { return k + '="' + o[k] + '"'; }).join(" ");
  }
  function anchorOf(tag, a) {
    return tag === "ellipse" ? [a.cx + a.rx * 0.88, a.cy - a.ry * 0.72] : [a.x + a.width - 3, a.y + 4];
  }

  function renderFigure() {
    var shapes = VIEWS[view], zonesInView = {}, order = [];
    shapes.forEach(function (s) {
      if (!zonesInView[s[0]]) { zonesInView[s[0]] = []; order.push(s[0]); }
      zonesInView[s[0]].push(s);
    });
    var out = '<svg class="bm-svg" viewBox="0 0 200 410" role="group" aria-label="Body, ' + view + ' view">';
    // draw in the original order so the face sits on top of the head
    var drawn = {};
    shapes.forEach(function (s) {
      var z = s[0];
      if (drawn[z]) return;
      drawn[z] = true;
      var cnt = zoneSelectedCount(z), n = zoneItems(z).length;
      var cls = "zone" + (cnt ? " has" : "") + (z === activeZone ? " active" : "") + (n ? "" : " off");
      out += '<g class="' + cls + '" data-z="' + z + '" role="button" tabindex="' + (n ? 0 : -1) +
             '" aria-label="' + ZONES[z].name + (cnt ? ", " + cnt + " selected" : "") + '"><title>' +
             ZONES[z].name + "</title>";
      zonesInView[z].forEach(function (sh) {
        out += "<" + sh[1] + ' class="s" ' + attrs(sh[2]) + "/>";
      });
      out += "</g>";
    });
    // little eyes on the face (front only) and count badges
    if (view === "front") {
      out += '<circle class="eyes" cx="93" cy="38" r="1.8"/><circle class="eyes" cx="107" cy="38" r="1.8"/>';
    }
    order.forEach(function (z) {
      var cnt = zoneSelectedCount(z);
      if (!cnt) return;
      var first = zonesInView[z][0], p = anchorOf(first[1], first[2]);
      out += '<g class="bm-badge" transform="translate(' + p[0].toFixed(1) + " " + p[1].toFixed(1) + ')">' +
             '<circle r="8"/><text>' + cnt + "</text></g>";
    });
    out += "</svg>";
    svgBox.innerHTML = out;      // built only from constants above, never from user data
  }

  function chipFor(it) {
    var b = h("button", "bm-chip" + (isOn(it.sym) ? " on" : ""), it.text);
    b.type = "button";
    b.setAttribute("aria-pressed", String(isOn(it.sym)));
    b.title = it.sym.label;
    b.addEventListener("click", function () {
      if (isOn(it.sym)) removeSymptom(it.sym.id); else addSymptom(it.sym);
      refresh();
    });
    return b;
  }

  function renderPanel() {
    panel.replaceChildren();
    if (!activeZone) {
      var e = h("div", "bm-empty");
      var inner = h("div");
      inner.append(h("div", "big", "👆"),
        h("b", "", "Tap a body area"),
        h("div", "", "Choose where it hurts, then pick the symptoms that fit."));
      e.appendChild(inner);
      panel.appendChild(e);
      return;
    }
    panel.appendChild(h("h4", "", ZONES[activeZone].name));
    panel.appendChild(h("p", "bm-sub", "Tap to select. Left / right means YOUR left or right."));
    TYPES.forEach(function (t) {
      var items = data[activeZone][t.id];
      if (!items.length) return;
      var g = h("div", "bm-group");
      g.appendChild(h("h5", "", t.title));
      var row = h("div", "bm-chips");
      items.forEach(function (it) { row.appendChild(chipFor(it)); });
      g.appendChild(row);
      panel.appendChild(g);
    });
  }

  function renderFooter() {
    var n = allMapSymptoms().filter(isOn).length;
    countEl.replaceChildren();
    var b = h("b", "", String(n));
    countEl.append(b, doc.createTextNode(n === 1 ? " body-map symptom selected" : " body-map symptoms selected"));
  }

  function refresh() {
    if (!built) return;
    renderFigure();
    renderPanel();
    renderFooter();
  }

  function setView(v) {
    view = v;
    segFront.classList.toggle("on", v === "front");
    segBack.classList.toggle("on", v === "back");
    segFront.setAttribute("aria-pressed", String(v === "front"));
    segBack.setAttribute("aria-pressed", String(v === "back"));
    // keep the active zone only if it exists in this view
    if (activeZone && !VIEWS[v].some(function (s) { return s[0] === activeZone; })) activeZone = null;
    refresh();
  }

  function pickZone(z) {
    if (!z || !data[z] || !zoneItems(z).length) return;
    activeZone = z;
    refresh();
    if (window.matchMedia && window.matchMedia("(max-width:760px)").matches) {
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function open() {
    if (!buildData()) return;
    lastFocus = doc.activeElement;
    overlay.hidden = false;
    doc.body.style.overflow = "hidden";
    refresh();
    closeBtn.focus();
  }
  function close() {
    overlay.hidden = true;
    doc.body.style.overflow = "";
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function buildModal() {
    overlay = h("div", "bm-overlay");
    overlay.hidden = true;
    var modal = h("div", "bm-modal");
    modal.setAttribute("role", "dialog");
    modal.setAttribute("aria-modal", "true");
    modal.setAttribute("aria-label", "Body map symptom picker");

    var head = h("div", "bm-head");
    head.appendChild(h("h3", "", "🧍 Body map"));
    var seg = h("div", "bm-seg");
    segFront = h("button", "on", "Front");
    segBack = h("button", "", "Back");
    segFront.type = segBack.type = "button";
    segFront.addEventListener("click", function () { setView("front"); });
    segBack.addEventListener("click", function () { setView("back"); });
    seg.append(segFront, segBack);
    closeBtn = h("button", "bm-x", "×");
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close body map");
    closeBtn.addEventListener("click", close);
    head.append(seg, closeBtn);

    var body = h("div", "bm-body");
    var fig = h("div", "bm-figure");
    svgBox = h("div");
    svgBox.style.width = "100%";
    fig.append(svgBox, h("p", "bm-tip", "Click a body area · use Front / Back to switch"));
    panel = h("div", "bm-panel");
    body.append(fig, panel);

    var foot = h("div", "bm-foot");
    countEl = h("div", "bm-count");
    var clear = h("button", "bm-btn", "Clear map picks");
    var done = h("button", "bm-btn", "Done");
    var go = h("button", "bm-btn primary", "Check now");
    clear.type = done.type = go.type = "button";
    clear.addEventListener("click", function () {
      allMapSymptoms().forEach(function (s) { if (isOn(s)) removeSymptom(s.id); });
      refresh();
    });
    done.addEventListener("click", close);
    go.addEventListener("click", function () {
      close();
      if (typeof diagnose === "function") diagnose();
    });
    foot.append(countEl, clear, done, go);

    modal.append(head, body, foot);
    overlay.appendChild(modal);
    doc.body.appendChild(overlay);

    // interactions
    svgBox.addEventListener("click", function (e) {
      var g = e.target.closest ? e.target.closest(".zone") : null;
      if (g) pickZone(g.getAttribute("data-z"));
    });
    svgBox.addEventListener("keydown", function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      var g = e.target.closest ? e.target.closest(".zone") : null;
      if (g) { e.preventDefault(); pickZone(g.getAttribute("data-z")); }
    });
    overlay.addEventListener("mousedown", function (e) { if (e.target === overlay) close(); });
    doc.addEventListener("keydown", function (e) {
      if (!overlay.hidden && e.key === "Escape") { e.preventDefault(); close(); }
    });
    built = true;
  }

  /* ----------------------------------------- the "open" button on the form ---- */
  function addOpenButton() {
    var anchor = q("#chips") || q(".search");
    if (!anchor) return;
    openBtn = h("button", "bm-open", "🧍 Pick from body map");
    openBtn.type = "button";
    openBtn.hidden = true;                 // shown once we know the dataset has locations
    openBtn.addEventListener("click", open);
    // right above the selected-symptom chips
    anchor.insertAdjacentElement("beforebegin", openBtn);
  }

  // keep the map in sync when chips are removed in the main form
  var chips = q("#chips");
  if (chips) new MutationObserver(function () { if (built && !overlay.hidden) refresh(); })
    .observe(chips, { childList: true });

  buildModal();
  addOpenButton();

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (buildData()) {
      clearInterval(timer);
      openBtn.hidden = total === 0;       // no location symptoms (e.g. other dataset) -> hide feature
    } else if (tries > 240) {
      clearInterval(timer);
    }
  }, 250);
})();
