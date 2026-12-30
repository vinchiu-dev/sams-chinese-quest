(function () {
  var mount = document.getElementById("app");
  var syncEl = document.getElementById("sync-state");
  if (syncEl && window.SamSync && window.SamSync.mountAuthUI) {
    syncEl.textContent = "";
    window.SamSync.mountAuthUI(syncEl);
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, function (c) {
      return ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c];
    });
  }
  function qs(name) {
    try { return new URLSearchParams(location.search).get(name) || ""; }
    catch (e) { return ""; }
  }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec || 0));
    var m = Math.floor(sec / 60), s = sec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  var GAMES = [
    { hash: "#zhflash", emoji: "🃏", name: "Flashcards", blurb: "See the word, then flip" },
    { hash: "#zhlisten", emoji: "👂", name: "Listen and pick", blurb: "Hear Chinese, pick English" },
    { hash: "#zhpick", emoji: "🀄", name: "Pick the Chinese", blurb: "English prompt, choose the sentence" },
    { hash: "#zhmeaning", emoji: "💬", name: "Sentence meaning", blurb: "Hear or read, pick the meaning" },
    { hash: "#saysentence", emoji: "🗣️", name: "Say the sentence", blurb: "See English, say Chinese" },
    { hash: "#buildsentence", emoji: "🧩", name: "Build a sentence", blurb: "Put the words in order" },
    { hash: "#swaponeword", emoji: "🔄", name: "Swap one word", blurb: "Change one word in a sentence" },
    { hash: "#zhclock", emoji: "⏱️", name: "Beat the clock", blurb: "Quick word quiz" },
    { hash: "#zhtone", emoji: "🎯", name: "What's that word mean?", blurb: "Match the meaning" },
    { hash: "#zhcar", emoji: "🚗", name: "Car Mode", blurb: "Hands-free for this lesson" }
  ];

  function gameHref(vocabId, hash) {
    return "../index.html?zhLesson=" + encodeURIComponent(vocabId) + hash;
  }

  function sentencesFor(vocab, lesson) {
    if (!vocab || !lesson.vocabId) return [];
    var tagMap = vocab.tagMap || {};
    var tags = Object.keys(tagMap).filter(function (t) {
      return (tagMap[t] || []).indexOf(lesson.vocabId) >= 0;
    });
    var hide = lesson.hideHanzi || [];
    return (vocab.sentences || []).filter(function (s) {
      if (tags.indexOf(s.tag) < 0) return false;
      return !hide.some(function (h) { return (s.hanzi || "").indexOf(h) >= 0; });
    });
  }

  function wordsFor(vocab, lesson) {
    if (lesson.vocabId && vocab) {
      var found = (vocab.lessons || []).filter(function (l) { return l.id === lesson.vocabId; })[0];
      if (found && found.words && found.words.length) {
      var hide = lesson.hideHanzi || [];
      return found.words.filter(function (w) { return hide.indexOf(w.hanzi) < 0; });
    }
    }
    return lesson.words || [];
  }

  function renderPlayer(track, lesson) {
    var wrap = document.createElement("div");
    wrap.className = "player";
    wrap.innerHTML =
      '<div class="player-head"><h3>' + esc(track.label) + '</h3><span class="kind">' +
      esc(track.kind === "recall" ? "Quiz · try first, then hear the answer" :
          track.kind === "refresher" ? "Easy review · say each word out loud" :
          track.kind === "review" ? "Lesson review" : "Extra listening") +
      "</span></div>" +
      '<div class="player-row"><button class="play" type="button" aria-label="Play ' + esc(track.label) + '">▶</button>' +
      '<div class="seek-wrap"><input class="seek" type="range" min="0" max="1000" value="0" aria-label="Seek ' + esc(track.label) + '">' +
      '<div class="times"><span class="cur">0:00</span><span class="dur">' + esc(track.duration || "") + "</span></div></div></div>";
    var audio = new Audio(track.file);
    audio.preload = "metadata";
    audio.setAttribute("playsinline", "");
    var playBtn = wrap.querySelector(".play");
    var seek = wrap.querySelector(".seek");
    var cur = wrap.querySelector(".cur");
    var dur = wrap.querySelector(".dur");
    var playLogged = false;
    var doneLogged = false;

    function setPlaying(on) { playBtn.textContent = on ? "❚❚" : "▶"; }
    playBtn.addEventListener("click", function () {
      if (audio.paused) {
        document.querySelectorAll(".player").forEach(function (p) {
          if (p._audio && p._audio !== audio) p._audio.pause();
        });
        if (window.ZhSpeak) window.ZhSpeak.stop();
        audio.play().catch(function () {});
      } else audio.pause();
    });
    audio.addEventListener("play", function () {
      setPlaying(true);
      if (!playLogged && window.ZhLessonProgress) {
        playLogged = true;
        window.ZhLessonProgress.log({
          kind: "audio_play", subject: "chinese", game: "lesson-audio",
          item: lesson.id, prompt: lesson.title + " · " + track.label, skill: "chinese audio"
        });
        var heard = (window.ZhLessonProgress.load()[lesson.id] || {}).audio || {};
        heard[track.file] = Date.now();
        window.ZhLessonProgress.mark(lesson.id, { audio: heard });
      }
    });
    audio.addEventListener("pause", function () { setPlaying(false); });
    audio.addEventListener("ended", function () {
      setPlaying(false);
      if (!doneLogged && window.ZhLessonProgress) {
        doneLogged = true;
        window.ZhLessonProgress.log({
          kind: "audio_done", subject: "chinese", game: "lesson-audio",
          item: lesson.id, prompt: lesson.title + " · " + track.label, skill: "chinese audio"
        });
      }
    });
    audio.addEventListener("loadedmetadata", function () {
      if (audio.duration) dur.textContent = fmt(audio.duration);
    });
    audio.addEventListener("timeupdate", function () {
      cur.textContent = fmt(audio.currentTime);
      if (audio.duration) seek.value = String(Math.round((audio.currentTime / audio.duration) * 1000));
    });
    seek.addEventListener("input", function () {
      if (audio.duration) audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
    });
    wrap._audio = audio;
    return wrap;
  }

  function renderFlash(words) {
    var i = 0, flipped = false;
    var box = document.createElement("div");
    function draw() {
      var w = words[i];
      if (!w) { box.innerHTML = '<p class="status">No words for flashcards yet.</p>'; return; }
      box.innerHTML =
        '<div class="flash">' +
        (flipped
          ? '<div class="hanzi">' + esc(w.hanzi || "") + '</div><div class="pinyin">' + esc(w.pinyin) + '</div><div class="en">' + esc(w.en) + "</div>"
          : '<div class="en">' + esc(w.en) + '</div><div class="quiet">Tap the card to see pinyin and characters</div>') +
        "</div>" +
        '<div class="actions"><button class="btn" type="button" data-hear>🔊 Hear Mandarin</button>' +
        '<button class="btn primary" type="button" data-next>Next word</button></div>' +
        '<p class="quiet">' + (i + 1) + " / " + words.length + "</p>";
      box.querySelector(".flash").onclick = function () {
        flipped = !flipped;
        if (flipped) window.ZhSpeak.speak(w);
        draw();
      };
      box.querySelector("[data-hear]").onclick = function (ev) {
        ev.stopPropagation();
        window.ZhSpeak.speak(w);
      };
      box.querySelector("[data-next]").onclick = function () {
        i = (i + 1) % words.length;
        flipped = false;
        draw();
      };
    }
    draw();
    return box;
  }

  function renderListen(words, sentences) {
    var items = (sentences && sentences.length ? sentences : words).slice();
    var i = 0;
    var box = document.createElement("div");
    function draw() {
      var item = items[i];
      if (!item) { box.innerHTML = '<p class="status">No listen-and-pick items yet.</p>'; return; }
      var pool = items.filter(function (x) { return x.en !== item.en; });
      var choices = [item];
      while (choices.length < Math.min(3, items.length) && pool.length) {
        choices.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      choices.sort(function () { return Math.random() - 0.5; });
      box.innerHTML = '<div class="flash"><div class="pinyin">Listen, then tap the meaning</div></div>' +
        '<div class="actions"><button class="btn primary" type="button" data-hear>🔊 Play again</button></div>' +
        '<div class="choice-list"></div>';
      var list = box.querySelector(".choice-list");
      choices.forEach(function (c) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "choice";
        b.textContent = c.en;
        b.onclick = function () {
          var ok = c.en === item.en;
          b.classList.add(ok ? "right" : "wrong");
          if (ok) setTimeout(function () { i = (i + 1) % items.length; draw(); window.ZhSpeak.speak(items[i]); }, 700);
        };
        list.appendChild(b);
      });
      box.querySelector("[data-hear]").onclick = function () { window.ZhSpeak.speak(item); };
    }
    draw();
    setTimeout(function () { if (items[0]) window.ZhSpeak.speak(items[0]); }, 300);
    return box;
  }

  Promise.all([
    fetch("lessons.json?t=" + Date.now()).then(function (r) { return r.json(); }),
    fetch("../vocab.json?t=" + Date.now()).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; })
  ]).then(function (pair) {
    var cat = pair[0], vocab = pair[1];
    var id = qs("id");
    var lesson = (cat.lessons || []).filter(function (l) { return l.id === id; })[0];
    if (!lesson) {
      mount.innerHTML = '<p class="status">That lesson is not in the list. <a href="index.html">Back to Chinese Lessons</a></p>';
      return;
    }
    document.title = (lesson.number ? "Lesson " + lesson.number + " · " : "") + lesson.title;
    if (window.ZhLessonProgress) {
      window.ZhLessonProgress.log({
        kind: "chinese_lesson_open", subject: "chinese", game: "chinese-lesson",
        item: lesson.id, prompt: lesson.title, skill: "chinese lesson"
      });
    }

    var words = wordsFor(vocab, lesson);
    var sentences = lesson.sentences && lesson.sentences.length ? lesson.sentences : sentencesFor(vocab, lesson);
    var html = '<header class="hero"><p class="kicker">' +
      (lesson.number ? "Lesson " + lesson.number : (lesson.group === "earlier" ? "Earlier lesson" : "Extra listening")) +
      "</p><h1>" + esc(lesson.emoji || "") + " " + esc(lesson.title) + "</h1>" +
      '<p class="lead">' + esc(lesson.subtitle || "") + "</p></header>";
    if (lesson.videos && lesson.videos.length) {
      html += '<section class="section"><h2>Story video</h2><p class="blurb">Tap play. This is the short story for this lesson.</p><div id="videos"></div></section>';
    }
    if (lesson.audio && lesson.audio.length) {
      html += '<section class="section"><h2>Listen</h2><p class="blurb">Tap play. Recall is the quiz, Refresher is the easy review, Review is the older lesson track.</p><div id="players"></div></section>';
    }
    html += '<section class="section"><h2>Worksheet</h2><div class="actions" id="print-actions"></div></section>';
    html += '<section class="section"><h2>Games for this lesson</h2><div id="games"></div></section>';
    html += '<section class="section"><h2>Word Bank</h2><div id="bank"></div></section>';
    html += '<section class="section no-print"><button class="btn fox" type="button" id="done-btn">I finished this lesson</button></section>';
    mount.innerHTML = html;

    var videoBox = document.getElementById("videos");
    if (videoBox) {
      (lesson.videos || []).forEach(function (clip) {
        var wrap = document.createElement("div");
        wrap.className = "story-video";
        var label = document.createElement("p");
        label.className = "video-label";
        label.textContent = clip.label || (clip.kind === "sam" ? "Story video (made for Sam)" : "Story video");
        if ((lesson.videos || []).length === 1 && label.textContent === "Story video") label.hidden = true;
        var video = document.createElement("video");
        video.controls = true;
        video.playsInline = true;
        video.setAttribute("playsinline", "");
        video.setAttribute("webkit-playsinline", "");
        video.preload = "metadata";
        video.poster = clip.poster || "";
        video.src = clip.file;
        video.setAttribute("aria-label", label.textContent + ": " + lesson.title);
        var logged = false;
        video.addEventListener("play", function () {
          document.querySelectorAll("video").forEach(function (other) { if (other !== video) other.pause(); });
          document.querySelectorAll(".player").forEach(function (p) { if (p._audio) p._audio.pause(); });
          if (!logged && window.ZhLessonProgress) {
            logged = true;
            window.ZhLessonProgress.log({
              kind: "video_play", subject: "chinese", game: "story-video",
              item: lesson.id, prompt: lesson.title + " · " + label.textContent, skill: "chinese story video"
            });
          }
        });
        video.addEventListener("ended", function () {
          if (window.ZhLessonProgress) {
            window.ZhLessonProgress.log({
              kind: "video_done", subject: "chinese", game: "story-video",
              item: lesson.id, prompt: lesson.title + " · " + label.textContent, skill: "chinese story video"
            });
          }
        });
        var playBtn = document.createElement("button");
        playBtn.type = "button";
        playBtn.className = "btn primary video-play";
        playBtn.textContent = "▶ Play story";
        playBtn.addEventListener("click", function () {
          if (video.paused) video.play().catch(function () {});
          else video.pause();
        });
        video.addEventListener("play", function () { playBtn.textContent = "❚❚ Pause story"; });
        video.addEventListener("pause", function () { playBtn.textContent = "▶ Play story"; });
        wrap.appendChild(label);
        wrap.appendChild(video);
        wrap.appendChild(playBtn);
        videoBox.appendChild(wrap);
      });
    }

    var players = document.getElementById("players");
    if (players) (lesson.audio || []).forEach(function (track) { players.appendChild(renderPlayer(track, lesson)); });

    var printBox = document.getElementById("print-actions");
    if (lesson.vocabId) {
      var playHref = "../index.html?zhLesson=" + encodeURIComponent(lesson.vocabId) + "&zhWorksheet=1";
      var printHref = "../worksheets/chinese.html?autoprint=1#" + encodeURIComponent(lesson.vocabId);
      printBox.innerHTML =
        '<a class="btn primary" href="' + esc(playHref) + '">📝 Play worksheet</a>' +
        '<a class="btn" href="' + esc(printHref) + '">🖨️ Print worksheet</a>' +
        '<a class="btn" href="../worksheets/chinese.html#' + encodeURIComponent(lesson.vocabId) + '">View print sheet</a>';
    } else {
      printBox.innerHTML = '<p class="todo-box">No worksheet for this lesson yet.</p>';
    }
    if (lesson.worksheetPdf) {
      var pdf = document.createElement("a");
      pdf.className = "btn";
      pdf.href = lesson.worksheetPdf;
      pdf.target = "_blank";
      pdf.rel = "noopener";
      pdf.textContent = "Open PDF copy";
      printBox.appendChild(pdf);
    }
    if (lesson.worksheetClassic) {
      var classic = document.createElement("a");
      classic.className = "btn";
      classic.href = lesson.worksheetClassic;
      classic.textContent = "Classic sheet";
      printBox.appendChild(classic);
    }

    var games = document.getElementById("games");
    if (words.length) {
      var local = document.createElement("div");
      local.className = "actions";
      local.innerHTML = '<button class="btn" type="button" id="mini-flash" aria-pressed="false">🃏 Flashcards</button>' +
        '<button class="btn" type="button" id="mini-listen" aria-pressed="false">👂 Listen and pick</button>';
      games.appendChild(local);
      var stage = document.createElement("div");
      games.appendChild(stage);
      document.getElementById("mini-flash").onclick = function () {
        document.getElementById("mini-flash").classList.add("on");
        document.getElementById("mini-listen").classList.remove("on");
        document.getElementById("mini-flash").setAttribute("aria-pressed", "true");
        document.getElementById("mini-listen").setAttribute("aria-pressed", "false");
        stage.innerHTML = "";
        stage.appendChild(renderFlash(words));
        if (window.ZhLessonProgress) {
          window.ZhLessonProgress.log({ kind: "chinese_game_open", subject: "chinese", game: "lesson-flashcards", item: lesson.id, prompt: lesson.title, skill: "chinese words" });
        }
      };
      document.getElementById("mini-listen").onclick = function () {
        document.getElementById("mini-listen").classList.add("on");
        document.getElementById("mini-flash").classList.remove("on");
        document.getElementById("mini-listen").setAttribute("aria-pressed", "true");
        document.getElementById("mini-flash").setAttribute("aria-pressed", "false");
        stage.innerHTML = "";
        stage.appendChild(renderListen(words, sentences));
        if (window.ZhLessonProgress) {
          window.ZhLessonProgress.log({ kind: "chinese_game_open", subject: "chinese", game: "lesson-listen", item: lesson.id, prompt: lesson.title, skill: "chinese sentences" });
        }
      };
    }
    if (lesson.vocabId) {
      var grid = document.createElement("div");
      grid.className = "games";
      GAMES.forEach(function (g) {
        var a = document.createElement("a");
        a.className = "game";
        a.href = gameHref(lesson.vocabId, g.hash);
        a.innerHTML = '<span class="g-emoji">' + g.emoji + "</span><span>" + esc(g.name) + "<small>" + esc(g.blurb) + "</small></span>";
        a.addEventListener("click", function () {
          if (!window.ZhLessonProgress) return;
          window.ZhLessonProgress.log({
            kind: "chinese_game_open", subject: "chinese", game: g.name,
            item: lesson.id, prompt: lesson.title, skill: "chinese games"
          });
          var opened = (window.ZhLessonProgress.load()[lesson.id] || {}).games || {};
          opened[g.hash] = Date.now();
          window.ZhLessonProgress.mark(lesson.id, { games: opened });
        });
        grid.appendChild(a);
      });
      games.appendChild(grid);
    } else if (!words.length) {
      games.innerHTML = '<div class="todo-box">' + esc(lesson.vocabTodo || "TODO: add this lesson’s words to vocab.json.") + "</div>";
    } else if (lesson.vocabTodo) {
      var todo = document.createElement("p");
      todo.className = "quiet";
      todo.textContent = lesson.vocabTodo;
      games.appendChild(todo);
    }


    var bank = document.getElementById("bank");
    if (!words.length) {
      bank.innerHTML = '<div class="todo-box">' + esc(lesson.vocabTodo || "TODO: Word Bank coming after vocab is added.") + "</div>";
    } else {
      var gridw = document.createElement("div");
      gridw.className = "words";
      words.forEach(function (w) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "word";
        b.innerHTML = '<span class="hanzi">' + esc(w.hanzi || w.emoji || "🔊") + "</span><span><div class=\"pinyin\">" +
          esc(w.pinyin) + '</div><div class="en">' + esc(w.en) + "</div></span><span>🔊</span>";
        b.onclick = function () { window.ZhSpeak.speak(w); };
        gridw.appendChild(b);
      });
      bank.appendChild(gridw);
    }

    document.getElementById("done-btn").onclick = function () {
      if (!window.ZhLessonProgress) return;
      window.ZhLessonProgress.mark(lesson.id, { done: true });
      window.ZhLessonProgress.log({
        kind: "chinese_lesson_done", subject: "chinese", game: "chinese-lesson",
        item: lesson.id, prompt: lesson.title, skill: "chinese lesson"
      });
      this.textContent = "Saved — great work!";
    };
  }).catch(function () {
    mount.innerHTML = '<p class="status">Could not load this lesson. Reload the page.</p>';
  });
})();
