/* Свадебное приглашение — логика страницы */
(function () {
  "use strict";

  /* =======================================================
     1. ПЛАВНОЕ ПОЯВЛЕНИЕ БЛОКОВ
     ======================================================= */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealItems = document.querySelectorAll(".reveal");

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-in");
          observer.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -8% 0px" });

    revealItems.forEach(function (el) { observer.observe(el); });
  }

  /* =======================================================
     2. ОБРАТНЫЙ ОТСЧЁТ
     ======================================================= */
  var countdown = document.getElementById("countdown");
  var weddingDate = "2027-08-28T15:00:00+03:00";

  if (countdown) {
    weddingDate = countdown.getAttribute("data-date") || weddingDate;

    var target = new Date(weddingDate).getTime();
    var forms = {
      weeks: ["неделя", "недели", "недель"],
      days: ["день", "дня", "дней"],
      hours: ["час", "часа", "часов"],
      minutes: ["минута", "минуты", "минут"],
      seconds: ["секунда", "секунды", "секунд"]
    };

    var plural = function (n, list) {
      var m10 = n % 10;
      var m100 = n % 100;
      if (m10 === 1 && m100 !== 11) return list[0];
      if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return list[1];
      return list[2];
    };

    var setUnit = function (unit, value) {
      var cell = countdown.querySelector('[data-unit="' + unit + '"]');
      if (!cell) return;
      var num = cell.querySelector(".countdown__num");
      var label = cell.querySelector(".countdown__label");
      if (num) num.textContent = String(value).padStart(2, "0");
      if (label) label.textContent = plural(value, forms[unit]);
    };

    var tick = function () {
      var diff = target - Date.now();
      if (diff < 0) diff = 0;

      var totalSeconds = Math.floor(diff / 1000);
      var totalMinutes = Math.floor(totalSeconds / 60);
      var totalHours = Math.floor(totalMinutes / 60);
      var totalDays = Math.floor(totalHours / 24);

      setUnit("weeks", Math.floor(totalDays / 7));
      setUnit("days", totalDays % 7);
      setUnit("hours", totalHours % 24);
      setUnit("minutes", totalMinutes % 60);
      setUnit("seconds", totalSeconds % 60);
    };

    tick();
    setInterval(tick, 1000);
  }

  /* =======================================================
     3. УВЕДОМЛЕНИЕ
     ======================================================= */
  var toastTimer;

  function toast(message) {
    var el = document.getElementById("toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "toast";
      el.className = "toast";
      el.setAttribute("role", "status");
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      el.classList.remove("is-visible");
    }, 2600);
  }

  /* =======================================================
     4. ДОБАВИТЬ В КАЛЕНДАРЬ
     ======================================================= */
  function toIcsDate(date) {
    return date.toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  }

  function addToCalendar() {
    var start = new Date(weddingDate);
    var end = new Date(start.getTime() + 8 * 60 * 60 * 1000);

    var ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//Valeria and Yuri//Wedding//RU",
      "CALSCALE:GREGORIAN",
      "BEGIN:VEVENT",
      "UID:" + Date.now() + "@wedding-invitation",
      "DTSTAMP:" + toIcsDate(new Date()),
      "DTSTART:" + toIcsDate(start),
      "DTEND:" + toIcsDate(end),
      "SUMMARY:Свадьба Валерии и Юрия",
      "LOCATION:Загородный клуб «Лесная усадьба», Московская область",
      "DESCRIPTION:Сбор гостей в 15:00. Будем счастливы видеть вас!",
      "END:VEVENT",
      "END:VCALENDAR"
    ].join("\r\n");

    var blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = "wedding-28-08-2027.ics";
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 3000);

    toast("Событие добавлено в календарь");
  }

  document.querySelectorAll("#addToCalendar, #addToCalendar2").forEach(function (button) {
    button.addEventListener("click", addToCalendar);
  });

  /* =======================================================
     5. ПОДЕЛИТЬСЯ ПРИГЛАШЕНИЕМ
     ======================================================= */
  var shareButton = document.getElementById("shareBtn");
  if (shareButton) {
    shareButton.addEventListener("click", function () {
      var shareData = {
        title: "Валерия & Юрий — 28.08.2027",
        text: "Приглашение на нашу свадьбу",
        url: window.location.href
      };

      if (navigator.share) {
        navigator.share(shareData).catch(function () {});
        return;
      }

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(window.location.href).then(function () {
          toast("Ссылка скопирована");
        }).catch(function () {
          toast("Скопируйте ссылку из адресной строки");
        });
        return;
      }

      toast("Скопируйте ссылку из адресной строки");
    });
  }

  /* =======================================================
     6. АНКЕТА ГОСТЯ
     ======================================================= */
  var RSVP_ENDPOINT = ""; /* например: "https://formspree.io/f/xxxxxxx" */

  var form = document.getElementById("rsvpForm");
  var thanks = document.getElementById("thanks");
  var thanksTitle = document.getElementById("thanksTitle");
  var thanksText = document.getElementById("thanksText");

  function showThanks(payload) {
    if (!form || !thanks) return;

    form.hidden = true;
    thanks.hidden = false;

    var firstName = payload.name.split(" ")[0] || "друг";

    if (payload.attend === "yes") {
      thanksTitle.textContent = "Спасибо, " + firstName + "!";
      thanksText.textContent = "Ваш ответ сохранён. Мы очень ждём встречи и уже представляем, как всё будет красиво.";
    } else {
      thanksTitle.textContent = "Спасибо, что сообщили";
      thanksText.textContent = "Нам будет вас не хватать, но мы обязательно увидимся позже и покажем все фотографии.";
    }
  }

  if (form) {
    form.addEventListener("submit", function (event) {
      event.preventDefault();

      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }

      var data = new FormData(form);
      var payload = {
        name: String(data.get("name") || "").trim(),
        attend: String(data.get("attend") || ""),
        companion: String(data.get("companion") || "").trim(),
        drinks: data.getAll("drinks"),
        wishes: String(data.get("wishes") || "").trim(),
        sentAt: new Date().toISOString()
      };

      var submit = form.querySelector('button[type="submit"]');
      var originalLabel = submit ? submit.textContent : "";

      if (submit) {
        submit.disabled = true;
        submit.textContent = "Отправляем…";
      }

      var finish = function () {
        try {
          localStorage.setItem("wedding-rsvp", JSON.stringify(payload));
        } catch (error) {}
        showThanks(payload);
        if (thanks) thanks.scrollIntoView({ behavior: "smooth", block: "center" });
      };

      if (RSVP_ENDPOINT) {
        fetch(RSVP_ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(payload)
        }).then(finish).catch(function () {
          if (submit) {
            submit.disabled = false;
            submit.textContent = originalLabel;
          }
          toast("Не удалось отправить. Попробуйте ещё раз");
        });
      } else {
        finish();
      }
    });
  }
})();
