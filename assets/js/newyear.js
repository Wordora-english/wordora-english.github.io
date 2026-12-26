/* Wordora — Yeni il bəzəyi. 20 dekabrdan 10 yanvara qədər özü açılır, sonra özü sönür.
   Qar, çələng işıqları, loqoda Şaxta baba papağı, ana səhifə və portalda geri sayım, 1 yanvarda fişənglər.
   Sınaq və canlı dərs səhifələrinə qoşulmur. */
(function () {
  var now = new Date(), b = new Date(now.getTime() + (now.getTimezoneOffset() + 240) * 60000); // Bakı vaxtı
  var m = b.getMonth(), d = b.getDate();
  if (!((m === 11 && d >= 20) || (m === 0 && d < 10))) return;
  var year = m === 11 ? b.getFullYear() + 1 : b.getFullYear();
  var NY = Date.UTC(year, 0, 1, -4, 0, 0); // 1 yanvar 00:00 Bakı
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var page = (location.pathname.split("/").pop() || "index.html").toLowerCase();
  var get = function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } };
  var set = function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} };
  window.WD_NEWYEAR = year;

  var HAT = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 56"><path d="M8 44 C14 22 30 6 50 10 C44 18 46 30 52 40 Z" fill="#e0263b"/><path d="M20 22 C30 12 42 9 50 10 C46 14 44 20 45 26 C38 18 28 18 20 22Z" fill="#ff4d5e" opacity=".55"/><rect x="4" y="40" width="52" height="12" rx="6" fill="#fff"/><circle cx="53" cy="40" r="7" fill="#fff"/></svg>');
  var css = "" +
    ".ny-snow{position:fixed;inset:0;pointer-events:none;z-index:40}" +
    ".ny-lights{position:absolute;left:0;right:0;bottom:-9px;height:14px;pointer-events:none;overflow:hidden;z-index:1}" +
    ".ny-lights svg{display:block;width:100%;height:14px}" +
    ".ny-lights i{position:absolute;top:2px;width:7px;height:10px;border-radius:50% 50% 50% 50%/60% 60% 40% 40%;animation:nyTw 1.6s ease-in-out infinite}" +
    "@keyframes nyTw{0%,100%{opacity:1;filter:brightness(1.15)}50%{opacity:.35;filter:brightness(.7)}}" +
    ".wordmark{position:relative}.wordmark:before{content:'';position:absolute;left:-7px;top:-11px;width:30px;height:26px;background:url(\"" + HAT + "\") no-repeat center/contain;transform:rotate(-16deg);pointer-events:none;z-index:2}" +
    ".ny-hero{position:relative;display:inline-block}.ny-hero:before{content:'';position:absolute;left:4%;top:-14%;width:52%;height:46%;background:url(\"" + HAT + "\") no-repeat center/contain;transform:rotate(-14deg);z-index:2;pointer-events:none}" +
    ".ny-card{position:relative;overflow:hidden;border-radius:20px;padding:18px 18px 16px;margin:0 0 18px;color:#fff;background:radial-gradient(120% 140% at 0% 0%,#5b3fd6 0%,#2a1d86 55%,#140f4a 100%);box-shadow:0 14px 36px rgba(42,29,134,.35)}" +
    ".ny-card:after{content:'';position:absolute;inset:0;background:radial-gradient(2px 2px at 12% 30%,#fff8 50%,transparent 51%),radial-gradient(2px 2px at 78% 22%,#fff9 50%,transparent 51%),radial-gradient(1.5px 1.5px at 45% 70%,#fff7 50%,transparent 51%),radial-gradient(2px 2px at 90% 75%,#f6c85c 50%,transparent 51%),radial-gradient(1.5px 1.5px at 30% 85%,#fff8 50%,transparent 51%);pointer-events:none}" +
    ".ny-card.ny-wide{margin:14px auto 18px;width:calc(100% - 32px);max-width:1048px}" +
    ".ny-card .ny-tree{position:absolute;right:10px;bottom:-6px;font-size:64px;line-height:1;opacity:.95;filter:drop-shadow(0 6px 14px rgba(0,0,0,.35))}" +
    ".ny-card h3{margin:0 0 2px;font:800 1.25rem/1.2 Outfit,Inter,system-ui,sans-serif;padding-right:70px}" +
    ".ny-card h3 b{background:linear-gradient(90deg,#ffe29a,#f6c85c,#ffb347);-webkit-background-clip:text;background-clip:text;color:transparent}" +
    ".ny-card p{margin:0;opacity:.85;font-size:.92rem;padding-right:70px}" +
    ".ny-cd{display:flex;gap:8px;margin-top:12px;position:relative;z-index:1}" +
    ".ny-cd div{min-width:56px;text-align:center;background:rgba(255,255,255,.12);border:1px solid rgba(255,255,255,.18);border-radius:12px;padding:7px 4px 5px}" +
    ".ny-cd b{display:block;font:800 1.35rem/1 Outfit,Inter,system-ui,sans-serif;font-variant-numeric:tabular-nums}" +
    ".ny-cd span{font-size:.68rem;opacity:.75}" +
    ".ny-x{position:absolute;top:8px;right:10px;z-index:2;background:none;border:0;color:#fff;opacity:.6;font-size:20px;cursor:pointer;line-height:1;padding:4px}" +
    ".ny-tog{position:fixed;left:12px;bottom:max(12px,env(safe-area-inset-bottom));z-index:41;width:38px;height:38px;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(42,29,134,.78);color:#fff;font-size:18px;cursor:pointer;box-shadow:0 6px 16px rgba(0,0,0,.25);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}" +
    ".ny-tog.off{opacity:.55}" +
    ".ny-fw{position:fixed;inset:0;pointer-events:none;z-index:9000}" +
    "@media print{.ny-snow,.ny-lights,.ny-tog,.ny-card,.ny-fw{display:none!important}.wordmark:before{display:none}}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function ready(fn) { if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fn); else fn(); }

  /* ---------- qar ---------- */
  var snowOn = get("wd_snow") !== "off", cv, raf = 0, flakes = [];
  function startSnow() {
    if (reduce || cv) return;
    cv = document.createElement("canvas"); cv.className = "ny-snow"; cv.setAttribute("aria-hidden", "true"); document.body.appendChild(cv);
    var x = cv.getContext("2d"), dpr = Math.min(2, window.devicePixelRatio || 1), W, H, last = 0;
    function size() { W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); }
    size(); addEventListener("resize", size);
    var n = Math.round(Math.min(90, Math.max(30, W * H / 16000)));
    for (var i = 0; i < n; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 2.4 + .8, s: Math.random() * .7 + .35, w: Math.random() * 6.28, a: Math.random() * .5 + .45 });
    function frame(t) {
      raf = requestAnimationFrame(frame);
      if (t - last < 30) return; last = t; // ~30 kadr, telefonu yormasın
      x.clearRect(0, 0, W, H); var dk = document.documentElement.dataset.theme === "dark";
      x.shadowColor = dk ? "rgba(150,140,255,.6)" : "rgba(91,63,214,.35)"; x.shadowBlur = dk ? 3 : 2;
      for (var i = 0; i < flakes.length; i++) {
        var f = flakes[i]; f.y += f.s * 1.6; f.w += .02; f.x += Math.sin(f.w) * .45;
        if (f.y > H + 5) { f.y = -5; f.x = Math.random() * W; }
        x.beginPath(); x.arc(f.x, f.y, f.r, 0, 6.283); x.fillStyle = dk ? "rgba(255,255,255," + f.a + ")" : "rgba(160,148,236," + (f.a * .85).toFixed(2) + ")"; x.fill();
      }
    }
    raf = requestAnimationFrame(frame);
    document.addEventListener("visibilitychange", function () { if (!cv) return; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else if (!raf) raf = requestAnimationFrame(frame); });
  }
  function stopSnow() { if (!cv) return; cancelAnimationFrame(raf); raf = 0; cv.remove(); cv = null; flakes = []; }

  /* ---------- çələng ---------- */
  function lights() {
    var bar = document.querySelector(".topbar"); if (!bar || bar.querySelector(".ny-lights")) return;
    var g = document.createElement("div"); g.className = "ny-lights"; g.setAttribute("aria-hidden", "true");
    var C = ["#ff4d5e", "#f6c85c", "#4ade80", "#60a5fa", "#c084fc"], html = '<svg preserveAspectRatio="none" viewBox="0 0 100 14"><path d="M0 2 Q2.5 7 5 2 T10 2 T15 2 T20 2 T25 2 T30 2 T35 2 T40 2 T45 2 T50 2 T55 2 T60 2 T65 2 T70 2 T75 2 T80 2 T85 2 T90 2 T95 2 T100 2" fill="none" stroke="rgba(60,60,80,.45)" stroke-width=".35" vector-effect="non-scaling-stroke"/></svg>';
    for (var i = 0; i < 40; i++) html += '<i style="left:calc(' + (i * 2.5 + 1.25) + '% - 3.5px);background:' + C[i % 5] + ';box-shadow:0 0 6px ' + C[i % 5] + ';animation-delay:' + ((i % 5) * .32).toFixed(2) + 's"></i>';
    g.innerHTML = html; bar.appendChild(g);
  }

  /* ---------- geri sayım kartı ---------- */
  var p2 = function (n) { return (n < 10 ? "0" : "") + n; };
  function card() {
    if (page !== "index.html" && page !== "portal.html" && page !== "") return;
    var key = "wd_nycard_" + b.toDateString(); if (get(key)) return;
    var host = document.querySelector("main.container, .container, main"); if (!host) return;
    var el = document.createElement("section"); el.className = "ny-card" + (host.classList.contains("container") ? "" : " ny-wide"); el.setAttribute("aria-label", "Yeni il");
    host.insertBefore(el, host.firstChild);
    function draw() {
      var left = NY - Date.now();
      if (left > 0) {
        var s = Math.floor(left / 1000), D = Math.floor(s / 86400), h = Math.floor(s % 86400 / 3600), mi = Math.floor(s % 3600 / 60), se = s % 60;
        el.innerHTML = '<button class="ny-x" aria-label="Bağla">×</button><span class="ny-tree" aria-hidden="true">🎄</span><h3>Yeni il yaxınlaşır! <b lang="en">' + year + '</b></h3><p><span lang="en">Happy New Year</span> — Wordora ailəsi sizi təbrik edir ✨</p>' +
          '<div class="ny-cd" role="timer"><div><b>' + D + '</b><span>gün</span></div><div><b>' + p2(h) + '</b><span>saat</span></div><div><b>' + p2(mi) + '</b><span>dəqiqə</span></div><div><b>' + p2(se) + '</b><span>saniyə</span></div></div>';
      } else {
        el.innerHTML = '<button class="ny-x" aria-label="Bağla">×</button><span class="ny-tree" aria-hidden="true">🎆</span><h3>Yeni iliniz mübarək! <b lang="en">' + year + '</b></h3><p><span lang="en">Happy New Year!</span> Yeni ildə daha çox söz, daha böyük arzular! 🎉</p>';
        clearInterval(tm); if (!el.dataset.fw) { el.dataset.fw = 1; fireworks(); }
      }
      el.querySelector(".ny-x").onclick = function () { set(key, "1"); clearInterval(tm); el.remove(); };
    }
    var tm = setInterval(draw, 1000); draw();
  }

  /* ---------- fişənglər (1 yanvar, bir dəfə) ---------- */
  function fireworks() {
    if (reduce || get("wd_fw_" + year)) return; set("wd_fw_" + year, "1");
    var c = document.createElement("canvas"); c.className = "ny-fw"; document.body.appendChild(c);
    var x = c.getContext("2d"), W = c.width = innerWidth, H = c.height = innerHeight, P = [], t0 = performance.now();
    var C = ["#f6c85c", "#ff4d5e", "#c084fc", "#60a5fa", "#4ade80", "#ffffff"];
    function boom() { var cx = W * (.15 + Math.random() * .7), cy = H * (.15 + Math.random() * .35), col = C[Math.floor(Math.random() * C.length)]; for (var i = 0; i < 60; i++) { var a = Math.random() * 6.283, v = Math.random() * 4 + 1.5; P.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: col }); } }
    var nb = 0;
    (function f(t) {
      var e = t - t0; if (e > nb * 550 && e < 4500) { boom(); nb++; }
      x.fillStyle = "rgba(0,0,0,0)"; x.clearRect(0, 0, W, H);
      for (var i = P.length - 1; i >= 0; i--) { var p = P[i]; p.x += p.vx; p.y += p.vy; p.vy += .05; p.vx *= .985; p.l -= .012; if (p.l <= 0) { P.splice(i, 1); continue; } x.globalAlpha = p.l; x.fillStyle = p.c; x.beginPath(); x.arc(p.x, p.y, 2.2, 0, 6.283); x.fill(); }
      x.globalAlpha = 1;
      if (e < 7000) requestAnimationFrame(f); else c.remove();
    })(t0);
  }

  ready(function () {
    lights();
    var hero = document.querySelector(".hero-logo");
    if (hero && !hero.parentNode.classList.contains("ny-hero")) { var w = document.createElement("span"); w.className = "ny-hero"; hero.parentNode.insertBefore(w, hero); w.appendChild(hero); }
    card();
    if (Date.now() >= NY && page === "index.html") fireworks();
    if (!reduce) {
      var t = document.createElement("button"); t.className = "ny-tog" + (snowOn ? "" : " off"); t.type = "button";
      t.title = snowOn ? "Qarı söndür" : "Qarı yandır"; t.setAttribute("aria-label", t.title); t.textContent = "❄";
      t.onclick = function () { snowOn = !snowOn; set("wd_snow", snowOn ? "on" : "off"); t.classList.toggle("off", !snowOn); t.title = snowOn ? "Qarı söndür" : "Qarı yandır"; t.setAttribute("aria-label", t.title); snowOn ? startSnow() : stopSnow(); };
      document.body.appendChild(t);
      if (snowOn) startSnow();
    }
  });
})();
