(() => {
  document.documentElement.classList.add("has-js");

  const scriptUrl = document.currentScript
    ? new URL(document.currentScript.src, window.location.href)
    : new URL("assets/javascripts/annals.js", document.baseURI);

  const periods = {
    morning: {
      range: [6, 12],
      file: "Telysta&Losalind_Library_day_01"
    },
    afternoon: {
      range: [12, 18],
      file: "Telysta&Losalind_Library_day_02"
    },
    evening: {
      range: [18, 22],
      file: "Telysta&Losalind_Library_night_01"
    },
    night: {
      range: [22, 6],
      file: "Telysta&Losalind_Library_night_02"
    }
  };

  function getCurrentPeriod(hour) {
    return Object.entries(periods).find(([, config]) => {
      const [start, end] = config.range;
      return start < end
        ? hour >= start && hour < end
        : hour >= start || hour < end;
    })?.[0] || "night";
  }

  function revealHero(body) {
    window.requestAnimationFrame(() => body.classList.add("hero-ready"));
  }

  function getHeroImageVariant() {
    if (window.matchMedia("(orientation: portrait)").matches) return "mobile-960";

    const pixelWidth = window.innerWidth * Math.min(window.devicePixelRatio || 1, 2);
    return pixelWidth > 1800 ? "desktop-2560" : "desktop-1600";
  }

  function initializeHero() {
    const hero = document.querySelector("[data-hero]");
    if (!hero || hero.dataset.initialized === "true") return;

    hero.dataset.initialized = "true";
    const needle = hero.querySelector(".needle");
    if (needle) {
      let bearing = 0;
      hero.querySelectorAll(".volume").forEach((link) => {
        const point = () => {
          const angle = parseFloat(link.style.getPropertyValue("--angle"));
          bearing += ((angle - bearing) % 360 + 540) % 360 - 180;
          needle.style.transform = `rotate(${bearing}deg)`;
        };
        link.addEventListener("pointerenter", point);
        link.addEventListener("focus", point);
      });
    }
    const body = document.body;
    const period = document.documentElement.dataset.annalsPeriod
      || getCurrentPeriod(new Date().getHours());
    const variant = document.documentElement.dataset.annalsImageVariant
      || getHeroImageVariant();
    const imageUrl = new URL(
      `../illustration/${periods[period].file}-${variant}.webp`,
      scriptUrl
    );

    Object.keys(periods).forEach((key) => body.classList.remove(`time-${key}`));
    body.classList.add(`time-${period}`);

    const image = new Image();
    image.decoding = "async";
    image.fetchPriority = "high";
    image.src = imageUrl.href;

    const applyImage = () => {
      hero.style.setProperty("--hero-image", `url("${imageUrl.href}")`);
      revealHero(body);
    };

    if (image.complete) applyImage();
    else {
      image.addEventListener("load", applyImage, { once: true });
      image.addEventListener("error", () => revealHero(body), { once: true });
    }

    window.setTimeout(() => revealHero(body), 180);
  }

  function enhanceAccessibility() {
    const searchDialog = document.querySelector(
      '.md-search[role="dialog"]'
    );

    if (searchDialog && !searchDialog.hasAttribute("aria-label")) {
      searchDialog.setAttribute("aria-label", ({ en: "Search", ja: "サイト内検索" })[document.documentElement.lang] || "站内搜索");
    }

    document.querySelectorAll("nav.md-nav[aria-labelledby]").forEach((nav) => {
      const labelId = nav.getAttribute("aria-labelledby");
      const label = labelId ? document.getElementById(labelId) : null;
      if (label?.textContent.trim()) return;

      const title = nav.querySelector(":scope > .md-nav__title");
      const titleText = title?.textContent.trim();
      if (!titleText) return;

      nav.removeAttribute("aria-labelledby");
      nav.setAttribute("aria-label", `导航分组：${titleText}`);
    });

    document.querySelectorAll(".md-tabs__item--active > .md-tabs__link").forEach((link) => {
      link.setAttribute("aria-current", "page");
    });
  }

  let lastSyncedScheme = "";
  let lastSyncedPage = "";

  function synchronizeColorScheme() {
    const scheme = document.body?.dataset.mdColorScheme === "slate"
      ? "slate"
      : "default";
    const pageType = document.documentElement.dataset.annalsPage || "content";
    if (scheme === lastSyncedScheme && pageType === lastSyncedPage) return;
    lastSyncedScheme = scheme;
    lastSyncedPage = pageType;
    const isCover = pageType === "home";
    const themeColor = document.querySelector("meta[data-annals-theme-color]");

    document.documentElement.dataset.annalsScheme = scheme;
    document.documentElement.style.colorScheme = scheme === "slate"
      ? "dark"
      : "light";
    const tokens = getComputedStyle(document.documentElement);
    const canvas = tokens.getPropertyValue("--annals-canvas").trim();
    const chrome = isCover
      ? canvas
      : tokens.getPropertyValue("--annals-header-bg").trim();
    document.documentElement.style.backgroundColor = canvas;
    if (themeColor) themeColor.content = chrome;
  }

  function observeColorScheme() {
    const body = document.body;
    if (!body || body.dataset.annalsSchemeObserver === "true") return;

    body.dataset.annalsSchemeObserver = "true";
    synchronizeColorScheme();

    new MutationObserver(synchronizeColorScheme).observe(body, {
      attributes: true,
      attributeFilter: ["data-md-color-scheme"]
    });
  }

  function restoreScrollPosition(left, top) {
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = "auto";
    window.scrollTo({ left, top, behavior: "auto" });
    root.style.scrollBehavior = previousBehavior;
  }

  function initializePaletteContinuity() {
    document.querySelectorAll('label.md-header__button[for^="__palette_"]').forEach((label) => {
      if (label.dataset.annalsPaletteInitialized === "true") return;
      label.dataset.annalsPaletteInitialized = "true";
      let position = null;

      label.addEventListener("pointerdown", () => {
        position = { left: window.scrollX, top: window.scrollY };
      }, { passive: true });

      label.addEventListener("click", (event) => {
        const saved = position || { left: window.scrollX, top: window.scrollY };
        const input = document.getElementById(label.htmlFor);
        const restore = () => restoreScrollPosition(saved.left, saved.top);

        window.requestAnimationFrame(() => {
          restore();
          if (event.detail > 0 && input === document.activeElement) input.blur();
          window.requestAnimationFrame(restore);
        });
        window.setTimeout(restore, 160);
        position = null;
      });
    });
  }

  function initializeTocCursor() {
    document.querySelectorAll(".md-nav--secondary").forEach((toc) => {
      const cursor = toc.querySelector(":scope > .annals-toc-cursor");
      if (!cursor || toc.dataset.annalsCursorInitialized === "true") return;

      toc.dataset.annalsCursorInitialized = "true";
      let frame = 0;

      const update = () => {
        frame = 0;
        const links = [...toc.querySelectorAll(".md-nav__link[href]")]
          .filter((link) => link.offsetHeight);
        const active = toc.querySelector(".md-nav__link--active") || links[0];
        if (!active) return;

        const tocRect = toc.getBoundingClientRect();
        const activeRect = active.getBoundingClientRect();
        const height = Math.min(18, Math.max(12, activeRect.height * 0.64));
        const x = activeRect.left - tocRect.left;
        const y = activeRect.top - tocRect.top + (activeRect.height - height) / 2;
        const ready = cursor.dataset.ready === "true";

        cursor.style.setProperty("--annals-toc-cursor-height", `${height}px`);
        cursor.style.setProperty("--annals-toc-cursor-x", `${x}px`);
        cursor.style.setProperty("--annals-toc-cursor-y", `${y}px`);
        if (!ready) {
          /* Commit the first position before enabling transitions; page load should not sweep the full TOC. */
          cursor.getBoundingClientRect();
          cursor.dataset.ready = "true";
        }
      };

      const scheduleUpdate = () => {
        if (frame) return;
        frame = window.requestAnimationFrame(update);
      };

      new MutationObserver(scheduleUpdate).observe(toc, {
        attributes: true,
        attributeFilter: ["class"],
        subtree: true
      });

      if (typeof ResizeObserver !== "undefined") {
        new ResizeObserver(scheduleUpdate).observe(toc);
      }

      scheduleUpdate();
      window.setTimeout(scheduleUpdate, 280);
    });
  }

  const disclosureStates = new WeakMap();

  function getDisclosureHeight(details, open) {
    if (open) return details.scrollHeight;

    const summary = details.querySelector(":scope > summary");
    const styles = getComputedStyle(details);
    return (summary?.offsetHeight || 0)
      + parseFloat(styles.paddingBlockStart)
      + parseFloat(styles.paddingBlockEnd)
      + parseFloat(styles.borderBlockStartWidth)
      + parseFloat(styles.borderBlockEndWidth);
  }

  function animateDisclosure(details, open) {
    const state = disclosureStates.get(details) || {};
    const startHeight = details.getBoundingClientRect().height;

    if (state.animation) {
      state.animation.onfinish = null;
      state.animation.cancel();
    }
    for (const animation of state.contentAnimations || []) animation.cancel();

    if (open && !details.open) details.open = true;

    details.dataset.annalsAnimating = "true";
    details.style.height = `${startHeight}px`;
    details.style.overflow = "hidden";

    const endHeight = getDisclosureHeight(details, open);
    const distance = Math.abs(endHeight - startHeight);
    const duration = Math.round(Math.min(320, Math.max(180, 170 + distance * 0.12)));
    const animation = details.animate(
      { height: [`${startHeight}px`, `${endHeight}px`] },
      {
        duration,
        easing: "cubic-bezier(0.2, 0, 0.38, 0.9)"
      }
    );

    const contentAnimations = [...details.children]
      .filter((element) => element.tagName !== "SUMMARY")
      .map((element) => element.animate(
        open
          ? [
              { opacity: 0.35, transform: "translateY(-4px)" },
              { opacity: 1, transform: "translateY(0)" }
            ]
          : [
              { opacity: 1, transform: "translateY(0)" },
              { opacity: 0.35, transform: "translateY(-3px)" }
            ],
        {
          duration: Math.min(duration, 180),
          easing: open
            ? "cubic-bezier(0, 0, 0.38, 0.9)"
            : "cubic-bezier(0.2, 0, 1, 0.9)",
          fill: "both"
        }
      ));

    disclosureStates.set(details, {
      animation,
      contentAnimations,
      targetOpen: open
    });

    animation.onfinish = () => {
      for (const contentAnimation of contentAnimations) contentAnimation.cancel();
      if (!open) details.open = false;
      details.style.removeProperty("height");
      details.style.removeProperty("overflow");
      delete details.dataset.annalsAnimating;
      disclosureStates.delete(details);
    };
  }

  function initializeDisclosures() {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

    document.querySelectorAll(".md-typeset details[class] > summary").forEach((summary) => {
      if (summary.dataset.annalsDisclosureInitialized === "true") return;
      summary.dataset.annalsDisclosureInitialized = "true";

      summary.addEventListener("click", (event) => {
        if (reducedMotion.matches || typeof summary.animate !== "function") return;

        const details = summary.parentElement;
        const state = disclosureStates.get(details);
        const targetOpen = !(state?.targetOpen ?? details.open);
        event.preventDefault();
        animateDisclosure(details, targetOpen);
      });
    });
  }

  const root = document.documentElement;
  const prefs = {size:"1", focus:"off"};
  try {
    const saved = JSON.parse(localStorage.getItem("annals:reading") || "{}");
    for (const key of Object.keys(prefs)) {
      if (typeof saved[key] === "string") prefs[key] = saved[key];
    }
  } catch {}
  function getEditionTargets() {
    const marker = document.querySelector("[data-annals-editions]");
    const currentLang = root.lang.slice(0, 2);
    return {
      current: currentLang === "en" || currentLang === "ja" ? currentLang : "zh",
      zh: marker?.dataset.zh || "/开始阅读/",
      en: marker?.dataset.en || "/en/",
      ja: marker?.dataset.ja || "/ja/"
    };
  }

  function syncReaderLanguages(panel) {
    if (!panel) return;
    const targets = getEditionTargets();
    panel.querySelectorAll("a[data-lang-choice]").forEach((link) => {
      const code = link.dataset.langChoice;
      if (targets[code]) link.setAttribute("href", targets[code]);
      if (code === targets.current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });
  }

  function initializeReader() {
    const header = document.querySelector(".md-header__inner");
    if (!header || root.dataset.annalsPage === "home") return;
    const labels = ({
      zh:["阅读设置","字号","小","中","大","专注阅读","关","开","语言"],
      ja:["読書設定","文字サイズ","小","中","大","集中モード","オフ","オン","言語"],
      en:["Reading settings","Size","S","M","L","Focus","Off","On","Language"]
    })[root.lang.slice(0,2)] || [];
    const existing = header.querySelector(".reader-toggle");
    if (existing) {
      existing.setAttribute("aria-expanded","false");
      const panel = document.getElementById("reading-controls");
      if (panel) {
        panel.hidden = true;
        syncReaderLanguages(panel);
      }
      return;
    }
    document.getElementById("reading-controls")?.remove();
    const toggle = document.createElement("button");
    toggle.className = "reader-toggle";
    toggle.type = "button";
    toggle.setAttribute("aria-label", labels[0]);
    toggle.title = labels[0];
    toggle.textContent = "Aa";
    const panel = document.createElement("div");
    panel.id = panel.className = "reading-controls";
    panel.hidden = true;
    toggle.setAttribute("aria-controls",panel.id);
    toggle.setAttribute("aria-expanded","false");
    function refresh() {
      root.dataset.typeScale = prefs.size;
      root.style.setProperty("--reader-scale", ({"0":.93,"1":1,"2":1.16})[prefs.size] || 1);
      root.toggleAttribute("data-reading-focus",prefs.focus === "on");
      for (const button of panel.querySelectorAll("button")) {
        button.setAttribute("aria-pressed",String(button.value === prefs[button.name]));
      }
    }
    for (const [name, start, values] of [["size",1,["0","1","2"]],["focus",5,["off","on"]]]) {
      const row = document.createElement("div");
      row.setAttribute("role","group");
      row.setAttribute("aria-label",labels[start]);
      const label = document.createElement("span");
      label.textContent = labels[start];
      row.append(label);
      values.forEach((value,i)=>{
        const choice = document.createElement("button");
        choice.type = "button";
        choice.name = name;
        choice.value = value;
        choice.textContent = labels[start+1+i];
        choice.onclick = () => {
          const anchor = [...document.querySelectorAll("article :is(p,h2,h3,li)")].find(el=>el.getBoundingClientRect().bottom>60);
          const top = anchor?.getBoundingClientRect().top;
          prefs[name] = value;
          refresh();
          if (anchor && scrollY > 80) window.scrollBy({top:anchor.getBoundingClientRect().top-top,behavior:"instant"});
          try {localStorage.setItem("annals:reading",JSON.stringify(prefs))} catch {}
        };
        row.append(choice);
      });
      panel.append(row);
    }

    const langRow = document.createElement("div");
    langRow.className = "reading-controls__languages";
    langRow.setAttribute("role", "group");
    langRow.setAttribute("aria-label", labels[8] || "Language");
    const langLabel = document.createElement("span");
    langLabel.textContent = labels[8] || "Language";
    langRow.append(langLabel);
    const langChoices = [
      ["zh", "中文", "zh-CN"],
      ["en", "EN", "en"],
      ["ja", "日本語", "ja"]
    ];
    for (const [code, text, langAttr] of langChoices) {
      const link = document.createElement("a");
      link.className = "reading-controls__lang";
      link.dataset.langChoice = code;
      link.lang = langAttr;
      link.hreflang = langAttr;
      link.textContent = text;
      langRow.append(link);
    }
    panel.append(langRow);
    syncReaderLanguages(panel);

    toggle.onclick = () => {
      panel.hidden = !panel.hidden;
      toggle.setAttribute("aria-expanded",String(!panel.hidden));
    };
    header.append(toggle,panel);
    refresh();
  }

  const TRANSLATION_NOTICE_KEY = "annals:ai-translation-notice-dismissed";

  function initializeTranslationNotice() {
    const notice = document.querySelector("[data-translation-notice]");
    if (!notice) return;
    let dismissed = false;
    try {
      dismissed = sessionStorage.getItem(TRANSLATION_NOTICE_KEY) === "1";
    } catch {}
    if (dismissed) {
      root.dataset.annalsNoticeDismissed = "true";
      notice.hidden = true;
      return;
    }
    const closeBtn = notice.querySelector("[data-translation-notice-close]");
    if (!closeBtn || closeBtn.dataset.bound === "true") return;
    closeBtn.dataset.bound = "true";
    closeBtn.addEventListener("click", () => {
      try {
        sessionStorage.setItem(TRANSLATION_NOTICE_KEY, "1");
      } catch {}
      const finalize = () => {
        root.dataset.annalsNoticeDismissed = "true";
        notice.hidden = true;
      };
      if (reducedMotion.matches || typeof notice.animate !== "function") {
        finalize();
        return;
      }
      const height = notice.getBoundingClientRect().height;
      notice.style.overflow = "hidden";
      const anim = notice.animate(
        [
          { opacity: 1, height: `${height}px`, marginBottom: getComputedStyle(notice).marginBottom },
          { opacity: 0, height: "0px", marginBottom: "0px", paddingTop: "0px", paddingBottom: "0px" }
        ],
        { duration: 220, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "forwards" }
      );
      anim.onfinish = () => {
        finalize();
        anim.cancel();
      };
    });
  }
  document.addEventListener("click",event=>{
    if (!event.target.closest(".reading-controls,.reader-toggle")) {
      document.querySelector('.reader-toggle[aria-expanded="true"]')?.click();
    }
  });
  document.addEventListener("keydown",event=>{
    if (event.key === "Escape") {
      const open = document.querySelector('.reader-toggle[aria-expanded="true"]');
      open?.click();
      open?.focus();
    }
  });

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let lastAnimatedPath = location.pathname;
  let activeExitAnimation = null;
  let exitRecoveryTimer = 0;

  function clearPageExit() {
    window.clearTimeout(exitRecoveryTimer);
    exitRecoveryTimer = 0;
    if (activeExitAnimation) {
      activeExitAnimation.cancel();
      activeExitAnimation = null;
    }
  }

  function animateReadingArrival() {
    if (reducedMotion.matches || root.dataset.annalsPage !== "content") return;
    const container = document.querySelector(".md-content__inner");
    if (!container || typeof container.animate !== "function") return;

    // Single lightweight compositor layer prevents GPU texture spikes on long illustrated entries.
    container.animate(
      [
        { opacity: 0.08, transform: "translate3d(0, 7px, 0)" },
        { opacity: 1, transform: "translate3d(0, 0, 0)" }
      ],
      { duration: 260, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
    );
  }

  document.addEventListener("click", (event) => {
    if (
      reducedMotion.matches ||
      root.dataset.annalsPage !== "content" ||
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    ) return;
    const link = event.target.closest?.("a[href]");
    if (!link || link.target || link.hasAttribute("download")) return;
    const to = new URL(link.href, location.href);
    const edition = (path) => path.match(/^\/(en|ja)(?:\/|$)/)?.[1] || "zh";
    if (
      to.origin !== location.origin ||
      to.pathname === location.pathname ||
      to.pathname === "/" ||
      edition(to.pathname) !== edition(location.pathname)
    ) return;
    const content = document.querySelector(".md-content__inner");
    if (!content || typeof content.animate !== "function") return;
    clearPageExit();
    activeExitAnimation = content.animate(
      [
        { opacity: 1, transform: "translateY(0)" },
        { opacity: 0.42, transform: "translateY(-4px)" }
      ],
      { duration: 150, easing: "cubic-bezier(0.32, 0, 0.67, 0)", fill: "forwards" }
    );
    exitRecoveryTimer = window.setTimeout(clearPageExit, 900);
  }, true);

  function initializePage() {
    clearPageExit();
    initializeReader();
    initializeTranslationNotice();
    observeColorScheme();
    enhanceAccessibility();
    initializePaletteContinuity();
    initializeHero();
    initializeTocCursor();
    initializeDisclosures();
    if (location.pathname !== lastAnimatedPath) {
      lastAnimatedPath = location.pathname;
      animateReadingArrival();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializePage, { once: true });
  } else {
    initializePage();
  }

  if (typeof document$ !== "undefined") {
    document$.subscribe(initializePage);
  }
})();

// Each edition owns a separate navigation tree and search index. The
// illustrated Chinese cover also has its own document theme and resources.
window.addEventListener("click", (event) => {
  const link = event.target.closest?.("a[href]");
  if (!link || event.defaultPrevented || link.target || link.hasAttribute("download") ||
      event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const to = new URL(link.href, location.href);
  const edition = path => path.match(/^\/(en|ja)(?:\/|$)/)?.[1] || "zh";
  if (to.origin === location.origin &&
      (edition(to.pathname) !== edition(location.pathname) ||
       (to.pathname === "/") !== (location.pathname === "/"))) {
    event.stopImmediatePropagation();
  }
}, true);

// Warm the browser HTTP cache used by Material's XHR, including in WebKit.
// Proactively warm top-level tabs and current-section sidebar links while idle so
// even the very first click avoids a cross-region network roundtrip.
(() => {
  const CACHE_TTL_MS = 540_000;
  const MAX_IDLE_CONCURRENT = 2;
  const edition = path => path.match(/^\/(en|ja)(?:\/|$)/)?.[1] || "zh";
  const warmed = new Map();
  const queue = [];
  const queued = new Set();
  let inFlight = 0;
  let idleHandle = 0;

  function networkLimited() {
    const conn = navigator.connection;
    return Boolean(conn?.saveData || conn?.effectiveType?.includes("2g"));
  }

  function resolveWarmPath(link) {
    if (!link || !link.href || link.target || link.hasAttribute("download")) return null;
    const url = new URL(link.href, location.href);
    const path = url.pathname;
    if (url.origin !== location.origin || url.search || !path.endsWith("/") ||
        path === "/" || path === location.pathname ||
        edition(path) !== edition(location.pathname)) return null;
    const expires = warmed.get(path);
    if (expires && expires > Date.now()) return null;
    return path;
  }

  function fetchToHttpCache(path, onDone) {
    const expires = warmed.get(path);
    if (expires && expires > Date.now()) {
      onDone?.();
      return;
    }
    warmed.set(path, Date.now() + CACHE_TTL_MS);
    // Match Material's blob XHR. WebKit can fetch the HTML twice if
    // a Fetch API request precedes the router's XMLHttpRequest.
    const request = new XMLHttpRequest();
    request.open("GET", path);
    request.responseType = "blob";
    request.addEventListener("loadend", () => {
      if (request.status !== 200) warmed.delete(path);
      onDone?.();
    });
    request.send();
  }

  function pumpQueue() {
    if (document.visibilityState !== "visible" || networkLimited()) return;
    while (inFlight < MAX_IDLE_CONCURRENT && queue.length) {
      const path = queue.shift();
      queued.delete(path);
      const expires = warmed.get(path);
      if (expires && expires > Date.now()) continue;
      inFlight++;
      fetchToHttpCache(path, () => {
        inFlight--;
        if (queue.length) window.setTimeout(pumpQueue, 60);
      });
    }
  }

  function enqueueLinks(selector) {
    for (const link of document.querySelectorAll(selector)) {
      const path = resolveWarmPath(link);
      if (!path || queued.has(path)) continue;
      queued.add(path);
      queue.push(path);
    }
  }

  function scheduleIdleWarm() {
    if (networkLimited() || document.visibilityState !== "visible") return;
    if (idleHandle) {
      if (window.cancelIdleCallback) window.cancelIdleCallback(idleHandle);
      else window.clearTimeout(idleHandle);
      idleHandle = 0;
    }
    const start = () => {
      idleHandle = 0;
      if (document.visibilityState !== "visible" || networkLimited()) return;
      if (document.documentElement.dataset.annalsPage === "home") {
        enqueueLinks(".hero-enter-link, .hero-volumes a.volume");
      } else {
        enqueueLinks(".md-tabs a");
        enqueueLinks(".md-sidebar--primary .md-nav__link[href]");
      }
      pumpQueue();
    };
    const delay = document.documentElement.dataset.annalsPage === "home" ? 900 : 280;
    if (window.requestIdleCallback) {
      idleHandle = window.requestIdleCallback(start, { timeout: delay + 600 });
    } else {
      idleHandle = window.setTimeout(start, delay);
    }
  }

  function warmOnIntent(event) {
    if (networkLimited() || document.visibilityState !== "visible") return;
    const link = event.target.closest?.(".md-tabs a, .md-nav a, .md-content a");
    const path = resolveWarmPath(link);
    if (path) fetchToHttpCache(path);
  }

  for (const type of ["pointerover", "focusin"]) {
    document.addEventListener(type, warmOnIntent, { passive: true });
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") pumpQueue();
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scheduleIdleWarm, { once: true });
  } else {
    scheduleIdleWarm();
  }
  if (typeof document$ !== "undefined") {
    document$.subscribe(scheduleIdleWarm);
  }
})();
