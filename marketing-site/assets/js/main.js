/* ==========================================================================
   BOOK A SHOOT — INTERACTION LAYER
   No dependencies. Progressive enhancement only.
   ========================================================================== */

(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  /* This file can load after the window load event, so run late callbacks straight away. */
  function onLoad(fn) {
    if (document.readyState === "complete") window.setTimeout(fn, 0);
    else window.addEventListener("load", fn);
  }
  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  /* ---------------------------------------------------------------------
     Header state
     --------------------------------------------------------------------- */
  var header = $(".hdr");
  var lastY = window.scrollY;
  var ticking = false;

  function onScrollHeader() {
    if (!header) return;
    var stuck = window.scrollY > 40;
    header.classList.toggle("is-stuck", stuck);
    lastY = window.scrollY;
    ticking = false;
  }

  window.addEventListener("scroll", function () {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScrollHeader);
    }
  }, { passive: true });
  onScrollHeader();

  /* ---------------------------------------------------------------------
     Mobile menu
     --------------------------------------------------------------------- */
  var menuBtn = $(".menu-btn");
  var menu = $(".mobile-menu");

  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    document.body.classList.toggle("is-locked", open);
    if (menuBtn) menuBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (menu) menu.setAttribute("aria-hidden", open ? "false" : "true");
    if (open && menu) {
      var first = menu.querySelector("a, button");
      if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 180);
    }
  }

  if (menuBtn) {
    menuBtn.addEventListener("click", function () {
      setMenu(!document.body.classList.contains("menu-open"));
    });
  }
  if (menu) {
    $$("a", menu).forEach(function (a) {
      a.addEventListener("click", function () { setMenu(false); });
    });
  }
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && document.body.classList.contains("menu-open")) {
      setMenu(false);
      if (menuBtn) menuBtn.focus();
    }
  });

  /* ---------------------------------------------------------------------
     Hero slider — original three images, order, horizontal slide, autoplay
     --------------------------------------------------------------------- */
  var hero = $("[data-hero]");
  if (hero) {
    var track = $("[data-hero-track]", hero);
    var slides = $$(".hero__slide", hero);
    var dots = $$(".hero__bar, .hero__dot", hero);
    var counter = $("[data-hero-count]", hero);
    var prev = $("[data-hero-prev]", hero);
    var next = $("[data-hero-next]", hero);
    var index = 0;
    var timer = null;
    var DELAY = 3500;
    var hovering = false;
    var visible = true;

    function render(i) {
      index = (i + slides.length) % slides.length;
      /* Each slide is 100% of the hero — move one full viewport per step */
      track.style.transform = "translate3d(-" + index * 100 + "%,0,0)";
      slides.forEach(function (s, n) { s.classList.toggle("is-active", n === index); });
      dots.forEach(function (d, n) {
        var on = n === index;
        d.setAttribute("aria-selected", on ? "true" : "false");
        d.classList.toggle("is-active", on);
        var fill = d.querySelector("span");
        if (fill) {
          fill.style.animation = "none";
          /* force restart of the progress fill */
          void fill.offsetWidth;
          fill.style.animation = "";
        }
      });
      if (counter) counter.innerHTML = "<b>0" + (index + 1) + "</b> / 0" + slides.length;
      slides.forEach(function (s, n) {
        if (n === index) { s.removeAttribute("aria-hidden"); }
        else { s.setAttribute("aria-hidden", "true"); }
      });
    }

    /* Keep slide width locked to the current viewport on resize */
    var resizeTimer = null;
    window.addEventListener("resize", function () {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(function () {
        var prevTransition = track.style.transition;
        track.style.transition = "none";
        render(index);
        void track.offsetWidth;
        track.style.transition = prevTransition;
      }, 80);
    });

    function play() {
      stop();
      if (reduceMotion || hovering || !visible) return;
      timer = window.setTimeout(function () {
        render(index + 1);
        play();
      }, DELAY);
    }
    function stop() {
      if (timer) { window.clearTimeout(timer); timer = null; }
    }
    function go(i) { render(i); play(); }

    if (prev) prev.addEventListener("click", function () { go(index - 1); });
    if (next) next.addEventListener("click", function () { go(index + 1); });
    dots.forEach(function (d, n) {
      d.addEventListener("click", function () { go(n); });
    });

    hero.addEventListener("pointerenter", function () { hovering = true; stop(); });
    hero.addEventListener("pointerleave", function () { hovering = false; play(); });
    hero.addEventListener("focusin", function () { hovering = true; stop(); });
    hero.addEventListener("focusout", function (e) {
      if (!hero.contains(e.relatedTarget)) { hovering = false; play(); }
    });

    /* touch / pointer swipe */
    var startX = null;
    hero.addEventListener("pointerdown", function (e) {
      if (e.pointerType === "mouse") return;
      startX = e.clientX;
    }, { passive: true });
    hero.addEventListener("pointerup", function (e) {
      if (startX === null) return;
      var dx = e.clientX - startX;
      startX = null;
      if (Math.abs(dx) > 45) go(dx < 0 ? index + 1 : index - 1);
    }, { passive: true });

    /* keyboard */
    hero.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") { go(index - 1); }
      if (e.key === "ArrowRight") { go(index + 1); }
    });

    /* pause when off-screen */
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (entries) {
        visible = entries[0].isIntersecting;
        if (visible) play(); else stop();
      }, { threshold: 0.15 }).observe(hero);
    }

    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stop(); else play();
    });

    render(0);
    play();
  }

  /* ---------------------------------------------------------------------
     Reveal on scroll
     --------------------------------------------------------------------- */
  function splitToWords(el) {
    if (el.getAttribute("data-split-done") === "1") return;
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        if (!node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        if (node.parentNode && node.parentNode.closest(".word")) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [];
    var n;
    while ((n = walker.nextNode())) nodes.push(n);

    nodes.forEach(function (node) {
      var frag = document.createDocumentFragment();
      var parts = node.nodeValue.split(/(\s+)/);
      parts.forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          frag.appendChild(document.createTextNode(part));
        } else {
          var outer = document.createElement("span");
          outer.className = "word";
          var inner = document.createElement("span");
          inner.textContent = part;
          outer.appendChild(inner);
          frag.appendChild(outer);
        }
      });
      node.parentNode.replaceChild(frag, node);
    });

    /* stagger each word */
    var words = $$(".word > span", el);
    words.forEach(function (w, i) {
      w.style.setProperty("--d", (i * 0.035).toFixed(3) + "s");
    });
    el.setAttribute("data-split-done", "1");
  }

  var revealTargets = $$("[data-split]");
  revealTargets.forEach(splitToWords);

  var revealAll = $$("[data-reveal], [data-reveal-img], [data-split], .split-line, .flow, .loc");

  function markInView(el) {
    if (!el) return;
    el.classList.add("is-inview");
    /* Clear any leftover GSAP inline hides so text stays readable */
    if (el.style) {
      el.style.opacity = "";
      el.style.transform = "";
      el.style.visibility = "";
    }
    if (el.hasAttribute("data-split") || el.classList.contains("split-line")) {
      $$(el.hasAttribute("data-split") ? ".word > span" : ":scope > span", el).forEach(function (span) {
        span.style.opacity = "";
        span.style.visibility = "";
      });
    }
  }

  function revealEverything() {
    revealAll.forEach(markInView);
    $$(".svc-card, .budget-card, .city-card, .why-item, .reel-frame, .timeline__item").forEach(function (el) {
      if (el.style) {
        el.style.opacity = "";
        el.style.transform = "";
      }
    });
  }

  /* Hide content only when the page is actually visible and can animate it back.
     In hidden/embedded viewers (background tabs, preview panels) the browser
     pauses observers and rAF, so hiding here would leave the page blank. */
  var revealMotion = "IntersectionObserver" in window && !reduceMotion && document.visibilityState === "visible";
  if (revealMotion) {
    /* Scripts start after the first paint, so anything already on screen stays put instead of blinking out and back. */
    var firstVh = window.innerHeight || document.documentElement.clientHeight;
    revealAll.forEach(function (el) {
      var rect = el.getBoundingClientRect();
      if (rect.top < firstVh && rect.bottom > 0) el.classList.add("is-inview");
    });
    document.documentElement.classList.add("js-reveal");
  } else {
    revealEverything();
  }

  if (revealMotion) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          markInView(entry.target);
          io.unobserve(entry.target);
        }
      });
    }, { rootMargin: "0px 0px -6% 0px", threshold: 0.01 });

    revealAll.forEach(function (el) {
      io.observe(el);
    });

    var pending = revealAll.slice();
    var revealTicking = false;

    function revealVisible() {
      revealTicking = false;
      var vh = window.innerHeight || document.documentElement.clientHeight;
      pending = pending.filter(function (el) {
        var rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.98 && rect.bottom > -40) {
          markInView(el);
          io.unobserve(el);
          return false;
        }
        return true;
      });
    }

    function queueReveal() {
      if (revealTicking) return;
      revealTicking = true;
      requestAnimationFrame(revealVisible);
    }

    revealVisible();
    window.addEventListener("scroll", queueReveal, { passive: true });
    window.addEventListener("resize", queueReveal);
    onLoad(function () {
      revealVisible();
      /* Absolute failsafe — never leave sections blank */
      window.setTimeout(revealEverything, 900);
    });
    window.setTimeout(revealEverything, 1600);
  }

  /* How-it-works card stack + Why spotlight live in motion.js */

  /* ---------------------------------------------------------------------
     Budget card tilt + border glow (desktop pointer only)
     --------------------------------------------------------------------- */
  if (!reduceMotion && window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    $$("[data-tilt]").forEach(function (card) {
      var frame = 0;
      card.addEventListener("pointermove", function (e) {
        var r = card.getBoundingClientRect();
        var px = (e.clientX - r.left) / r.width;
        var py = (e.clientY - r.top) / r.height;
        if (frame) return;
        frame = window.requestAnimationFrame(function () {
          frame = 0;
          card.style.setProperty("--ry", ((px - 0.5) * 10).toFixed(2) + "deg");
          card.style.setProperty("--rx", ((0.5 - py) * 8).toFixed(2) + "deg");
          card.style.setProperty("--ty", card.classList.contains("budget-card--featured") ? "-14px" : "-10px");
          card.style.setProperty("--mx", (px * 100).toFixed(1) + "%");
          card.style.setProperty("--my", (py * 100).toFixed(1) + "%");
        });
      });
      card.addEventListener("pointerleave", function () {
        if (frame) window.cancelAnimationFrame(frame);
        frame = 0;
        card.style.setProperty("--ry", "0deg");
        card.style.setProperty("--rx", "0deg");
        card.style.setProperty("--ty", "0px");
        card.style.setProperty("--mx", "50%");
        card.style.setProperty("--my", "0%");
      });
    });
  }

  /* ---------------------------------------------------------------------
     Magnetic buttons
     --------------------------------------------------------------------- */
  if (!reduceMotion && window.matchMedia("(pointer: fine)").matches) {
    $$("[data-magnet]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect();
        var x = (e.clientX - r.left - r.width / 2) / r.width;
        var y = (e.clientY - r.top - r.height / 2) / r.height;
        el.style.transform = "translate(" + (x * 6).toFixed(2) + "px," + (y * 4).toFixed(2) + "px)";
      });
      el.addEventListener("pointerleave", function () {
        el.style.transform = "";
      });
    });
  }

  /* ---------------------------------------------------------------------
     FAQ accordion (accessible, multiple can stay open)
     --------------------------------------------------------------------- */
  $$(".faq-q").forEach(function (btn, i) {
    var item = btn.closest(".faq-item");
    var panel = item ? item.querySelector(".faq-panel") : null;
    if (!panel) return;
    var id = "faq-panel-" + (i + 1);
    panel.id = id;
    btn.setAttribute("aria-controls", id);
    panel.setAttribute("role", "region");
    btn.setAttribute("aria-expanded", "false");

    btn.addEventListener("click", function () {
      var open = btn.getAttribute("aria-expanded") === "true";
      btn.setAttribute("aria-expanded", open ? "false" : "true");
      item.classList.toggle("is-open", !open);
    });
  });

  /* ---------------------------------------------------------------------
     Service filters
     --------------------------------------------------------------------- */
  var filterBar = $("[data-filter-bar]");
  if (filterBar) {
    var filterBtns = $$(".filter-btn", filterBar);
    var svcCards = $$(".svc-grid .svc-card[data-cat]");
    var countEl = $("[data-filter-count]");

    var spanPattern = [7, 5, 5, 7, 6, 6];

    function applyFilter(cat) {
      var shown = 0;
      var visible = [];
      svcCards.forEach(function (card) {
        var match = cat === "all" || card.getAttribute("data-cat") === cat || card.getAttribute("data-cat") === "custom";
        card.classList.toggle("is-hidden", !match);
        card.style.gridColumn = "";
        card.style.minHeight = "";
        if (match) {
          visible.push(card);
          shown++;
        }
      });
      visible.forEach(function (card, i) {
        var span = spanPattern[i % spanPattern.length];
        if (i === visible.length - 1 && visible.length % 2 === 1) span = 12;
        card.style.gridColumn = "span " + span;
        if (span >= 7) card.style.minHeight = "400px";
        else if (span === 5) card.style.minHeight = "360px";
      });
      if (countEl) countEl.textContent = shown + " services";
    }

    filterBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        filterBtns.forEach(function (b) {
          b.classList.remove("is-active");
          b.setAttribute("aria-pressed", "false");
        });
        btn.classList.add("is-active");
        btn.setAttribute("aria-pressed", "true");
        applyFilter(btn.getAttribute("data-filter"));
      });
    });
    applyFilter("all");
  }

  /* ---------------------------------------------------------------------
     Forms — presentation only. No endpoint is wired in this preview.
     --------------------------------------------------------------------- */
  $$("form[data-preview-form]").forEach(function (form) {
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var status = form.querySelector(".form-status");
      if (status) {
        status.classList.add("is-shown");
        status.setAttribute("role", "status");
      }
    });
  });

  /* ---------------------------------------------------------------------
     App Store badge — Coming Soon (same as previous site)
     --------------------------------------------------------------------- */
  $$("[data-app-store-soon]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var existing = $(".app-soon-toast");
      if (existing) existing.remove();
      var toast = document.createElement("div");
      toast.className = "app-soon-toast";
      toast.setAttribute("role", "status");
      toast.textContent = "Coming Soon";
      document.body.appendChild(toast);
      window.requestAnimationFrame(function () {
        toast.classList.add("is-shown");
      });
      window.setTimeout(function () {
        toast.classList.remove("is-shown");
        window.setTimeout(function () {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 220);
      }, 1800);
    });
  });

  /* ---------------------------------------------------------------------
     Footer year
     --------------------------------------------------------------------- */
  $$("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });
})();
