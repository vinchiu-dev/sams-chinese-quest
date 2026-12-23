/* Silent print to Vin's Brother HL-L2405W via the Google Apps Script web app.
   Mode A: { token, url, title, filename } for a hosted worksheet page.
   Mode B: { token, html, title, filename } for client-rendered HTML.
   Content-Type is text/plain so the browser skips a CORS preflight. */
(function (global) {
  var ENDPOINT = "https://script.google.com/macros/s/AKfycbxo95dog_oDf55gaCKd35yjbmrGQbKaEsmHGl2HjWYhgHkIkXcAqncsZEGpCARwmYGD/exec";
  var TOKEN = "samprint-2026-9f4c8e2a7b1d";
  var PAGES_ORIGIN = "https://vinchiu-dev.github.io/sams-chinese-quest/";
  var SUCCESS_MS = 4000;
  var toastTimer = null;

  function pagesUrl(path) {
    return PAGES_ORIGIN + String(path || "").replace(/^\//, "");
  }

  function ensureUi() {
    if (document.getElementById("sam-print-toast-style")) return;
    var style = document.createElement("style");
    style.id = "sam-print-toast-style";
    style.textContent = [
      "#sam-print-toast{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:9999;",
      "max-width:min(92vw,420px);background:#1E2433;color:#fff;border-radius:16px;padding:12px 16px;",
      "font:800 15px/1.35 Grandstander,Trebuchet MS,sans-serif;box-shadow:0 10px 28px rgba(30,36,51,.28);",
      "display:none;text-align:center}",
      "#sam-print-toast.show{display:block}",
      "#sam-print-toast.err{background:#9B1C1C}",
      "#sam-print-toast a{color:#FFD23F;font-weight:800}",
      ".sam-print-btn[disabled]{opacity:.72;cursor:wait}"
    ].join("");
    document.head.appendChild(style);
    var toast = document.createElement("div");
    toast.id = "sam-print-toast";
    toast.setAttribute("role", "status");
    toast.setAttribute("aria-live", "polite");
    document.body.appendChild(toast);
  }

  function showToast(message, kind, fallbackUrl) {
    ensureUi();
    var toast = document.getElementById("sam-print-toast");
    toast.className = "show" + (kind === "err" ? " err" : "");
    toast.textContent = "";
    toast.appendChild(document.createTextNode(message));
    if (fallbackUrl) {
      toast.appendChild(document.createTextNode(" "));
      var a = document.createElement("a");
      a.href = fallbackUrl;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "Open worksheet to print";
      toast.appendChild(a);
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.className = "";
    }, kind === "err" ? 8000 : SUCCESS_MS);
  }

  function parseResult(text) {
    var raw = String(text || "").trim();
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (e) {}
    var start = raw.indexOf("{");
    var end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try { return JSON.parse(raw.slice(start, end + 1)); } catch (e2) {}
    }
    return null;
  }

  function postPrint(payload) {
    var body = { token: TOKEN };
    if (payload.url) body.url = payload.url;
    if (payload.html) body.html = payload.html;
    if (payload.title) body.title = payload.title;
    if (payload.filename) body.filename = payload.filename;
    return fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(body)
    }).then(function (res) {
      return res.text().then(function (text) {
        var data = parseResult(text);
        if (!res.ok || !data || data.ok !== true) {
          var err = (data && data.error) || ("Printer request failed (" + res.status + ")");
          throw new Error(err);
        }
        return data;
      });
    });
  }

  function originalLabel(btn) {
    return btn.getAttribute("data-print-label") || btn.textContent;
  }

  function setBusy(btn, busy, label) {
    if (!btn) return;
    btn.disabled = !!busy;
    btn.setAttribute("aria-busy", busy ? "true" : "false");
    if (label) btn.textContent = label;
  }

  function run(btn, payload, fallbackUrl) {
    if (btn && (btn.disabled || btn.getAttribute("data-print-busy") === "1")) {
      return Promise.resolve(null);
    }
    ensureUi();
    var restore = btn ? originalLabel(btn) : "";
    if (btn) {
      btn.setAttribute("data-print-label", restore);
      btn.setAttribute("data-print-busy", "1");
      setBusy(btn, true, "Sending...");
    }
    return Promise.resolve()
      .then(function () {
        if (typeof payload === "function") return payload();
        return payload;
      })
      .then(function (ready) {
        if (!ready) throw new Error("Nothing to print");
        return postPrint(ready);
      })
      .then(function (data) {
        if (btn) setBusy(btn, true, "✓ Sent to Printer!");
        showToast("✓ Sent to Printer!", "ok");
        setTimeout(function () {
          if (!btn) return;
          btn.removeAttribute("data-print-busy");
          setBusy(btn, false, restore);
        }, SUCCESS_MS);
        return data;
      })
      .catch(function (err) {
        if (btn) {
          btn.removeAttribute("data-print-busy");
          setBusy(btn, false, restore);
        }
        showToast("Could not send to the printer.", "err", fallbackUrl);
        if (fallbackUrl) {
          try { global.open(fallbackUrl, "_blank", "noopener"); } catch (e) {}
        }
        throw err;
      });
  }

  function bind(btn, getPayload, fallbackUrl) {
    if (!btn || btn.getAttribute("data-print-bound") === "1") return;
    btn.setAttribute("data-print-bound", "1");
    btn.classList.add("sam-print-btn");
    btn.addEventListener("click", function (ev) {
      ev.preventDefault();
      ev.stopPropagation();
      run(btn, getPayload, typeof fallbackUrl === "function" ? fallbackUrl() : fallbackUrl).catch(function () {});
    });
  }

  global.SamSilentPrint = {
    ENDPOINT: ENDPOINT,
    TOKEN: TOKEN,
    PAGES_ORIGIN: PAGES_ORIGIN,
    pagesUrl: pagesUrl,
    postPrint: postPrint,
    run: run,
    bind: bind,
    showToast: showToast
  };
})(window);
