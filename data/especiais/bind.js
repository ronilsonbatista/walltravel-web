/**
 * Interações das curadorias "Especiais WallTravel" (DOM).
 * Tudo é delegado e limpo no cleanup retornado, para a SPA trocar de rota sem vazar listeners.
 */

const prefersReduced = () =>
  typeof window.matchMedia === "function" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function bindReveals(root, reduced) {
  const reveals = Array.from(root.querySelectorAll("[data-reveal]"));
  if (reduced || !("IntersectionObserver" in window)) {
    reveals.forEach((el) => el.classList.add("is-revealed"));
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        const delay = Number(el.getAttribute("data-reveal-delay") || 0);
        window.setTimeout(() => el.classList.add("is-revealed"), delay);
        observer.unobserve(el);
      });
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.12 },
  );
  reveals.forEach((el) => observer.observe(el));
  return () => observer.disconnect();
}

function bindTabs(root) {
  const onClick = (event) => {
    const tab = event.target.closest("[data-esp-tab]");
    const box = tab?.closest("[data-esp-tabs]");
    if (!tab || !box) return;
    const key = tab.getAttribute("data-esp-tab");
    box.querySelectorAll("[data-esp-tab]").forEach((btn) => {
      const on = btn === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    box.querySelectorAll("[data-esp-panel]").forEach((panel) => {
      const on = panel.getAttribute("data-esp-panel") === key;
      panel.classList.toggle("is-active", on);
      panel.toggleAttribute("hidden", !on);
    });
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}

function bindRegions(root) {
  const box = root.querySelector("[data-esp-regions]");
  if (!box) return { cleanup: () => {}, select: () => {} };

  const select = (id, { focus = false } = {}) => {
    box.querySelectorAll("[data-esp-region-tab]").forEach((tab) => {
      const on = tab.getAttribute("data-esp-region-tab") === id;
      tab.classList.toggle("is-active", on);
      tab.setAttribute("aria-selected", on ? "true" : "false");
      tab.tabIndex = on ? 0 : -1;
      if (on && focus) tab.focus();
    });
    box.querySelectorAll("[data-esp-region-panel]").forEach((panel) => {
      const on = panel.getAttribute("data-esp-region-panel") === id;
      panel.classList.toggle("is-active", on);
      panel.toggleAttribute("hidden", !on);
    });
    box.querySelectorAll("[data-esp-pin]").forEach((pin) => {
      const on = pin.getAttribute("data-esp-pin") === id;
      pin.classList.toggle("is-active", on);
      pin.setAttribute("aria-pressed", on ? "true" : "false");
    });
  };

  const initial = box.querySelector("[data-esp-region-tab].is-active");
  if (initial) select(initial.getAttribute("data-esp-region-tab"));

  const onClick = (event) => {
    const trigger = event.target.closest("[data-esp-region-tab], [data-esp-pin]");
    if (!trigger || !box.contains(trigger)) return;
    select(trigger.getAttribute("data-esp-region-tab") || trigger.getAttribute("data-esp-pin"));
  };
  const onKey = (event) => {
    const tab = event.target.closest("[data-esp-region-tab]");
    if (!tab) return;
    const tabs = Array.from(box.querySelectorAll("[data-esp-region-tab]"));
    const idx = tabs.indexOf(tab);
    let next = -1;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (idx + 1) % tabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (idx - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    if (next < 0) return;
    event.preventDefault();
    select(tabs[next].getAttribute("data-esp-region-tab"), { focus: true });
  };
  box.addEventListener("click", onClick);
  box.addEventListener("keydown", onKey);
  return {
    select,
    cleanup: () => {
      box.removeEventListener("click", onClick);
      box.removeEventListener("keydown", onKey);
    },
  };
}

function bindNav(root, reduced) {
  const nav = root.querySelector("[data-esp-nav]");
  if (!nav || !("IntersectionObserver" in window)) return () => {};
  const links = Array.from(nav.querySelectorAll("[data-esp-nav-link]"));
  const byId = new Map(links.map((a) => [a.getAttribute("data-esp-nav-link"), a]));
  const targets = Array.from(byId.keys())
    .map((id) => root.querySelector(`#${CSS.escape(id)}`))
    .filter(Boolean);

  const setActive = (id) => {
    links.forEach((a) => {
      const on = a.getAttribute("data-esp-nav-link") === id;
      a.classList.toggle("is-active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
    const active = byId.get(id);
    const list = nav.querySelector(".esp-nav-list");
    if (active && list && list.scrollWidth > list.clientWidth) {
      const left = active.offsetLeft - list.clientWidth / 2 + active.clientWidth / 2;
      list.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
    }
  };

  const visible = new Set();
  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) visible.add(entry.target.id);
        else visible.delete(entry.target.id);
      });
      const current = targets.find((t) => visible.has(t.id));
      setActive(current ? current.id : "");
    },
    { rootMargin: "-30% 0px -60% 0px", threshold: 0 },
  );
  targets.forEach((t) => observer.observe(t));
  return () => observer.disconnect();
}

function bindHeaderOffset(root) {
  const header = document.querySelector(".header");
  const page = root.querySelector("[data-esp-page]") || root;
  if (!header) return () => {};
  const sync = () => {
    const h = Math.round(header.getBoundingClientRect().height);
    if (h > 0) page.style.setProperty("--esp-header-h", `${h}px`);
  };
  sync();
  window.addEventListener("resize", sync, { passive: true });
  let ro = null;
  if ("ResizeObserver" in window) {
    ro = new ResizeObserver(sync);
    ro.observe(header);
  }
  return () => {
    window.removeEventListener("resize", sync);
    ro?.disconnect();
  };
}

function bindAnchors(root, reduced) {
  const onClick = (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link || !root.contains(link)) return;
    const hash = link.getAttribute("href");
    if (!hash || hash.length < 2) return;
    let target = null;
    try {
      target = root.querySelector(hash);
    } catch {
      return;
    }
    if (!target) return;
    event.preventDefault();
    const header = document.querySelector(".header");
    const nav = root.querySelector("[data-esp-nav]");
    const offset = (header?.offsetHeight || 72) + (nav?.offsetHeight || 0) + 8;
    const top = Math.max(0, target.getBoundingClientRect().top + window.scrollY - offset);
    window.scrollTo({ top, left: 0, behavior: reduced ? "auto" : "smooth" });
    if (window.location.hash !== hash) {
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}${hash}`);
    }
  };
  root.addEventListener("click", onClick);
  return () => root.removeEventListener("click", onClick);
}

/**
 * @param {HTMLElement} root #especial-view
 * @param {{ bindHeroCarousel?: (root: HTMLElement) => (() => void) }} [opts]
 * @returns {() => void}
 */
export function bindEspecialPage(root, { bindHeroCarousel } = {}) {
  if (!root) return () => {};
  const reduced = prefersReduced();
  const stopReveals = bindReveals(root, reduced);
  const stopCarousel = typeof bindHeroCarousel === "function" ? bindHeroCarousel(root) : () => {};
  const stopTabs = bindTabs(root);
  const regions = bindRegions(root);
  const stopNav = bindNav(root, reduced);
  const stopAnchors = bindAnchors(root, reduced);
  const stopHeader = bindHeaderOffset(root);

  const onGoto = (event) => {
    const link = event.target.closest("[data-esp-goto-region]");
    if (!link) return;
    regions.select(link.getAttribute("data-esp-goto-region"));
  };
  root.addEventListener("click", onGoto);

  return () => {
    stopReveals();
    stopCarousel?.();
    stopTabs();
    regions.cleanup();
    stopNav();
    stopAnchors();
    stopHeader();
    root.removeEventListener("click", onGoto);
  };
}
