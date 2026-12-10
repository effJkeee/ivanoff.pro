/* ivanoff.pro — общее для страницы: помощники, шина прокрутки, появление блоков. Без библиотек.
   Остальные файлы берут всё нужное из window.IV. Порядок подключения: engine, lead, world, story, chapters. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js"); // включает появление при прокрутке; без скрипта всё видно сразу

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var desktop = matchMedia("(min-width: 900px)");
  var wide = matchMedia("(min-width: 1024px)"); // с этой ширины макет бизнеса стоит справа от текста
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var EASE = "cubic-bezier(.16,1,.3,1)";

  /* Сцена играет, только пока она в кадре и вкладка открыта. */
  function whenVisible(el, threshold, onShow, onHide) {
    var inView = false, on = false;
    function sync() {
      var want = inView && !document.hidden;
      if (want === on) return;
      on = want;
      (on ? onShow : onHide)();
    }
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      sync();
    }, { threshold: threshold }).observe(el);
    document.addEventListener("visibilitychange", sync);
    return function () { return on; };
  }

  /* Шина прокрутки: один слушатель и один кадр на всех. Подписчик получает высоту окна. */
  var subs = [], ticking = false;
  function frame() {
    ticking = false;
    var vh = innerHeight;
    for (var i = 0; i < subs.length; i++) subs[i](vh);
  }
  function queue() { if (!ticking) { ticking = true; requestAnimationFrame(frame); } }
  addEventListener("scroll", queue, { passive: true });
  addEventListener("resize", queue);
  function onScroll(fn) { subs.push(fn); }

  var IV = window.IV = {
    root: root, reduce: reduce, desktop: desktop, wide: wide,
    $: $, $$: $$, sleep: sleep, EASE: EASE,
    whenVisible: whenVisible, onScroll: onScroll, refresh: queue,
    storyPinned: null // ставит story.js: макет сейчас прилип к верху экрана телефона
  };

  /* ===== Шапка-таблетка на десктопе и липкая кнопка на телефоне =====
     Липкая кнопка видна, только когда в кадре нет другой кнопки и формы
     и пока макет не прилип к верху экрана: иначе тексту не хватает места. */
  var sticky = $(".sticky"), heroBtn = $(".hero .btn"), navbar = $(".navbar"), form = $("#form");
  var inlineBtns = $$(".btn").filter(function (b) { return !sticky.contains(b) && !b.closest(".nav"); });
  onScroll(function (vh) {
    var pastHero = heroBtn.getBoundingClientRect().bottom < 0;
    var formInView = form.getBoundingClientRect().top < vh;
    var btnInView = inlineBtns.some(function (b) {
      var r = b.getBoundingClientRect();
      return r.top < vh && r.bottom > 0 && r.width > 0;
    });
    var pinned = IV.storyPinned ? IV.storyPinned() : false;
    sticky.classList.toggle("on", pastHero && !formInView && !btnInView && !pinned);
    navbar.classList.toggle("float", scrollY > 48);
  });

  /* ===== Заголовки с data-split режутся на слова: слова переворачиваются в глубине ===== */
  $$("[data-split]").forEach(function (h) {
    var words = h.textContent.trim().split(" ");
    h.setAttribute("aria-label", h.textContent.trim());
    var box = document.createElement("span");
    box.setAttribute("aria-hidden", "true");
    words.forEach(function (word, i) {
      var w = document.createElement("span"), inner = document.createElement("span");
      w.className = "w";
      w.style.setProperty("--i", i);
      inner.textContent = word;
      w.appendChild(inner);
      box.appendChild(w);
      if (i < words.length - 1) box.appendChild(document.createTextNode(" "));
    });
    h.textContent = "";
    h.appendChild(box);
  });

  /* ===== Появление при прокрутке: data-rv и data-split получают класс .in ===== */
  (function () {
    var els = $$("[data-rv], [data-split]");
    if (!("IntersectionObserver" in window)) { els.forEach(function (el) { el.classList.add("in"); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add("in");
        io.unobserve(e.target);
      });
    }, { threshold: 0.2, rootMargin: "0px 0px -8% 0px" });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ===== Точки холста в сценах темнеют под курсором ===== */
  if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$(".scene").forEach(function (scene) {
      scene.addEventListener("pointermove", function (e) {
        var r = scene.getBoundingClientRect();
        scene.style.setProperty("--mx", (e.clientX - r.left) + "px");
        scene.style.setProperty("--my", (e.clientY - r.top) + "px");
      });
    });
  }

  /* ===== Цифры досчитываются от нуля: «+30%» → «+0%» … «+30%» =====
     На первом экране — сразу, цифры кейса (data-count) — когда доехали до них. */
  function countUp(el, delay) {
    var m = el.textContent.trim().match(/^(\D*)(\d+)(.*)$/);
    if (!m || reduce) return;
    var to = +m[2], dur = 1200;
    el.style.minWidth = el.getBoundingClientRect().width + "px"; // текст рядом не прыгает
    el.textContent = m[1] + "0" + m[3];
    setTimeout(function () {
      var t0 = performance.now();
      (function tick(now) {
        var p = Math.min(1, (now - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 4);
        el.textContent = m[1] + Math.round(to * eased) + m[3];
        if (p < 1) requestAnimationFrame(tick);
      })(t0);
    }, delay);
  }
  if ($(".proof .pill")) countUp($(".proof .pill"), 900);
  (function () {
    var els = $$("b[data-count]");
    if (reduce || !els.length || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        var d = parseInt(getComputedStyle(e.target.parentNode).getPropertyValue("--d"), 10) || 0;
        countUp(e.target, d + 150);
      });
    }, { threshold: 0.6 });
    els.forEach(function (el) { io.observe(el); });
  })();

  /* ===== Раскрывашки открываются и закрываются плавно ===== */
  $$("details.acc, .faq details, details.sv").forEach(function (d) {
    var s = $("summary", d), isService = d.classList.contains("sv");
    if (!s) return;
    if (reduce || !d.animate) {
      // без анимации: услуги на десктопе всё равно не сворачиваются
      if (isService) s.addEventListener("click", function (e) { if (desktop.matches) e.preventDefault(); });
      return;
    }
    var anim = null;
    d.classList.add("acc-js");
    d.classList.toggle("is-open", d.open);
    s.addEventListener("click", function (e) {
      e.preventDefault();
      if (isService && desktop.matches) return; // на десктопе описания услуг всегда открыты
      var opening = !d.classList.contains("is-open");
      var from = d.offsetHeight;
      if (anim) anim.cancel();
      d.classList.toggle("is-open", opening);
      if (opening) d.open = true;
      var to = opening ? d.offsetHeight : s.offsetHeight + (d.offsetHeight - d.clientHeight);
      d.style.overflow = "hidden";
      anim = d.animate({ height: [from + "px", to + "px"] }, { duration: opening ? 480 : 360, easing: EASE });
      anim.onfinish = function () {
        if (!opening) d.open = false;
        d.style.overflow = "";
        anim = null;
      };
    });
  });

  queue();
})();
