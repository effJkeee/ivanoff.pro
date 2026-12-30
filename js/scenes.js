/* ivanoff.pro — сцены, версия 5 (25.12.2026), стиль «Витрина»: проигрываются прокруткой вперёд и назад
   (GSAP ScrollTrigger, scrub). Прокрутка родная; сцены стоят на месте за счёт position: sticky.
   Без движения или без GSAP файл ничего не делает: страница стоит в итоговых кадрах (класс still). */
(function () {
  "use strict";
  var IV = window.IV, $ = IV.$, $$ = IV.$$, desktop = IV.desktop;
  if (!IV.live) return;
  var INK = "#1D1D1F", MUTE = "#A1A1A6", ACCENT = "#0A6CFF", LOSS = "#FF5B2E";
  var ACCENT_BG = "#E9F2FF", ACCENT_D = "#0057D9", LINE = "#E5E5EA", ALT = "#F5F5F7";

  gsap.registerPlugin(ScrollTrigger);
  gsap.defaults({ ease: "power2.out", overwrite: false });

  /* ===== Слова заголовков ===== */
  function split(el, cls) {
    var parts = el.innerHTML.split(/[ \n\t]+/).filter(Boolean);
    el.setAttribute("aria-label", el.textContent);
    el.innerHTML = parts.map(function (w) { return '<span class="' + cls + '" aria-hidden="true"><span>' + w + "</span></span>"; }).join(" ");
    return $$("." + cls + " > span", el);
  }

  // первый экран: появляется при загрузке
  var h1 = split($("h1"), "w");
  gsap.set(h1, { yPercent: 115 });
  gsap.timeline({ delay: .15 })
    .to(h1, { yPercent: 0, duration: 1.1, ease: "expo.out", stagger: .07 }, 0)
    .fromTo($$(".hero [data-in]"), { opacity: 0, y: 26 }, { opacity: 1, y: 0, duration: .9, ease: "expo.out", stagger: .09 }, .35);

  // заголовки блоков: слова поднимаются, когда заголовок входит в кадр
  $$("h2[data-split]").forEach(function (h) {
    var ws = split(h, "w");
    gsap.set(ws, { yPercent: 115 });
    ScrollTrigger.create({ trigger: h, start: "top 88%", once: true, onEnter: function () {
      gsap.to(ws, { yPercent: 0, duration: 1, ease: "expo.out", stagger: .06 });
    } });
  });
  ScrollTrigger.batch("[data-rv]", { start: "top 90%", once: true, onEnter: function (els) {
    gsap.fromTo(els, { opacity: 0, y: 36 }, { opacity: 1, y: 0, duration: .9, ease: "expo.out", stagger: .1 });
  } });

  // блок изменил высоту (раскрылся вопрос, сменилась ширина) — сцены пересчитываются
  IV.relayout = function () { ScrollTrigger.refresh(); };

  /* Фигура перехода: во сколько раз растянуть её из точки (cx, cy) сцены, чтобы закрыть весь экран.
     Сцена в этот момент прилипла к верху экрана, поэтому считаем от её верхнего края. */
  function coverScale(cx, cy, w, h) {
    var dx = Math.max(cx, innerWidth - cx), dy = Math.max(cy, innerHeight - cy);
    return 2 * Math.max(dx / w, dy / h) * 1.1;
  }
  function mk(cls, parent, first) {
    var el = document.createElement("i");
    el.className = "xfill " + cls;
    el.setAttribute("aria-hidden", "true");
    parent.insertBefore(el, first ? parent.firstChild : null);
    return el;
  }

  /* ===== Блок 1: текст первого экрана уходит, выходят три обещания ===== */
  gsap.to(".hero-in", { opacity: 0, scale: .95, y: -50, ease: "none",
    scrollTrigger: { trigger: ".hero-top", start: "30% top", end: "bottom 30%", scrub: true } });

  /* При пересчёте (смена размера окна, догрузка шрифтов) ScrollTrigger сбрасывает стили сцены;
     шаги, до которых прокрутка ещё не дошла, после этого стоят в конечном виде. Прогоняем сцену
     до конца и обратно — каждый шаг встаёт в своё начальное состояние. */
  var TLS = [];
  /* Зоны докрутки. Зона — отрезок прокрутки, на котором играет переход между блоками. Остановился внутри —
     страница сама доезжает: при прокрутке вниз до down (следующий блок), вверх — до up (прежний блок). */
  var ZONES = [];
  function maxScroll() { return document.documentElement.scrollHeight - innerHeight; }
  function topOf(sel) { return $(sel).getBoundingClientRect().top + scrollY; }
  function posAt(tl, time) { var st = tl.scrollTrigger; return st.start + (st.end - st.start) * time / tl.duration(); }
  // времена сцены: с from начинается переход, up — куда вернуть; конец — время to/down или верх блока next
  function snapZone(tl, from, up, to, down, next) {
    ZONES.push({
      from: function () { return posAt(tl, from); },
      up: function () { return posAt(tl, up); },
      to: function () { return next ? topOf(next) : posAt(tl, to); },
      down: function () { return next ? topOf(next) : posAt(tl, down); }
    });
  }
  function scene(opts) { var tl = gsap.timeline({ scrollTrigger: opts }); TLS.push(tl); return tl; }
  ScrollTrigger.addEventListener("refresh", function () {
    TLS.forEach(function (tl) { var p = tl.progress(); tl.progress(1, true).progress(p, true); });
  });

  function inn(tl, el, at) { tl.fromTo(el, { opacity: 0, y: 50, scale: .95 }, { opacity: 1, y: 0, scale: 1, duration: .55 }, at); }
  function out(tl, el, at) { tl.to(el, { opacity: 0, y: -50, scale: .95, duration: .45, ease: "power2.in" }, at); }

  (function () {
    var li = $$(".promises li"), pv = $$(".promises-stage .pv");
    var fills = $$(".promises .c-fill");
    gsap.set(fills, { scale: 0, transformOrigin: "50% 50%" });
    var tl = scene({ trigger: ".promises-track", start: "top 55%", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true });
    function light(i, at) {
      tl.to(li[i], { color: INK, duration: .5 }, at)
        .to($(".c-ring", li[i]), { strokeDashoffset: 0, duration: 1.9, ease: "none" }, at);
    }
    function done(i, at) {
      tl.to(fills[i], { scale: 1, duration: .35, ease: "back.out(2.2)" }, at)
        .to($(".c-tick", li[i]), { strokeDashoffset: 0, duration: .3 }, at + .12);
    }
    // слова ответа появляются по одному, как будто их печатают
    function words(el) {
      el.innerHTML = el.textContent.trim().split(/\s+/).map(function (w) { return '<span class="hx-w">' + w + '</span>'; }).join(" ");
      return $$(".hx-w", el);
    }
    // вопрос, «печатает…», ответ: at — когда приходит вопрос
    function talk(p, at) {
      tl.from($(".hx-bb.out", p), { scale: .85, y: 20, opacity: 0, transformOrigin: "100% 100%", duration: .4, ease: "back.out(1.5)" }, at)
        .from($(".hx-typing", p), { scale: .7, opacity: 0, transformOrigin: "0% 100%", duration: .25, ease: "back.out(1.8)" }, at + .45)
        .to($(".hx-typing", p), { opacity: 0, duration: .12 }, at + .9)
        .from($(".hx-ans", p), { scale: .9, opacity: 0, transformOrigin: "0% 0%", duration: .3, ease: "power2.out" }, at + .95);
      return at + 1.05;
    }
    // 1: клиент пишет ночью — ответ приходит сразу
    inn(tl, pv[0], 0); light(0, .1);
    tl.from($(".hx-day", pv[0]), { scale: .7, opacity: 0, duration: .3, ease: "back.out(1.8)" }, .25);
    var t1 = talk(pv[0], .45);
    tl.from(words($(".hx-say", pv[0])), { opacity: 0, y: 6, duration: .12, stagger: .03 }, t1)
      .from($(".hx-ans time", pv[0]), { opacity: 0, duration: .2 }, t1 + .5);
    done(0, 2.15);
    out(tl, pv[0], 2.7);
    // 2: проверяет заявки по одной, находит ту, что без ответа, и закрывает её
    var rqs = $$(".hx-rq", pv[1]), miss = $(".hx-rq.miss", pv[1]), cntEl = $(".hx-cnt", pv[1]);
    inn(tl, pv[1], 3); light(1, 3.1);
    tl.from(rqs, { x: -24, opacity: 0, duration: .3, stagger: .07 }, 3.15);
    rqs.forEach(function (r, i) {
      var at = 3.65 + i * .2;
      if (r === miss) {
        tl.to(r, { "--m": 1, duration: .3 }, at)
          .from($(".hx-tag:not(.fix)", r), { scale: 0, opacity: 0, transformOrigin: "100% 50%", duration: .35, ease: "back.out(2.2)" }, at + .05);
      } else {
        tl.to($(".hx-dot", r), { backgroundColor: ACCENT, duration: .25 }, at)
          .from($(".hx-s", r), { opacity: 0, x: 10, duration: .25 }, at);
      }
    });
    tl.to(miss, { "--m": 0, duration: .3 }, 4.8)
      .to($(".hx-tag:not(.fix)", miss), { opacity: 0, scale: .8, duration: .2 }, 4.8)
      .from($(".hx-tag.fix", miss), { scale: 0, opacity: 0, transformOrigin: "100% 50%", duration: .35, ease: "back.out(2.2)" }, 4.9)
      .to($(".hx-dot", miss), { backgroundColor: ACCENT, duration: .25 }, 4.9);
    done(1, 5.15);
    out(tl, pv[1], 5.7);
    // 3: вопрос про цифры — ответ с числом и графиком
    var numv = $(".hx-num", pv[2]), cnt = { v: +numv.getAttribute("data-to") };
    function showNum() { numv.textContent = String(Math.round(cnt.v / 100) * 100).replace(/\B(?=(\d{3})+$)/g, "\u00a0"); }
    inn(tl, pv[2], 6); light(2, 6.1);
    var t3 = talk(pv[2], 6.25);
    tl.from(cnt, { v: 0, duration: .5, ease: "power2.out", onUpdate: showNum }, t3)
      .from(words($(".hx-say", pv[2])), { opacity: 0, y: 6, duration: .12, stagger: .03 }, t3 + .25)
      .from($$(".hx-cols i", pv[2]), { scaleY: 0, duration: .3, ease: "back.out(1.6)", stagger: .05 }, t3 + .45);
    done(2, 8.05);
    // переход в блок боли: серая площадка раскрывается на весь экран и становится его фоном
    var stage = $(".promises-stage"), pviz = $(".pviz", stage), sq = mk("sq", pviz, true);
    tl.to({}, { duration: .5 }, 8.4)
      .to($(".promises"), { opacity: 0, x: -50, duration: .5, ease: "power2.in" }, 8.9)
      .to(pv[2], { opacity: 0, scale: .9, duration: .45, ease: "power2.in" }, 8.9)
      .to(sq, { scale: function () {
        var r = pviz.getBoundingClientRect(), s = stage.getBoundingClientRect();
        return coverScale(r.left + r.width / 2, r.top - s.top + r.height / 2, r.width, r.height) * 1.2;
      }, duration: 1.5, ease: "power2.inOut" }, 9.15)
      .to(sq, { borderRadius: 0, duration: .35 }, 10.3)
      .to({}, { duration: .2 }, 10.65);
    snapZone(tl, 8.8, 8.45, 0, 0, "#pain");
  })();

  /* ===== Блок 2: три места, где уходят деньги; у каждого своя картинка (с 31.12.2026) ===== */
  (function () {
    var li = $$("#fails li"), kFeed = $(".kviz .k4"), kTbl = $(".kviz .k1"), kRep = $(".kviz .k2");
    var tl = scene({ trigger: ".pain-track", start: "top 45%", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true });
    function focus(i, at) {
      tl.to(li[i], { color: INK, "--o": 1, duration: .45 }, at);
      if (i) tl.to(li[i - 1], { color: MUTE, duration: .45 }, at);
    }
    // 1: сообщение клиента в 23:40 уезжает вверх под новыми и гаснет
    var feed = $(".feed", kFeed), task = $(".fb.task", kFeed), rest = $$(".fb:not(.task)", kFeed);
    inn(tl, kFeed, 0); focus(0, .1);
    tl.fromTo(feed, { y: function () { return feed.offsetHeight - task.offsetHeight; } }, { y: 0, duration: 1.8, ease: "none" }, .3)
      .from(rest, { opacity: 0, scale: .9, duration: .3, stagger: .32 }, .4)
      .to(task, { opacity: .22, scale: .94, transformOrigin: "0% 50%", duration: .9 }, 1.3);
    out(tl, kFeed, 2.7);
    // 2: заявки переносят в таблицу руками; последняя строка остаётся пустой — эту не перенесли
    var rows = $$(".tr:not(.th)", kTbl), cur = $(".cur", kTbl), week = $$(".week span", kTbl), last = rows[rows.length - 1];
    inn(tl, kTbl, 3); focus(1, 3.1);
    tl.set(cur, { x: function () { return rows[0].offsetLeft + 10; }, y: function () { return rows[0].offsetTop + 10; } }, 0)
      .set($$("b", last), { scaleX: 0 }, 0);
    rows.slice(0, -1).forEach(function (r, i) {
      var at = 3.5 + i * .5;
      tl.to(cur, { x: function () { return r.offsetWidth * .1; }, y: function () { return r.offsetTop + r.offsetHeight * .4; }, duration: .15, ease: "power1.inOut" }, at)
        .to(cur, { x: function () { return r.offsetWidth * .86; }, duration: .35, ease: "none" }, at + .15)
        .from($$("b", r), { scaleX: 0, duration: .12, stagger: .085, ease: "none" }, at + .15);
    });
    tl.to(week, { backgroundColor: INK, color: "#fff", duration: .15, stagger: .2 }, 3.5)
      .to(cur, { opacity: 0, duration: .25 }, 5.05)
      .to($$("i", last), { backgroundColor: "#FFE4DC", boxShadow: "inset 0 0 0 .12em " + LOSS, duration: .35, stagger: .05 }, 5.1);
    out(tl, kTbl, 5.9);
    // 3: три отчёта и итог не сходятся
    inn(tl, kRep, 6.2); focus(2, 6.3);
    tl.from($$(".rep", kRep), { y: -24, opacity: 0, duration: .4, stagger: .12 }, 6.4)
      .from($$(".wires path", kRep), { opacity: 0, duration: .35, stagger: .15 }, 7)
      .from($(".acct", kRep), { y: 24, opacity: 0, duration: .4 }, 7.4)
      .from($(".neq", kRep), { scale: 0, duration: .45, ease: "back.out(2.6)" }, 7.95)
      .to($(".acct .bar", kRep), { backgroundColor: LOSS, duration: .3 }, 8.05);
    // итог: все три вместе
    tl.to(li, { color: INK, duration: .5 }, 8.9)
      .to({}, { duration: .8 }, 9.1);
  })();

  /* ===== Вывод блока боли: слова загораются, потом из галочки расходится белый круг —
     это уже фон блока про ассистента ===== */
  (function () {
    var box = $(".callout"), span = $("span", box), svg = $("svg", box);
    var words = span.innerHTML.split(/[ \n\t]+/).filter(Boolean), second = false;
    span.setAttribute("aria-label", span.textContent);
    span.innerHTML = words.map(function (w) {
      if (w === "Ниже") second = true; // вторая половина вывода — «Ниже — четыре способа закрыть каждое место»
      return '<span class="lw' + (second ? " hl" : "") + '" aria-hidden="true">' + w + "</span>";
    }).join(" ");
    var lw = $$(".lw", span), ci = mk("ci", box);
    gsap.set(ci, { scale: 0 });
    function center() { // центр галочки внутри сцены
      var r = svg.getBoundingClientRect(), b = box.getBoundingClientRect();
      return { x: r.left - b.left + r.width / 2, y: r.top - b.top + r.height / 2, vx: r.left + r.width / 2 };
    }
    var tl = scene({ trigger: ".callout-track", start: "top 45%", end: "bottom bottom", scrub: .5, invalidateOnRefresh: true });
    tl.from(svg, { scale: 0, transformOrigin: "50% 50%", duration: .4, ease: "back.out(2.2)" }, 0)
      .to(lw, { color: function (i, el) { return el.classList.contains("hl") ? ACCENT : INK; }, duration: .3, stagger: .09, ease: "none" }, .2)
      .to({}, { duration: .6 }, 2.9)
      .set(ci, { x: function () { return center().x; }, y: function () { return center().y; } }, 0)
      .to(ci, { scale: function () { var c = center(); return coverScale(c.vx, c.y, 40, 40) * 1.45; }, duration: 1.5, ease: "power2.in" }, 3.5)
      .to(span, { opacity: 0, duration: .5 }, 4.1)
      .to(svg, { opacity: 0, scale: 1.6, duration: .5 }, 4.5)
      .to({}, { duration: .15 }, 5);
    snapZone(tl, 3.5, 3.1, 0, 0, "#ways");
  })();

  /* ===== Маленькие схемы в карточках =====
     Шаги схемы записаны в разметке: data-a="вид@время вид@время". Виды: pop, up, down, right, grow, rise,
     fade — появление; out, dim — уход; blue, ink, loss — смена цвета; p и q — переменные --p и --q от 0 до 1,
     по которым CSS двигает и перекрашивает деталь. */
  function minis(el, tl, t0) {
    if (!el) return;
    $$("[data-a]", el).concat(el.hasAttribute("data-a") ? [el] : []).forEach(function (n) {
      var d = +n.getAttribute("data-d") || .4;
      n.getAttribute("data-a").split(" ").forEach(function (tok) {
        var k = tok.split("@"), at = (t0 || 0) + (+k[1] || 0);
        switch (k[0]) {
          case "pop": tl.from(n, { scale: 0, opacity: 0, duration: d, ease: "back.out(1.5)" }, at); break;
          case "up": tl.from(n, { y: 18, opacity: 0, duration: d }, at); break;
          case "down": tl.from(n, { y: -14, opacity: 0, duration: d }, at); break;
          case "right": tl.from(n, { x: -24, opacity: 0, duration: d }, at); break;
          case "grow": tl.from(n, { scaleX: 0, duration: d, ease: "none" }, at); break;
          case "rise": tl.from(n, { scaleY: 0, duration: d }, at); break;
          case "fade": tl.from(n, { opacity: 0, duration: d }, at); break;
          case "out": tl.to(n, { opacity: 0, duration: .25 }, at); break;
          case "dim": tl.to(n, { opacity: .3, duration: .35 }, at); break;
          case "blue": tl.to(n, { backgroundColor: ACCENT, duration: .3 }, at); break;
          case "ink": tl.to(n, { backgroundColor: INK, duration: .3 }, at); break;
          case "loss": tl.to(n, { backgroundColor: LOSS, duration: .3 }, at); break;
          case "p": tl.fromTo(n, { "--p": 0 }, { "--p": 1, duration: d + .2, ease: "power2.inOut" }, at); break;
          case "q": tl.fromTo(n, { "--q": 0 }, { "--q": 1, duration: d + .2, ease: "power2.inOut" }, at); break;
        }
      });
    });
  }
  // схема играет, пока проходит по экрану
  function miniScene(el, trigger, start, end) {
    var tl = scene({ trigger: trigger || el, start: start || "top 82%", end: end || "top 34%", scrub: .6 });
    minis(el, tl, 0);
    return tl;
  }

  /* ===== «Что ассистент будет делать у вас»: три листа лежат стопкой и расходятся по местам,
     пока блок входит в кадр; в шапке каждого играет своя схема ===== */
  (function () {
    var cards = $$(".caps-g .cap-c");
    if (cards.length !== 3) return;
    var d = function (v) { return function () { return desktop.matches ? v : 0; }; };
    var tl = scene({ trigger: ".caps-g", start: "top 96%", end: "top 36%", scrub: .5, invalidateOnRefresh: true });
    tl.fromTo(cards[0], { xPercent: d(103), rotation: d(-7), y: d(46) }, { xPercent: 0, rotation: 0, y: 0, duration: 1, ease: "power2.out" }, 0)
      .fromTo(cards[1], { rotation: d(2), y: d(18) }, { rotation: 0, y: 0, duration: 1, ease: "power2.out" }, 0)
      .fromTo(cards[2], { xPercent: d(-103), rotation: d(8), y: d(70) }, { xPercent: 0, rotation: 0, y: 0, duration: 1, ease: "power2.out" }, 0);
    cards.forEach(function (c, i) { miniScene($(".mini", c), c, "top " + (64 - i * 5) + "%", "top " + (22 - i * 5) + "%"); });
  })();

  /* ===== Четыре способа: в шапке каждой карточки играет своя схема, пока карточка проходит по экрану ===== */
  $$(".ways-g .cap-c").forEach(function (c) {
    var tl = miniScene($(".mini", c), c, "top 82%", "top 30%");
    tl.fromTo(c, { y: 60, opacity: 0 }, { y: 0, opacity: 1, duration: .5, ease: "power2.out" }, 0);
  });

  /* ===== Кейс 1: цепочка «сотрудник → руководитель → CRM → сайт» загорается по шагам ===== */
  (function () {
    var flow = $(".kase #flow");
    if (!flow) return;
    var items = $$("#chain .it", flow);
    var tl = scene({ trigger: flow, start: "top 80%", end: "top 25%", scrub: .6 });
    items.forEach(function (it, i) {
      var at = i;
      tl.fromTo(it, { opacity: .4 }, { opacity: 1, duration: .3 }, at)
        .fromTo($(".c-fill", it), { opacity: 0 }, { opacity: 1, duration: .25 }, at + .5)
        .fromTo($(".c-tick", it), { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: .3 }, at + .55);
      minis($(".mini", it), tl, at);
      if (i < items.length - 1) tl.fromTo(it, { "--c": 0 }, { "--c": 1, duration: .25, ease: "none" }, at + .78);
    });
    tl.to({}, { duration: .2 }, items.length);
  })();

  /* ===== Гарантии: на сером рисуется щит, из него расходится белый — фон блока, потом заголовок =====
     Единица времени — четверть экрана прокрутки: сцена начинается, когда её верх на 55% экрана,
     на отметке 2,2 экран прилипает. */
  (function () {
    var track = $(".shield-track");
    if (!track) return;
    var stage = $(".shield-stage", track), box = $(".sh-box", stage), fill = $(".sh-fill", stage), ws = split($("h2", stage), "w");
    function at() { // место щита внутри экрана сцены: по вёрстке, без учёта движения
      var x = 0, y = 0, n = box;
      while (n && n !== stage) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; }
      return { x: x, y: y, w: box.offsetWidth };
    }
    var tl = scene({ trigger: track, start: "top 55%", end: "bottom bottom", scrub: .6, invalidateOnRefresh: true });
    tl.fromTo($(".sh-o", box), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.3, ease: "none" }, .2)
      .fromTo($(".sh-c", box), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: .5, ease: "none" }, 1.4)
      .set(fill, { x: function () { return at().x; }, y: function () { return at().y; } }, 0)
      .fromTo(fill, { scale: .96 }, { scale: function () { // щит закрывает экран, когда вписанный в него круг дошёл до дальнего угла
        var p = at(), s = stage.getBoundingClientRect(), cx = s.left + p.x + p.w / 2, cy = p.y + p.w / 2;
        return Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) / (p.w * .3) * 1.08;
      }, transformOrigin: "50% 50%", force3D: false, duration: 1.9, ease: "power2.in" }, 2.3)
      .fromTo(ws, { yPercent: 115 }, { yPercent: 0, duration: 1, ease: "power3.out", stagger: .05 }, 3.7)
      .to({}, { duration: .4 }, 5.4);
    snapZone(tl, 2.3, 2.2, 4.8, 4.9); // щит: либо раскрылся и заголовок поднялся, либо ещё не начинал
  })();
  $$(".g").forEach(function (g, i) { miniScene($(".mini", g), g, "top " + (84 - i * 5) + "%", "top " + (40 - i * 5) + "%"); });

  /* ===== Пример: два диалога. На широком экране чат стоит на месте, прокрутка ведёт разговор,
     из ответа вылетают карточки с главным; дальше — второй диалог ===== */
  (function () {
    var dlg = $("#dlg"), track = $(".dlg-track"), show = IV.dlgShow;
    if (!dlg || !track || !show) return;
    var dgs = $$(".dg", dlg), keys = $$(".keys", dlg), mm = gsap.matchMedia();
    mm.add("(min-width: 900px)", function () {
      var cur = 0, SWITCH = 4.5, MARK = [3.9, 7.9];
      dlg.classList.add("sc");
      show(0);
      var tl = scene({ trigger: track, start: "top top", end: "bottom bottom", scrub: .6 });
      function play(i, t) {
        var d = dgs[i], ans = $(".ans", d);
        tl.fromTo($(".bub.out", d), { opacity: 0, y: 16, scale: .96 }, { opacity: 1, y: 0, scale: 1, transformOrigin: "100% 100%", duration: .35 }, t);
        t += .5;
        $$(".wait", d).forEach(function (w) {
          tl.fromTo(w, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: .15 }, t).to(w, { opacity: 0, duration: .12 }, t + .5);
          t += .62;
        });
        tl.fromTo(ans, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: .3 }, t)
          .fromTo($$(".ln", ans), { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: .25, stagger: .2 }, t + .1)
          .fromTo($$(".kc", keys[i]), { opacity: 0, x: -160, scale: .8 }, { opacity: 1, x: 0, scale: 1, transformOrigin: "0% 50%", duration: .5, stagger: .3, ease: "power3.out" }, t + .7);
      }
      play(0, .2);
      tl.to([dgs[0], keys[0]], { opacity: 0, duration: .3 }, SWITCH - .35);
      play(1, SWITCH + .1);
      tl.to({}, { duration: .1 }, 8.9);
      tl.eventCallback("onUpdate", function () {
        var i = tl.time() < SWITCH ? 0 : 1;
        if (i !== cur) { cur = i; show(i); }
      });
      IV.dlgGo = function (i) { // вкладка ведёт к своему месту прокрутки
        var st = tl.scrollTrigger;
        scrollTo({ top: st.start + (st.end - st.start) * MARK[i] / tl.duration(), behavior: "smooth" });
      };
      return function () {
        TLS.splice(TLS.indexOf(tl), 1);
        dlg.classList.remove("sc");
        IV.dlgGo = null;
        show(0);
      };
    });
    mm.add("(max-width: 899px)", function () { // телефон: диалог идёт по времени с момента, когда чат вошёл в кадр
      show(-1);
      ScrollTrigger.create({ trigger: dlg, start: "top 65%", once: true, onEnter: function () { show(0); } });
      return function () { show(0); };
    });
  })();

  /* ===== Было → Стало: «Стало» выезжает из-под «Было», строки меняются парами ===== */
  (function () {
    var box = $(".ba");
    if (!box) return;
    var was = $(".was", box), now = $(".now", box);
    var tl = scene({ trigger: box, start: "top 80%", end: "top 20%", scrub: .6, invalidateOnRefresh: true });
    tl.fromTo(was, { opacity: 0, y: 50 }, { opacity: 1, y: 0, duration: .6 }, 0)
      .fromTo(now, { xPercent: function () { return desktop.matches ? -103 : 0; }, yPercent: function () { return desktop.matches ? 0 : -70; }, scale: .94, opacity: 0 },
        { xPercent: 0, yPercent: 0, scale: 1, opacity: 1, duration: 1.1, ease: "power2.inOut" }, .7)
      .fromTo($$("li", now), { opacity: 0, x: -20 }, { opacity: 1, x: 0, duration: .35, stagger: .4 }, 1.6)
      .fromTo($$("li", was), { opacity: 1 }, { opacity: .45, duration: .3, stagger: .4 }, 1.6)
      .to({}, { duration: .3 }, 3);
  })();

  /* ===== Цифры: число досчитывается прокруткой, под ним — столько точек, сколько оно значит;
     у процентов — две полосы «было» и «стало» ===== */
  $$(".nums").forEach(function (box) {
    var sm = box.classList.contains("sm"), CMP = [[70, 91], [100, 60], [100, 50]];
    var tl = scene({ trigger: box, start: "top 86%", end: "top 36%", scrub: .6 });
    function el(cls, parent) { var e = document.createElement("i"); if (cls) e.className = cls; e.setAttribute("aria-hidden", "true"); parent.appendChild(e); return e; }
    $$(".n", box).forEach(function (n, i) {
      var b = $("b", n), m = b.textContent.trim().match(/^(\D*)(\d+)(.*)$/), at = i * .45, o = { v: 0 };
      tl.fromTo(n, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .5 }, at);
      if (b.hasAttribute("data-count") && m) {
        b.style.minWidth = b.getBoundingClientRect().width + "px";
        tl.to(o, { v: +m[2], duration: 1, ease: "power1.out", onUpdate: function () { b.textContent = m[1] + Math.round(o.v) + m[3]; } }, at + .1);
      }
      if (sm && CMP[i]) {
        var c = el("cmp", n), w = el("b0", c), nw = el("b1", c);
        w.style.width = CMP[i][0] + "%"; nw.style.width = CMP[i][1] + "%";
        tl.from(w, { scaleX: 0, duration: .35 }, at + .15).from(nw, { scaleX: 0, duration: .55 }, at + .45);
      } else {
        var count = sm ? 7 : (m ? +m[2] : 0), u = el("units", n);
        u.style.setProperty("--cols", count <= 10 ? count : 9);
        for (var k = 0; k < count; k++) el("", u);
        tl.from(u.children, { scale: 0, duration: .2, stagger: .8 / count, ease: "back.out(2)" }, at + .15);
      }
    });
    tl.to({}, { duration: .2 }, 2.6);
  });

  /* ===== Почему этому AI можно доверить деньги: одна схема, которая достраивается.
     Сначала — как было у клиента (нейросеть сама нажимала кнопки и стёрла расписание), потом —
     как устроено здесь, и по шагу на каждое из пяти правил. Подписи слева загораются вместе со схемой ===== */
  (function () {
    var track = $(".trust-track");
    if (!track) return;
    var stage = $(".trust", track), caps = $$(".ci", stage), v = $(".tviz", stage);
    var q = function (sel) { return $(sel, v); };
    var data = q(".t-data"), nn = q(".t-nn"), prog = q(".t-prog"), you = q(".t-you"), bin = q(".t-bin"), staff = q(".t-staff");
    var rows = $$(".bar", data), stop = q(".t-stop"), sum = q(".t-sum"), draft = q(".t-draft"), btn = q(".t-btn"), ret = q(".t-ret");
    var T = [0, 3, 6, 8.2, 10.4, 12.6, 14.8, 17], cur = -1;
    function step() {
      var t = tl.time(), s = 0;
      for (var i = 0; i < T.length; i++) if (t >= T[i] - .05) s = i;
      if (s === cur) return;
      cur = s;
      caps.forEach(function (c, i) { c.classList.toggle("on", i === s); c.classList.toggle("past", i < s); });
      stage.classList.toggle("ph-b", s >= 2);
    }
    var tl = scene({ trigger: track, start: "top 35%", end: "bottom bottom", scrub: .6 });
    tl.eventCallback("onUpdate", step);
    function draw(sel, at, d) { tl.fromTo(q(sel), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: d || .6, ease: "none" }, at); }
    function pop(el, at) { tl.fromTo(el, { opacity: 0, scale: .7 }, { opacity: 1, scale: 1, duration: .45, ease: "back.out(1.8)" }, at); }
    gsap.set(rows, { transformOrigin: "0% 50%" });
    // было: нейросеть сама лезет в данные и стирает их
    tl.fromTo([data, nn], { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: .5, stagger: .15 }, 0);
    draw(".l-bad", .8, .7);
    tl.fromTo(rows, { scaleX: 1 }, { scaleX: 0, duration: .3, stagger: .2, ease: "power1.in" }, 1.5)
      .fromTo(data, { borderColor: LINE }, { borderColor: LOSS, duration: .3 }, 1.5);
    // здесь: между данными и нейросетью стоит программа
    tl.to(q(".l-bad"), { opacity: 0, duration: .3 }, 3)
      .to(data, { borderColor: LINE, duration: .3 }, 3.1)
      .to(rows, { scaleX: 1, duration: .3, stagger: .1 }, 3.2);
    pop(prog, 3.6); draw(".l-in", 4.1); draw(".l-read", 4.6);
    tl.fromTo(q(".t-sub"), { opacity: 0 }, { opacity: 1, duration: .3 }, 5);
    // 1: число считает программа, нейросеть получает его готовым
    tl.fromTo(prog, { boxShadow: "0 0 0 0em rgba(10,108,255,0)" }, { boxShadow: "0 0 0 .35em rgba(10,108,255,.35)", duration: .3 }, 6)
      .fromTo(sum, { left: "21em", top: "13.5em", opacity: 0, scale: .5 }, { opacity: 1, scale: 1, duration: .25 }, 6.2)
      .to(sum, { left: "26em", duration: .5, ease: "power1.inOut" }, 6.45)
      .to(sum, { top: "10em", duration: .45, ease: "power1.inOut" }, 6.95)
      .to(sum, { opacity: 0, scale: .5, duration: .2 }, 7.4)
      .fromTo(nn, { borderColor: LINE }, { borderColor: ACCENT, duration: .3 }, 7.4);
    // 2: к деньгам нейросеть не ходит; готовое уходит вам
    draw(".l-no", 8.2, .5); pop(stop, 8.6); pop(you, 8.9); draw(".l-ans", 9.3, .4);
    tl.fromTo(draft, { left: "14.2em", top: "16.6em", opacity: 0 }, { opacity: 1, duration: .2 }, 9.35)
      .to(draft, { top: "19.2em", duration: .45, ease: "power1.inOut" }, 9.5)
      .to(draft, { opacity: 0, duration: .2 }, 9.95);
    // 3: меняет записанное только ваша кнопка
    pop(btn, 10.4);
    tl.to(btn, { scale: .9, duration: .15 }, 10.95).to(btn, { scale: 1, duration: .2 }, 11.1);
    draw(".l-do", 11.15, .4);
    tl.fromTo(rows[1], { backgroundColor: INK }, { backgroundColor: ACCENT, duration: .3 }, 11.6);
    // 4: удалённое лежит в корзине и возвращается
    pop(bin, 12.6); draw(".l-bin", 13, .6);
    tl.fromTo(rows[2], { opacity: 1 }, { opacity: .22, duration: .3 }, 13.2)
      .fromTo(ret, { opacity: 0, x: -10 }, { opacity: 1, x: 0, duration: .35 }, 13.7)
      .to(rows[2], { opacity: 1, duration: .3 }, 14.1);
    // 5: у сотрудника свой срез
    pop(staff, 14.8); draw(".l-staff", 15.2, .6);
    tl.fromTo($$(".t-bars .bar", staff), { scaleX: 0 }, { scaleX: 1, transformOrigin: "0% 50%", duration: .3, stagger: .15 }, 15.7)
      .to({}, { duration: .5 }, 16.4);
    // 6: клиенту нейросеть отвечает только по материалам; чего не нашла — передаёт человеку
    tl.fromTo(nn, { boxShadow: "0 0 0 0em rgba(10,108,255,0)" }, { boxShadow: "0 0 0 .35em rgba(10,108,255,.35)", duration: .3 }, 17)
      .to(nn, { boxShadow: "0 0 0 0em rgba(10,108,255,0)", duration: .3 }, 17.7)
      .fromTo(you, { boxShadow: "0 0 0 0em rgba(10,108,255,0)" }, { boxShadow: "0 0 0 .35em rgba(10,108,255,.35)", duration: .3 }, 17.8)
      .to({}, { duration: 1 }, 18.4);
    step();
  })();

  /* ===== «Что получил владелец», этапы бота: колонки едут с разной скоростью ===== */
  $$(".accs").forEach(function (box) {
    var cards = $$(".acc", box), stages = box.classList.contains("stages");
    var tl = scene({ trigger: box, start: "top 94%", end: "top 26%", scrub: .5, invalidateOnRefresh: true });
    cards.forEach(function (c, i) {
      tl.fromTo(c, { y: function () { return desktop.matches ? 50 + i * 80 : 0; } }, { y: 0, duration: 1, ease: "power1.out" }, 0);
      if (stages) tl.fromTo(c, { "--sp": 0 }, { "--sp": 1, duration: .45, ease: "none" }, .25 + i * .4);
    });
  });

  /* ===== Восемь проверок по расписанию: стрелка обходит круг, проверки загораются по очереди ===== */
  (function () {
    var box = $(".agents");
    if (!box) return;
    var chips = $$(".ags li", box), ticks = $$(".clk-t", box);
    var tl = scene({ trigger: $(".ags-row", box), start: "top 88%", end: "top 24%", scrub: .6 });
    tl.fromTo(box, { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: .5 }, 0)
      .fromTo($(".clk-h", box), { rotation: 0 }, { rotation: 360, svgOrigin: "60 60", duration: 4, ease: "none" }, .4);
    chips.forEach(function (c, i) {
      var at = .4 + i * .5;
      tl.fromTo(ticks[i], { fill: "#D2D2D7" }, { fill: ACCENT, duration: .15 }, at)
        .fromTo(c, { backgroundColor: ALT, color: MUTE }, { backgroundColor: ACCENT_BG, color: ACCENT_D, duration: .25 }, at + .05);
    });
    tl.to({}, { duration: .3 }, 4.4);
  })();

  /* ===== Конец примера: начало блока про бота въезжает сбоку, в панели играет цепочка =====
     Единица времени сцены — четверть экрана прокрутки: сцена начинается, когда её верх на 75% экрана,
     на отметке 3 она прилипает. */
  (function () {
    var box = $(".afterCase");
    if (!box) return;
    var side = $(".side", box), ws = split($("h2", side), "w"), items = $$("#chain .it", side);
    var tl = scene({ trigger: ".end-track", start: "top 75%", end: "bottom bottom", scrub: .5 });
    tl.fromTo([$(".q", box), $(".btn", box)], { opacity: 0, y: 40 }, { opacity: 1, y: 0, duration: 1.4, stagger: .3 }, 0)
      .to([$(".q", box), $(".btn", box)], { x: -120, opacity: 0, duration: 2, ease: "power2.in" }, 3.6)
      .fromTo(side, { x: 0, xPercent: 101 }, { x: 0, xPercent: 0, duration: 2.8, ease: "power2.inOut" }, 3.6)
      .fromTo(ws, { yPercent: 115 }, { yPercent: 0, duration: 1, ease: "power3.out", stagger: .05 }, 5.6)
      .fromTo($(".sub", side), { opacity: 0, y: 24 }, { opacity: 1, y: 0, duration: .6 }, 6.4)
      .fromTo($("#flow", side), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: .6 }, 6.7);
    items.forEach(function (it, i) {
      var at = 7.4 + i;
      tl.fromTo(it, { opacity: .4 }, { opacity: 1, duration: .3 }, at)
        .fromTo($(".c-fill", it), { opacity: 0 }, { opacity: 1, duration: .25 }, at + .5)
        .fromTo($(".c-tick", it), { strokeDashoffset: 100 }, { strokeDashoffset: 0, duration: .3 }, at + .55);
      minis($(".mini", it), tl, at);
      if (i < items.length - 1) tl.fromTo(it, { "--c": 0 }, { "--c": 1, duration: .25, ease: "none" }, at + .78);
    });
    tl.to({}, { duration: .1 }, 12.1);
    snapZone(tl, 3.6, 3.3, 7.3, 7.35); // панель с началом блока про бота: либо въехала, либо нет
  })();

  /* ===== Экраны бота сдаются из-за правого края ===== */
  (function () {
    var wrap = $(".shots-wrap");
    if (!wrap) return;
    var tl = scene({ trigger: wrap, start: "top 94%", end: "top 40%", scrub: .6 });
    $$(".shot", wrap).slice(0, 7).forEach(function (sh, i) {
      tl.fromTo(sh, { x: 180 + i * 90, opacity: 0, rotation: 5 }, { x: 0, opacity: 1, rotation: 0, duration: 1, ease: "power2.out" }, i * .08);
    });
  })();

  /* ===== Услуги и «Кто это делает»: схема играет, пока карточка проходит по экрану ===== */
  $$(".sv .mini").forEach(function (m) { miniScene(m, m.closest(".sv"), "top 84%", "top 38%"); });
  if ($(".pathviz")) miniScene($(".pathviz"), null, "top 80%", "top 26%");

  /* ===== Форма: синий купол поднимается снизу и раскрывается во всю ширину ===== */
  (function () {
    var form = $(".form");
    if (!form) return;
    gsap.fromTo(form, { "--rx": 58 }, { "--rx": 500, ease: "power3.in",
      scrollTrigger: { trigger: form, start: "top bottom", end: "top 12%", scrub: true } });
    // купол: остановился, когда форма уже поднялась больше чем на половину экрана, — доезжает до формы; вверх — уходит целиком
    ZONES.push({
      from: function () { return topOf("#form") - innerHeight * .55; },
      up: function () { return topOf("#form") - innerHeight; },
      // форма с подвалом бывает ниже экрана: тогда до её верха страница не докручивается, и конец зоны — низ страницы
      to: function () { return Math.min(topOf("#form"), maxScroll()); },
      down: function () { return Math.min(topOf("#form"), maxScroll()); },
      upSlack: .3 // вверх уводим, только если человек отлистал от формы больше чем на треть экрана
    });
  })();

  /* ===== Блок 3: ассистент в разобранном виде → слои складываются в чат ===== */
  (function () {
    var track = $(".ask-track"), head = $(".ask-head"), stage = $(".ask-stage");
    var stack = $("#stack"), spin = $(".stack-spin", stack), layers = $$(".layer", stack), pins = layers.map(function (l) { return $(".pin", l); });
    var notes = $$(".notes li"), bead = $(".bead", stack), cap = $(".cap", stage);
    var RX = 62, RZ = -34, SIN = Math.sin(RX * Math.PI / 180);
    function g() { // размеры сцены под ширину экрана
      // масштаб GSAP не трогает ось Z: шаг между слоями на экране равен gap × sin(RX) при любом масштабе
      var d = desktop.matches, H = innerHeight - 56, s = d ? Math.min(.7, H / 1180) : Math.min(.42, H / 1800), gap = d ? Math.min(165, H / 5.1) : Math.min(132, H / 5.9);
      return { s: s, gap: gap, x: d ? -stage.clientWidth * .13 : -(stage.clientWidth / 2 - 140), lift: gap * SIN * 1.5 };
    }
    gsap.set(spin, { rotationZ: RZ });
    gsap.set(stack, { rotationX: RX, scale: function () { return g().s; }, x: function () { return g().x; } });
    layers.forEach(function (l, i) { gsap.set(l, { z: i * 10 }); });
    gsap.set(cap, { opacity: 0 });
    gsap.set(bead, { left: "80%", top: "84%" });

    function pinNotes() {
      var sr = stage.getBoundingClientRect();
      notes.forEach(function (n, i) {
        var r = pins[i].getBoundingClientRect();
        // подпись не выходит за правый край сцены (узкий телефон)
        var nx = Math.min(r.left - sr.left + (desktop.matches ? 20 : 10), sr.width - n.offsetWidth - 8);
        n.style.transform = "translate(" + Math.round(nx) + "px," + Math.round(r.top - sr.top - n.offsetHeight / 2) + "px)";
      });
    }
    var asked = false;
    var tl = scene({
      trigger: track, scrub: .7, invalidateOnRefresh: true,
      start: function () { return "top+=" + (desktop.matches ? 0 : head.offsetHeight) + " " + (desktop.matches ? "top" : "40%"); },
      end: "bottom bottom", onUpdate: pinNotes, onRefresh: pinNotes
    });
    gsap.ticker.add(pinNotes);

    // слои разъезжаются
    layers.forEach(function (l, i) { tl.to(l, { z: function () { return i * g().gap; }, duration: 1.3, ease: "power2.inOut" }, 0); });
    tl.to(stack, { y: function () { return g().lift; }, duration: 1.3, ease: "power2.inOut" }, 0);
    function note(i, at) { tl.fromTo(notes[i], { opacity: 0 }, { opacity: 1, duration: .35 }, at); }
    function hop(from, at) { // данные поднимаются со слоя на слой
      tl.fromTo(bead, { z: function () { return from * g().gap + 20; }, opacity: 0, scale: .4 }, { opacity: 1, scale: 1, duration: .15 }, at)
        .to(bead, { z: function () { return (from + 1) * g().gap + 20; }, duration: .5, ease: "power1.inOut" }, at + .1)
        .to(bead, { opacity: 0, scale: .4, duration: .12 }, at + .58);
    }
    // 1 — источники
    note(0, 1.1);
    tl.from($$(".tile", layers[0]), { opacity: .25, scale: .94, duration: .35, stagger: .12 }, 1.1)
      .from($$(".tile .bar", layers[0]), { scaleX: 0, duration: .3, stagger: .12 }, 1.2);
    hop(0, 1.75);
    // 2 — сверка
    note(1, 2.3);
    tl.from($$(".mr u", layers[1]), { scaleX: 0, duration: .3, stagger: .1 }, 2.35)
      .from($(".mr em", layers[1]), { scale: 0, duration: .35, ease: "back.out(2.5)" }, 2.75);
    hop(1, 3.1);
    // 3 — проверки
    note(2, 3.65);
    tl.from($$(".cks path", layers[2]), { strokeDashoffset: 1, duration: .22, stagger: .08, ease: "none" }, 3.7);
    hop(2, 4.5);
    // 4 — ответ
    note(3, 5.05);
    tl.to({}, { duration: .5 }, 5.2);
    // слои складываются, верхний поворачивается к читателю и становится чатом
    tl.to(notes, { opacity: 0, duration: .3 }, 5.8)
      .to(layers.slice(0, 3), { z: 0, autoAlpha: 0, duration: 1.2, ease: "power2.inOut", stagger: .04 }, 5.9)
      .to(layers[3], { z: 0, duration: 1.2, ease: "power2.inOut" }, 5.9)
      .to(stack, { rotationX: 0, scale: 1, x: 0, y: 0, duration: 1.4, ease: "power2.inOut" }, 6)
      .to(spin, { rotationZ: 0, duration: 1.4, ease: "power2.inOut" }, 6)
      .to(cap, { opacity: 1, duration: .4 }, 7.2)
      .call(function () { if (!asked) { asked = true; if (IV.chatAsk) IV.chatAsk(0); } }, null, 7.3)
      .to({}, { duration: 2.2 }, 7.4);
    // переход: серая плашка того же размера, что чат, растёт из-под него на весь экран — это фон следующего блока
    var sc3 = $(".scene3d", stage), plate = mk("pl", stage, true);
    function box() { return { x: sc3.offsetLeft + stack.offsetLeft, y: sc3.offsetTop + stack.offsetTop, w: stack.offsetWidth, h: stack.offsetHeight }; }
    // растёт размером, а не масштабом: все четыре края доходят до краёв экрана одновременно, как окно, которое раскрывают
    tl.fromTo(plate, { opacity: 0 }, { opacity: 1, duration: .1 }, 9.5)
      .fromTo(plate, { x: function () { return box().x; }, y: function () { return box().y; }, width: function () { return box().w; }, height: function () { return box().h; }, borderRadius: 30 },
        { x: function () { return -stage.getBoundingClientRect().left - 2; }, y: 0, width: function () { return innerWidth + 4; }, height: function () { return stage.offsetHeight + 2; }, borderRadius: 0, duration: 1.5, ease: "power2.inOut" }, 9.6)
      .to([head, cap], { opacity: 0, duration: .5 }, 9.6)
      .to(layers[3], { scale: .9, autoAlpha: 0, duration: .6, ease: "power2.in" }, 10.5)
      .to({}, { duration: .3 }, 11.2);
    snapZone(tl, 9.5, 9.3, 0, 0, ".caps-blk");
  })();

  /* ===== Докрутка переходов =====
     Человек начал листать в следующий блок и остановился посреди перехода — страница доезжает сама
     в ту сторону, куда он листал. Любое его движение (колесо, палец, клавиша) докрутку отменяет. */
  (function () {
    var lastY = scrollY, dir = 0, timer = 0, touching = false, auto = null, proxy = { y: 0 };
    function cancel() { if (auto) { auto.kill(); auto = null; } }
    function go(to) {
      var from = scrollY, dist = Math.abs(to - from);
      if (dist < 4) return;
      proxy.y = from;
      auto = gsap.to(proxy, { y: to, duration: Math.min(1.5, Math.max(.6, dist / 1200)), ease: "power2.inOut", overwrite: true,
        onUpdate: function () { scrollTo(0, proxy.y); }, onComplete: function () { auto = null; } });
    }
    function settle() {
      if (auto || touching || !dir || IV.root.classList.contains("modal-open")) return;
      var y = scrollY;
      for (var i = 0; i < ZONES.length; i++) {
        var z = ZONES[i];
        var to = Math.min(z.to(), maxScroll());
        if (y > z.from() + 6 && y < to - 6 - (dir < 0 ? (z.upSlack || 0) * innerHeight : 0)) { go(dir > 0 ? Math.min(z.down(), maxScroll()) : z.up()); return; }
      }
    }
    function wait() { clearTimeout(timer); timer = setTimeout(settle, 170); }
    if (/[?&]zones\b/.test(location.search)) window.__zones = ZONES; // для проверки докрутки
    addEventListener("scroll", function () {
      var y = scrollY;
      if (!auto && y !== lastY) dir = y > lastY ? 1 : -1;
      lastY = y;
      if (!auto) wait();
    }, { passive: true });
    addEventListener("touchstart", function () { touching = true; cancel(); }, { passive: true });
    ["touchend", "touchcancel"].forEach(function (e) { addEventListener(e, function () { touching = false; wait(); }, { passive: true }); });
    ["wheel", "pointerdown", "keydown"].forEach(function (e) { addEventListener(e, cancel, { passive: true }); });
  })();

  /* шрифты догрузились — размеры блоков изменились */
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { ScrollTrigger.refresh(); });
  addEventListener("load", function () { ScrollTrigger.refresh(); });
})();
