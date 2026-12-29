/* Reuse the app's neural Mandarin clips (audio/zh) and speechSynthesis fallback. */
(function (global) {
  var manifest = null;
  var active = null;
  var loading = fetch("../audio/zh/manifest.json")
    .then(function (r) { return r.ok ? r.json() : null; })
    .then(function (m) { manifest = m && typeof m === "object" ? m : null; })
    .catch(function () { manifest = null; });

  function findId(text) {
    if (!manifest || !text) return null;
    var t = String(text).trim();
    if (manifest[t]) return manifest[t];
    var bare = t.replace(/[。！？!?.,，、\s]+$/g, "");
    if (bare && manifest[bare]) return manifest[bare];
    if (bare && manifest[bare + "。"]) return manifest[bare + "。"];
    return null;
  }

  function stop() {
    try {
      if (active) { active.pause(); active.currentTime = 0; active = null; }
    } catch (e) {}
    try {
      if (global.speechSynthesis) global.speechSynthesis.cancel();
    } catch (e) {}
  }

  function speakFallback(text) {
    if (!global.speechSynthesis || !text) return;
    try {
      global.speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.lang = "zh-CN";
      u.rate = 0.88;
      global.speechSynthesis.speak(u);
    } catch (e) {}
  }

  function speak(word) {
    var text = word && typeof word === "object" ? (word.hanzi || word.pinyin) : word;
    if (!text) return Promise.resolve();
    stop();
    return loading.then(function () {
      var id = findId(text);
      if (id) {
        var a = new Audio("../audio/zh/" + id + ".mp3");
        active = a;
        return a.play().catch(function () { speakFallback(text); });
      }
      speakFallback(text);
    });
  }

  global.ZhSpeak = { speak: speak, stop: stop };
})(window);
