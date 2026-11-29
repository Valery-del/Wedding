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
})();
