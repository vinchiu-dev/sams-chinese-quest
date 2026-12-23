/* Lesson-page extras: show a NotebookLM Audio Overview link next to the
   printable spelling sheet when library.json has an audioUrl for this slug. */
(function () {
  function slugFromPath() {
    var file = (location.pathname.split("/").pop() || "").replace(/\.html$/i, "");
    return file.replace(/-spelling$/i, "");
  }

  function makeAudioLink(url) {
    var a = document.createElement("a");
    a.href = url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.className = "audio-overview-link";
    a.textContent = "🎧 Audio Overview";
    return a;
  }

  function placeLink(url) {
    if (!url) return;
    var existing = document.querySelector(".sp-link");
    if (existing) {
      if (existing.querySelector(".audio-overview-link")) return;
      existing.appendChild(document.createTextNode(" · "));
      existing.appendChild(makeAudioLink(url));
      return;
    }
    var wrap = document.querySelector(".wrap") || document.body;
    var p = document.createElement("p");
    p.className = "sp-link";
    p.appendChild(makeAudioLink(url));
    wrap.appendChild(p);
  }

  function injectStyle() {
    if (document.getElementById("audio-overview-style")) return;
    var s = document.createElement("style");
    s.id = "audio-overview-style";
    s.textContent =
      ".sp-link .audio-overview-link{color:var(--muted,#4A5A6E);text-decoration:none;border-bottom:1px dotted currentColor;}" +
      ".sp-link .audio-overview-link:focus-visible{outline:3px solid var(--tangerine,#E07A16);outline-offset:2px;}" +
      "@media print{.sp-link{display:none !important;}}";
    document.head.appendChild(s);
  }

  function markWorksheetLinks() {
    var links = document.querySelectorAll('a[href*="-spelling.html"]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute("href") || "";
      if (!href || /[?&]autoprint=1(?:&|$)/.test(href)) continue;
      links[i].setAttribute("href", href + (href.indexOf("?") >= 0 ? "&" : "?") + "autoprint=1");
    }
  }

  function init() {
    markWorksheetLinks();
    var slug = slugFromPath();
    if (!slug) return;
    fetch("library.json?t=" + Date.now())
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (data) {
        var readings = (data && data.readings) || [];
        var hit = null;
        for (var i = 0; i < readings.length; i++) {
          if (readings[i].id === slug) { hit = readings[i]; break; }
        }
        var url = hit && hit.audioUrl ? String(hit.audioUrl).trim() : "";
        if (!url) return;
        injectStyle();
        placeLink(url);
      })
      .catch(function () { /* library.json missing or offline: leave the page as-is */ });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
