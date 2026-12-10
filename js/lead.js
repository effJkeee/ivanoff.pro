/* ivanoff.pro — окно с формой и заявка. Перенесено из прежнего main.js без правок логики. */
(function () {
  "use strict";
  var IV = window.IV, root = IV.root, reduce = IV.reduce, desktop = IV.desktop;
  var $ = IV.$, $$ = IV.$$, sleep = IV.sleep, EASE = IV.EASE, whenVisible = IV.whenVisible;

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
})();
