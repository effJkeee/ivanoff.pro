/* ivanoff.pro — поведение страницы. Без библиотек. */
(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js"); // включает появление при прокрутке; без скрипта всё видно сразу

  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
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

  /* ===== Кнопки «Разобрать мою задачу» открывают окно с формой =====
     Форма внизу страницы остаётся как была: в ней поле стоит прямо на странице.
     Если браузер не умеет <dialog>, кнопки по-старому ведут к форме внизу. */
  var form = $("#form"), modal = $("#modal");
  function closeModal() {
    if (!modal.open || modal.classList.contains("closing")) return;
    if (reduce) { modal.close(); return; }
    modal.classList.add("closing");
    setTimeout(function () { modal.classList.toggle("closing", false); modal.close(); }, 200);
  }
  function openModal() {
    if (!modal || !modal.showModal) {
      form.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      setTimeout(function () { $("#tg").focus({ preventScroll: true }); }, reduce ? 0 : 450);
      return;
    }
    if (modal.open) return;
    modal.classList.toggle("closing", false);
    modal.showModal();
    root.classList.add("modal-open");
    var input = $('input[name="telegram"]', modal);
    if (input && !$("form", modal).hidden) input.focus();
  }
  $$('a[href="#form"]').forEach(function (a) {
    a.addEventListener("click", function (e) { e.preventDefault(); openModal(); });
  });
  if (modal && modal.showModal) {
    $(".modal-x", modal).addEventListener("click", closeModal);
    modal.addEventListener("cancel", function (e) { e.preventDefault(); closeModal(); }); // Esc — с плавным закрытием
    modal.addEventListener("close", function () { root.classList.toggle("modal-open", false); });
    modal.addEventListener("click", function (e) { // клик мимо окна, по затемнению
      var r = modal.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal();
    });
  }

  /* ===== Прокрутка: шапка-таблетка на десктопе и липкая кнопка на телефоне =====
     Липкая кнопка видна, только когда в кадре нет другой кнопки и формы. */
  var sticky = $(".sticky"), heroBtn = $(".hero .btn"), navbar = $(".navbar");
  var inlineBtns = $$(".btn").filter(function (b) { return !sticky.contains(b) && !b.closest(".nav"); });
  var ticking = false;
  function onScroll() {
    ticking = false;
    var vh = innerHeight;
    var pastHero = heroBtn.getBoundingClientRect().bottom < 0;
    var formInView = form.getBoundingClientRect().top < vh;
    var btnInView = inlineBtns.some(function (b) {
      var r = b.getBoundingClientRect();
      return r.top < vh && r.bottom > 0;
    });
    sticky.classList.toggle("on", pastHero && !formInView && !btnInView);
    navbar.classList.toggle("float", scrollY > 48);
  }
  addEventListener("scroll", function () {
    if (!ticking) { ticking = true; requestAnimationFrame(onScroll); }
  }, { passive: true });
  onScroll();

  /* ===== «Что могу забрать»: на десктопе описания открыты, на телефоне свёрнуты ===== */
  function syncServices() {
    $$("details.sv").forEach(function (d) {
      d.open = desktop.matches;
      d.classList.toggle("is-open", d.open);
    });
  }
  syncServices();
  desktop.addEventListener("change", syncServices);

  /* ===== Маленькие картинки (блоки 4 и 7) и сцена «два пути» (блок 8) играют, пока они в кадре;
     на десктопе картинка в карточке запускается заново при наведении ===== */
  (function () {
    var cards = $$(".sv, .g").filter(function (c) { return $(".mini", c); }).concat($$(".route-scene"));
    if (reduce || !cards.length || !("IntersectionObserver" in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { e.target.classList.toggle("play", e.isIntersecting); });
    }, { threshold: 0.4 });
    cards.forEach(function (c) {
      io.observe(c);
      c.addEventListener("pointerenter", function (e) {
        if (e.pointerType !== "mouse" || !c.classList.contains("play")) return;
        c.classList.toggle("play", false);
        void c.offsetWidth;
        c.classList.add("play");
      });
    });
  })();

  /* ===== Экраны бота в кейсе: кнопки листают ленту на ширину видимой части ===== */
  (function () {
    var strip = $("#shots");
    if (!strip) return;
    var prev = $(".shots-nav.prev"), next = $(".shots-nav.next"), queued = false;
    function sync() {
      queued = false;
      prev.disabled = strip.scrollLeft < 8;
      next.disabled = strip.scrollLeft + strip.clientWidth > strip.scrollWidth - 8;
    }
    function go(dir) { strip.scrollBy({ left: dir * strip.clientWidth * 0.8, behavior: reduce ? "auto" : "smooth" }); }
    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    strip.addEventListener("scroll", function () { if (!queued) { queued = true; requestAnimationFrame(sync); } }, { passive: true });
    addEventListener("resize", sync);
    sync();
  })();

  /* ===== Экраны бота в кейсе: клик открывает скриншот крупно ===== */
  (function () {
    var zoom = $("#zoom");
    if (!zoom || !zoom.showModal) return;
    var big = $("img", zoom), frame = null;
    $$(".shot-b").forEach(function (b) {
      b.addEventListener("click", function () {
        var img = $("img", b), tg = $(".tgf", b);
        if (frame) { frame.parentNode.removeChild(frame); frame = null; }
        big.hidden = !!tg;
        if (tg) { // скриншот в дорисованном окне Telegram показываем вместе с окном
          frame = tg.cloneNode(true);
          zoom.appendChild(frame);
        } else {
          big.src = img.currentSrc || img.src;
          big.alt = img.alt;
        }
        zoom.showModal();
        root.classList.add("modal-open");
      });
    });
    $(".modal-x", zoom).addEventListener("click", function () { zoom.close(); });
    zoom.addEventListener("close", function () { root.classList.toggle("modal-open", false); });
    zoom.addEventListener("click", function (e) { // клик мимо картинки, по затемнению
      var r = zoom.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) zoom.close();
    });
  })();

  /* ===== Заявка: форма в окне и форма внизу страницы =====
     Одно поле — Telegram. Заявки уходят через Web3Forms (web3forms.com) письмом на почту Евгения,
     без своего сервера. До 19.11.2026 стоял FormSubmit: он перестал отвечать.
     ACCESS_KEY — ключ доступа Web3Forms. Он не секретный: привязан к почте получателя и по задумке
     сервиса лежит в коде сайта. Пока ключа нет, форма честно показывает ошибку и ничего не шлёт.
     Форм две, логика одна: каждая лежит в своей карточке .fcard. Когда заявка ушла из любой,
     «Готово» показывают обе — чтобы человек не отправил её второй раз. */
  (function () {
    var ENDPOINT = "https://api.web3forms.com/submit";
    var ACCESS_KEY = "304399d8-0fd8-4c78-8c69-a9cc0f7f875f"; // ключ из письма Web3Forms, получен Евгением 19.11.2026
    var cards = $$(".fcard").filter(function (c) { return $("form", c); });

    function isValidTelegram(value) {
      var v = value.trim();
      // @username / username (5–32 символа), ссылка t.me/username или номер телефона
      return /^@?[a-zA-Z0-9_]{5,32}$/.test(v) ||
             /^(https?:\/\/)?t\.me\/[a-zA-Z0-9_]{5,32}\/?$/.test(v) ||
             /^\+?[\d\s()-]{7,20}$/.test(v);
    }
    function allDone(from) {
      cards.forEach(function (card) {
        $("form", card).hidden = true;
        $(".okstate", card).hidden = false;
        if (card === from) card.classList.add("sent"); // самолётик и прорисовка галочки — там, где нажали
      });
    }
    /* Заявка действительно ушла: сообщаем счётчикам. Вызывается только после ответа сервиса «успех»,
       не для ботов и не при ошибке. Каждый вызов в try: если счётчик заблокирован, форма не ломается.
       Метрика — цель с идентификатором lead (её нужно завести в кабинете), Meta Pixel — стандартное событие Lead. */
    function trackLead(place) {
      try { if (window.ym) ym(56199040, "reachGoal", "lead", { place: place }); } catch (e) {}
      try { if (window.fbq) fbq("track", "Lead", { content_name: place }); } catch (e) {}
      // Google: событие кладётся в dataLayer. Дальше его подхватывает контейнер Tag Manager —
      // триггер «Специальное событие» с именем generate_lead и тег GA4, если они в контейнере настроены
      try { (window.dataLayer = window.dataLayer || []).push({ event: "generate_lead", lead_place: place }); } catch (e) {}
    }

    cards.forEach(function (card) {
      var lead = $("form", card), err = $(".ferr", card), box = $(".fbox", card);
      var input = $('input[name="telegram"]', card), honey = $('input[name="_honey"]', card);
      var btn = $('button[type="submit"]', card), label = $(".btn-t", btn), text = label.textContent;

      function fail(message) {
        err.textContent = message;
        box.classList.toggle("bad", false);
        void box.offsetWidth; // чтобы поле вздрогнуло и при повторной ошибке
        box.classList.add("bad");
      }
      function busy(on) {
        btn.disabled = on;
        btn.classList.toggle("busy", on);
        label.textContent = on ? "Отправляю…" : text;
      }

      input.addEventListener("input", function () {
        err.textContent = "";
        box.classList.toggle("bad", false);
      });

      lead.addEventListener("submit", function (e) {
        e.preventDefault();
        if (btn.disabled) return;
        var value = input.value.trim();
        if (!isValidTelegram(value)) { fail("Укажите ник в Telegram или номер"); input.focus(); return; }
        if (honey.value) { allDone(card); return; } // бот заполнил скрытое поле — делаем вид, что всё ок
        if (!ACCESS_KEY) { fail("Не получилось отправить. Попробуйте ещё раз через минуту."); return; }

        busy(true);
        // сервис может не ответить вовсе: через 20 секунд обрываем запрос и показываем ошибку, а не держим кнопку
        var ctl = window.AbortController ? new AbortController() : null;
        var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
        fetch(ENDPOINT, {
          signal: ctl ? ctl.signal : undefined,
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({
            "access_key": ACCESS_KEY,
            "subject": "Новая заявка с сайта ivanoff.pro",
            "from_name": "ivanoff.pro",
            "Telegram": value
          })
        })
          .then(function (res) { return res.json(); })
          .then(function (data) {
            clearTimeout(timer);
            if (data.success === true || data.success === "true") {
              allDone(card);
              trackLead(card.classList.contains("modal-in") ? "окно" : "форма внизу");
            }
            else throw new Error(data.message || "send failed");
          })
          .catch(function () {
            clearTimeout(timer);
            busy(false);
            fail("Не получилось отправить. Попробуйте ещё раз через минуту.");
          });
      });
    });
  })();

  /* ===== Блок 5: шаги загораются по прокрутке, документ «План» заполняется вместе с ними =====
     «Черта» стоит на 60% высоты экрана: шаг, чей номер поднялся выше неё, считается пройденным.
     Синий отрезок линии между шагами растёт на долю пути черты от номера до номера. */
  (function () {
    var list = $("#steps"), scene = $("#plan");
    if (!list) return;
    var items = $$(".st", list), nums = items.map(function (it) { return $(".num", it); });
    var queued = false;
    function update() {
      queued = false;
      var box = list.getBoundingClientRect(), vh = innerHeight;
      if (box.bottom < -vh || box.top > vh * 2) return; // блок далеко — не считаем
      var line = vh * 0.6, reached = 0;
      var centers = nums.map(function (n) { var r = n.getBoundingClientRect(); return r.top + r.height / 2; });
      items.forEach(function (it, i) {
        var on = centers[i] <= line;
        if (on) reached = i + 1;
        it.classList.toggle("on", on);
        if (i < items.length - 1) {
          var sp = (line - centers[i]) / (centers[i + 1] - centers[i]);
          it.style.setProperty("--sp", Math.max(0, Math.min(1, sp)).toFixed(3));
        }
      });
      if (scene) for (var k = 1; k <= items.length; k++) scene.classList.toggle("r" + k, reached >= k);
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  })();

  /* ===== Блок 6: ползунок «часов в неделю на рутину» → часы и рабочие дни за год =====
     Арифметика простая: часы × 52 недели, дни = часы за год / 8. Денег не считаем.
     Когда карточка впервые попадает в кадр, ползунок сам проезжает от 1 до значения по умолчанию —
     так видно, что его можно двигать. Если человек тронул его раньше, показ не запускается. */
  (function () {
    var inp = $("#hrs");
    if (!inp) return;
    var hOut = $("#hrsOut"), hUnit = $("#hrsUnit"), yOut = $("#yrOut"), yUnit = $("#yrUnit"), dOut = $("#dayOut");
    var min = +inp.min, max = +inp.max, start = +inp.value;
    var shown = start * 52, tween = 0, touched = false;

    function plural(n, forms) { // 1 час, 2 часа, 5 часов
      var a = n % 10, b = n % 100;
      if (a === 1 && b !== 11) return forms[0];
      if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return forms[1];
      return forms[2];
    }
    function render(v, instant) {
      var year = v * 52, days = Math.round(year / 8);
      inp.style.setProperty("--f", "calc(14px + (100% - 28px) * " + ((v - min) / (max - min)).toFixed(4) + ")");
      hOut.textContent = v;
      hUnit.textContent = plural(v, ["час", "часа", "часов"]) + " в неделю";
      yUnit.textContent = plural(year, ["час", "часа", "часов"]) + " в год";
      dOut.textContent = "это " + days + " " + plural(days, ["рабочий день", "рабочих дня", "рабочих дней"]);
      cancelAnimationFrame(tween);
      if (instant || reduce) { shown = year; yOut.textContent = year; return; }
      var from = shown, t0 = performance.now();
      (function frame(now) {
        var p = Math.min(1, (now - t0) / 320);
        shown = Math.round(from + (year - from) * (1 - Math.pow(1 - p, 3)));
        yOut.textContent = shown;
        if (p < 1) tween = requestAnimationFrame(frame);
      })(t0);
    }
    inp.addEventListener("input", function () { touched = true; render(+inp.value); });
    inp.addEventListener("pointerdown", function () { touched = true; });
    render(start, true);

    if (reduce || !("IntersectionObserver" in window)) return;
    inp.value = min; render(min, true); // до показа стоит на единице, чтобы не прыгать на глазах
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      if (touched) return;
      var t0 = performance.now(), last = 0;
      setTimeout(function () {
        t0 = performance.now();
        (function frame(now) {
          if (touched) return;
          var p = Math.min(1, (now - t0) / 1200);
          var v = Math.round(min + (start - min) * (1 - Math.pow(1 - p, 3)));
          if (v !== last) { last = v; inp.value = v; render(v, true); }
          if (p < 1) requestAnimationFrame(frame);
        })(t0);
      }, 500);
    }, { threshold: 0.6 });
    io.observe(inp);
  })();

  /* ===== Заголовки с data-split режутся на слова, чтобы выезжать как на первом экране ===== */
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
      (function frame(now) {
        var p = Math.min(1, (now - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 4);
        el.textContent = m[1] + Math.round(to * eased) + m[3];
        if (p < 1) requestAnimationFrame(frame);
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

  /* ===== Первый экран: сцена «ассистент работает сам» =====
     Три акта по пунктам списка: деньги собираются в один учёт, ассистент пишет о потере, приходит сводка.
     Пока идёт акт, у пункта заполняется круг; акт закончился — пункт зачёркнут.
     После третьего карточка списка уходит, из стопки выезжает следующая, и всё сначала.
     Само движение внутри актов — CSS (класс .play), здесь только порядок. */
  (function () {
    var scene = $(".hero .scene"), card = $("#routine");
    if (!scene || !card) return;
    var items = $$(".it", card), acts = $$(".act", scene);
    var g1 = $(".stack .g1"), g2 = $(".stack .g2");
    if (reduce || !card.animate) return; // остаётся статичная сцена из разметки

    var DUR = [3900, 4500, 3400]; // длительность актов, мс
    var SHADOW_ON = "0 1px 2px rgba(23,23,23,.04), 0 12px 32px rgba(23,23,23,.08)";
    var SHADOW_OFF = "0 1px 2px rgba(23,23,23,0), 0 12px 32px rgba(23,23,23,0)";
    var gen = 0; // номер запуска: уход с экрана или клик по пункту обрывает текущий цикл

    function reset(doneBefore) {
      card.classList.add("no-anim");
      items.forEach(function (it, i) {
        it.classList.toggle("run", false);
        it.classList.toggle("done", i < (doneBefore || 0));
      });
      acts.forEach(function (a) {
        a.classList.toggle("on", false);
        a.classList.toggle("play", false);
      });
      void card.offsetWidth;
      card.classList.toggle("no-anim", false);
    }

    function swap() {
      var t1 = getComputedStyle(g1).transform, t2 = getComputedStyle(g2).transform;
      var out = card.animate(
        [{ transform: "none", opacity: 1 }, { transform: "translateY(-22px) scale(.985)", opacity: 0 }],
        { duration: 420, easing: "cubic-bezier(.4,0,.2,1)", fill: "forwards" });
      var up1 = g1.animate(
        [{ transform: t1, boxShadow: SHADOW_OFF }, { transform: "none", boxShadow: SHADOW_ON }],
        { duration: 620, easing: EASE, fill: "forwards" });
      var up2 = g2.animate([{ transform: t2 }, { transform: t1 }], { duration: 620, easing: EASE, fill: "forwards" });
      return Promise.all([out.finished, up1.finished, up2.finished]).then(function () {
        reset();
        [out, up1, up2].forEach(function (a) { a.cancel(); });
        g2.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 400, easing: "ease-out" });
        g1.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, easing: "ease-out" });
        items.forEach(function (it, i) {
          it.animate(
            [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }],
            { duration: 480, delay: i * 80, easing: EASE, fill: "backwards" });
        });
      });
    }

    function run(delay, from) {
      var g = ++gen;
      var alive = function () { return g === gen; };
      (async function () {
        reset(from);
        await sleep(delay);
        var i = from || 0;
        while (alive()) {
          for (; i < acts.length; i++) {
            var act = acts[i], it = items[i], last = i === acts.length - 1;
            act.classList.add("on", "play");
            it.style.setProperty("--dur", DUR[i] + "ms");
            it.classList.add("run");
            await sleep(DUR[i]); if (!alive()) return;
            it.classList.add("done");
            await sleep(last ? 1900 : 700); if (!alive()) return;
            act.classList.toggle("on", false);
            if (last) await swap(); else await sleep(380);
            if (!alive()) return;
            act.classList.toggle("play", false);
          }
          i = 0;
          await sleep(300);
        }
      })();
    }

    var first = true;
    var isOn = whenVisible(scene, 0.25,
      function () { run(first ? 1000 : 300, 0); first = false; },
      function () { gen++; });

    /* клик по пункту — показать его акт */
    items.forEach(function (it, i) {
      it.addEventListener("click", function () { if (isOn()) run(0, i); });
    });
  })();

  /* Печать текста по буквам. step — ожидание сцены: бросает, если запуск устарел. */
  async function typeInto(el, text, ms, step) {
    for (var k = 1; k <= text.length; k++) {
      el.textContent = text.slice(0, k);
      await step(ms);
    }
  }

  /* ===== Блок 2: сцена «владелец сводит таблицу руками» =====
     Четыре акта по списку болей:
       1. учёт руками — курсор «вы» переносит числа из касс в таблицу, часы идут;
       2. сверка по выгрузкам — число из банка не сходится с проданным;
       3. зарплаты — курсор отмечает каждую строку сам;
       4. задачи в чатах — сообщение с задачей уезжает вверх под другими.
     У пункта списка заполняется круг, в конце акта появляется крест. В финале «срабатывает» вывод. */
  (function () {
    var scene = $("#why-scene"), list = $("#fails");
    if (!scene || !list) return;
    var board = $(".b2", scene), sheet = $(".sheet", scene);
    var rows = $$(".sh-body .sh-row", scene), srcs = $$(".src", scene);
    var pays = $$(".pay-r", scene), msgs = $$(".sh-chat .bub", scene);
    var me = $(".cur.me", scene);
    var fails = $$(".fail", list), callout = $(".why .callout");
    if (reduce || !board.animate) return; // остаётся заполненная таблица и список с крестами

    function cell(r, n) { return rows[r].children[n]; }
    var typed = [cell(0, 1), cell(1, 1), cell(0, 2)];
    var texts = typed.map(function (c) { return c.textContent; });
    var DUR = [4300, 3300, 3500, 3900];
    var gen = 0, anims = [];
    var STOP = {}; // так прерывается акт, когда запуск устарел

    function track(a) { anims.push(a); return a; }
    function place(cur, p) { cur._p = p; cur.style.transform = "translate(" + p[0] + "px," + p[1] + "px)"; }
    function point(el, fx, fy) {
      var b = board.getBoundingClientRect(), r = el.getBoundingClientRect();
      return [r.left - b.left + r.width * fx, r.top - b.top + r.height * fy];
    }
    function move(cur, p, dur) {
      var a = track(cur.animate(
        [{ transform: "translate(" + cur._p[0] + "px," + cur._p[1] + "px)" }, { transform: "translate(" + p[0] + "px," + p[1] + "px)" }],
        { duration: dur, easing: "cubic-bezier(.45,0,.2,1)", fill: "forwards" }));
      return a.finished.then(function () { place(cur, p); a.cancel(); });
    }
    function click(cur) {
      return track(cur.firstElementChild.animate(
        [{ transform: "none" }, { transform: "scale(.78)" }, { transform: "none" }],
        { duration: 260, easing: "ease-out" })).finished;
    }

    /* исходное состояние: таблица заполнена, расхождение найдено — это же статичный кадр */
    function reset(doneBefore) {
      anims.forEach(function (a) { a.cancel(); });
      anims = [];
      ["slow", "pay", "chat"].forEach(function (c) { board.classList.toggle(c, false); });
      board.classList.add("bad");
      me.classList.toggle("show", false);
      typed.forEach(function (c, i) { c.textContent = texts[i]; c.classList.toggle("typing", false); c.classList.toggle("cell-on", false); });
      pays.forEach(function (r) { r.classList.toggle("ok-on", false); r.classList.toggle("sel", false); });
      msgs.forEach(function (m) { m.classList.toggle("hid", false); m.classList.toggle("pop", false); m.classList.toggle("gone", false); });
      list.classList.add("no-anim");
      fails.forEach(function (f, i) {
        f.classList.toggle("run", false);
        f.classList.toggle("done", i < (doneBefore || 0));
      });
      void list.offsetWidth;
      list.classList.toggle("no-anim", false);
    }

    function run(delay, from) {
      var g = ++gen;
      async function step(ms) { await sleep(ms); if (g !== gen) throw STOP; }
      async function go(promise) { await promise; if (g !== gen) throw STOP; }
      async function carry(src, c, text) { // взять число у источника и вписать в ячейку
        await go(move(me, point(src, 0.6, 0.6), 520));
        await go(click(me));
        await go(move(me, point(c, 0.55, 0.8), 560));
        await go(click(me));
        c.classList.add("cell-on", "typing");
        await typeInto(c, text, 62, step);
        await step(160);
        c.classList.toggle("typing", false);
        c.classList.toggle("cell-on", false);
      }

      var ACTS = [
        /* 1. учёт руками, в таблице, каждый день */
        async function () {
          board.classList.toggle("bad", false);
          typed.forEach(function (c) { c.textContent = ""; });
          place(me, point(sheet, 0.62, 0.8));
          me.classList.add("show");
          board.classList.add("slow");
          await step(300);
          await carry(srcs[0], typed[0], texts[0]);
          await carry(srcs[1], typed[1], texts[1]);
          board.classList.toggle("slow", false);
        },
        /* 2. поступления сверяются по выгрузкам */
        async function () {
          board.classList.toggle("bad", false);
          typed[2].textContent = "";
          if (!me._p) place(me, point(sheet, 0.62, 0.8));
          me.classList.add("show");
          await carry(srcs[2], typed[2], texts[2]);
          await step(250);
          board.classList.add("bad");
          await step(900);
        },
        /* 3. зарплаты приходится перепроверять лично */
        async function () {
          board.classList.add("pay");
          if (!me._p) place(me, point(sheet, 0.62, 0.8));
          me.classList.add("show");
          await step(450);
          for (var n = 0; n < pays.length; n++) {
            await go(move(me, point(pays[n], 0.8, 0.6), n ? 380 : 560));
            pays[n].classList.add("sel");
            await go(click(me));
            pays[n].classList.add("ok-on");
            await step(330);
            pays[n].classList.toggle("sel", false);
          }
          await step(350);
        },
        /* 4. задачи команде уходят в чаты и там теряются */
        async function () {
          board.classList.toggle("pay", false);
          msgs.forEach(function (m, i) { m.classList.toggle("hid", i > 0); });
          board.classList.add("chat");
          me.classList.toggle("show", false);
          await step(900);
          for (var n = 1; n < msgs.length; n++) {
            msgs[n].classList.toggle("hid", false);
            msgs[n].classList.add("pop");
            await step(620);
          }
          msgs[0].classList.add("gone");
          await step(1100);
        }
      ];

      (async function () {
        reset(from);
        me._p = null;
        await step(delay);
        var i = from || 0;
        for (;;) {
          for (; i < ACTS.length; i++) {
            var f = fails[i];
            f.style.setProperty("--dur", DUR[i] + "ms");
            f.classList.add("run");
            await ACTS[i]();
            f.classList.add("done");
            await step(500);
          }
          /* финал: вывод «срабатывает», таблица возвращается с найденным расхождением */
          board.classList.toggle("chat", false);
          await step(500);
          callout.classList.toggle("hit", false);
          void callout.offsetWidth;
          callout.classList.add("hit");
          await step(3200);
          reset(0);
          me._p = null;
          i = 0;
          await step(600);
        }
      })().catch(function (e) { if (e !== STOP && !(e && e.name === "AbortError")) throw e; });
    }

    var first = true;
    var isOn = whenVisible(scene, 0.35,
      function () { run(first ? 700 : 300, 0); first = false; },
      function () { gen++; });

    /* клик по пункту — показать его акт */
    fails.forEach(function (f, i) {
      f.addEventListener("click", function () { if (isOn()) run(0, i); });
    });
  })();

  /* ===== Чат-сцены: демо «Спросите у своего бизнеса» (блок 3) и два диалога в примере (блок 4) =====
     Диалогов несколько, виден один. Части диалога помечены data-d="номер": реплики в чате,
     карточки с главным, полный ответ. Пункт списка — кнопка: нажали — играет этот диалог.
     Состояния диалога — классы s-sent → s-w1 → s-w2 → s-ans → s-k1…3; движение — в CSS под .live.
     Пока посетитель не нажал, диалоги идут по кругу; после нажатия играет выбранный и остаётся. */
  function chatScene(scene, list, threshold) {
    if (!scene || !list) return;
    var items = $$(".it", list), n = items.length;
    var parts = items.map(function (_, i) { return $$('[data-d="' + i + '"]', scene); });
    var STATES = ["s-sent", "s-w1", "s-w2", "s-ans", "s-k1", "s-k2", "s-k3"];
    var cur = 0, auto = true, gen = 0, STOP = {};

    function show(i) {
      parts.forEach(function (ps, k) { ps.forEach(function (p) { p.classList.toggle("on", k === i); }); });
    }
    if (reduce) { // без движения: кнопки переключают готовые диалоги
      items.forEach(function (it, i) {
        $("button", it).addEventListener("click", function () {
          show(i);
          items.forEach(function (x, k) { x.classList.toggle("done", k === i); });
        });
      });
      return;
    }

    scene.classList.add("live");
    var q = parts.map(function (ps) {
      var el = null;
      ps.forEach(function (p) { el = el || $(".q-t", p); });
      var text = el.textContent, on = document.createElement("span"), off = document.createElement("span");
      off.className = "ty-off";
      el.textContent = "";
      el.appendChild(on); el.appendChild(off);
      on.textContent = text;
      return { on: on, off: off, text: text };
    });
    function has(i, sel) { return parts[i].some(function (p) { return p.matches(sel) || $(sel, p); }); }
    function state(i, upto) { // включить состояния до upto включительно
      parts[i].forEach(function (p) {
        STATES.forEach(function (st, k) { p.classList.toggle(st, k <= upto); });
      });
    }
    function marks(doneBefore) {
      list.classList.add("no-anim");
      items.forEach(function (it, k) { it.classList.toggle("run", false); it.classList.toggle("done", k < doneBefore); });
      void list.offsetWidth;
      list.classList.toggle("no-anim", false);
    }
    state(0, STATES.length - 1); // до первого запуска — итоговый кадр первого диалога

    function run(from, typedQ) {
      var g = ++gen;
      async function step(ms) { await sleep(ms); if (g !== gen) throw STOP; }
      (async function () {
        var i = from;
        for (;;) {
          cur = i;
          var it = items[i], d = q[i];
          var lines = 0, chars = 0;
          parts[i].forEach(function (p) { $$(".ans .ln", p).forEach(function (l) { lines++; chars += l.textContent.length; }); });
          var w1 = has(i, ".wait.w1"), keys = has(i, ".kc");
          var tType = typedQ ? d.text.length * 16 : 0;
          var hold = auto ? Math.min(9500, 2600 + chars * 30) : 0;
          var total = 450 + tType + 500 + (w1 ? 1300 : 0) + 1200 + (lines * 170 + 500) + (keys ? 1500 : 0);
          marks(auto ? i : 0);
          state(i, -1);
          d.on.textContent = typedQ ? "" : d.text;
          d.off.textContent = typedQ ? d.text : "";
          show(i);
          it.style.setProperty("--dur", (total + hold) + "ms");
          void it.offsetWidth;
          it.classList.add("run");
          await step(450);
          state(i, 0);
          if (typedQ) {
            for (var k = 1; k <= d.text.length; k++) {
              d.on.textContent = d.text.slice(0, k);
              d.off.textContent = d.text.slice(k);
              await step(16);
            }
          }
          await step(500);
          if (w1) { state(i, 1); await step(1300); }
          state(i, 2);
          await step(1200);
          state(i, 3);
          await step(lines * 170 + 500);
          if (keys) {
            for (var s = 4; s <= 6; s++) { state(i, s); await step(500); }
          } else {
            state(i, 6);
          }
          if (!auto) { it.classList.add("done"); return; } // выбранный диалог остаётся на экране
          await step(hold);
          it.classList.add("done");
          await step(350);
          i = (i + 1) % n;
          typedQ = true;
        }
      })().catch(function (e) { if (e !== STOP) throw e; });
    }

    whenVisible(scene, threshold,
      function () { if (auto) run(cur, true); },
      function () { if (auto) gen++; });

    items.forEach(function (it, i) {
      $("button", it).addEventListener("click", function () {
        auto = false;
        run(i, false);
      });
    });
  }
  /* ===== Блок 3: демо-чат-бот =====
     Вопросы — кнопки под лентой. Нажали: вопрос уходит в ленту, бот «думает» и отвечает,
     кнопки на это время скрыты, потом возвращаются те, что ещё не задавали. Когда вопросы
     кончились, на месте кнопок — призыв. Первый вопрос бот показывает сам, когда чат в кадре. */
  (function () {
    var box = $("#ask");
    if (!box) return;
    var log = $(".bot-log", box), kb = $(".bot-kb", box), end = $(".bot-end", box), pad = $(".bot-pad", box);
    var src = $$(".bot-src > div", box), btns = $$("button", kb);
    var busy = false, asked = 0;

    function add(cls, html) {
      var d = document.createElement("div");
      d.className = "bub " + cls + (reduce ? "" : " pop");
      d.innerHTML = html;
      log.insertBefore(d, pad);
      return d;
    }
    function focusOn(q) { // вопрос встаёт к верху ленты: ответ читается с начала
      pad.style.height = "0px";
      var need = log.clientHeight - (log.scrollHeight - q.offsetTop) - 12;
      if (need > 0) pad.style.height = need + "px";
      log.scrollTo({ top: q.offsetTop - 12, behavior: reduce ? "auto" : "smooth" });
    }
    async function ask(i) {
      if (busy || btns[i].hidden) return;
      busy = true;
      btns[i].hidden = true;
      kb.classList.add("off");
      var q = add("out", btns[i].textContent);
      focusOn(q);
      if (!reduce) {
        await sleep(450);
        var w = add("in wait", 'Думаю<span class="dots"><i></i><i></i><i></i></span>');
        await sleep(1300);
        log.removeChild(w);
      }
      add("in ans", src[i].innerHTML);
      focusOn(q);
      asked++;
      if (!reduce) await sleep($$(".ln", src[i]).length * 170 + 500);
      if (asked === src.length) end.hidden = false; else kb.classList.toggle("off", false);
      busy = false;
    }

    if (reduce) {
      asked = 1; // первый вопрос с ответом уже стоит в разметке
    } else {
      $$("[data-static]", log).forEach(function (el) { log.removeChild(el); });
      btns[0].hidden = false;
      var auto = true;
      whenVisible(box, 0.5, function () {
        if (!auto) return;
        auto = false;
        setTimeout(function () { if (!asked && !busy) ask(0); }, 900);
      }, function () {});
    }
    btns.forEach(function (b, i) {
      b.addEventListener("click", function () { ask(i); });
    });
  })();
  chatScene($("#dlg"), $("#dlgs"), 0.2);

  /* ===== Блок 4б: сцена «отмена занятия идёт по цепочке» =====
     Четыре экрана: учитель жмёт «Отменить занятие» → руководителю приходит запрос, он жмёт
     «Подтвердить» → CRM синхронизируется → на сайте занятие зачёркнуто.
     Классы экрана: .on — дошли до него, .focus — он сейчас главный (на телефоне виден только он),
     .tap — нажатие, .hit — состояние изменилось. Всё движение — CSS, здесь только порядок. */
  (function () {
    var scene = $("#flow"), list = $("#chain");
    if (!scene || !list) return;
    var stages = $$(".stage", scene), wires = $$(".wire3", scene), steps = $$(".it", list);
    if (reduce) return; // остаётся конечный кадр: всё подтверждено и обновлено

    /* до нажатия или смены состояния, нажатие есть или нет, сколько держим после */
    var PLAN = [
      { before: 1000, tap: true, after: 900 },
      { before: 1600, tap: true, after: 1000 },
      { before: 1300, tap: false, after: 800 },
      { before: 1100, tap: false, after: 900 }
    ];
    var TAP = 380, WIRE = 520;
    var gen = 0, STOP = {};

    function reset(doneBefore) {
      var n = doneBefore || 0;
      list.classList.add("no-anim");
      stages.forEach(function (st, i) {
        st.classList.toggle("on", i < n);
        st.classList.toggle("hit", i < n);
        st.classList.toggle("tap", false);
        st.classList.toggle("focus", false);
      });
      wires.forEach(function (w, i) { w.classList.toggle("go", i < n); });
      steps.forEach(function (s, i) {
        s.classList.toggle("run", false);
        s.classList.toggle("done", i < n);
      });
      void list.offsetWidth;
      list.classList.toggle("no-anim", false);
    }

    function run(delay, from) {
      var g = ++gen;
      async function step(ms) { await sleep(ms); if (g !== gen) throw STOP; }
      (async function () {
        reset(from);
        var i = from || 0;
        stages[i].classList.add("focus");
        await step(delay);
        for (;;) {
          for (; i < stages.length; i++) {
            var st = stages[i], p = PLAN[i];
            stages.forEach(function (x) { x.classList.toggle("focus", x === st); });
            st.classList.add("on");
            steps[i].style.setProperty("--dur", (p.before + (p.tap ? TAP : 0) + p.after) + "ms");
            steps[i].classList.add("run");
            await step(p.before);
            if (p.tap) { st.classList.add("tap"); await step(TAP); }
            st.classList.add("hit");
            await step(p.after);
            steps[i].classList.add("done");
            if (wires[i]) { wires[i].classList.add("go"); await step(WIRE); }
          }
          await step(2800);
          reset(0);
          i = 0;
          stages[0].classList.add("focus");
          await step(700);
        }
      })().catch(function (e) { if (e !== STOP) throw e; });
    }

    var first = true;
    var isOn = whenVisible(scene, 0.3,
      function () { run(first ? 600 : 300, 0); first = false; },
      function () { gen++; });

    /* клик по шагу цепочки — показать с него */
    steps.forEach(function (s, i) {
      s.addEventListener("click", function () { if (isOn()) run(200, i); });
    });
  })();
})();
