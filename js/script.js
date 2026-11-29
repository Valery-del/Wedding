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
  var weddingDate = "2027-08-28T15:00:00+03:00";
  var countdowns = Array.prototype.slice.call(document.querySelectorAll(".countdown[data-date], #countdown"));

  var countdownForms = {
    weeks: ["неделя", "недели", "недель"],
    days: ["день", "дня", "дней"],
    hours: ["час", "часа", "часов"],
    minutes: ["минута", "минуты", "минут"],
    seconds: ["секунда", "секунды", "секунд"]
  };

  var countdownPlural = function (n, list) {
    var m10 = n % 10;
    var m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return list[0];
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return list[1];
    return list[2];
  };

  countdowns.forEach(function (countdown) {
    var wd = countdown.getAttribute("data-date") || weddingDate;
    var target = new Date(wd).getTime();
    var forms = countdownForms;

    var setUnit = function (unit, value) {
      var cell = countdown.querySelector('[data-unit="' + unit + '"]');
      if (!cell) return;
      var num = cell.querySelector(".countdown__num");
      var label = cell.querySelector(".countdown__label");
      if (num) num.textContent = String(value).padStart(2, "0");
      if (label) label.textContent = countdownPlural(value, forms[unit]);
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
  });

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
     СВАДЕБНОЕ РАСПИСАНИЕ: сердечко по изогнутой линии
     - при скролле вниз едет вниз, при скролле вверх — обратно вверх;
     - цветная полоска (stroke-dashoffset) заполняется по позиции;
     - позиция обратима (зависит от scrollY, а не от истории).
     ======================================================= */
  (function initScheduleHeart() {
    var section = document.getElementById("schedule");
    var track = document.getElementById("scheduleTrack");
    var heart = document.getElementById("schedHeart");
    var progress = document.getElementById("schedProgress");
    var linePath = document.getElementById("schedLine");
    if (!section || !track || !heart || !progress) return;
    if (reduceMotionNow()) {
      /* без анимации: показать заполненную полоску */
      progress.style.strokeDashoffset = "0";
      return;
    }

    var lineLength = 1;
    try { lineLength = linePath.getTotalLength() || 1; } catch (e) { lineLength = 1; }

    var lastScrollY = window.scrollY || window.pageYOffset || 0;
    var direction = 1;                 /* 1 = вниз, -1 = вверх */
    var rafId = null;
    var targetProgress = 0;
    var currentProgress = 0;

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    function computeProgress() {
      var rect = track.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 1;
      /* 0 когда блок только входит снизу, 1 когда он прошёл вверх */
      var total = rect.height + vh;
      var p = (vh - rect.top) / total;
      return clamp(p, 0, 1);
    }

    function pointAt(p) {
      var len = clamp(p, 0, 1) * lineLength;
      var pt;
      try { pt = linePath.getPointAtLength(len); }
      catch (e) { pt = { x: 50, y: p * 100 }; }
      return pt;
    }

    function render() {
      rafId = null;
      /* плавное сглаживание, но направление сохраняется (обратимо) */
      currentProgress += (targetProgress - currentProgress) * 0.18;
      if (Math.abs(targetProgress - currentProgress) < 0.0008) currentProgress = targetProgress;

      var p = clamp(currentProgress, 0, 1);
      var pt = pointAt(p);

      /* точка в координатах viewBox 0..100 -> проценты контейнера */
      var xPct = clamp(pt.x / 100, 0, 1) * 100;
      var yPct = clamp(pt.y / 100, 0, 1) * 100;

      heart.style.left = xPct.toFixed(2) + "%";
      heart.style.top = yPct.toFixed(2) + "%";
      heart.style.transform = "translate(-50%,-50%)";

      progress.style.strokeDashoffset = (1 - p).toFixed(4);

      if (Math.abs(targetProgress - currentProgress) > 0.0008) schedule();
    }

    function schedule() { if (rafId == null) rafId = window.requestAnimationFrame(render); }

    function onScroll() {
      var y = window.scrollY || window.pageYOffset || 0;
      var dy = y - lastScrollY;
      if (dy > 0) direction = 1;         /* скролл вниз -> сердечко вниз */
      else if (dy < 0) direction = -1;   /* скролл вверх -> сердечко вверх */
      lastScrollY = y;
      targetProgress = computeProgress();
      schedule();
    }

    function onResize() { targetProgress = computeProgress(); schedule(); }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    /* инициализация */
    targetProgress = computeProgress();
    currentProgress = targetProgress;
    render();
  })();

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

  /* =======================================================
     КАЛЕНДАРЬ АВГУСТА с выделенным 28 числом (сердечко)
     ======================================================= */
  (function renderCalendar() {
    var cal = document.getElementById("calendar");
    var grid = document.getElementById("calendarGrid");
    if (!cal || !grid) return;
    var iso = cal.getAttribute("data-date") || "2027-08-28";
    var parts = iso.split("-");
    var year = parseInt(parts[0], 10) || 2027;
    var month = (parseInt(parts[1], 10) || 8) - 1;   /* август */
    var markDay = parseInt(parts[2], 10) || 28;

    var first = new Date(year, month, 1);
    var daysInMonth = new Date(year, month + 1, 0).getDate();
    /* Monday-first: 0=Пн ... 6=Вс */
    var startDow = (first.getDay() + 6) % 7;

    var html = "";
    for (var i = 0; i < startDow; i++) html += '<span class="muted"></span>';
    for (var d = 1; d <= daysInMonth; d++) {
      var cls = "";
      if (d === markDay) cls = "mark";
      html += '<span class="' + cls + '">' + (d === markDay ? "" : d) + "</span>";
    }
    grid.innerHTML = html;

    var head = cal.querySelector(".calendar__month");
    if (head) {
      var months = ["Январь","Февраль","Март","Апрель","Май","Июнь","Июль","Август","Сентябрь","Октябрь","Ноябрь","Декабрь"];
      head.textContent = months[month] + " " + year;
    }
  })();

  /* =======================================================
     SAVE THE DATE: 3 фото zoom-out + цифры снизу-вверх + блеск
     (каскад слева направо, цифры чуть позже фото; обратимо не нужно)
     ======================================================= */
  (function initSavedate() {
    var photos = Array.prototype.slice.call(document.querySelectorAll(".savedate__photo"));
    if (!photos.length) return;

    function revealAll() {
      photos.forEach(function (fig) {
        fig.classList.add("is-in");
        var num = fig.querySelector(".savedate__num");
        if (num) num.classList.add("is-in");
      });
    }

    if (reduceMotionNow() || !("IntersectionObserver" in window)) { revealAll(); return; }

    photos.forEach(function (fig, i) {
      var delay = (i * 0.12).toFixed(2);            /* каскад слева направо */
      fig.style.setProperty("--sd-delay", delay + "s");
      var num = fig.querySelector(".savedate__num");
      if (num) num.style.setProperty("--num-delay", (parseFloat(delay) + 0.18).toFixed(2) + "s");  /* цифры чуть позже */
    });

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var fig = entry.target;
        fig.classList.add("is-in");
        var num = fig.querySelector(".savedate__num");
        if (num) num.classList.add("is-in");
        io.unobserve(fig);
      });
    }, { threshold: 0.25, rootMargin: "0px 0px -6% 0px" });

    photos.forEach(function (fig) { io.observe(fig); });
  })();

  /* =======================================================
     SCROLL-PARALLAX для фона новой секции #loveSplit:
     паттерн-фон плавно смещается по вертикали в направлении прокрутки
     (scroll + requestAnimationFrame + background-position-y).
     ======================================================= */
  (function initLoveParallax() {
    var section = document.getElementById("loveSplit");
    var bg = document.getElementById("loveParallaxBg");
    if (!section || !bg) return;
    if (reduceMotionNow()) return;          /* уважаем prefers-reduced-motion */

    var ticking = false;
    var speed = 0.22;                        /* сила параллакса */
    var basePx = 0;                          /* стартовое смещение фона */

    function update() {
      ticking = false;
      var rect = section.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 1;
      /* прогресс прохождения секции; +при скролле вниз -> фон вниз, -при скролле вверх -> фон вверх */
      var center = rect.top + rect.height / 2;
      var offsetFromCenter = (vh / 2) - center;     /* >0 когда секция ниже центра */
      var shift = offsetFromCenter * speed;          /* в направлении прокрутки */
      bg.style.backgroundPositionY = (basePx + shift).toFixed(1) + "px";
    }

    function onScroll() { if (!ticking) { ticking = true; window.requestAnimationFrame(update); } }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });
    update();
  })();

  /* =======================================================
     НОВАЯ ФИНАЛЬНАЯ СЕКЦИЯ #savedayFinal: scroll-reveal ONCE.
     Элементы скрыты (.sd-anim opacity:0), появляются ТОЛЬКО когда
     докрутили до них (IntersectionObserver once / .sd-in), не при загрузке.
     ======================================================= */
  (function initSavedayFinal() {
    var section = document.getElementById("savedayFinal");
    if (!section) return;
    var items = Array.prototype.slice.call(section.querySelectorAll(".sd-anim"));
    if (!items.length) return;

    function showAll() { items.forEach(function (el) { el.classList.add("sd-in"); }); }

    if (reduceMotionNow() || !("IntersectionObserver" in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;      /* только когда попали в область видимости */
        entry.target.classList.add("sd-in");
        io.unobserve(entry.target);             /* once */
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    items.forEach(function (el) { io.observe(el); });
  })();

  /* =======================================================
     НОВАЯ СЕКЦИЯ #waitCal: scroll-reveal ONCE (только при прокрутке до блока)
     ======================================================= */
  (function initWaitCal() {
    var section = document.getElementById("waitCal");
    if (!section) return;
    var items = Array.prototype.slice.call(section.querySelectorAll(".wc-anim"));
    if (!items.length) return;

    function showAll() { items.forEach(function (el) { el.classList.add("wc-in"); }); }

    if (reduceMotionNow() || !("IntersectionObserver" in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("wc-in");
        io.unobserve(entry.target);   /* once */
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    items.forEach(function (el) { io.observe(el); });
  })();

  /* =======================================================
     НОВАЯ СЕКЦИЯ «КОНТАКТЫ» (#contactsNew): scroll-reveal ONCE
     zoom-out 0.5s; срабатывает только при прокрутке до блока; один раз.
     (добавлено в конец; существующий код не изменён)
     ======================================================= */
  (function initContactsNew() {
    var section = document.getElementById("contactsNew");
    if (!section) return;
    var items = Array.prototype.slice.call(section.querySelectorAll(".cn-anim"));
    if (!items.length) return;

    /* CSS скрывает элементы только когда активен JS (html.cn-js) */
    document.documentElement.classList.add("cn-js");

    function showAll() { items.forEach(function (el) { el.classList.add("cn-in"); }); }

    /* анимации НЕ срабатывают при открытии страницы — только когда докрутили до блока; один раз */
    if (reduceMotionNow() || !("IntersectionObserver" in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("cn-in");
        io.unobserve(entry.target);   /* once */
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    items.forEach(function (el) { io.observe(el); });
  })();

  /* =======================================================
     НОВАЯ СЕКЦИЯ С ВИДЕО (#videoWide): надёжный автозапуск
     autoplay + loop + muted + playsinline уже стоят в разметке;
     здесь — JS-страховка (muted + play), без изменений старого кода.
     (добавлено в конец; существующий код не изменён)
     ======================================================= */
  (function initVideoWide() {
    var section = document.getElementById("videoWide");
    if (!section) return;
    var video = section.querySelector("video");
    if (!video) return;

    video.muted = true;   /* автозапуск без звука */

    function tryPlay() {
      try {
        var p = video.play();
        if (p && typeof p.catch === "function") p.catch(function () {});
      } catch (e) {}
    }

    video.addEventListener("canplay", tryPlay);
    video.addEventListener("loadedmetadata", tryPlay);

    if ("IntersectionObserver" in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) { if (entry.isIntersecting) tryPlay(); });
      }, { threshold: 0.1 });
      io.observe(video);
    } else {
      tryPlay();
    }

    /* повторный старт при снятии режима обложки (wp-cover-mode) */
    var page = document.querySelector(".page");
    if (page && "MutationObserver" in window) {
      var mo = new MutationObserver(function () {
        if (!page.classList.contains("wp-cover-mode")) tryPlay();
      });
      mo.observe(page, { attributes: true, attributeFilter: ["class"] });
    }

    tryPlay();
  })();

  /* =======================================================
     НОВАЯ СЕКЦИЯ (#rsvpNew): scroll-reveal ONCE + рабочий обратный отсчёт
     все анимации — строго один раз при прокрутке до каждого элемента (IntersectionObserver);
     отсчёт до 2027-08-28T15:00:00+03:00, 5 колонок (недель/дней/часов/минут/секунд), обновление каждую секунду.
     (добавлено в конец; существующий код не изменён)
     ======================================================= */
  (function initRsvpNew() {
    var section = document.getElementById("rsvpNew");
    if (!section) return;

    /* ---- 1) scroll-reveal: один раз на каждый элемент ---- */
    var items = Array.prototype.slice.call(section.querySelectorAll(".cnr-anim"));

    /* CSS скрывает элементы только когда активен JS (html.cnr-js) */
    document.documentElement.classList.add("cnr-js");

    function showAll() { items.forEach(function (el) { el.classList.add("cnr-in"); }); }

    if (reduceMotionNow() || !("IntersectionObserver" in window)) {
      showAll();
    } else {
      var rev = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;        /* только при прокрутке до блока */
          entry.target.classList.add("cnr-in");
          rev.unobserve(entry.target);              /* один раз */
        });
      }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
      items.forEach(function (el) { rev.observe(el); });
    }

    /* ---- 2) рабочий обратный отсчёт (свой, НЕ пересекается с существующим .countdown) ---- */
    var cd = section.querySelector("#cnrCountdown") || section.querySelector(".cnr__countdown");
    if (!cd) return;

    var target = new Date(cd.getAttribute("data-date") || "2027-08-28T15:00:00+03:00").getTime();
    if (isNaN(target)) target = new Date("2027-08-28T15:00:00+03:00").getTime();

    function pad(n) { return String(n).padStart(2, "0"); }

    function setUnit(unit, value) {
      var cell = cd.querySelector('[data-unit="' + unit + '"]');
      if (!cell) return;
      var num = cell.querySelector(".cnr__num");
      if (num) num.textContent = pad(value);
    }

    function tick() {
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
    }

    tick();
    window.setInterval(tick, 1000);
  })();

  /* =======================================================
     ДВУХЭТАПНОЕ ПОДТВЕРЖДЕНИЕ + АНКЕТА ГОСТЯ (триггер #openRsvpBtn)
     Шаг 1: модалка #cnrModal (Имя/Фамилия/телефон + код страны BY/RU)
     Шаг 2: #cnrStep2 (зелёная плашка + анкета) + лёгкое конфетти + localStorage
     (добавлено в конец; существующий код, включая #rsvpForm и initRsvpNew, не изменён)
     ======================================================= */
  (function initCnrRsvp() {
    var STORAGE_KEY = "cnrRsvp";

    var openBtn = document.getElementById("openRsvpBtn");
    var modal = document.getElementById("cnrModal");
    var modalForm = document.getElementById("cnrModalForm");
    var nameInput = document.getElementById("cnrName");
    var surnameInput = document.getElementById("cnrSurname");
    var phoneInput = document.getElementById("cnrPhone");
    var countrySel = document.getElementById("cnrPhoneCountry");
    var opSel = document.getElementById("cnrPhoneOp");
    var hintEl = document.getElementById("cnrPhoneHint");
    var step2 = document.getElementById("cnrStep2");
    var cancelBtn = document.getElementById("cnrCancelBtn");
    var form = document.getElementById("cnrForm");
    var formMsg = document.getElementById("cnrFormMsg");
    var plus1Fields = document.getElementById("cnrPlus1Fields");
    var formCard = document.getElementById("cnrFormCard");
    var savedMsg = document.getElementById("cnrSavedMsg");
    var editBtn = document.getElementById("cnrEditBtn");

    if (!openBtn || !modal || !modalForm || !step2) return;

    /* ---------- localStorage ---------- */
    function readStore() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); } catch (e) { return null; } }
    function writeStore(v) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(v)); } catch (e) {} }
    function clearStore() { try { localStorage.removeItem(STORAGE_KEY); } catch (e) {} }

    /* ---------- модалка ---------- */
    function openModal() {
      modal.hidden = false;
      document.body.classList.add("cnr-modal-open");
      if (nameInput) { try { nameInput.focus(); } catch (e) {} }
    }
    function closeModal() {
      modal.hidden = true;
      document.body.classList.remove("cnr-modal-open");
    }

    openBtn.addEventListener("click", function (event) { event.preventDefault(); openModal(); });
    modal.addEventListener("click", function (event) {
      var t = event.target;
      if (t && t.hasAttribute && t.hasAttribute("data-cnr-close")) closeModal();
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && !modal.hidden) closeModal();
    });

    /* ---------- выбор кода страны / оператора ---------- */
    function digits(s) { return String(s || "").replace(/\D+/g, ""); }

    function syncPhoneCountry() {
      if (!countrySel || !opSel || !phoneInput) return;
      var isRU = countrySel.value === "RU";
      opSel.hidden = isRU;                       /* код оператора только для Беларуси */
      if (isRU) {
        phoneInput.placeholder = "XXX XXX-XX-XX";
        if (hintEl) hintEl.textContent = "Россия +7 XXX XXX-XX-XX";
      } else {
        phoneInput.placeholder = "XXX-XX-XX";
        if (hintEl) hintEl.textContent = "Беларусь +375 (29/33/44/25) XXX-XX-XX · выбранный код +375 (" + opSel.value + ")";
      }
    }
    if (countrySel) countrySel.addEventListener("change", syncPhoneCountry);
    if (opSel) opSel.addEventListener("change", syncPhoneCountry);
    syncPhoneCountry();

    /* собрать телефон */
    function readPhone() {
      var country = countrySel ? countrySel.value : "BY";
      var num = digits(phoneInput ? phoneInput.value : "");
      if (country === "RU") return { country: "RU", operator: null, full: "+7" + num, national: num, raw: phoneInput ? phoneInput.value : "" };
      var op = opSel ? opSel.value : "29";
      return { country: "BY", operator: op, full: "+375" + op + num, national: num, raw: phoneInput ? phoneInput.value : "" };
    }

    /* ---------- ШАГ 1 -> ШАГ 2 ---------- */
    function confirmRsvp(info) {
      var saved = readStore() || {};
      var state = {
        status: "confirmed",
        name: info.name,
        surname: info.surname,
        phone: info.phone,
        answers: saved.answers || null,
        submitted: !!saved.submitted,
        confirmedAt: new Date().toISOString()
      };
      writeStore(state);

      closeModal();
      openBtn.hidden = true;                     /* пока подтверждено — прячем исходную кнопку */
      showStep2(state);
      fireConfetti();

      /* точка подключения: отправка подтверждения в Telegram-бот / Google Таблицу (пока no-op) */
      sendToTelegramOrSheet(buildConfirmPayload(state));
    }

    modalForm.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = nameInput ? nameInput.value.trim() : "";
      var surname = surnameInput ? surnameInput.value.trim() : "";
      var phone = readPhone();

      if (!name || !surname) {                   /* Имя/Фамилия обязательны */
        if (!name && nameInput) nameInput.focus();
        else if (surnameInput) surnameInput.focus();
        return;
      }
      var need = phone.country === "RU" ? 10 : 7;
      if (phone.national.length < need) { if (phoneInput) phoneInput.focus(); return; }   /* телефон обязателен */

      confirmRsvp({ name: name, surname: surname, phone: phone });
    });

    /* ---------- ШАГ 2: плашка + анкета ---------- */
    function showStep2(state) {
      step2.hidden = false;
      if (form) restoreAnswers(form, (state && state.answers) || null);
      if (formMsg) formMsg.hidden = true;
    }

    if (cancelBtn) cancelBtn.addEventListener("click", function () {
      clearStore();                              /* очистить статус */
      step2.hidden = true;                       /* скрыть анкету + зелёную плашку */
      openBtn.hidden = false;                    /* вернуть исходную кнопку «Подтвердить» */
      if (form) form.reset();
      if (plus1Fields) plus1Fields.hidden = true;
      if (formMsg) formMsg.hidden = true;
      if (formCard) { formCard.hidden = false; formCard.classList.remove("cnr-form-card--out"); }   /* снова показать анкету */
      if (savedMsg) savedMsg.hidden = true;      /* скрыть «Ваши ответы сохранены!» */
      if (editBtn) editBtn.hidden = true;        /* скрыть «Изменить анкету» */
    });

    /* +1: при «Да» плавно показать поля спутника */
    if (form) form.addEventListener("change", function (event) {
      var t = event.target;
      if (t && t.name === "plus1" && plus1Fields) plus1Fields.hidden = (t.value !== "Да");
    });

    function collectAnswers() {
      if (!form) return {};
      function val(n) { var el = form.querySelector('input[name="' + n + '"]:checked'); return el ? el.value : null; }
      function getAll(n) { var els = form.querySelectorAll('input[name="' + n + '"]:checked'); return Array.prototype.map.call(els, function (el) { return el.value; }); }
      function txt(n) { var el = form.querySelector('[name="' + n + '"]'); return el ? el.value.trim() : ""; }
      var plus1 = val("plus1");
      return {
        transfer: val("transfer"),
        food: val("food"),
        alcohol: getAll("alcohol"),               /* множественный выбор: массив */
        plus1: plus1,
        plus1Name: plus1 === "Да" ? txt("plus1Name") : "",
        plus1Surname: plus1 === "Да" ? txt("plus1Surname") : ""
      };
    }

    function restoreAnswers(formEl, answers) {
      if (!answers) return;
      ["transfer", "food", "alcohol", "plus1"].forEach(function (n) {
        var sel = answers[n];
        var match = Array.isArray(sel) ? sel : (sel != null ? [sel] : []);   /* алкоголь — массив */
        var inputs = formEl.querySelectorAll('input[name="' + n + '"]');
        Array.prototype.forEach.call(inputs, function (inp) { inp.checked = match.indexOf(inp.value) !== -1; });
      });
      function setTxt(n, v) { var el = formEl.querySelector('[name="' + n + '"]'); if (el) el.value = v || ""; }
      setTxt("plus1Name", answers.plus1Name);
      setTxt("plus1Surname", answers.plus1Surname);
      if (plus1Fields) plus1Fields.hidden = !(answers.plus1 === "Да");
    }

    if (form) form.addEventListener("submit", function (event) {
      event.preventDefault();
      var answers = collectAnswers();

      var s = readStore() || {};
      s.status = "confirmed";
      s.answers = answers;
      s.submitted = true;
      s.answersAt = new Date().toISOString();
      writeStore(s);                             /* сохранить в localStorage */

      if (formMsg) formMsg.hidden = false;       /* «ответы сохранены» */

      /* точка подключения: отправка анкеты в Telegram-бот / Google Таблицу (пока no-op) */
      sendToTelegramOrSheet(buildAnswersPayload(s));

      showSavedView();                           /* свернуть анкету + «Ваши ответы сохранены!» + «Изменить анкету» */
    });

    /* сохранённый вид: скрыть карточку-анкету, показать сообщение + «Изменить анкету» внутри зелёной плашки */
    function showSavedView() {
      if (formCard) {
        formCard.classList.add("cnr-form-card--out");      /* плавное сворачивание */
        window.setTimeout(function () { formCard.hidden = true; formCard.classList.remove("cnr-form-card--out"); }, 420);
      }
      if (savedMsg) savedMsg.hidden = false;               /* «Ваши ответы сохранены!» */
      if (editBtn) editBtn.hidden = false;                 /* «Изменить анкету» */
    }

    /* «Изменить анкету»: снова открыть анкету со всеми ранее выбранными ответами */
    if (editBtn) editBtn.addEventListener("click", function () {
      if (formCard) { formCard.hidden = false; formCard.classList.remove("cnr-form-card--out"); }
      if (savedMsg) savedMsg.hidden = true;
      editBtn.hidden = true;
      if (formMsg) formMsg.hidden = true;
      var s = readStore();
      if (form && s) restoreAnswers(form, s.answers || null);   /* восстановить ранее выбранные ответы */
    });

    /* ---------- восстановление статуса при обновлении страницы ---------- */
    function restoreCnrState() {
      var s = readStore();
      if (s && s.status === "confirmed") {
        openBtn.hidden = true;
        showStep2(s);
        if (s.submitted) {                       /* ответы уже отправлены → сохранённый вид */
          if (formCard) formCard.hidden = true;
          if (savedMsg) savedMsg.hidden = false;
          if (editBtn) editBtn.hidden = false;
        }
      }
    }
    restoreCnrState();

    /* ---------- 3) каждый блок вопроса: плавный fade-up 0.5s при попадании в область видимости, один раз ---------- */
    (function initCnrQuestions() {
      var questions = Array.prototype.slice.call(step2.querySelectorAll(".cnr-q"));
      if (!questions.length) return;
      questions.forEach(function (el) { el.classList.add("cnr-q-anim"); });
      function reveal(el) { el.classList.add("cnr-q-in"); }
      if (reduceMotionNow() || !("IntersectionObserver" in window)) { questions.forEach(reveal); return; }
      var qrev = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          reveal(entry.target);
          qrev.unobserve(entry.target);                 /* один раз */
        });
      }, { threshold: 0.15, rootMargin: "0px 0px -5% 0px" });
      questions.forEach(function (el) { qrev.observe(el); });
    })();

    /* ---------- большое долгое конфетти на canvas поверх экрана (салют с левого и правого краёв) ---------- */
    function fireConfetti() {
      if (reduceMotionNow()) return;

      var canvas = document.createElement("canvas");
      canvas.className = "cnr-confetti-canvas";
      canvas.setAttribute("aria-hidden", "true");
      canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:9999;";
      document.body.appendChild(canvas);

      var ctx = canvas.getContext("2d");
      if (!ctx) { if (canvas.parentNode) canvas.parentNode.removeChild(canvas); return; }

      var dpr = window.devicePixelRatio || 1;
      var W = window.innerWidth || document.documentElement.clientWidth || 360;
      var H = window.innerHeight || document.documentElement.clientHeight || 600;
      canvas.width = Math.floor(W * dpr); canvas.height = Math.floor(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      /* нейтральные оттенки палитры свадьбы: золотистый, бежевый, серый, белый, тёмно-графитовый */
      var colors = ["#d4af37", "#e8d5a3", "#c9a227", "#ede7e1", "#c9c4bc", "#8a837b", "#ffffff", "#47433e", "#f5f0e6"];
      var particles = [];
      var STREAM = 130;                                   /* большой поток с каждой стороны */
      for (var side = 0; side < 2; side++) {
        var fromLeft = (side === 0);
        for (var i = 0; i < STREAM; i++) {
          particles.push({
            x: fromLeft ? -12 : W + 12,
            y: Math.random() * H,                         /* по бокам всей высоты */
            vx: (fromLeft ? 1 : -1) * (3 + Math.random() * 7),
            vy: -4 - Math.random() * 7 + Math.random() * 4,
            ax: (fromLeft ? 1 : -1) * 0.02,
            g: 0.09 + Math.random() * 0.05,
            drag: 0.985 + Math.random() * 0.01,
            size: 5 + Math.random() * 9,
            w: 0.5 + Math.random(),
            rot: Math.random() * Math.PI * 2,
            vr: (Math.random() - 0.5) * 0.32,             /* плавное кручение */
            color: colors[(Math.random() * colors.length) | 0],
            shape: Math.random() < 0.5 ? "rect" : "circle"
          });
        }
      }

      var DURATION = 4800;                                /* ~4–5 секунд */
      var start = (window.performance && performance.now) ? performance.now() : Date.now();

      function frame(now) {
        var t = now - start;
        ctx.clearRect(0, 0, W, H);

        for (var i = particles.length - 1; i >= 0; i--) {
          var p = particles[i];
          p.vx = (p.vx + p.ax) * p.drag;
          p.vy = p.vy + p.g;
          p.x += p.vx; p.y += p.vy; p.rot += p.vr;

          var alpha = 1;
          if (t > DURATION - 900) alpha = Math.max(0, 1 - (t - (DURATION - 900)) / 900);   /* мягкое осыпание */

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(p.x, p.y); ctx.rotate(p.rot); ctx.fillStyle = p.color;
          if (p.shape === "circle") { ctx.beginPath(); ctx.arc(0, 0, p.size * 0.5, 0, Math.PI * 2); ctx.fill(); }
          else { ctx.fillRect(-p.size * 0.5, -p.size * 0.5 * p.w, p.size, p.size * p.w); }
          ctx.restore();
        }

        if (t < DURATION) { window.requestAnimationFrame(frame); }
        else { ctx.clearRect(0, 0, W, H); if (canvas.parentNode) canvas.parentNode.removeChild(canvas); }
      }
      window.requestAnimationFrame(frame);
    }

    /* ---------- понятные полезные нагрузки ---------- */
    function buildConfirmPayload(state) {
      return {
        type: "rsvp_confirm",
        status: "confirmed",
        name: state.name || "",
        surname: state.surname || "",
        fullName: ((state.name || "") + " " + (state.surname || "")).trim(),
        phone: state.phone ? {
          country: state.phone.country || null,
          operator: state.phone.operator || null,
          full: state.phone.full || null,
          national: state.phone.national || null
        } : null,
        confirmedAt: state.confirmedAt || null
      };
    }

    function buildAnswersPayload(state) {
      return {
        type: "guest_questionnaire",
        status: "confirmed",
        name: state.name || "",
        surname: state.surname || "",
        fullName: ((state.name || "") + " " + (state.surname || "")).trim(),
        phone: state.phone || null,
        answers: state.answers || {},
        submitted: !!state.submitted,
        answersAt: state.answersAt || null
      };
    }

    /* человекочитаемый текст для будущей отправки (Telegram-сообщение / Google Таблица) */
    function formatCnrPayload(payload) {
      try { return JSON.stringify(payload, null, 2); } catch (e) { return String(payload); }
    }

    /* =======================================================
       sendToTelegramOrSheet(payload) — ПОНЯТНАЯ ТОЧКА ПОДКЛЮЧЕНИЯ.
       Сейчас НИЧЕГО не отправляет (no-op, resolve(payload)).
       Потом подключить сюда отправку (примеры в комментариях).

       1) TELEGRAM-БОТ:
          var TG_TOKEN = "<ВСТАВЬТЕ_ТОКЕН_БОТА>";                 // токен от @BotFather
          var TG_CHAT_ID = "<ВСТАВЬТЕ_CHAT_ID>";                 // id чата/канала
          fetch("https://api.telegram.org/bot" + TG_TOKEN + "/sendMessage", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              chat_id: TG_CHAT_ID,
              text: formatCnrPayload(payload),
              disable_web_page_preview: true
            })
          }).catch(function () {});

       2) GOOGLE ТАБЛИЦА (через Google Apps Script -> веб-приложение):
          var SHEET_URL = "<ВСТАВЬТЕ_URL_GOOGLE_APPS_SCRIPT>";    // .../exec
          fetch(SHEET_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          }).catch(function () {});
       ======================================================= */
    function sendToTelegramOrSheet(payload) {
      /* TODO: подключить отправку в Telegram-бот и/или Google Таблицу (см. комментарии выше). */
      /* данные уже сохранены в localStorage ключом "cnrRsvp". */
      return Promise.resolve(payload);
    }
  })();

  /* =======================================================
     ФИНАЛЬНЫЙ ЗАВЕРШАЮЩИЙ БЛОК (#cnrFinal): scroll-reveal ONCE
     zoom-out 0.5s scale(1.12)->scale(1) + opacity 0->1;
     строго один раз в момент прокрутки до самого конца страницы (IntersectionObserver).
     (добавлено в конец; существующий код не изменён)
     ======================================================= */
  (function initCnrFinal() {
    var block = document.getElementById("cnrFinal");
    if (!block) return;
    var items = Array.prototype.slice.call(block.querySelectorAll(".cnr-final-anim"));
    if (!items.length) return;

    /* CSS скрывает только когда активен JS (html.cnr-final-js) */
    document.documentElement.classList.add("cnr-final-js");

    function showAll() { items.forEach(function (el) { el.classList.add("cnr-final-in"); }); }

    var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;        /* только когда докрутили до конца */
        entry.target.classList.add("cnr-final-in");
        io.unobserve(entry.target);               /* один раз */
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    items.forEach(function (el) { io.observe(el); });
  })();

  /* =======================================================
     НОВЫЙ БЛОК «СВАДЕБНОЕ РАСПИСАНИЕ» (#schedNew)
     1) появление пунктов при скролле (IntersectionObserver, один раз; fade-in + лёгкий выезд);
     2) сердечко ♥ по S-линии по scroll-progress внутри блока + пройденная часть серый→чёрный;
        при скролле вниз вниз по линии, при скролле вверх обратно вверх (обратимо).
     (добавлено в конец; существующий код, включая initScheduleHeart для #schedule, не изменён)
     ======================================================= */
  (function initSchedNew() {
    var section = document.getElementById("schedNew");
    if (!section) return;

    /* ---------- 1) появление пунктов ПРИВЯЗАНО к движению сердечка #schedNewHeart ----------
       (вместо отдельного IntersectionObserver; логика в том же обработчике скролла, где двигается сердечко)
       изначально .schednew__item скрыты; как только progress >= dotProgress[i] - 0.02 -> .is-visible
       (одновременно текст + картинка); при скролле вверх и progress < dotProgress[i] - 0.02 класс снимается. */
    var schedItems = Array.prototype.slice.call(section.querySelectorAll(".schednew__item"));
    document.documentElement.classList.add("schednew-js");
    /* `items` больше не используется отдельным наблюдателем */
    var items = schedItems;

    /* ---------- 2) сердечко по S-линии по scroll-progress ---------- */
    var track = section.querySelector(".schednew__timeline");
    var heart = document.getElementById("schedNewHeart");
    var progress = document.getElementById("schedNewProgress");
    var linePath = document.getElementById("schedNewLine");
    if (!track || !heart || !progress) return;

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    if (reduceMotionNow()) { progress.style.strokeDashoffset = "0"; return; }

    var lineLength = 1;
    try { lineLength = linePath.getTotalLength() || 1; } catch (e) { lineLength = 1; }

    var lastScrollY = window.scrollY || window.pageYOffset || 0;
    var rafId = null;
    var targetProgress = 0;
    var currentProgress = 0;

    function computeProgress() {
      var rect = track.getBoundingClientRect();
      var vh = window.innerHeight || document.documentElement.clientHeight || 1;
      var total = rect.height + vh;
      var p = (vh - rect.top) / total;     /* 0 когда блок входит снизу, 1 когда прошёл вверх */
      return clamp(p, 0, 1);
    }

    function pointAt(p) {
      var len = clamp(p, 0, 1) * lineLength;
      try { return linePath.getPointAtLength(len); } catch (e) { return { x: 50, y: p * 100 }; }
    }

    function render() {
      rafId = null;
      currentProgress += (targetProgress - currentProgress) * 0.18;   /* плавное сглаживание */
      if (Math.abs(targetProgress - currentProgress) < 0.0008) currentProgress = targetProgress;

      var p = clamp(currentProgress, 0, 1);
      var pt = pointAt(p);

      var xPct = clamp(pt.x / 100, 0, 1) * 100;     /* координаты viewBox 0..100 -> % */
      var yPct = clamp(pt.y / 100, 0, 1) * 100;

      heart.style.left = xPct.toFixed(2) + "%";
      heart.style.top = yPct.toFixed(2) + "%";

      /* анимация увеличения сердечка при прохождении через любую из 5 точек-маркеров:
         в радиусе ±2% прогресса от вершины -> scale(1.45) (transition .2s ease), иначе scale(1);
         (дополнительно: можно считать расстояние в px до точки в радиусе 15–20px) */
      var nearDot = false;
      var dps = window.__schedNewDotProgress || [];
      for (var dk = 0; dk < dps.length; dk++) {
        if (Math.abs(p - dps[dk]) < 0.02) { nearDot = true; break; }   /* ±2% прогресса */
      }
      heart.style.transform = "translate(-50%,-50%) scale(" + (nearDot ? 1.45 : 1) + ")";

      /* появление пунктов по мере продвижения сердечка до каждой точки (progress >= dotProgress[i] - 0.02) */
      for (var it = 0; it < schedItems.length; it++) {
        var dotP = (it < dps.length) ? dps[it] : (it / schedItems.length);   /* позиция точки вдоль линии */
        var showItem = p >= dotP - 0.02;
        schedItems[it].classList.toggle("is-visible", showItem);             /* обратимо при скролле вверх */
      }

      progress.style.strokeDashoffset = (1 - p).toFixed(4);   /* пройденная часть → чёрная, синхронно с сердечком */

      if (Math.abs(targetProgress - currentProgress) > 0.0008) schedule();
    }

    function schedule() { if (rafId == null) rafId = window.requestAnimationFrame(render); }

    function onScroll() {
      var y = window.scrollY || window.pageYOffset || 0;
      lastScrollY = y;
      targetProgress = computeProgress();
      schedule();
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    targetProgress = computeProgress();
    currentProgress = targetProgress;
    render();
  })();

  /* =======================================================
     #schedNew: 5 чёрных маркеров `.schednew__curve-dot` строго НА волнистой линии.
     Позиционирование ТОЧНО как у #schedNewHeart: path.getPointAtLength(...) -> point.x/point.y
     -> перевод в проценты от viewBox="0 0 100 100" -> left/top + translate(-50%,-50%).
     Точка каждого пункта: на кривой выбирается точка, ближайшая по вертикали (Y) к центру пункта `.schednew__item`
     (на 5-пиковой синусоиде это и есть вершина изгиба, чередующаяся справа/слева); fallback — 5 вершин по длине.
     (добавлено в конец; движение сердечка #schedNewHeart и всё остальное НЕ изменено)
     ======================================================= */
  (function initSchedNewDots() {
    var section = document.getElementById("schedNew");
    if (!section) return;
    var svg = section.querySelector(".schednew__svg");
    var line = document.getElementById("schedNewLine");
    var timeline = section.querySelector(".schednew__timeline");
    var dots = Array.prototype.slice.call(section.querySelectorAll(".schednew__curve-dot"));
    if (!svg || !line || !timeline || !dots.length) return;

    var VB = 100;   /* viewBox="0 0 100 100" */

    function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

    function place() {
      var total = 0;
      try { total = line.getTotalLength() || 0; } catch (e) { total = 0; }
      if (!total) return;

      var svgRect = svg.getBoundingClientRect();
      var tlRect = timeline.getBoundingClientRect();
      var scaleY = svgRect.height ? (VB / svgRect.height) : 1;   /* px -> единицы viewBox по Y */
      var scaleX = svgRect.width ? (VB / svgRect.width) : 1;
      var originX = svgRect.left;
      var originY = svgRect.top;

      /* сэмплы реальной кривой через getPointAtLength */
      var samples = []; var N = 600;
      for (var i = 0; i <= N; i++) { samples.push(line.getPointAtLength(total * i / N)); }

      /* 5 вершин (peaks) синусоиды: локальные экстремумы по X через getPointAtLength; чередование справа/слева */
      var peaks = []; var dotProgress = [];
      for (var s = 1; s < samples.length - 1; s++) {
        var prev = samples[s - 1], cur = samples[s], nxt = samples[s + 1];
        var isR = cur.x >= prev.x && cur.x >= nxt.x && (cur.x - VB / 2) > 2;   /* правый изгиб */
        var isL = cur.x <= prev.x && cur.x <= nxt.x && (VB / 2 - cur.x) > 2;   /* левый изгиб */
        if (isR || isL) { peaks.push({ p: cur, len: total * s / (samples.length - 1) }); }
      }
      /* оставить ровно 5, чередование; порядок сверху вниз */
      if (peaks.length > 5) { /* сжать до 5 равномерно по длине */ 
        var reduced = [];
        for (var q = 0; q < 5; q++) { reduced.push(peaks[Math.round(q * (peaks.length - 1) / 4)]); }
        peaks = reduced;
      }

      var items = Array.prototype.slice.call(section.querySelectorAll(".schednew__item"));

      dots.forEach(function (dot, idx) {
        /* вертикальный центр пункта в единицах viewBox */
        var targetY = null;
        if (items[idx]) {
          var r = items[idx].getBoundingClientRect();
          targetY = ((r.top + r.height / 2) - originY) * scaleY;
        }

        var chosen;
        if (peaks.length === 5) {
          /* строго НА вершину изгиба через getPointAtLength; чередование справа/слева */
          chosen = peaks[idx % 5].p;
          dotProgress.push(peaks[idx % 5].len / total);
        } else if (targetY == null) {
          /* fallback: 5 вершин по длине кривой */
          var peakT = [0.10, 0.30, 0.50, 0.70, 0.90][idx % 5];
          chosen = line.getPointAtLength(total * peakT);
          dotProgress.push(peakT);
        } else {
          /* на кривой: точка с минимальным |p.y - targetY| (и, при равенстве, ближайшая к пику по X) */
          chosen = samples[0]; var bestD = Infinity;
          for (var k = 0; k < samples.length; k++) {
            var p = samples[k];
            var dy = Math.abs(p.y - targetY);
            /* небольшой тай-брейк к краю (пику) */
            var edge = Math.abs(Math.abs(p.x - VB / 2) ); 
            var score = dy - edge * 0.001;
            if (score < bestD) { bestD = score; chosen = p; }
          }
        }

        var xPct = clamp(chosen.x / VB * 100, 0, 100);
        var yPct = clamp(chosen.y / VB * 100, 0, 100);
        dot.style.left = xPct.toFixed(2) + "%";
        dot.style.top = yPct.toFixed(2) + "%";
        dot.style.transform = "translate(-50%,-50%) scale(1)";
      });

      /* запомнить прогресс вершин для анимации пульсации сердечка */
      dotProgress.sort(function (a, b) { return a - b; });
      window.__schedNewDotProgress = dotProgress.slice(0, 5);
    }

    /* позиции зависят от высоты пунктов и ширины блока -> пересчитываем */
    window.requestAnimationFrame(place);
    window.addEventListener("load", place);
    window.addEventListener("resize", place, { passive: true });
    /* после появления пунктов/шрифтов */
    window.setTimeout(place, 120);
  })();

  /* =======================================================
     НОВЫЙ БЛОК «КОЛЛАЖ-МУДБОРД» (#moodboard): scroll-reveal ONCE
     изначально 5 фото скрыты (opacity:0;translateY(25px)); при скролле вниз выезжают снизу вверх
     (transition opacity/transform .6s ease) + каскадная задержка (0s/.1s/.2s/.3s/.4s через CSS transition-delay);
     собственный IntersectionObserver, `.is-in`, `unobserve`, один раз. (добавлено в конец; существующий код не изменён)
     ======================================================= */
  (function initMoodboard() {
    var board = document.getElementById("moodboard");
    if (!board) return;
    var imgs = Array.prototype.slice.call(board.querySelectorAll(".moodboard__img"));
    if (!imgs.length) return;

    function showAll() { imgs.forEach(function (el) { el.classList.add("is-in"); }); }

    if (reduceMotionNow() || !("IntersectionObserver" in window)) { showAll(); return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-in");
        io.unobserve(entry.target);   /* один раз */
      });
    }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });

    imgs.forEach(function (el) { io.observe(el); });
  })();

  /* =======================================================
     НОВЫЙ ФИНАЛЬНЫЙ БЛОК «ЛОКАЦИЯ» (#locationNew)
     1) scroll-reveal: скрыты (opacity:0;translateY(30px)) -> .is-in (.7s ease, снизу вверх) через IntersectionObserver, один раз;
     2) «Стопка карточек»: CSS 3D transforms + JS; активная сверху (z-index:10,brightness(1),scale(1)rotate(0)),
        предыдущая уходит назад (z-index↓,scale(.92),лёгкий сдвиг вниз/вбок,brightness(.65)),
        следующая влетает слева направо (translateX(-110%) rotate(-12deg) scale(.9)->translateX(0) rotate(0) scale(1), cubic-bezier(.22,1,.36,1));
        свайп touch + drag мышкой + клик по карточке + стрелки + точки; ЗАЦИКЛИВАНИЕ (i+1)%n.
     (добавлено в конец; существующий код не изменён; без тяжёлых библиотек)
     ======================================================= */
  (function initLocation() {
    var section = document.getElementById("locationNew");
    if (!section) return;
    var reduce = reduceMotionNow();

    /* ---------- 1) scroll-reveal ---------- */
    var revealEls = Array.prototype.slice.call(section.querySelectorAll(".loc-reveal"));
    document.documentElement.classList.add("loc-js");
    function revealAll() { revealEls.forEach(function (el) { el.classList.add("is-in"); }); }
    if (reduce || !("IntersectionObserver" in window)) { revealAll(); }
    else {
      var ro = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-in");
          ro.unobserve(entry.target);   /* один раз */
        });
      }, { threshold: 0.18, rootMargin: "0px 0px -8% 0px" });
      revealEls.forEach(function (el) { ro.observe(el); });
    }

    /* ---------- 2) Стопка карточек ---------- */
    var stack = document.getElementById("locStack");
    var cards = stack ? Array.prototype.slice.call(stack.querySelectorAll(".loc__card")) : [];
    if (!stack || !cards.length) return;

    var dotsWrap = document.getElementById("locDots");
    var prevBtn = document.getElementById("locPrev");
    var nextBtn = document.getElementById("locNext");

    var n = cards.length;
    var active = 0;      /* текущая активная */
    var prev = -1;       /* предыдущая (ушедшая назад) */
    var EASE = "cubic-bezier(.22,1,.36,1)";
    var TRANS = "transform .55s " + EASE + ",opacity .55s ease,filter .55s ease";

    cards.forEach(function (card) {
      card.style.willChange = "transform,opacity,filter";
      card.addEventListener("dragstart", function (e) { e.preventDefault(); });
    });

    /* точки-индикаторы */
    var dots = [];
    if (dotsWrap) {
      dotsWrap.innerHTML = "";
      cards.forEach(function (_, i) {
        var dot = document.createElement("button");
        dot.type = "button"; dot.className = "loc__dot"; dot.setAttribute("role", "tab");
        dot.setAttribute("aria-label", "Фото " + (i + 1));
        dot.addEventListener("click", function (e) { e.stopPropagation(); goTo(i); });
        dotsWrap.appendChild(dot); dots.push(dot);
      });
    }
    function syncDots() {
      dots.forEach(function (d, i) { d.classList.toggle("is-active", i === active); d.setAttribute("aria-selected", i === active ? "true" : "false"); });
    }

    function applyBase() {
      cards.forEach(function (card, i) {
        card.style.transition = reduce ? "none" : TRANS;
        if (i === active) {
          card.style.zIndex = "10";                                   /* активное сверху */
          card.style.opacity = "1";
          card.style.filter = "brightness(1)";                        /* яркое */
          card.style.transform = "translateX(0) rotate(0deg) scale(1)";/* ровно */
        } else {
          var isPrev = (i === prev);
          card.style.zIndex = isPrev ? "5" : "1";                     /* понижается z-index */
          card.style.opacity = "1";
          card.style.filter = "brightness(.65)";                      /* затемняется */
          card.style.transform = "translateY(8px) translateX(4px) scale(.92)";  /* сдвиг вниз/вбок + scale(.92) */
        }
      });
      syncDots();
    }

    function goTo(index) {
      index = ((index % n) + n) % n;                                  /* зацикливание */
      if (index === active) return;
      var leaving = cards[prev] || null;
      prev = active; active = index;
      var incoming = cards[active];

      if (!reduce && incoming) {
        /* влетает слева направо с прокручиванием/поворотом */
        incoming.style.transition = "none";
        incoming.style.transform = "translateX(-110%) rotate(-12deg) scale(.9)";
        incoming.style.filter = "brightness(.85)";
        incoming.style.opacity = "1";
        incoming.style.zIndex = "11";
        void incoming.offsetWidth;                                    /* reflow */
        incoming.style.transition = TRANS;
      }
      if (leaving) { /* предыдущее плавно уходит назад за текущую */ }

      applyBase();                                                    /* incoming -> active(translateX0 rotate0 scale1 brightness1 z10) */
    }

    function next() { goTo(active + 1); }
    function prevCard() { goTo(active - 1); }

    if (nextBtn) nextBtn.addEventListener("click", function (e) { e.stopPropagation(); next(); });
    if (prevBtn) prevBtn.addEventListener("click", function (e) { e.stopPropagation(); prevCard(); });

    /* клик по карточке */
    cards.forEach(function (card) { card.addEventListener("click", function () { if (!dragMoved) next(); }); });

    /* ---------- свайп пальцем (touch) ---------- */
    var tStartX = 0, tStartY = 0, tActive = false, dragMoved = false;
    stack.addEventListener("touchstart", function (e) {
      if (!e.touches || !e.touches.length) return;
      tActive = true; dragMoved = false; tStartX = e.touches[0].clientX; tStartY = e.touches[0].clientY;
    }, { passive: true });
    stack.addEventListener("touchmove", function (e) {
      if (!tActive || !e.touches || !e.touches.length) return;
      var dx = e.touches[0].clientX - tStartX, dy = e.touches[0].clientY - tStartY;
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 10) dragMoved = true;
    }, { passive: true });
    stack.addEventListener("touchend", function (e) {
      if (!tActive) return; tActive = false;
      var endX = (e.changedTouches && e.changedTouches.length) ? e.changedTouches[0].clientX : tStartX;
      var dx = endX - tStartX;
      if (Math.abs(dx) > 45) { if (dx < 0) next(); else prevCard(); dragMoved = true; }
      window.setTimeout(function () { dragMoved = false; }, 0);
    }, { passive: true });

    /* ---------- перетаскивание мышкой (drag) ---------- */
    var mDown = false, mStartX = 0;
    stack.addEventListener("mousedown", function (e) { mDown = true; dragMoved = false; mStartX = e.clientX; stack.classList.add("is-dragging"); });
    window.addEventListener("mousemove", function (e) { if (!mDown) return; if (Math.abs(e.clientX - mStartX) > 6) dragMoved = true; });
    window.addEventListener("mouseup", function (e) {
      if (!mDown) return; mDown = false; stack.classList.remove("is-dragging");
      var dx = e.clientX - mStartX;
      if (Math.abs(dx) > 45) { if (dx < 0) next(); else prevCard(); }
      window.setTimeout(function () { dragMoved = false; }, 0);
    });
    /* не дать тексту/изображению «перетаскиваться» браузером + не кликать после драга */
    stack.addEventListener("click", function (e) { if (dragMoved) { e.stopPropagation(); } });

    /* keyboard */
    stack.setAttribute("tabindex", "0");
    stack.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); next(); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); prevCard(); }
    });

    applyBase();
  })();

  /* =======================================================
     ОБЛОЖКА: фоновая музыка (НОВОЕ; существующий код не изменён)
     - клик по «Открыть приглашение» (#openContent_ss): помимо открытия приглашения сразу запускает аудио audio.play();
       (appended-обработчик; существующий openInvitation/scrollHint не модифицируется)
     - скрытый <audio id="bgMusic" src="" loop preload="auto">
     - плавающая маленькая кнопка-иконка звука (position:fixed; z-index:100): пауза/включить обратно.
     ======================================================= */
  (function initCoverMusic() {
    var audio = document.getElementById("bgMusic");
    var openBtn = document.getElementById("openContent_ss");      /* «Открыть приглашение» */
    if (!audio) return;

    /* маленькая плавающая кнопка звука (добавляется один раз) */
    var toggle = document.getElementById("musicToggle");
    if (!toggle) {
      toggle = document.createElement("button");
      toggle.type = "button";
      toggle.id = "musicToggle";
      toggle.className = "music-toggle";
      toggle.setAttribute("aria-label", "Включить/выключить музыку");
      toggle.setAttribute("aria-pressed", "false");
      toggle.innerHTML = "<span class=\"music-toggle__icon\" aria-hidden=\"true\">&#9834;</span>";
      document.body.appendChild(toggle);
    }

    function syncToggle() {
      var playing = !audio.paused && !audio.ended;
      toggle.classList.toggle("is-muted", !playing);
      toggle.setAttribute("aria-pressed", playing ? "true" : "false");
      var icon = toggle.querySelector(".music-toggle__icon");
      if (icon) icon.innerHTML = playing ? "&#9835;" : "&#9834;";   /* ♪ / ♫ (визуально); пауза/вкл */
      toggle.setAttribute("aria-label", playing ? "Поставить музыку на паузу" : "Включить музыку");
    }

    function safePlay() {
      try {
        var p = audio.play();
        if (p && typeof p.catch === "function") p.catch(function () {});   /* автоплей может быть ограничен браузером */
      } catch (e) {}
      syncToggle();
    }
    function safePause() { try { audio.pause(); } catch (e) {} syncToggle(); }

    /* клик по «Открыть приглашение» -> сразу запустить музыку (в дополнение к открытию приглашения) */
    if (openBtn) openBtn.addEventListener("click", function () { safePlay(); });

    /* плавающая кнопка: пауза / включить обратно */
    toggle.addEventListener("click", function (event) {
      event.stopPropagation();
      if (audio.paused) safePlay(); else safePause();
    });

    audio.addEventListener("play", syncToggle);
    audio.addEventListener("pause", syncToggle);
    audio.addEventListener("ended", syncToggle);

    syncToggle();
  })();

  /* =======================================================
     ВЕРХНЯЯ ПАНЕЛЬ (НОВОЕ; существующий код не изменён)
     1) #playBtn: минималистичная SVG-иконка звука #808080 ~20-22px; `!audio.paused` -> ♫ (двойная нота),
        `audio.paused` -> ▶ (Play); клик переключает start/pause (#bgMusic); иконка мгновенно меняется.
        (appended-обработчик; мой initCoverMusic/#musicToggle не модифицируется; `#bgMusic` используется.)
     2) #menuBtn: без обводки-кружка; 3 полоски ~22x16 #808080; плавный морф -> крестик ✕; открытие #topnav.
     3) #topnav: выпадающее меню, 8 пунктов с серыми SVG-иконками («Локация» вместо «Карта»);
        клик -> закрыть меню + крестик->3 полоски + scrollIntoView({behavior:'smooth'}) к реальному id;
        повторный клик по ✕ / клик вне меню -> закрыть.
     ======================================================= */
  (function initTopbar() {
    /* ---------- sound icons ---------- */
    var NOTE_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#808080" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>' +
      /* вторая линия для «двойной ноты» ♫ */
      '<path d="M9 9l12-2"/></svg>';
    var PLAY_SVG = '<svg class="play-fill" viewBox="0 0 24 24" fill="#808080" stroke="none" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>';

    var audio = document.getElementById("bgMusic");
    var playBtn = document.getElementById("playBtn");

    function playing() { return !!(audio && !audio.paused && !audio.ended); }

    function syncPlayIcon() {
      if (!playBtn) return;
      var icon = playBtn.querySelector(".playbtn__icon");
      if (!icon) return;
      if (playing()) {
        icon.innerHTML = NOTE_SVG;                 /* музыка играет -> двойная музыкальная нота ♫ */
        playBtn.setAttribute("aria-pressed", "true");
        playBtn.setAttribute("aria-label", "Поставить музыку на паузу");
      } else {
        icon.innerHTML = PLAY_SVG;                 /* пауза/не играет -> треугольник Play ▶ */
        playBtn.setAttribute("aria-pressed", "false");
        playBtn.setAttribute("aria-label", "Включить музыку");
      }
    }

    function safePlay() { try { var p = audio && audio.play(); if (p && typeof p.catch === "function") p.catch(function () {}); } catch (e) {} syncPlayIcon(); }
    function safePause() { try { if (audio) audio.pause(); } catch (e) {} syncPlayIcon(); }

    if (playBtn) {
      playBtn.addEventListener("click", function (event) {
        event.stopPropagation();
        if (!audio) return;
        if (audio.paused) safePlay(); else safePause();   /* переключение старт/пауза */
      });
    }
    if (audio) {
      audio.addEventListener("play", syncPlayIcon);
      audio.addEventListener("pause", syncPlayIcon);
      audio.addEventListener("ended", syncPlayIcon);
    }

    /* ---------- hamburger menu ---------- */
    var menuBtn = document.getElementById("menuBtn");
    var nav = document.getElementById("topnav");

    /* выносим меню на body: не обрезается `.page{overflow:hidden}`, не перекрывается, не зависит от `.page` stacking + `.wp-cover-mode` */
    if (nav && nav.parentNode !== document.body) { document.body.appendChild(nav); }

    function isMenuOpen() { return !!(nav && !nav.hidden); }

    function openMenu() {
      if (!nav) return;
      nav.hidden = false;
      if (menuBtn) { menuBtn.classList.add("is-open"); menuBtn.setAttribute("aria-expanded", "true"); menuBtn.setAttribute("aria-label", "Закрыть меню"); }
    }
    function closeMenu() {
      if (!nav) return;
      nav.hidden = true;
      if (menuBtn) { menuBtn.classList.remove("is-open"); menuBtn.setAttribute("aria-expanded", "false"); menuBtn.setAttribute("aria-label", "Меню"); }
    }
    function toggleMenu(event) {
      if (event) event.stopPropagation();
      if (isMenuOpen()) closeMenu(); else openMenu();
    }

    if (menuBtn) menuBtn.addEventListener("click", toggleMenu);

    /* клик по пункту -> закрыть меню + плавный скролл к секции */
    if (nav) {
      nav.addEventListener("click", function (event) { event.stopPropagation(); });
      Array.prototype.slice.call(nav.querySelectorAll(".topnav__item")).forEach(function (item) {
        item.addEventListener("click", function () {
          var targetSel = item.getAttribute("data-target");
          closeMenu();                                  /* закрыть меню; крестик -> 3 полоски */
          if (!targetSel) return;
          var targetEl = document.querySelector(targetSel);
          if (targetEl && typeof targetEl.scrollIntoView === "function") {
            targetEl.scrollIntoView({ behavior: "smooth" });   /* плавный скролл к реальному id */
          } else if (targetSel === "#top") {
            window.scrollTo({ top: 0, behavior: "smooth" });
          }
        });
      });
    }

    /* клик вне меню -> закрыть */
    document.addEventListener("click", function (event) {
      if (!isMenuOpen()) return;
      var t = event.target;
      if (nav.contains(t)) return;
      if (menuBtn && (t === menuBtn || menuBtn.contains(t))) return;
      closeMenu();
    });
    /* Esc -> закрыть */
    document.addEventListener("keydown", function (event) { if (event.key === "Escape" && isMenuOpen()) closeMenu(); });

    /* начальное состояние */
    closeMenu();
    syncPlayIcon();
  })();
})();
