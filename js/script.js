/* Свадебное приглашение — логика страницы */
(function () {
  "use strict";

  /* =======================================================
     1. ПЛАВНОЕ ПОЯВЛЕНИЕ БЛОКОВ
     ======================================================= */
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var revealItems = document.querySelectorAll(".reveal");
  var observer = null;

  if (reduceMotion || !("IntersectionObserver" in window)) {
    revealItems.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    observer = new IntersectionObserver(function (entries) {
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
     1b. СТАРТОВЫЙ ЭКРАН «ЛИСТАЙТЕ» + АНИМАЦИЯ ВХОДА
     (по мотивам шаблона invent на weddingpost.ru:
      обложка -> клик «Листайте» -> каскадная анимация
      появления основной части пригласительного)
     ======================================================= */

  /* типы анимации (data-anim-type) -> имена @keyframes */
  var ENTRANCE_ANIMATIONS = {
    "": "wpAppearHeartRevers",      /* по умолчанию, как data-anim-type="" */
    "zoom-in": "wpAppearHeart",     /* appearHeart */
    "zoom-out": "wpAppearHeartRevers", /* appearHeartRevers */
    "fade": "wpAppearColor",        /* appearColor */
    "from-left": "wpAppearFromLeft",   /* appearFromLeft */
    "from-right": "wpAppearFromRight", /* appearFromRight */
    "from-bottom": "wpAppearFromBottom", /* appearFromBottom */
    "from-top": "wpAppearFromTop"      /* appearFromTop */
  };
  var ENTRANCE_EASING = "cubic-bezier(.215,.61,.355,1)";

  var pageEl = document.querySelector(".page");
  var heroEl = document.querySelector(".hero");
  var scrollHint = document.querySelector(".hero__open, .hero__scroll");

  function reduceMotionNow() {
    return reduceMotion ||
      (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  /* отметить элементы как показанные (без анимации) */
  function markRevealed(root) {
    if (!root) return;
    var nodes = root.querySelectorAll(".reveal");
    Array.prototype.forEach.call(nodes, function (el) {
      el.classList.add("is-in");
      if (observer) observer.unobserve(el);
    });
  }

  /* собрать элементы для анимации (как .textLine/.plate_box/[module]/img.BGPlace в шаблоне) */
  function collectEntranceTargets(root) {
    var targets = [];
    if (!root) return targets;
    var selector = ".reveal, [data-anim-type], img.BGPlace, img";
    var nodes = root.querySelectorAll(selector);
    Array.prototype.forEach.call(nodes, function (el) {
      /* обложка и подвал не участвуют */
      if (heroEl && (el === heroEl || heroEl.contains(el))) return;
      if (el.closest && (el.closest(".hero") || el.closest(".footer"))) return;
      if (el.tagName === "FOOTER") return;
      if (el.getAttribute("data-anim-type") === "none") return;
      if (el.classList.contains("wp-enter")) return;
      /* фото внутри уже анимируемого блока не дублируем */
      if (el.tagName === "IMG" && el.closest) {
        var anc = el.parentElement;
        while (anc && anc !== root) {
          if (anc !== el && anc.matches && anc.matches(".reveal, [data-anim-type]")) return;
          anc = anc.parentElement;
        }
      }
      targets.push(el);
    });
    return targets;
  }

  /* задержка элемента: data-anim-delay (сек) или data-delay (1->.1s ...) */
  function readEntranceDelay(el) {
    var animDelay = parseFloat(el.getAttribute("data-anim-delay"));
    if (!isNaN(animDelay)) return animDelay;
    var localDelay = parseFloat(el.getAttribute("data-delay"));
    if (!isNaN(localDelay)) return localDelay / 10; /* data-delay=1 -> .1s */
    return 0;
  }

  /* =======================================================
     initMymainAnim-аналог: каскадный запуск анимации появления
     ======================================================= */
  function playEntrance(root) {
    if (!root) return;

    if (reduceMotionNow()) { markRevealed(root); return; }

    var targets = collectEntranceTargets(root);
    if (!targets.length) { markRevealed(root); return; }

    /* спрятать цели (wp-entrance-arm), форсировать пересчёт */
    root.classList.add("wp-entrance-arm");
    void root.offsetWidth;

    targets.forEach(function (el, index) {
      var type = (el.getAttribute("data-anim-type") || "").toLowerCase();
      var animName = Object.prototype.hasOwnProperty.call(ENTRANCE_ANIMATIONS, type)
        ? ENTRANCE_ANIMATIONS[type]
        : ENTRANCE_ANIMATIONS[""];

      var isSlide = type === "fade" || type === "from-left" || type === "from-right" ||
                    type === "from-bottom" || type === "from-top";
      var duration = isSlide ? 2.5 : 2;            /* 2s зум / 2.5s сдвиг+fade */
      var baseDelay = isSlide ? 0.5 : 0;           /* как в шаблоне */
      var cascade = 0.08 * index;                  /* каскад между соседями */
      var delay = baseDelay + readEntranceDelay(el) + cascade;

      /* снять прежнюю анимацию, форсировать пересчёт, применить заново */
      el.style.animation = "none";
      void el.offsetWidth;
      el.style.removeProperty("animation");

      el.style.setProperty("--wp-anim", animName);
      el.style.setProperty("--wp-dur", duration + "s");
      el.style.setProperty("--wp-anim-delay", delay.toFixed(2) + "s");
      el.style.setProperty("animation-timing-function", ENTRANCE_EASING);

      el.classList.add("wp-enter");
      if (observer) observer.unobserve(el);
      el.classList.add("is-in");                    /* совместимость с .reveal */
    });

    /* снять «скрытое» состояние — анимация заполнит остальное */
    root.classList.remove("wp-entrance-arm");
  }

  /* =======================================================
     видео-переход «ожившая картинка» (порт wpPlayStartscreenTrailer):
     поверх обложки включается <video>, потом основная часть
     ======================================================= */
  function playTrailer(src, duration, cover, done) {
    src = String(src || "").trim();
    if (!src) { done(); return false; }

    var video = document.createElement("video");
    video.className = "wp-ss-trailer";
    video.src = src;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "true");
    video.playsInline = true;
    video.controls = false;
    video.removeAttribute("controls");
    video.muted = true;                 /* тихо: переход к видео без звука */
    video.setAttribute("muted", "");
    video.autoplay = true;
    video.setAttribute("autoplay", "");

    /* постер = текущее фото обложки («оживает» эта картинка) */
    if (cover) {
      var poster = cover.querySelector(".hero__bg img, img.contentBackground, img");
      var posterSrc = poster ? (poster.getAttribute("src") || "") : "";
      if (posterSrc) video.setAttribute("poster", posterSrc);
    }

    document.body.appendChild(video);
    if (cover) cover.classList.add("wp-cover-out", "is-trailer-handoff");

    var finished = false;
    var removed = false;
    var safety = null;

    function cleanupVideo() {
      if (removed) return;
      removed = true;
      try { video.pause(); } catch (e) {}
      if (video.parentNode) video.parentNode.removeChild(video);
    }

    function finish() {
      if (finished) return;
      finished = true;
      if (safety) { clearTimeout(safety); safety = null; }
      cleanupVideo();
      done();
    }

    video.addEventListener("ended", finish);
    video.addEventListener("error", finish);

    /* подстраховка: не зависнуть, если 'ended' не придёт */
    var durMs = (isFinite(duration) && duration > 0 ? duration * 1000 : 30000) + 400;
    safety = window.setTimeout(finish, durMs);

    var playResult = video.play();
    if (playResult && typeof playResult.catch === "function") {
      playResult.catch(function () { /* ждём ended/подстраховку */ });
    }

    return true;
  }

  /* =======================================================
     сердечки, вылетающие из кнопки «Открыть приглашение»
     (по мотивам initStartscreenSparkles шаблона invent:
      из #buttonWrapper периодически вылетают sparkle-heart)
     ======================================================= */
  var heartTimer = null;

  function heartWrap() {
    return document.getElementById("buttonWrapper") ||
      (scrollHint ? scrollHint.parentNode : null);
  }

  function spawnButtonHeart() {
    var wrap = heartWrap();
    if (!wrap) return;
    var h = document.createElement("span");
    h.className = "hero-heart-spark " + (Math.random() < 0.5 ? "heart--yellow" : "heart--white");
    h.setAttribute("aria-hidden", "true");
    var dir = Math.random() < 0.5 ? -1 : 1;
    h.style.setProperty("--x", (dir * (18 + Math.random() * 55)).toFixed(0) + "px");
    h.style.setProperty("--y", (-(28 + Math.random() * 72)).toFixed(0) + "px");  /* вылетает вверх */
    h.style.setProperty("--rot", ((Math.random() * 60) - 30).toFixed(0) + "deg");
    h.style.setProperty("--scale", (0.7 + Math.random() * 0.9).toFixed(2));
    var dur = 1.0 + Math.random() * 0.8;
    h.style.setProperty("--dur", dur.toFixed(2) + "s");
    h.style.fontSize = (11 + Math.random() * 9).toFixed(0) + "px";
    wrap.appendChild(h);
    window.setTimeout(function () { if (h.parentNode) h.parentNode.removeChild(h); }, dur * 1000 + 120);
  }

  function burstHearts(count) {
    if (reduceMotionNow()) return;
    var n = count || 8;
    for (var i = 0; i < n; i++) spawnButtonHeart();
  }

  function initButtonHearts() {
    if (heartTimer || reduceMotionNow()) return;
    if (!heartWrap()) return;
    /* сразу несколько + периодически */
    burstHearts(5);
    heartTimer = window.setInterval(spawnButtonHeart, 400);   /* как в шаблоне: каждые 400 мс */
  }

  function stopButtonHearts() {
    if (heartTimer) { window.clearInterval(heartTimer); heartTimer = null; }
  }

  var invitationOpened = false;

  function openInvitation(event) {
    if (event) event.preventDefault();
    if (invitationOpened) return;
    invitationOpened = true;

    if (scrollHint) scrollHint.setAttribute("aria-disabled", "true");
    burstHearts(10);      /* финальный «залп» сердечек из кнопки */
    stopButtonHearts();   /* остановить периодическую эмиссию */

    var revealMain = function () {
      /* показать основную часть */
      if (pageEl) pageEl.classList.remove("wp-cover-mode");
      document.body.classList.remove("wp-cover-locked");
      if (heroEl) heroEl.classList.add("wp-cover-gone");

      window.scrollTo({ top: 0, left: 0, behavior: "instant" });

      /* красивая анимация появления основной части */
      playEntrance(pageEl);
    };

    if (!heroEl) { revealMain(); return; }
    if (reduceMotionNow()) { revealMain(); return; }

    /* видео-переход, если задан data-trailer-src («оживляется картинка в видео») */
    var trailerSrc = (heroEl.getAttribute("data-trailer-src") || "").trim();
    var trailerDuration = parseFloat(heroEl.getAttribute("data-trailer-duration"));

    if (trailerSrc) {
      /* обложка тает, поверх включается видео, ПОТОМ основная часть */
      playTrailer(trailerSrc, trailerDuration, heroEl, revealMain);
      return;
    }

    /* без видео: обложка тает (fadeOut 300ms) и слегка увеличивается */
    heroEl.classList.add("wp-cover-out");
    window.setTimeout(revealMain, 320);
  }

  /* включаем режим стартового экрана только если есть JS + движение разрешено */
  if (pageEl && heroEl && scrollHint && !reduceMotionNow()) {
    scrollHint.addEventListener("click", openInvitation);
    pageEl.classList.add("wp-cover-mode");
    document.body.classList.add("wp-cover-locked");
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    initButtonHearts();   /* сердечки вылетают из кнопки */
  } else if (scrollHint) {
    /* без анимации оставляем обычный переход по якорю */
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
