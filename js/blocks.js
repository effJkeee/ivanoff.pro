/* ivanoff.pro — поведение блоков: чат-демо, диалоги примера, лента экранов, шаги, ползунок цены,
   подсветка пунктов боли, свет под курсором. Логика чата, ленты, шагов и ползунка перенесена из прежнего сайта. */
(function () {
  "use strict";
  var IV = window.IV, root = IV.root, reduce = IV.reduce, desktop = IV.desktop;
  var $ = IV.$, $$ = IV.$$, sleep = IV.sleep, EASE = IV.EASE, whenVisible = IV.whenVisible;

  /* ===== «Что могу забрать»: на десктопе описания открыты, на телефоне свёрнуты ===== */
  function syncServices() {
    $$("details.sv").forEach(function (d) {
      d.open = desktop.matches;
      d.classList.toggle("is-open", d.open);
    });
  }
  syncServices();
  desktop.addEventListener("change", syncServices);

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
      if (IV.fxFrame) IV.fxFrame("plan", reached); // документ «План» в фоне заполняется по шагам
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(update); } }
    addEventListener("scroll", queue, { passive: true });
    addEventListener("resize", queue);
    update();
  })();

  /* ===== Год из двенадцати столбцов: жёлтым — рабочие дни, которые уходят руками.
     В году около 247 рабочих дней, в месяце — около 20,6. Те же столбцы строит фон из частиц. ===== */
  var yr = $("#yr"), months = [], fxTimer = 0;
  if (yr) for (var mi = 0; mi < 12; mi++) { var col = document.createElement("i"); yr.appendChild(col); months.push(col); }
  function yearBars(days) {
    var per = 247 / 12;
    months.forEach(function (c, i) { c.style.setProperty("--h", Math.max(0, Math.min(1, (days - per * i) / per)).toFixed(3)); });
    clearTimeout(fxTimer);
    fxTimer = setTimeout(function () { if (IV.fxDays) IV.fxDays(days); }, 140);
  }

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
      yearBars(days);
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
      if (IV.fxFrame) IV.fxFrame("ask", 0); // в фоне — вопрос
      focusOn(q);
      if (!reduce) {
        await sleep(450);
        var w = add("in wait", 'Думаю<span class="dots"><i></i><i></i><i></i></span>');
        await sleep(1300);
        log.removeChild(w);
      }
      add("in ans", src[i].innerHTML);
      if (IV.fxFrame) IV.fxFrame("ask", 1); // в фоне — ответ цифрами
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

  /* ===== Пример: два диалога. Кнопка-вкладка показывает свой диалог и карточки с главным ===== */
  (function () {
    var scene = $("#dlg"), list = $("#dlgs");
    if (!scene || !list) return;
    var items = $$(".it", list);
    function show(i) {
      $$("[data-d]", scene).forEach(function (p) { p.classList.toggle("on", p.getAttribute("data-d") === String(i)); });
      items.forEach(function (it, k) { it.classList.toggle("done", k === i); });
    }
    items.forEach(function (it, i) { $("button", it).addEventListener("click", function () { show(i); }); });
    show(0);
  })();

  /* ===== Блок боли: пункты загораются по мере прокрутки ===== */
  (function () {
    var fails = $$("#fails .fail");
    if (!fails.length) return;
    fails.forEach(function (f) { f.classList.toggle("done", false); });
    if (reduce) return;
    IV.onScroll(function (vh) {
      var line = vh * 0.66, cur = -1;
      fails.forEach(function (f, i) { if (f.getBoundingClientRect().top < line) cur = i; });
      fails.forEach(function (f, i) { f.classList.toggle("at", i <= cur); });
      if (IV.fxFrame) IV.fxFrame("pain", Math.max(0, cur)); // картинка фона — по пункту, который загорелся
    });
  })();

  /* ===== Полоса прокрутки сверху, свет под курсором, кнопки тянутся к курсору ===== */
  (function () {
    var bar = $(".prog");
    IV.onScroll(function (vh) {
      var max = document.documentElement.scrollHeight - vh;
      if (bar) bar.style.setProperty("--p", max > 0 ? (scrollY / max).toFixed(4) : "0");
    });
    if (reduce || !matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    var glow = $(".glow"), gx = 0, gy = 0, raf = 0;
    addEventListener("pointermove", function (e) {
      gx = e.clientX; gy = e.clientY;
      if (raf) return;
      raf = requestAnimationFrame(function () {
        raf = 0;
        if (!glow) return;
        glow.classList.add("on");
        glow.style.setProperty("--gx", gx + "px"); glow.style.setProperty("--gy", gy + "px");
      });
    }, { passive: true });
    $$(".btn").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.setProperty("--bx", ((e.clientX - r.left - r.width / 2) * 0.18).toFixed(1) + "px");
        b.style.setProperty("--by", ((e.clientY - r.top - r.height / 2) * 0.28).toFixed(1) + "px");
      });
      b.addEventListener("pointerleave", function () { b.style.setProperty("--bx", "0px"); b.style.setProperty("--by", "0px"); });
    });
  })();
})();
