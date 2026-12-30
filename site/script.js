// Shared by every page: menu, header, entrances and the marker of the build guide.
{
  const header = document.querySelector("[data-header]");
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".primary-nav");

  // The bar stays clear while a dark opening picture is behind it
  const opening = document.querySelector(".showroom, .page-hardware .page-head");
  const line = () => header?.classList.toggle("is-scrolled", !opening || opening.getBoundingClientRect().bottom < 40);
  line();
  addEventListener("scroll", line, { passive: true });

  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle?.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  nav?.addEventListener("click", (event) => event.target.closest("a") && setMenu(false));
  document.addEventListener("pointerdown", (event) => {
    if (nav?.classList.contains("is-open") && !header.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav?.classList.contains("is-open")) {
      setMenu(false);
      toggle.focus();
    }
  });

  // Entrances: each block appears once, when it comes into view
  const arrive = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add("is-in");
      entry.target.dispatchEvent(new Event("arrive"));
      arrive.unobserve(entry.target);
    }
  }, { rootMargin: "0px 0px -8%", threshold: 0.05 });
  document.querySelectorAll("[data-reveal], [data-wipe], [data-play]").forEach((block) => arrive.observe(block));

  const links = [...document.querySelectorAll(".toc a")];
  if (links.length) {
    const watch = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        for (const link of links) {
          const here = link.hash === `#${entry.target.id}`;
          link.classList.toggle("is-here", here);
          if (here) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        }
      }
    }, { rootMargin: "-15% 0px -75%" });
    document.querySelectorAll(".guide-body > section").forEach((section) => watch.observe(section));
  }

  // setup.html holds both languages in one file: keep the one the visitor was reading
  const language = document.getElementById("language");
  if (language) {
    const root = document.documentElement;
    const pages = [...document.querySelectorAll(".site-header a, .site-footer a")]
      .filter((a) => /^\w+\.html/.test(a.getAttribute("href")) && !a.getAttribute("href").startsWith("setup"))
      .map((a) => [a, a.getAttribute("href")]);
    const localize = () => pages.forEach(([a, href]) => a.setAttribute("href", root.lang === "es" ? `es/${href}` : href));
    new MutationObserver(localize).observe(root, { attributes: true, attributeFilter: ["lang"] });
    addEventListener("load", () => {
      const wanted = new URLSearchParams(location.search).get("lang");
      if (wanted && wanted !== root.lang) language.click();
      localize();
    });
  }
}
