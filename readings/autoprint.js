/* Printable spelling sheets: if the URL has ?autoprint=1, open the print
   dialog after fonts and images settle. The on-page Print button still works. */
(function () {
  function wantsPrint() {
    try {
      return new URLSearchParams(window.location.search).get("autoprint") === "1";
    } catch (e) {
      return /(?:^|[?&])autoprint=1(?:&|$)/.test(window.location.search || "");
    }
  }

  function waitForImages() {
    var imgs = Array.prototype.slice.call(document.images || []);
    return Promise.all(imgs.map(function (img) {
      if (img.complete) return Promise.resolve();
      return new Promise(function (resolve) {
        img.addEventListener("load", resolve, { once: true });
        img.addEventListener("error", resolve, { once: true });
      });
    }));
  }

  function waitUntilSettled() {
    var fonts = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
    return Promise.all([fonts, waitForImages()]);
  }

  function start() {
    if (!wantsPrint()) return;
    waitUntilSettled().then(function () {
      setTimeout(function () { window.print(); }, 200);
    });
  }

  if (document.readyState === "complete") start();
  else window.addEventListener("load", start);
})();
