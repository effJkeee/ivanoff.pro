/* ivanoff.pro — поведение блоков: демо-чат, диалоги примера, лента экранов, шаги, расчёт потерь у цены.
   Версия 5 (25.12.2026). Логика чата, ленты и диалогов — та же, что на прежнем сайте; расчёт у цены — с 31.12.2026. */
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

  /* ===== Экраны бота: клик открывает экран крупно; там же они листаются стрелками, клавишами и пальцем ===== */
  (function () {
    var zoom = $("#zoom");
    if (!zoom || !zoom.showModal) return;
    var big = $("img", zoom), shots = $$(".shot-b"), frame = null, cur = 0;
    function btn(cls, label, d) {
      var b = document.createElement("button");
      b.type = "button"; b.className = "zoom-nav " + cls; b.setAttribute("aria-label", label);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + d + '"/></svg>';
      zoom.appendChild(b);
      return b;
    }
    var prev = btn("prev", "Предыдущий экран", "M15 5l-7 7 7 7"), next = btn("next", "Следующий экран", "M9 5l7 7-7 7");
    var count = document.createElement("span");
    count.className = "zoom-n"; count.setAttribute("aria-hidden", "true");
    zoom.appendChild(count);
    function show(i) {
      cur = Math.max(0, Math.min(shots.length - 1, i));
      var b = shots[cur], img = $("img", b), tg = $(".tgf", b);
      if (frame) { zoom.removeChild(frame); frame = null; }
      big.hidden = !!tg;
      if (tg) { // переписку показываем вместе с дорисованным окном Telegram
        frame = tg.cloneNode(true);
        zoom.insertBefore(frame, big);
      } else {
        big.src = img.currentSrc || img.src;
        big.alt = img.alt;
        big.width = img.naturalWidth || img.width; big.height = img.naturalHeight || img.height;
      }
      prev.disabled = cur === 0;
      next.disabled = cur === shots.length - 1;
      count.textContent = (cur + 1) + " / " + shots.length;
    }
    shots.forEach(function (b, i) {
      b.addEventListener("click", function () {
        show(i);
        zoom.showModal();
        root.classList.add("modal-open");
      });
    });
    prev.addEventListener("click", function () { show(cur - 1); });
    next.addEventListener("click", function () { show(cur + 1); });
    zoom.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(cur - 1);
      if (e.key === "ArrowRight") show(cur + 1);
    });
    var x0 = null; // листание пальцем
    zoom.addEventListener("touchstart", function (e) { x0 = e.touches[0].clientX; }, { passive: true });
    zoom.addEventListener("touchend", function (e) {
      if (x0 === null) return;
      var dx = e.changedTouches[0].clientX - x0;
      x0 = null;
      if (Math.abs(dx) > 40) show(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
    $(".modal-x", zoom).addEventListener("click", function () { zoom.close(); });
    zoom.addEventListener("close", function () { root.classList.toggle("modal-open", false); });
    zoom.addEventListener("click", function (e) { if (e.target === zoom) zoom.close(); }); // клик по затемнению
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

  /* ===== Цена: расчёт потерь в рублях =====
     Две вкладки. «Ручная работа»: часы в неделю × цена часа × 4 недели; рядом год из 12 месяцев
     по 21 рабочему дню, оранжевым — дни, которые уходят руками (часы × 52 / 8).
     «Заявки без ответа»: обращения × (покупают из десяти / 10) × средний чек; точки — обращения,
     оранжевые — те, что стали бы покупками. Год в рублях — месяц × 12.
     У каждого числа ползунок и поле: в поле можно ввести число больше, чем даёт ползунок.
     Стартовые числа — пример. Когда карточка впервые попадает в кадр, ползунок часов сам едет от 1 до 6. */
  (function () {
    var box = $("#calc");
    if (!box) return;
    var tabs = $$("[role=tab]", box), panes = $$(".calc-pane", box);
    var mo = $("#moOut"), unit = $("#moUnit"), sub = $("#yrOut"), yr = $("#yr"), dots = $("#ldots");
    var v = {}, F = {}, shown = 0, tween = 0, active = 0, touched = false, dayEls = [], dotEls = [], prevDays = 0, i;

    ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"].forEach(function (m) {
      var mEl = document.createElement("div"), d = document.createElement("div"), s = document.createElement("small");
      mEl.className = "mo"; d.className = "mo-d"; s.textContent = m;
      for (var j = 0; j < 21; j++) { var c = document.createElement("i"); d.appendChild(c); dayEls.push(c); }
      mEl.appendChild(d); mEl.appendChild(s); yr.appendChild(mEl);
    });
    for (i = 0; i < 90; i++) { var dot = document.createElement("i"); dots.appendChild(dot); dotEls.push(dot); }

    function fmt(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00a0"); }
    function plural(n, forms) { // 1 день, 2 дня, 5 дней
      var a = n % 10, b = n % 100;
      if (a === 1 && b !== 11) return forms[0];
      if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return forms[1];
      return forms[2];
    }
    function year(days) {
      var n = Math.min(days, dayEls.length);
      dayEls.forEach(function (el, k) {
        el.style.setProperty("--k", Math.min(40, Math.abs(k - prevDays)));
        el.classList.toggle("on", k < n);
      });
      prevDays = n;
    }
    function render(instant) {
      var m, line;
      if (active === 0) {
        var days = Math.round(v.hrs * 52 / 8);
        m = v.hrs * v.rate * 4;
        year(days);
        unit.textContent = "₽ в месяц уходит на ручную работу";
        line = fmt(m * 12) + " ₽ в год · это " + fmt(days) + " " + plural(days, ["рабочий день", "рабочих дня", "рабочих дней"]);
      } else {
        var count = Math.min(v.n, dotEls.length), lost = Math.round(count * v.buy / 10);
        m = v.n * v.buy / 10 * v.check;
        dotEls.forEach(function (el, k) { el.hidden = k >= count; el.classList.toggle("on", k < lost); });
        unit.textContent = "₽ в месяц проходит мимо";
        line = fmt(m * 12) + " ₽ в год";
      }
      sub.textContent = line;
      cancelAnimationFrame(tween);
      if (instant || reduce) { shown = m; mo.textContent = fmt(m); return; }
      var from = shown, t0 = performance.now();
      (function frame(now) {
        var k = Math.min(1, (now - t0) / 320);
        shown = from + (m - from) * (1 - Math.pow(1 - k, 3));
        mo.textContent = fmt(shown);
        if (k < 1) tween = requestAnimationFrame(frame);
      })(t0);
    }
    $$(".cf", box).forEach(function (cf) {
      var r = $("input[type=range]", cf), n = $(".cf-num", cf), key = r.dataset.f;
      var min = +r.min, max = +r.max, hard = +n.dataset.max;
      function set(x, from) {
        var c = Math.max(min, Math.min(max, x));
        v[key] = x;
        if (from !== "r") r.value = c;
        r.style.setProperty("--f", ((c - min) / (max - min)).toFixed(4));
        if (from !== "n") n.value = fmt(x);
      }
      F[key] = { set: set, min: min };
      set(+r.value);
      r.addEventListener("input", function () { touched = true; set(+r.value, "r"); render(); });
      r.addEventListener("pointerdown", function () { touched = true; });
      n.addEventListener("focus", function () { touched = true; n.select(); });
      n.addEventListener("input", function () {
        var d = n.value.replace(/\D/g, ""), x = d === "" ? 0 : Math.min(+d, hard);
        n.value = d === "" ? "" : fmt(x);
        set(x, "n"); render();
      });
      n.addEventListener("blur", function () { set(Math.max(min, v[key])); render(); });
    });
    function pick(k, focus) {
      active = k;
      tabs.forEach(function (t, j) { t.setAttribute("aria-selected", j === k ? "true" : "false"); t.tabIndex = j === k ? 0 : -1; });
      panes.forEach(function (p, j) { p.hidden = j !== k; });
      if (focus) tabs[k].focus();
      render(true);
      if (IV.relayout) IV.relayout();
    }
    tabs.forEach(function (t, k) {
      t.addEventListener("click", function () { touched = true; pick(k); });
      t.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); touched = true; pick((k + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length, true); }
      });
    });
    pick(0);

    if (reduce || !("IntersectionObserver" in window)) return;
    var start = v.hrs, hrs = F.hrs;
    hrs.set(hrs.min); render(true); // до показа стоит на единице
    var io = new IntersectionObserver(function (entries) {
      if (!entries[0].isIntersecting) return;
      io.disconnect();
      if (touched) return;
      setTimeout(function () {
        var t0 = performance.now(), last = 0;
        (function frame(now) {
          if (touched) return;
          var p = Math.min(1, (now - t0) / 1200);
          var x = Math.round(hrs.min + (start - hrs.min) * (1 - Math.pow(1 - p, 3)));
          if (x !== last) { last = x; hrs.set(x); render(true); }
          if (p < 1) requestAnimationFrame(frame);
        })(t0);
      }, 500);
    }, { threshold: 0.4 });
    io.observe(yr);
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
