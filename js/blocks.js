/* ivanoff.pro — поведение блоков: демо-чат, диалоги примера, лента экранов, шаги, ползунок цены.
   Версия 5 (25.12.2026). Логика чата, ленты, диалогов и ползунка — та же, что на прежнем сайте. */
(function () {
  "use strict";
  var IV = window.IV, root = IV.root, reduce = IV.reduce, desktop = IV.desktop;
  var $ = IV.$, $$ = IV.$$, sleep = IV.sleep, whenVisible = IV.whenVisible;

  /* ===== «Какую ещё рутину заберу»: на десктопе описания открыты, на телефоне свёрнуты ===== */
  function syncServices() {
    $$("details.sv").forEach(function (d) {
      d.open = desktop.matches;
      d.classList.toggle("is-open", d.open);
    });
    if (IV.relayout) IV.relayout();
  }
  syncServices();
  desktop.addEventListener("change", syncServices);

  /* ===== Экраны бота: кнопки листают ленту на ширину видимой части ===== */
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

  /* ===== Экраны бота: клик открывает скриншот крупно ===== */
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

  /* ===== Шаги после заявки загораются по прокрутке =====
     «Черта» стоит на 60% высоты экрана: шаг, чей номер поднялся выше неё, считается пройденным.
     Синий отрезок линии между шагами растёт на долю пути черты от номера до номера. */
  (function () {
    var list = $("#steps");
    if (!list) return;
    var items = $$(".st", list), nums = items.map(function (it) { return $(".num", it); });
    // линия между шагами: от центра номера до центра следующего, где бы номер ни стоял в строке
    function measure() {
      var mid = nums.map(function (n, i) { return items[i].offsetTop + n.offsetTop + n.offsetHeight / 2; });
      items.forEach(function (it, i) {
        it.style.setProperty("--lt", (mid[i] - it.offsetTop) + "px");
        if (i < items.length - 1) it.style.setProperty("--ll", (mid[i + 1] - mid[i]) + "px");
      });
    }
    measure();
    addEventListener("resize", measure);
    addEventListener("load", measure);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
    if (reduce) { items.forEach(function (it) { it.classList.add("on"); }); return; }
    IV.onScroll(function (vh) {
      var box = list.getBoundingClientRect();
      if (box.bottom < -vh || box.top > vh * 2) return; // блок далеко — не считаем
      var line = vh * 0.6;
      var centers = nums.map(function (n) { var r = n.getBoundingClientRect(); return r.top + r.height / 2; });
      items.forEach(function (it, i) {
        it.classList.toggle("on", centers[i] <= line);
        if (i < items.length - 1) {
          var sp = (line - centers[i]) / (centers[i + 1] - centers[i]);
          it.style.setProperty("--sp", Math.max(0, Math.min(1, sp)).toFixed(3));
        }
      });
    });
  })();

  /* ===== Цена: ползунок «часов в неделю на рутину» → часы и рабочие дни за год =====
     Часы × 52 недели, дни = часы за год / 8. Денег не считаем.
     Год — 12 месяцев по 21 рабочему дню; оранжевым закрашены дни, которые уходят руками.
     Когда карточка впервые попадает в кадр, ползунок сам проезжает от 1 до значения по умолчанию. */
  (function () {
    var inp = $("#hrs"), yr = $("#yr");
    if (!inp) return;
    var hOut = $("#hrsOut"), hUnit = $("#hrsUnit"), yOut = $("#yrOut"), yUnit = $("#yrUnit"), dOut = $("#dayOut");
    var min = +inp.min, max = +inp.max, start = +inp.value;
    var shown = start * 52, tween = 0, touched = false, dayEls = [], prevDays = 0;

    ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"].forEach(function (m) {
      var mo = document.createElement("div"), d = document.createElement("div"), s = document.createElement("small");
      mo.className = "mo"; d.className = "mo-d"; s.textContent = m;
      for (var i = 0; i < 21; i++) { var c = document.createElement("i"); d.appendChild(c); dayEls.push(c); }
      mo.appendChild(d); mo.appendChild(s); yr.appendChild(mo);
    });
    function year(days) {
      var n = Math.min(days, dayEls.length);
      dayEls.forEach(function (el, i) {
        el.style.setProperty("--k", Math.min(40, Math.abs(i - prevDays)));
        el.classList.toggle("on", i < n);
      });
      prevDays = n;
    }
    function plural(n, forms) { // 1 час, 2 часа, 5 часов
      var a = n % 10, b = n % 100;
      if (a === 1 && b !== 11) return forms[0];
      if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return forms[1];
      return forms[2];
    }
    function render(v, instant) {
      var y = v * 52, days = Math.round(y / 8);
      inp.style.setProperty("--f", ((v - min) / (max - min)).toFixed(4));
      hOut.textContent = v;
      hUnit.textContent = plural(v, ["час", "часа", "часов"]) + " в неделю";
      yUnit.textContent = plural(y, ["час", "часа", "часов"]) + " в год";
      dOut.textContent = "это " + days + " " + plural(days, ["рабочий день", "рабочих дня", "рабочих дней"]);
      year(days);
      cancelAnimationFrame(tween);
      if (instant || reduce) { shown = y; yOut.textContent = y; return; }
      var from = shown, t0 = performance.now();
      (function frame(now) {
        var p = Math.min(1, (now - t0) / 320);
        shown = Math.round(from + (y - from) * (1 - Math.pow(1 - p, 3)));
        yOut.textContent = shown;
        if (p < 1) tween = requestAnimationFrame(frame);
      })(t0);
    }
    inp.addEventListener("input", function () { touched = true; render(+inp.value); });
    inp.addEventListener("pointerdown", function () { touched = true; });
    render(start, true);

    if (reduce || !("IntersectionObserver" in window)) return;
    inp.value = min; render(min, true); // до показа стоит на единице
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      if (touched) return;
      setTimeout(function () {
        var t0 = performance.now(), last = 0;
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

  /* ===== Демо-чат-бот =====
     Вопросы — кнопки в самой ленте, под последним сообщением, как клавиатура у бота в Telegram.
     Нажали: кнопки исчезают, вопрос уходит в ленту, бот «думает» и отвечает; когда ответ дописан,
     под ним появляются вопросы, которые ещё не задавали. Когда вопросы кончились, на их месте — призыв.
     Первый вопрос задаёт сцена, когда слои сложились в чат (IV.chatAsk в scenes.js). */
  (function () {
    var box = $("#ask");
    if (!box) return;
    var log = $(".bot-log", box), kb = $(".bot-kb", box), end = $(".bot-end", box), pad = $(".bot-pad", box);
    var src = $$(".bot-src > div", box), btns = $$("button", kb);
    var busy = false, asked = 0;

    function add(cls, html) { // новое сообщение встаёт над кнопками
      var d = document.createElement("div");
      d.className = "bub " + cls + (reduce ? "" : " pop");
      d.innerHTML = html;
      log.insertBefore(d, kb);
      return d;
    }
    /* Вопрос встаёт к верху ленты: ответ читается с начала. Если ответ с кнопками выше ленты,
       лента сдвигается к кнопкам, но не дальше начала ответа (ans): его первая строка остаётся видна. */
    function focusOn(q, ans) {
      pad.style.height = "0px";
      var need = log.clientHeight - (log.scrollHeight - q.offsetTop) - 12;
      if (need > 0) pad.style.height = need + "px";
      var top = ans && need < 0 ? Math.min(log.scrollHeight - log.clientHeight, ans.offsetTop - 10) : q.offsetTop - 12;
      log.scrollTo({ top: top, behavior: reduce ? "auto" : "smooth" });
    }
    function show(el) { // кнопки или призыв появляются под готовым ответом
      el.hidden = false;
      if (reduce) return;
      var k = 0;
      btns.forEach(function (b) { if (!b.hidden) b.style.setProperty("--k", k++); });
      el.classList.remove("pop");
      void el.offsetWidth; // анимация появления запускается заново
      el.classList.add("pop");
    }
    async function ask(i) {
      if (busy || btns[i].hidden) return;
      busy = true;
      btns[i].hidden = true;
      kb.hidden = true;
      var q = add("out", btns[i].textContent);
      focusOn(q);
      if (!reduce) {
        await sleep(450);
        var w = add("in wait", 'Думаю<span class="dots"><i></i><i></i><i></i></span>');
        await sleep(1300);
        log.removeChild(w);
      }
      var ans = add("in ans", src[i].innerHTML);
      focusOn(q);
      asked++;
      if (!reduce) await sleep($$(".ln", src[i]).length * 170 + 350);
      show(asked === src.length ? end : kb);
      focusOn(q, ans);
      busy = false;
    }
    IV.chatAsk = function (i) { if (!asked && !busy) ask(i); };

    if (reduce) {
      asked = 1; // первый вопрос с ответом уже стоит в разметке
    } else {
      $$("[data-static]", log).forEach(function (el) { log.removeChild(el); });
      btns[0].hidden = false;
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
    items.forEach(function (it, i) { $("button", it).addEventListener("click", function () { if (IV.dlgGo) IV.dlgGo(i); else show(i); }); });
    show(0);
    IV.dlgShow = show; // на широком экране диалоги ведёт прокрутка (scenes.js)
  })();
})();
