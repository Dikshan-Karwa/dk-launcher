/* DK Launcher website. Plain JavaScript, no libraries, no network requests. */
(function () {
  "use strict";
  var root = document.documentElement;
  root.classList.add("js");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };

  /* ---------- Nav ---------- */
  var nav = $(".nav");
  var toggle = $(".nav__toggle");
  function onScroll() {
    if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 12);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();
  function setMenu(open) {
    if (!nav || !toggle) return;
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
  }
  if (toggle) {
    toggle.addEventListener("click", function () { setMenu(toggle.getAttribute("aria-expanded") !== "true"); });
    $$(".nav__links a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { setMenu(false); toggle.focus(); }
    });
    window.addEventListener("resize", function () { if (window.innerWidth > 900) setMenu(false); });
  }

  /* ---------- Reveal on scroll ---------- */
  var groups = [".bento", ".steps", ".road", ".modside", ".hero__copy"];
  groups.forEach(function (g) {
    $$(g).forEach(function (parent) {
      $$(".reveal", parent).forEach(function (el, i) { el.style.setProperty("--delay", (i * 0.08) + "s"); });
    });
  });
  var reveals = $$(".reveal");
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); }
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0 });
    reveals.forEach(function (el) { io.observe(el); });
    // Safety net: whatever is on screen at load is shown even if the observer is slow to report.
    setTimeout(function () {
      reveals.forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight && r.bottom > 0) el.classList.add("in");
      });
    }, 80);
  } else {
    reveals.forEach(function (el) { el.classList.add("in"); });
  }

  /* ---------- Hero: look switch ---------- */
  var win = $(".window");
  $$("[data-look-btn]").forEach(function (b) {
    b.addEventListener("click", function () {
      var look = b.getAttribute("data-look-btn");
      if (win) win.setAttribute("data-look", look);
      $$("[data-look-btn]").forEach(function (o) { o.setAttribute("aria-pressed", o === b ? "true" : "false"); });
    });
  });

  /* ---------- Hero: tilt and parallax ---------- */
  var tilt = $("[data-tilt]");
  var visual = $(".hero__visual");
  if (tilt && visual && finePointer && !reduce) {
    visual.addEventListener("pointermove", function (e) {
      if (window.innerWidth <= 1080) return;
      var r = visual.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5;
      var y = (e.clientY - r.top) / r.height - 0.5;
      tilt.style.setProperty("--ry", (-8 + x * 10).toFixed(2) + "deg");
      tilt.style.setProperty("--rx", (4 - y * 8).toFixed(2) + "deg");
    });
    visual.addEventListener("pointerleave", function () {
      tilt.style.removeProperty("--ry");
      tilt.style.removeProperty("--rx");
    });
  }
  var art = $(".hero__art");
  if (art && !reduce) {
    var ticking = false;
    window.addEventListener("scroll", function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () {
        var y = Math.min(window.scrollY, window.innerHeight);
        art.style.setProperty("--parallax", (y * 0.25).toFixed(1) + "px");
        ticking = false;
      });
    }, { passive: true });
  }

  /* ---------- Hero: sparks ---------- */
  var canvas = $(".sparks");
  if (canvas && canvas.getContext && !reduce) {
    var ctx = canvas.getContext("2d");
    var parts = [];
    var W = 0, H = 0, dpr = 1, running = true, raf = 0;
    function size() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = canvas.clientWidth; H = canvas.clientHeight;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var want = Math.round(Math.min(90, W / 16));
      while (parts.length < want) parts.push(spawn(true));
      parts.length = want;
    }
    function spawn(anywhere) {
      return {
        x: Math.random() * W,
        y: anywhere ? Math.random() * H : H + 10,
        r: Math.random() * 1.8 + 0.4,
        vy: Math.random() * 0.35 + 0.12,
        vx: (Math.random() - 0.5) * 0.15,
        a: Math.random() * 0.6 + 0.2,
        hue: Math.random() < 0.8 ? 155 : 185,
        t: Math.random() * Math.PI * 2
      };
    }
    function frame() {
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.y -= p.vy; p.t += 0.02; p.x += p.vx + Math.sin(p.t) * 0.15;
        if (p.y < -10) parts[i] = p = spawn(false);
        var fade = Math.min(1, p.y / (H * 0.4));
        ctx.beginPath();
        ctx.fillStyle = "hsla(" + p.hue + ", 85%, 65%, " + (p.a * fade).toFixed(3) + ")";
        ctx.shadowColor = "hsla(" + p.hue + ", 90%, 60%, 1)";
        ctx.shadowBlur = 8;
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (running) raf = requestAnimationFrame(frame);
    }
    size();
    window.addEventListener("resize", size);
    var hero = $(".hero");
    function setRun(v) {
      if (v === running) return;
      running = v;
      if (v) raf = requestAnimationFrame(frame); else cancelAnimationFrame(raf);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { setRun(en[0].isIntersecting && !document.hidden); }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () { setRun(!document.hidden); });
    raf = requestAnimationFrame(frame);
  }

  /* ---------- Cards: light that follows the pointer ---------- */
  if (finePointer) {
    $$("[data-glow]").forEach(function (card) {
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty("--mx", (e.clientX - r.left) + "px");
        card.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* ---------- Parallel downloads demo ---------- */
  var range = $("#dl-range"), out = $("#dl-out"), bars = $(".dl__bars");
  if (range && out && bars) {
    for (var b = 0; b < 16; b++) bars.appendChild(document.createElement("i"));
    var barEls = $$("i", bars);
    function drawBars() {
      var n = parseInt(range.value, 10);
      out.textContent = String(n);
      var on = Math.max(1, Math.ceil(n / 4));
      barEls.forEach(function (el, i) {
        el.classList.toggle("on", i < on);
        el.style.setProperty("--d", ((i * 0.37) % 1.6).toFixed(2) + "s");
      });
    }
    range.addEventListener("input", drawBars);
    drawBars();
  }

  /* ---------- Tray timer ---------- */
  var timers = $$("[data-timer]"), presence = $(".presence__time");
  if (timers.length) {
    var secs = 42 * 60 + 17;
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    setInterval(function () {
      if (document.hidden) return;
      secs++;
      var t = pad(Math.floor(secs / 3600)) + ":" + pad(Math.floor(secs / 60) % 60) + ":" + pad(secs % 60);
      timers.forEach(function (el) { el.textContent = t; });
      if (presence) presence.textContent = t + " elapsed";
    }, 1000);
  }

  /* ---------- Mod menu ---------- */
  var grid = $("[data-mod-grid]");
  if (grid) {
    var items = $$("li", grid);
    items.forEach(function (li) {
      var name = li.textContent.trim();
      var words = name.split(/\s+/);
      li.setAttribute("data-g", (words.length > 1 ? words[0][0] + words[1][0] : name.slice(0, 2)).toUpperCase());
      li.setAttribute("data-name", name.toLowerCase());
      li.textContent = "";
      var nm = document.createElement("span");
      nm.className = "nm"; nm.textContent = name;
      var sw = document.createElement("button");
      sw.type = "button"; sw.className = "sw";
      sw.setAttribute("role", "switch");
      sw.setAttribute("aria-label", name);
      sw.setAttribute("aria-checked", li.classList.contains("on") ? "true" : "false");
      sw.addEventListener("click", function () {
        var on = sw.getAttribute("aria-checked") !== "true";
        sw.setAttribute("aria-checked", on ? "true" : "false");
        li.classList.toggle("on", on);
      });
      li.appendChild(nm); li.appendChild(sw);
    });
    var search = $("[data-mod-search]"), empty = $("[data-mod-empty]");
    var cat = "all";
    function filter() {
      var q = (search && search.value || "").trim().toLowerCase();
      var shown = 0;
      items.forEach(function (li) {
        var ok = (cat === "all" || li.getAttribute("data-c") === cat) && li.getAttribute("data-name").indexOf(q) !== -1;
        li.hidden = !ok;
        if (ok) {
          li.style.animationDelay = Math.min(shown * 0.018, 0.5) + "s";
          li.style.animationName = "none";
          void li.offsetWidth; // restart the pop-in animation
          li.style.animationName = "";
          shown++;
        }
      });
      if (empty) empty.hidden = shown !== 0;
    }
    $$("[data-cat]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        cat = btn.getAttribute("data-cat");
        $$("[data-cat]").forEach(function (o) { o.setAttribute("aria-pressed", o === btn ? "true" : "false"); });
        filter();
      });
    });
    if (search) search.addEventListener("input", filter);
  }

  /* ---------- Keystrokes panel ---------- */
  var panel = $(".hudpanel");
  if (panel) {
    var keyEls = {};
    $$("[data-key]", panel).forEach(function (k) { keyEls[k.getAttribute("data-key")] = k; });
    var hovering = false, visible = false, lastUser = 0;
    panel.addEventListener("pointerenter", function () { hovering = true; });
    panel.addEventListener("pointerleave", function () { hovering = false; });
    var press = function (k, down) { if (keyEls[k]) keyEls[k].classList.toggle("is-down", down); };
    var typing = function (e) { var t = e.target; return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable); };
    document.addEventListener("keydown", function (e) {
      if (!visible || typing(e)) return;
      var k = e.key.toLowerCase();
      if (!(k in keyEls)) return;
      if (k === " " && hovering) e.preventDefault();
      lastUser = Date.now();
      press(k, true);
    });
    document.addEventListener("keyup", function (e) { press(e.key.toLowerCase(), false); });
    panel.addEventListener("pointerdown", function (e) { lastUser = Date.now(); press(e.button === 2 ? "rmb" : "lmb", true); });
    panel.addEventListener("pointerup", function () { press("lmb", false); press("rmb", false); });
    panel.addEventListener("contextmenu", function (e) { e.preventDefault(); });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { visible = en[0].isIntersecting; }).observe(panel);
    }
    if (!reduce) {
      var seq = ["w", "w", "a", "w", "d", "lmb", "w", " ", "s", "lmb", "lmb", "d"], si = 0;
      setInterval(function () {
        if (!visible || document.hidden || Date.now() - lastUser < 4000) return;
        var k = seq[si++ % seq.length];
        press(k, true);
        setTimeout(function () { press(k, false); }, 260);
      }, 520);
    }
  }

  /* ---------- Blocky avatar (our own design, drawn with CSS) ---------- */
  var avatar = $("[data-avatar]");
  if (avatar) {
    var C = {
      silver: "#d5dee0", silverD: "#9fb0b4", visor: "#071014", mint: "#74f7c6",
      suit: "#15262c", suitD: "#0d181c", green: "#1fd18a", teal: "#14a5ad", boot: "#0a1316"
    };
    var px = function (n) { return "calc(var(--u) * " + n + ")"; };
    function face(part, w, h, tf, bg) {
      var f = document.createElement("div");
      f.className = "face";
      f.style.width = px(w); f.style.height = px(h);
      f.style.background = bg;
      f.style.transform = tf;
      part.appendChild(f);
    }
    // w, h, d in skin pixels; x, y position of the part's front-left-top corner
    function cuboid(name, w, h, d, x, y, look) {
      var p = document.createElement("div");
      p.className = "part part--" + name;
      p.style.width = px(w); p.style.height = px(h);
      p.style.left = px(x); p.style.top = px(y);
      var half = function (n) { return px(n / 2); };
      face(p, w, h, "translateZ(" + half(d) + ")", look.front);
      face(p, w, h, "rotateY(180deg) translateZ(" + half(d) + ")", look.back || look.side);
      face(p, d, h, "translateX(" + px((w - d) / 2) + ") rotateY(90deg) translateZ(" + half(w) + ")", look.side);
      face(p, d, h, "translateX(" + px((w - d) / 2) + ") rotateY(-90deg) translateZ(" + half(w) + ")", look.side);
      face(p, w, d, "translateY(" + px((h - d) / 2) + ") rotateX(90deg) translateZ(" + half(h) + ")", look.top);
      face(p, w, d, "translateY(" + px((h - d) / 2) + ") rotateX(-90deg) translateZ(" + half(h) + ")", look.bottom || look.top);
      avatar.appendChild(p);
      return p;
    }
    var pixelNoise = "repeating-linear-gradient(90deg, rgba(255,255,255,.018) 0 calc(var(--u)), transparent calc(var(--u)) calc(var(--u) * 2)), repeating-linear-gradient(0deg, rgba(0,0,0,.05) 0 calc(var(--u)), transparent calc(var(--u)) calc(var(--u) * 2))";
    // Head: silver helmet with a dark visor and two mint lights
    cuboid("head", 8, 8, 8, 4, 0, {
      front:
        "linear-gradient(90deg, transparent calc(var(--u) * 2), " + C.mint + " calc(var(--u) * 2) calc(var(--u) * 3), transparent calc(var(--u) * 3) calc(var(--u) * 5), " + C.mint + " calc(var(--u) * 5) calc(var(--u) * 6), transparent calc(var(--u) * 6)) 0 calc(var(--u) * 4) / 100% var(--u) no-repeat, " +
        "linear-gradient(" + C.visor + ", " + C.visor + ") 0 calc(var(--u) * 3) / 100% calc(var(--u) * 3) no-repeat, " +
        pixelNoise + ", linear-gradient(180deg, #eef3f4, " + C.silver + ")",
      side: pixelNoise + ", linear-gradient(" + C.visor + ", " + C.visor + ") 0 calc(var(--u) * 3) / calc(var(--u) * 2) calc(var(--u) * 3) no-repeat, " + C.silverD,
      back: pixelNoise + ", " + C.silverD,
      top: pixelNoise + ", linear-gradient(90deg, " + C.silver + " 45%, " + C.green + " 45% 55%, " + C.silver + " 55%)",
      bottom: C.silverD
    });
    // Body: dark suit with a green lightning stripe
    cuboid("body", 8, 12, 4, 4, 8, {
      front:
        "linear-gradient(115deg, transparent 44%, " + C.mint + " 44% 52%, transparent 52%), " +
        "linear-gradient(" + C.green + ", " + C.green + ") 0 calc(var(--u) * 10) / 100% var(--u) no-repeat, " +
        pixelNoise + ", linear-gradient(180deg, " + C.suit + ", " + C.suitD + ")",
      side: pixelNoise + ", " + C.suitD,
      back: "linear-gradient(" + C.green + ", " + C.green + ") 0 calc(var(--u) * 10) / 100% var(--u) no-repeat, " + pixelNoise + ", " + C.suitD,
      top: C.suit
    });
    var armLook = {
      front: "linear-gradient(" + C.silver + ", " + C.silver + ") 0 100% / 100% calc(var(--u) * 3) no-repeat, linear-gradient(" + C.teal + ", " + C.teal + ") 0 calc(var(--u) * 7) / 100% var(--u) no-repeat, " + pixelNoise + ", " + C.suit,
      side: "linear-gradient(" + C.silverD + ", " + C.silverD + ") 0 100% / 100% calc(var(--u) * 3) no-repeat, " + pixelNoise + ", " + C.suitD,
      top: C.suit, bottom: C.silverD
    };
    var armL = cuboid("arm-l", 4, 12, 4, 0, 8, armLook);
    var armR = cuboid("arm-r", 4, 12, 4, 12, 8, armLook);
    var legLook = {
      front: "linear-gradient(" + C.green + ", " + C.green + ") 0 calc(var(--u) * 9) / 100% var(--u) no-repeat, linear-gradient(" + C.boot + ", " + C.boot + ") 0 100% / 100% calc(var(--u) * 3) no-repeat, " + pixelNoise + ", " + C.suitD,
      side: "linear-gradient(" + C.boot + ", " + C.boot + ") 0 100% / 100% calc(var(--u) * 3) no-repeat, " + pixelNoise + ", #0b1518",
      top: C.suitD, bottom: C.boot
    };
    var legL = cuboid("leg-l", 4, 12, 4, 4, 20, legLook);
    var legR = cuboid("leg-r", 4, 12, 4, 8, 20, legLook);
    [armL, armR, legL, legR].forEach(function (p) { p.style.transformOrigin = "50% " + px(2); });

    var spin = -28, vel = reduce ? 0 : 0.25, dragging = false, lastX = 0, t = 0, inView = true;
    var stage = avatar.parentElement;
    stage.addEventListener("pointerdown", function (e) { dragging = true; lastX = e.clientX; vel = 0; stage.setPointerCapture(e.pointerId); });
    stage.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      var dx = e.clientX - lastX; lastX = e.clientX;
      spin += dx * 0.6; vel = dx * 0.3;
      avatar.style.setProperty("--spin", spin + "deg");
    });
    var endDrag = function () { dragging = false; if (!reduce && Math.abs(vel) < 0.1) vel = 0.25; };
    stage.addEventListener("pointerup", endDrag);
    stage.addEventListener("pointercancel", endDrag);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; if (inView) requestAnimationFrame(loop); }).observe(stage);
    }
    function loop() {
      if (!inView) return;
      if (!dragging && !reduce) {
        spin += vel;
        vel += (0.25 * Math.sign(vel || 1) - vel) * 0.02; // settle back to a slow turn
        t += 0.05;
        var swing = Math.sin(t) * 18;
        armL.style.transform = "rotateX(" + swing + "deg)";
        armR.style.transform = "rotateX(" + (-swing) + "deg)";
        legL.style.transform = "rotateX(" + (-swing * 0.8) + "deg)";
        legR.style.transform = "rotateX(" + (swing * 0.8) + "deg)";
      }
      avatar.style.setProperty("--spin", spin + "deg");
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  }
})();
