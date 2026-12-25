/* ivanoff.pro — общее для страницы: помощники, шина прокрутки, липкая кнопка, счёт цифр, раскрывашки.
   Версия 5 (25.12.2026), стиль «Витрина». Остальные файлы берут всё нужное из window.IV.
   Порядок подключения: gsap, ScrollTrigger, engine, lead, blocks, scenes. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches || /[?&]still\b/.test(location.search);
  // без движения или без GSAP страница стоит в итоговых кадрах: ничего не спрятано, сцены не прилипают
  var live = !reduce && !!(window.gsap && window.ScrollTrigger);
  if (!live) root.classList.add("still");

  var desktop = matchMedia("(min-width: 900px)");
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
    root: root, reduce: !live, live: live, desktop: desktop,
    $: $, $$: $$, sleep: sleep, EASE: EASE,
    whenVisible: whenVisible, onScroll: onScroll, refresh: queue
  };

  /* ===== Липкая кнопка на телефоне =====
     Видна, когда первый экран пройден и в кадре нет другой кнопки заявки и формы. */
  var sticky = $(".sticky"), heroBtn = $(".hero .btn"), form = $("#form");
  var inlineBtns = $$(".btn").filter(function (b) { return !sticky.contains(b) && !b.closest(".nav") && !b.closest("dialog"); });
  onScroll(function (vh) {
    var pastHero = heroBtn.getBoundingClientRect().bottom < 0;
    var formInView = form.getBoundingClientRect().top < vh;
    var btnInView = inlineBtns.some(function (b) {
      var r = b.getBoundingClientRect();
      return r.top < vh && r.bottom > 0 && r.width > 0;
    });
    sticky.classList.toggle("on", pastHero && !formInView && !btnInView);
  });

  /* ===== Цифры досчитываются от нуля: «+30%» → «+0%» … «+30%» =====
     Только на первом экране; цифры кейса (data-count) считает прокрутка — js/scenes.js. */
  function countUp(el, delay) {
    var m = el.textContent.trim().match(/^(\D*)(\d+)(.*)$/);
    if (!m || !live) return;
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
  /* ===== Раскрывашки открываются и закрываются плавно ===== */
  $$(".faq details, details.sv").forEach(function (d) {
    var s = $("summary", d), isService = d.classList.contains("sv");
    if (!s) return;
    if (!live || !d.animate) {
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
        if (IV.relayout) IV.relayout(); // высота блока изменилась — листы и сцены пересчитываются
      };
    });
  });

  queue();
})();
