/* =====================================================================
   MediEx - "Describe it in your own words" box (loaded after app.js by run.py)
   Sends free text to /api/parse-symptoms and lets the user add the
   detected symptoms with one click. Symptoms you said you DON'T have
   (e.g. "no cough") are listed as ignored and never added.
   ===================================================================== */
(function () {
  "use strict";
  if (typeof state === "undefined" || typeof addSymptom !== "function") return;

  var doc = document;
  var search = doc.querySelector("#form .search");
  if (!search) return;

  function h(tag, cls, text) {
    var n = doc.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  var style = h("style");
  style.textContent =
    ".nlp-box{margin:0 0 14px}" +
    ".nlp-box textarea{width:100%;box-sizing:border-box;min-height:70px;resize:vertical;" +
    "font:inherit;padding:10px 12px;border-radius:10px;border:1px solid var(--line,#ccd);" +
    "background:var(--card,transparent);color:inherit}" +
    ".nlp-row{display:flex;gap:10px;align-items:center;margin-top:8px;flex-wrap:wrap}" +
    ".nlp-found{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}" +
    ".nlp-found .btn{padding:6px 12px;font-size:.9rem}" +
    ".nlp-msg{margin-top:8px}";
  doc.head.appendChild(style);

  var box = h("div", "nlp-box");
  var lab = h("label", "", "Or describe how you feel in your own words");
  lab.setAttribute("for", "nlpText");
  var ta = h("textarea");
  ta.id = "nlpText";
  ta.placeholder = "e.g. I have a sore throat and a bad cough, but no fever";
  var row = h("div", "nlp-row");
  var go = h("button", "btn", "Detect symptoms");
  go.type = "button";
  var msg = h("p", "hint nlp-msg");
  var found = h("div", "nlp-found");
  row.append(go);
  box.append(lab, ta, row, msg, found);
  search.parentNode.insertBefore(box, search);

  function run() {
    var text = ta.value.trim();
    found.replaceChildren();
    if (!text) { msg.textContent = "Type a few words about how you feel first."; return; }
    go.disabled = true; msg.textContent = "Analysing...";
    fetch("/api/parse-symptoms", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text })
    })
      .then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) { msg.textContent = res.d.error || "Could not analyse the text."; return; }
        var usable = res.d.matches.filter(function (m) { return m.symptom_id; });
        var present = usable.filter(function (m) { return !m.negated; });
        var absent = usable.filter(function (m) { return m.negated; });
        if (!present.length) {
          msg.textContent = absent.length
            ? "Nothing to add. Ignored (you said no): " +
              absent.map(function (m) { return m.symptom_label; }).join(", ")
            : "No symptoms recognised. Try different words, or use the search box below.";
          return;
        }
        msg.textContent = "Click a symptom to add it" +
          (absent.length ? ". Ignored (you said no): " +
            absent.map(function (m) { return m.symptom_label; }).join(", ") : ".");
        present.forEach(function (m) {
          var b = h("button", "btn", "+ " + m.symptom_label);
          b.type = "button";
          b.title = "Match confidence " + Math.round(m.confidence * 100) + "%";
          b.addEventListener("click", function () {
            addSymptom({ id: m.symptom_id, label: m.symptom_label });
            b.disabled = true;
          });
          found.append(b);
        });
      })
      .catch(function () { msg.textContent = "Network error. Please try again."; })
      .then(function () { go.disabled = false; });
  }
  go.addEventListener("click", run);
})();
