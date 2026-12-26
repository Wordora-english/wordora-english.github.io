/* =========================================================
   WORDORA — giriş animasiyası (saytı hər sessiyada bir dəfə)
   <body>-dən dərhal sonra adi <script> kimi qoşulur.
   Toxunanda / düymə basanda dərhal keçir.
   ========================================================= */
(function () {
  try { if (sessionStorage.getItem("wd_intro")) return; sessionStorage.setItem("wd_intro", "1"); } catch (e) { /* gizli rejim — yenə göstər */ }
  var nb = new Date(Date.now() + (new Date().getTimezoneOffset() + 240) * 60000), nm = nb.getMonth(), nd = nb.getDate();
  var ny = (nm === 11 && nd >= 20) || (nm === 0 && nd < 10), nyY = nm === 11 ? nb.getFullYear() + 1 : nb.getFullYear(); // Yeni il: qar yağır
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var base = (document.currentScript && document.currentScript.src) ? document.currentScript.src.replace(/assets\/js\/intro\.js.*$/, "") : "";

  var css = "" +
    "#wd-intro{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;overflow:hidden;cursor:pointer;" +
    "background:radial-gradient(120% 90% at 50% 38%,#3b2aa8 0%,#1d1663 42%,#0a0c28 100%);color:#fff;" +
    "clip-path:circle(150% at 50% 46%);transition:clip-path .85s cubic-bezier(.7,0,.2,1),opacity .85s ease}" +
    "#wd-intro.out{clip-path:circle(0% at 50% 46%)}" +
    "#wd-intro canvas{position:absolute;inset:0;width:100%;height:100%}" +
    "#wd-intro .wi-stack{position:relative;text-align:center;transform:translateY(-3vh);transition:transform .85s cubic-bezier(.7,0,.2,1),opacity .6s}" +
    "#wd-intro.out .wi-stack{transform:translateY(-3vh) scale(.86);opacity:0}" +
    "#wd-intro .wi-logo{position:relative;width:clamp(96px,22vw,150px);height:clamp(96px,22vw,150px);margin:0 auto 18px}" +
    "#wd-intro .wi-logo img{position:relative;width:100%;height:100%;object-fit:contain;filter:drop-shadow(0 10px 30px rgba(140,110,255,.55));" +
    "animation:wiPop 1s cubic-bezier(.2,1.4,.4,1) .15s both}" +
    "#wd-intro .wi-glow{position:absolute;inset:-35%;border-radius:50%;background:radial-gradient(circle,rgba(150,120,255,.55),rgba(150,120,255,0) 62%);animation:wiGlow 2.6s ease-in-out .3s infinite both}" +
    "#wd-intro .wi-ring{position:absolute;inset:-6%;border-radius:50%;border:2px solid rgba(246,200,92,.9);opacity:0;animation:wiRing 1.3s cubic-bezier(.1,.6,.3,1) .7s both}" +
    "#wd-intro .wi-ring.r2{border-color:rgba(160,130,255,.9);animation-delay:.95s}" +
    "#wd-intro h1{margin:0;font:800 clamp(2.6rem,11vw,5.2rem)/1 Outfit,'Segoe UI',system-ui,sans-serif;letter-spacing:.06em;perspective:600px;position:relative;display:inline-block}" +
    "#wd-intro h1 span{display:inline-block;opacity:0;transform-origin:50% 100%;animation:wiLetter .8s cubic-bezier(.2,1.2,.35,1) both}" +
    "#wd-intro h1 .o{background:linear-gradient(135deg,#b69cff 0%,#f6c85c 100%);-webkit-background-clip:text;background-clip:text;color:transparent}" +
    "#wd-intro h1{text-shadow:0 0 0 rgba(160,130,255,0);animation:wiTitle 1.6s ease-in-out 1.6s both}" +
    "#wd-intro .wi-tag{margin:14px 0 0;font:500 clamp(.85rem,3.4vw,1.15rem)/1.3 Inter,'Segoe UI',system-ui,sans-serif;color:#d9d3ff;text-transform:uppercase;" +
    "animation:wiTag 1.2s cubic-bezier(.2,.8,.2,1) 1.55s both}" +
    "#wd-intro .wi-tag b{color:#f6c85c;font-weight:700}" +
    "#wd-intro .wi-bar{width:min(220px,50vw);height:3px;margin:26px auto 0;border-radius:3px;background:rgba(255,255,255,.14);overflow:hidden}" +
    "#wd-intro .wi-bar i{display:block;height:100%;width:100%;transform-origin:0 50%;background:linear-gradient(90deg,#8f6dff,#f6c85c);animation:wiBar 2.7s cubic-bezier(.4,0,.2,1) .2s both}" +
    "#wd-intro .wi-skip{position:absolute;bottom:max(18px,env(safe-area-inset-bottom));left:0;right:0;text-align:center;font:500 .78rem Inter,system-ui,sans-serif;color:rgba(255,255,255,.45);animation:wiTag .8s ease 1.2s both}" +
    "@keyframes wiPop{0%{opacity:0;transform:scale(.2) rotate(-25deg);filter:blur(10px)}100%{opacity:1;transform:none;filter:drop-shadow(0 10px 30px rgba(140,110,255,.55))}}" +
    "@keyframes wiGlow{0%,100%{transform:scale(.85);opacity:.55}50%{transform:scale(1.08);opacity:1}}" +
    "@keyframes wiRing{0%{opacity:.95;transform:scale(.6)}100%{opacity:0;transform:scale(2.4)}}" +
    "@keyframes wiLetter{0%{opacity:0;transform:translateY(.6em) rotateX(85deg);filter:blur(8px)}100%{opacity:1;transform:none;filter:none}}" +
    "@keyframes wiTitle{0%,100%{text-shadow:0 0 0 rgba(160,130,255,0)}50%{text-shadow:0 0 28px rgba(170,140,255,.85)}}" +
    "@keyframes wiTag{0%{opacity:0;letter-spacing:.7em;transform:translateY(8px)}100%{opacity:1;letter-spacing:.22em;transform:none}}" +
    "@keyframes wiBar{0%{transform:scaleX(0)}100%{transform:scaleX(1)}}" +
    "html.wi-lock,html.wi-lock body{overflow:hidden!important}" +
    "@media (prefers-reduced-motion:reduce){#wd-intro *{animation-duration:.01s!important;animation-delay:0s!important}#wd-intro{transition:opacity .4s}#wd-intro.out{clip-path:none;opacity:0}}";

  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
  var root = document.createElement("div"); root.id = "wd-intro"; root.setAttribute("aria-hidden", "true");
  var letters = "WORDORA".split("").map(function (c, i) {
    return '<span class="' + (i >= 4 ? "o" : "") + '" style="animation-delay:' + (0.7 + i * 0.075).toFixed(3) + 's">' + c + "</span>";
  }).join("");
  root.innerHTML = '<canvas></canvas><div class="wi-stack"><div class="wi-logo"><div class="wi-glow"></div><div class="wi-ring"></div><div class="wi-ring r2"></div>' +
    '<img src="' + base + 'assets/img/logo-icon.png" alt=""></div><h1>' + letters + '</h1>' +
    (ny ? '<p class="wi-tag" lang="en">Happy New Year <b>·</b> ' + nyY + '</p>' : '<p class="wi-tag" lang="en">More Words <b>·</b> Bigger Dreams</p>') + '<div class="wi-bar"><i></i></div></div><div class="wi-skip">Keçmək üçün toxun</div>';
  (document.body || document.documentElement).appendChild(root);
  document.documentElement.classList.add("wi-lock");

  // ---- arxa fon: parlayan zərrələr və üzən ingilis sözləri
  var cv = root.querySelector("canvas"), x = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1), W = 0, H = 0, raf = 0, t0 = performance.now();
  var WORDS = ["learn", "dream", "speak", "grow", "smile", "read", "write", "listen", "shine", "believe", "story", "future", "friend", "success", "hello", "imagine", "words", "inspire"];
  var dots = [], words = [];
  function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
  function seed() {
    dots = []; words = [];
    var n = Math.round(Math.min(140, W * H / 9000));
    for (var i = 0; i < n; i++) dots.push({ x: Math.random() * W, y: Math.random() * H, r: (Math.random() * 1.8 + .3) * (ny ? 1.5 : 1), s: Math.random() * .35 + .08, p: Math.random() * 6.28, g: Math.random() < .18 });
    for (var j = 0; j < 14; j++) words.push({ w: WORDS[j % WORDS.length], x: Math.random() * W, y: Math.random() * H, s: Math.random() * .25 + .12, f: Math.round(Math.random() * 10 + 13), a: Math.random() * .1 + .05, p: Math.random() * 6.28 });
  }
  function frame(now) {
    var t = (now - t0) / 1000; x.clearRect(0, 0, W, H);
    x.textAlign = "center";
    for (var j = 0; j < words.length; j++) {
      var w = words[j]; w.y -= w.s; if (w.y < -20) { w.y = H + 20; w.x = Math.random() * W; }
      x.font = "600 " + w.f + "px Outfit, Inter, system-ui, sans-serif";
      x.fillStyle = "rgba(210,200,255," + (w.a * Math.min(1, t / .8)).toFixed(3) + ")";
      x.fillText(w.w, w.x + Math.sin(t * .6 + w.p) * 12, w.y);
    }
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i]; if (ny) { d.y += d.s * 4 + .4; d.x += Math.sin(t + d.p) * .3; if (d.y > H + 4) { d.y = -4; d.x = Math.random() * W; } } else { d.y -= d.s; if (d.y < -4) { d.y = H + 4; d.x = Math.random() * W; } }
      var a = (.35 + .65 * (Math.sin(t * 2 + d.p) * .5 + .5)) * Math.min(1, t / .6);
      x.beginPath(); x.arc(d.x, d.y, d.r, 0, 6.283);
      x.fillStyle = d.g ? "rgba(246,200,92," + (a * .9).toFixed(3) + ")" : "rgba(255,255,255," + (a * .7).toFixed(3) + ")";
      x.fill();
    }
    raf = requestAnimationFrame(frame);
  }
  size(); seed(); if (!reduce) raf = requestAnimationFrame(frame);
  addEventListener("resize", size);

  var done = false;
  function finish(fast) {
    if (done) return; done = true;
    root.classList.add("out");
    setTimeout(function () {
      cancelAnimationFrame(raf); removeEventListener("resize", size);
      root.remove(); st.remove(); document.documentElement.classList.remove("wi-lock");
      try { dispatchEvent(new Event("wd-intro-done")); } catch (e) {}
    }, fast ? 620 : 900);
  }
  root.addEventListener("click", function () { finish(true); });
  addEventListener("keydown", function k() { removeEventListener("keydown", k); finish(true); });
  setTimeout(finish, reduce ? 700 : 3100);
})();
