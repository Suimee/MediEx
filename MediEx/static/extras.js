/* =====================================================================
   MediEx - extra features (loaded after app.js by run.py)
   Adds: dark/light toggle, quick-pick symptoms, voice input, emergency
   warning, animated result rings, copy/download/print report,
   recent-checks history, scroll effects, shortcuts.
   ===================================================================== */
(function () {
  "use strict";

  // app.js must have run (it defines state / diagnose / addSymptom ...)
  if (typeof state === "undefined" || typeof diagnose !== "function") return;

  var doc = document;
  function q(sel, root) { return (root || doc).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function h(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ------------------------------------------------------------ toast ---- */
  var toastEl = null;
  function toast(msg) {
    if (!toastEl) {
      toastEl = h("div", "toast");
      toastEl.setAttribute("role", "status");
      doc.body.appendChild(toastEl);
    }
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastEl._t);
    toastEl._t = setTimeout(function () { toastEl.classList.remove("show"); }, 2200);
  }

  /* -------------------------------------------------- background blobs ---- */
  doc.body.appendChild(h("div", "bg-blob b1"));
  doc.body.appendChild(h("div", "bg-blob b2"));
  var progress = h("div", "progress");
  doc.body.appendChild(progress);

  /* -------------------------------------------------------- theme toggle ---- */
  var themeBtn = h("button", "theme-btn");
  themeBtn.type = "button";
  function applyTheme(t) {
    doc.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("mediex-theme", t); } catch (e) { /* ignore */ }
    themeBtn.textContent = t === "dark" ? "☀️" : "🌙";
    themeBtn.setAttribute("aria-label", t === "dark" ? "Switch to light mode" : "Switch to dark mode");
    themeBtn.title = themeBtn.getAttribute("aria-label");
  }
  themeBtn.addEventListener("click", function () {
    applyTheme(doc.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });
  var nav = q(".top nav");
  if (nav) nav.appendChild(themeBtn);
  applyTheme(doc.documentElement.getAttribute("data-theme") || "light");

  /* ------------------------------------------------- disclaimer banner ---- */
  var header = q(".top");
  if (header && !q(".banner")) {
    var banner = h("div", "banner",
      "Educational tool only - not medical advice. In an emergency, contact your local emergency services.");
    header.insertAdjacentElement("afterend", banner);
  }

  /* ----------------------------------------------------------- hero ---- */
  var hero = q(".hero");
  if (hero) {
    var badges = h("div", "hero-badges");
    ["🧠 Rule-based & explainable", "🔒 Nothing is stored", "⚡ Instant results"].forEach(function (t) {
      badges.appendChild(h("span", "", t));
    });
    var cta = h("a", "cta", "Start symptom check ↓");
    cta.href = "#checker";
    var ecg = h("div", "ecg-wrap");
    ecg.setAttribute("aria-hidden", "true");
    ecg.innerHTML = '<svg class="ecg" viewBox="0 0 600 80" preserveAspectRatio="none">' +
      '<path pathLength="900" d="M0 40 H120 L140 40 L155 10 L175 70 L192 25 L205 40 H330 L350 40 ' +
      'L365 12 L385 68 L402 28 L415 40 H600"/></svg>';
    hero.append(badges, cta, ecg);
  }

  /* ------------------------------------------------------ quick picks ---- */
  // Matches the real symptom labels in whichever dataset is loaded.
  var QUICK = [
    { n: "Fever",           re: /\bfever\b/i, not: /hay fever/i, say: ["fever", "temperature"] },
    { n: "Cough",           re: /^do you have a cough\?|^cough$/i, say: ["cough"] },
    { n: "Sore throat",     re: /sore throat|^throat irritation$/i, say: ["sore throat", "throat"] },
    { n: "Runny nose",      re: /clear runny nose|^runny nose$/i, say: ["runny nose", "congestion"] },
    { n: "Shortness of breath", re: /shortness of breath|^breathlessness$/i, say: ["breath", "breathing"] },
    { n: "Headache",        re: /^headache$/i, say: ["headache"] },
    { n: "Nausea",          re: /nauseous|^nausea$/i, say: ["nausea", "nauseous"] },
    { n: "Vomiting",        re: /^vomiting$/i, say: ["vomit"] },
    { n: "Diarrhea",        re: /diarrh?o?ea/i, say: ["diarrhea", "diarrhoea"] },
    { n: "Fatigue",         re: /fatigue|^lethargy$/i, say: ["fatigue", "tired", "tiredness"] },
    { n: "Dizziness",       re: /lightheaded and dizzy|^dizziness$/i, say: ["dizzy", "dizziness", "lightheaded"] },
    { n: "Palpitations",    re: /palpitations/i, say: ["palpitation", "heart racing"] },
    { n: "Chest pain",      re: /chest pain even at rest|^chest pain$/i, say: ["chest pain"] },
    { n: "Swelling",        re: /swelling in one or more areas/i, say: ["swelling", "swollen"] },
    { n: "Muscle pain",     re: /diffuse \(widespread\) muscle pain|^muscle pain$/i, say: ["muscle pain", "body ache"] },
    { n: "Itching",         re: /^itching$/i, say: ["itch"] },
    { n: "Skin rash",       re: /^skin rash$/i, say: ["rash"] },
    { n: "Joint pain",      re: /^joint pain$/i, say: ["joint pain"] },
    { n: "Loss of appetite", re: /decrease in appetite|loss of appetite/i, say: ["appetite"] },
    { n: "Confusion",       re: /confused or disorientated/i, say: ["confus"] }
  ];
  var quickBuilt = false;
  var quickButtons = [];   // {btn, sym}

  function findSymptom(entry) {
    for (var i = 0; i < state.all.length; i++) {
      var l = state.all[i].label;
      if (entry.re.test(l) && !(entry.not && entry.not.test(l))) return state.all[i];
    }
    return null;
  }
  function isSelected(sym) {
    return state.selected.some(function (x) { return x.id === sym.id; });
  }
  function toggleSymptom(sym) {
    if (isSelected(sym)) removeSymptom(sym.id); else addSymptom(sym);
  }
  function buildQuick() {
    if (quickBuilt || !state.all.length) return;
    var search = q(".search");
    if (!search) return;
    quickBuilt = true;
    var wrap = h("div", "quick");
    var lab = h("div", "quick-label", "Common symptoms · press ");
    lab.appendChild(h("kbd", "", "/"));
    lab.appendChild(doc.createTextNode(" to search"));
    var row = h("div", "quick-row");
    QUICK.forEach(function (entry) {
      var sym = findSymptom(entry);
      if (!sym) return;
      var b = h("button", "qchip", entry.n);
      b.type = "button";
      b.title = sym.label;
      b.addEventListener("click", function () { toggleSymptom(sym); });
      row.appendChild(b);
      quickButtons.push({ btn: b, sym: sym, entry: entry });
    });
    if (!quickButtons.length) return;
    wrap.append(lab, row);
    search.insertAdjacentElement("afterend", wrap);
    syncSelection();
  }
  var pollTries = 0;
  var poll = setInterval(function () {
    buildQuick();
    if (quickBuilt || ++pollTries > 240) clearInterval(poll);
  }, 250);

  /* ------------------------------------------ emergency warning (red flags) */
  var RED = /lose consciousness|lost consciousness|chest pain even at rest|difficulty breathing in a significant way|coughing up blood|thrown up blood|blood clots in your stool|weakness\/paralysis|paralysis on one side|confused or disorientated|feel like you are dying|choking or suffocating|unconscious|slurred|stroke/i;
  var URGENT = /anaphylaxis|pulmonary embolism|nstemi|stemi|unstable angina|pulmonary edema|boerhaave|pneumothorax|epiglottitis|ebola|guillain|laryg|croup|myocarditis|acute copd|bronchospasm/i;
  var alertEl = null;

  function syncAlert() {
    var hits = state.selected.filter(function (s) { return RED.test(s.label); });
    if (hits.length && !alertEl) {
      alertEl = h("div", "alert-red");
      alertEl.setAttribute("role", "alert");
      alertEl.appendChild(h("span", "ico", "🚨"));
      var t = h("div");
      var b = h("b", "", "Possible warning signs. ");
      t.append(b, doc.createTextNode(
        "Some selected symptoms can point to a serious condition. If they are severe or came on suddenly, " +
        "contact your local emergency services or go to the nearest hospital instead of waiting for this tool."));
      alertEl.appendChild(t);
      var anchor = q("#chipHint");
      if (anchor) anchor.insertAdjacentElement("afterend", alertEl);
    } else if (!hits.length && alertEl) {
      alertEl.remove();
      alertEl = null;
    }
  }

  function syncSelection() {
    quickButtons.forEach(function (o) { o.btn.classList.toggle("on", isSelected(o.sym)); });
    syncAlert();
  }
  var chips = q("#chips");
  if (chips) new MutationObserver(syncSelection).observe(chips, { childList: true });

  /* ------------------------------------------------------- voice input ---- */
  var SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  var searchBox = q(".search");
  if (SR && searchBox) {
    var mic = h("button", "mic", "🎤");
    mic.type = "button";
    mic.title = "Speak your symptoms";
    mic.setAttribute("aria-label", "Speak your symptoms");
    var rec = null;
    mic.addEventListener("click", function () {
      if (rec) { rec.stop(); return; }
      try {
        rec = new SR();
        rec.lang = "en-US";
        rec.interimResults = false;
        rec.maxAlternatives = 1;
        rec.onstart = function () { mic.classList.add("on"); toast("Listening... say e.g. “fever and cough”"); };
        rec.onerror = function () { toast("Voice input unavailable (needs Chrome/Edge and internet)."); };
        rec.onend = function () { mic.classList.remove("on"); rec = null; };
        rec.onresult = function (e) {
          var text = (e.results[0][0].transcript || "").toLowerCase();
          var added = 0;
          quickButtons.forEach(function (o) {
            var hit = o.entry.say.some(function (w) { return text.indexOf(w) !== -1; });
            if (hit && !isSelected(o.sym)) { addSymptom(o.sym); added++; }
          });
          if (added) toast("Added " + added + " symptom" + (added > 1 ? "s" : "") + " from “" + text + "”");
          else {
            var input = q("#symInput");
            input.value = text;
            input.dispatchEvent(new Event("input"));
            input.focus();
            toast("Heard “" + text + "” - pick a match below");
          }
        };
        rec.start();
      } catch (err) { rec = null; }
    });
    searchBox.appendChild(mic);
  }

  /* ------------------------------------------------- keyboard shortcuts ---- */
  doc.addEventListener("keydown", function (e) {
    var tag = (e.target && e.target.tagName) || "";
    if (e.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(tag) && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      var i = q("#symInput");
      if (i) { i.scrollIntoView({ behavior: "smooth", block: "center" }); i.focus(); }
    }
  });

  /* ------------------------------------- capture the API responses ---- */
  var lastData = null, lastReq = null;
  var origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch) {
    window.fetch = function (input, init) {
      var p = origFetch(input, init);
      try {
        var url = typeof input === "string" ? input : (input && input.url) || "";
        if (url.indexOf("/api/diagnose") !== -1 && init && init.body) {
          var req = null;
          try { req = JSON.parse(init.body); } catch (e) { /* ignore */ }
          p.then(function (r) {
            if (!r.ok) return;
            r.clone().json().then(function (d) {
              lastData = d; lastReq = req;
              saveHistory(req, d);
              syncTools();
            }).catch(function () {});
          }).catch(function () {});
        }
      } catch (e) { /* never break the app */ }
      return p;
    };
  }

  /* ---------------------------------------- enhance each result card ---- */
  function animateRing(ring, label, target) {
    var start = null, dur = 900;
    function step(ts) {
      if (start === null) start = ts;
      var p = Math.min(1, (ts - start) / dur);
      var v = target * (1 - Math.pow(1 - p, 3));
      label.textContent = (Math.round(v * 10) / 10) + "%";
      ring.style.setProperty("--p", Math.min(100, v));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function enhanceResults() {
    qa("#results .result").forEach(function (card) {
      if (card.dataset.enh) return;
      card.dataset.enh = "1";
      var pctEl = q(".r-pct", card), nameEl = q(".r-name", card), head = q(".r-head", card);
      if (!pctEl || !nameEl || !head) return;
      var val = parseFloat(pctEl.textContent) || 0;
      var name = nameEl.textContent.replace(/^\d+\.\s*/, "");
      var lvl = val >= 60 ? "high" : val >= 30 ? "med" : "low";
      card.classList.add("lvl-" + lvl);

      var ring = h("div", "ring");
      var label = h("span", "", "0%");
      ring.appendChild(label);
      var titles = h("div", "r-titles");
      head.insertBefore(titles, nameEl);
      titles.appendChild(nameEl);
      var badges = h("div", "badges");
      badges.appendChild(h("span", "badge b-" + lvl,
        lvl === "high" ? "Strong match" : lvl === "med" ? "Possible match" : "Weak match"));
      if (URGENT.test(name)) badges.appendChild(h("span", "badge urgent", "Seek medical care promptly"));
      titles.appendChild(badges);
      head.insertBefore(ring, titles);
      animateRing(ring, label, val);
    });
  }

  /* ------------------------------------------- toolbar: copy/save/print ---- */
  var tools = null, note = null;
  function historyLabels(ids) {
    return (ids || []).map(function (id) {
      var cb = q('#history input[value="' + id + '"]');
      var sp = cb && cb.parentNode && q("span", cb.parentNode);
      return sp ? sp.textContent : id;
    });
  }
  function reportText() {
    var d = lastData, r = lastReq || {};
    if (!d) return "";
    var L = [];
    L.push("MediEx - symptom check report");
    L.push("Date: " + new Date().toLocaleString());
    L.push("Educational use only - NOT medical advice.");
    L.push("");
    L.push("Symptoms entered:");
    (d.symptoms_used || []).forEach(function (s) { L.push("  - " + s); });
    if (r.age) L.push("Age: " + r.age);
    var hl = historyLabels(r.history);
    if (hl.length) L.push("History / risk factors: " + hl.join(", "));
    L.push("");
    L.push("Possible conditions (ranked):");
    (d.results || []).forEach(function (x, i) {
      L.push((i + 1) + ". " + x.disease + " - " + x.certainty + "%");
      if (x.description) L.push("   " + x.description);
      if (x.matched && x.matched.length) L.push("   Matched: " + x.matched.join("; "));
      if (i === 0 && x.precautions && x.precautions.length) {
        L.push("   Suggested precautions:");
        x.precautions.forEach(function (p) { L.push("     * " + p); });
      }
    });
    L.push("");
    L.push("This is a rule-based educational tool. See a qualified health professional for any real concern.");
    return L.join("\n");
  }
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      var ta = h("textarea");
      ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
      doc.body.appendChild(ta); ta.select();
      try { doc.execCommand("copy") ? resolve() : reject(); } catch (e) { reject(e); }
      ta.remove();
    });
  }
  function buildTools() {
    var results = q("#results");
    if (!results || tools) return;
    tools = h("div", "res-tools");
    tools.hidden = true;
    var bCopy = h("button", "tool", "📋 Copy summary");
    var bSave = h("button", "tool", "⬇️ Download .txt");
    var bPrint = h("button", "tool", "🖨️ Print");
    [bCopy, bSave, bPrint].forEach(function (b) { b.type = "button"; });
    bCopy.addEventListener("click", function () {
      copyText(reportText()).then(function () { toast("Summary copied"); },
                                  function () { toast("Could not copy"); });
    });
    bSave.addEventListener("click", function () {
      var blob = new Blob([reportText()], { type: "text/plain" });
      var a = h("a");
      a.href = URL.createObjectURL(blob);
      a.download = "mediex-report-" + new Date().toISOString().slice(0, 10) + ".txt";
      doc.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
      toast("Report downloaded");
    });
    bPrint.addEventListener("click", function () { window.print(); });
    tools.append(bCopy, bSave, bPrint);
    results.insertAdjacentElement("beforebegin", tools);

    note = h("div", "res-note",
      "These are rule-based suggestions, not a diagnosis. Percentages show how well your symptoms fit each condition, " +
      "not the chance that you have it.");
    note.hidden = true;
    results.insertAdjacentElement("afterend", note);
  }
  function syncTools() {
    buildTools();
    var has = !!(lastData && q("#results .result"));
    if (tools) tools.hidden = !has;
    if (note) note.hidden = !has;
  }
  window.addEventListener("beforeprint", function () {
    qa("#results details").forEach(function (d) { d.open = true; });
  });

  var resultsBox = q("#results");
  if (resultsBox) {
    new MutationObserver(function () { enhanceResults(); syncTools(); })
      .observe(resultsBox, { childList: true });
  }

  /* --------------------------------------------------- recent checks ---- */
  var HKEY = "mediex-history";
  var recentCard = null;

  function loadHistory() {
    try { return JSON.parse(localStorage.getItem(HKEY)) || []; } catch (e) { return []; }
  }
  function storeHistory(list) {
    try { localStorage.setItem(HKEY, JSON.stringify(list)); } catch (e) { /* ignore */ }
  }
  function entryKey(e) {
    return (e.ids || []).slice().sort().join("|") + "#" + (e.age || "") + "#" + (e.history || []).slice().sort().join("|");
  }
  function saveHistory(req, d) {
    if (!req || !d || !d.results || !d.results.length) return;
    var e = {
      t: Date.now(), ids: req.symptoms || [], age: req.age || "", history: req.history || [],
      top: d.results[0].disease, pct: d.results[0].certainty
    };
    var list = loadHistory().filter(function (x) { return entryKey(x) !== entryKey(e); });
    list.unshift(e);
    storeHistory(list.slice(0, 8));
    renderRecent();
  }
  function ago(t) {
    var s = Math.max(1, Math.round((Date.now() - t) / 1000));
    if (s < 60) return "just now";
    if (s < 3600) return Math.round(s / 60) + " min ago";
    if (s < 86400) return Math.round(s / 3600) + " h ago";
    return Math.round(s / 86400) + " d ago";
  }
  function restore(e) {
    var map = {};
    state.all.forEach(function (s) { map[s.id] = s; });
    state.selected = (e.ids || []).map(function (id) {
      return map[id] || { id: id, label: id.replace(/_/g, " ") };
    });
    renderChips();
    var age = q("#age");
    if (age) age.value = e.age || "";
    qa("#history input").forEach(function (c) { c.checked = (e.history || []).indexOf(c.value) !== -1; });
    var sec = q("#checker");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
    diagnose();
  }
  function renderRecent() {
    var list = loadHistory();
    if (!recentCard) {
      var anchor = q("#checker");
      if (!anchor) return;
      recentCard = h("section", "card recent reveal in");
      recentCard.id = "recentCard";
      anchor.insertAdjacentElement("afterend", recentCard);
    }
    recentCard.hidden = !list.length;
    recentCard.replaceChildren();
    if (!list.length) return;
    var head = h("div", "recent-head");
    head.appendChild(h("h2", "", "Recent checks"));
    var clear = h("button", "tool", "Clear history");
    clear.type = "button";
    clear.addEventListener("click", function () { storeHistory([]); renderRecent(); toast("History cleared"); });
    head.appendChild(clear);
    var box = h("div", "recent-list");
    list.forEach(function (e) {
      var b = h("button", "recent-item");
      b.type = "button";
      b.append(h("span", "pct", e.pct + "%"), h("span", "nm", e.top),
               h("span", "meta", (e.ids || []).length + " symptoms · " + ago(e.t)));
      b.addEventListener("click", function () { restore(e); });
      box.appendChild(b);
    });
    recentCard.append(head, box);
    recentCard.appendChild(h("p", "hint", "Saved only in this browser. Click one to run it again."));
  }
  renderRecent();

  /* ----------------------------------------------------------- footer ---- */
  if (!q(".foot")) {
    var foot = h("footer", "foot wrap");
    var b = h("b", "", "MediExpert");
    foot.append(b, doc.createTextNode(" · Educational rule-based expert system · Not a medical device · Built with Flask"));
    var main = q("main");
    if (main) main.insertAdjacentElement("afterend", foot);
  }

  /* ----------------------------------------- scroll effects / to-top ---- */
  var toTop = h("button", "totop", "↑");
  toTop.type = "button";
  toTop.setAttribute("aria-label", "Back to top");
  toTop.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: "smooth" }); });
  doc.body.appendChild(toTop);

  function onScroll() {
    var max = doc.documentElement.scrollHeight - window.innerHeight;
    progress.style.width = (max > 0 ? (window.scrollY / max) * 100 : 0) + "%";
    toTop.classList.toggle("show", window.scrollY > 500);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.12 });
    qa("#how, #about").forEach(function (s) { s.classList.add("reveal"); io.observe(s); });
  }
})();
