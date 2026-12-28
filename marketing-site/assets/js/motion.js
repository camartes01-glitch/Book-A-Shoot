/* ==========================================================================
   BOOK A SHOOT — GSAP / ScrollTrigger layer
   Visibility-first: never leave content at opacity 0.
   Hero slider remains in main.js (untouched).
   ========================================================================== */

(function () {
  "use strict";

  function ready(fn) {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", fn);
    } else {
      fn();
    }
  }

  /* This file can load after the window load event, so run late callbacks straight away. */
  function onLoad(fn) {
    if (document.readyState === "complete") window.setTimeout(fn, 0);
    else window.addEventListener("load", fn);
  }

  function settleFlow(section) {
    if (!section) return;
    section.classList.add("is-inview", "is-played", "is-matched");
    section.querySelectorAll("[data-flow-slot]").forEach(function (slot) {
      slot.classList.add("is-lit");
      if (slot.classList.contains("flow-slot--accept")) slot.classList.add("is-accepted");
    });
    section.querySelectorAll("[data-flow-chip]").forEach(function (chip, i) {
      chip.classList.add("is-armed");
      if (i === 2) chip.classList.add("is-hot");
    });
    var status = section.querySelector("[data-flow-status]");
    if (status) status.textContent = "Accepted";
    var count = section.querySelector("[data-flow-count]");
    if (count) count.textContent = "06";
    var live = section.querySelector("[data-flow-live]");
    if (live) live.textContent = "6";
    var broadcast = section.querySelector("[data-flow-broadcast]");
    if (broadcast) broadcast.textContent = "Matched";
    var liveLabel = section.querySelector("[data-flow-live-label]");
    if (liveLabel) liveLabel.textContent = "Live";
    var hud = section.querySelector("[data-flow-hud]");
    if (hud) hud.textContent = "Match locked";
    var meter = section.querySelector("[data-flow-meter]");
    if (meter) meter.style.width = "100%";
    var req = section.querySelector("[data-flow-req]");
    if (req && window.gsap) {
      gsap.killTweensOf(req);
      gsap.set(req, { clearProps: "all" });
    }
    if (req && req.style) {
      req.style.transform = "";
      req.style.opacity = "";
      req.style.translate = "";
      req.style.rotate = "";
      req.style.scale = "";
    }
    section.querySelectorAll("[data-flow-spoke]").forEach(function (path) {
      if (path.style) {
        path.style.strokeDasharray = "";
        path.style.strokeDashoffset = "0";
        path.style.opacity = path.classList.contains("flow__cable--accept") ? "1" : "0.75";
      }
    });
    section.querySelectorAll("[data-flow-packet]").forEach(function (packet) {
      if (packet.style) packet.style.opacity = "0";
    });
  }

  function forceVisible(root) {
    var scope = root || document;
    scope.querySelectorAll("[data-reveal], [data-reveal-img], [data-split], .flow, .loc, .split-line").forEach(function (el) {
      el.classList.add("is-inview");
      if (el.style) {
        el.style.opacity = "";
        el.style.transform = "";
        el.style.visibility = "";
      }
    });
    /* Split words can get stuck mid CSS/GSAP transform — snap them visible */
    scope.querySelectorAll("[data-split] .word > span, .split-line > span").forEach(function (span) {
      if (window.gsap) window.gsap.killTweensOf(span);
      span.style.transition = "none";
      span.style.transform = "none";
      span.style.opacity = "1";
      span.style.visibility = "visible";
    });
    scope.querySelectorAll("[data-about-thesis]").forEach(function (thesis) {
      /* Live scroll highlight must keep scrubbing both directions */
      if (thesis.getAttribute("data-about-thesis-live") === "1") return;
      var words = thesis.querySelectorAll(".about-thesis-word");
      if (!words.length) return;
      var lit = thesis.querySelectorAll(".about-thesis-word.is-lit").length;
      if (lit === 0) {
        thesis.classList.add("is-static", "is-complete");
        words.forEach(function (word) { word.classList.add("is-lit"); });
      }
    });
    scope.querySelectorAll(".flow").forEach(function (section) {
      section.classList.add("is-inview");
      /* Don't settle a looping dispatch theater mid-cycle */
      if (
        section.classList.contains("is-played") &&
        !section.classList.contains("is-looping") &&
        !section.querySelector(".flow-slot.is-lit")
      ) {
        settleFlow(section);
      }
    });
    scope.querySelectorAll(".loc").forEach(function (section) {
      section.classList.add("is-inview", "is-played");
    });
    scope.querySelectorAll(".svc-card, .budget-card, .city-card, .why-item, .reel-frame, .timeline__item, .section--dark").forEach(function (el) {
      if (el.style) {
        el.style.opacity = "";
        el.style.transform = "";
        el.style.visibility = "";
      }
    });
    /* Don't freeze a live scroll highlight — it has to replay in both directions */
    scope.querySelectorAll("[data-intro].is-animating").forEach(function (intro) {
      if (intro.getAttribute("data-intro-live") === "1") return;
      var lit = intro.querySelectorAll(".intro-word.is-lit").length;
      var track = intro.querySelector(".intro__track") || intro;
      var past = track.getBoundingClientRect().bottom < 80;
      if (lit === 0 || past) {
        intro.classList.add("is-static", "is-complete");
        intro.classList.remove("is-animating");
        intro.querySelectorAll(".intro-word").forEach(function (word) {
          word.classList.add("is-lit");
          word.classList.remove("is-active");
        });
        var rail = intro.querySelector("[data-intro-progress]");
        if (rail) rail.style.transform = "scaleX(1)";
      }
    });
  }

  function initToTop(reduceMotion) {
    var button = document.querySelector("[data-to-top]");
    if (!button) return;
    var meter = button.querySelector("[data-to-top-meter]");
    var circ = 2 * Math.PI * 24;
    if (meter) {
      meter.style.strokeDasharray = String(circ);
      meter.style.strokeDashoffset = String(circ);
    }

    var shown = false;
    function render() {
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      var p = Math.min(1, Math.max(0, window.scrollY / max));
      if (meter) meter.style.strokeDashoffset = String(circ * (1 - p));
      var on = window.scrollY > Math.min(640, window.innerHeight * 0.72);
      if (on !== shown) {
        shown = on;
        button.classList.toggle("is-on", on);
        if (!on) button.classList.remove("is-launch");
      }
    }
    function request() {
      render();
    }

    window.addEventListener("scroll", request, { passive: true });
    window.addEventListener("resize", request);
    button.addEventListener("click", function () {
      button.classList.add("is-launch");
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
    render();
  }

  ready(function () {
    var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    initToTop(reduceMotion);

    /* Always guarantee content is readable even if GSAP fails to load */
    window.setTimeout(function () { forceVisible(document); }, 1200);

    /* -----------------------------------------------------------------
       Occasions stage — hover options + draggable cards (no scroll scrub)
       ----------------------------------------------------------------- */
    function initOccStage(useGsap) {
      var root = document.querySelector("[data-occ-stage]");
      if (!root || root.getAttribute("data-occ-ready")) return;
      root.setAttribute("data-occ-ready", "1");

      var STORIES = [
        { title: "Wedding Ceremony", meta: "Rituals · Portraits · Films", href: "/services/wedding-ceremony" },
        { title: "Pre-Wedding", meta: "Chemistry · Locations · Light", href: "/pre-wedding-photography" },
        { title: "Sangeet Night", meta: "Dance · Energy · Motion", href: "/services/sangeet" },
        { title: "Haldi Ritual", meta: "Colour · Joy · Family", href: "/services/haldi" },
        { title: "Mehendi", meta: "Detail · Hands · Mood", href: "/services/mehendi" },
        { title: "Maternity", meta: "Soft light · Portraits", href: "/maternity-photography" },
        { title: "Newborn", meta: "Quiet · Tender · Home", href: "/newborn-photography" },
        { title: "Birthday", meta: "Celebration · Candid · Cake", href: "/birthday-photography" },
        { title: "Corporate", meta: "Brand · Events · Teams", href: "/corporate-event-photography" },
        { title: "Pooja", meta: "Sacred · Ritual · Warmth", href: "/services/pooja" },
        { title: "Product", meta: "Catalog · Texture · Craft", href: "/product-photography" },
        { title: "Fashion", meta: "Editorial · Form · Attitude", href: "/fashion-photography" }
      ];

      var total = STORIES.length;
      var bgs = Array.prototype.slice.call(root.querySelectorAll("[data-occ-bg]"));
      var cards = Array.prototype.slice.call(root.querySelectorAll("[data-occ-card]"));
      var opts = Array.prototype.slice.call(root.querySelectorAll("[data-occ-opt]"));
      var deck = root.querySelector("[data-occ-deck]");
      var titleLine = root.querySelector(".occ-stage__title-line");
      var idxEl = root.querySelector("[data-occ-idx]");
      var metaEl = root.querySelector("[data-occ-meta]");
      var linkEl = root.querySelector("[data-occ-link]");
      var countEl = root.querySelector("[data-occ-count]");
      var barEl = root.querySelector("[data-occ-bar]");
      var hintEl = root.querySelector("[data-occ-hint]");
      var hintDesk = root.querySelector(".occ-stage__hint-desk");
      var swipeShell = root.querySelector("[data-occ-swipe-shell]");
      var swipeTrack = root.querySelector("[data-occ-swipe-track]");
      var swipeCards = Array.prototype.slice.call(root.querySelectorAll("[data-occ-swipe-card]"));
      var swipeCountEl = root.querySelector("[data-occ-swipe-count]");
      var swipeBarEl = root.querySelector("[data-occ-swipe-bar]");
      var prevBtn = root.querySelector("[data-occ-prev]");
      var nextBtn = root.querySelector("[data-occ-next]");
      var canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
      var isMobileOcc = window.matchMedia("(max-width: 767px)");
      var active = 0;
      var pending = null;
      var hoverTimer = null;
      var dragState = null;
      var swipeDrag = null;
      var swipeLock = false;
      var swipeX = 0;
      var storyTl = null;
      var storyToken = 0;

      function pad(n) { return (n < 10 ? "0" : "") + n; }

      function setDeskHint(text) {
        if (hintDesk) hintDesk.textContent = text;
        else if (hintEl && !hintEl.querySelector(".occ-stage__hint-mob")) hintEl.textContent = text;
      }

      function clearDrag() {
        if (dragState && dragState.card) {
          dragState.card.classList.remove("is-dragging");
          try { dragState.card.releasePointerCapture(dragState.pointerId); } catch (err) {}
        }
        dragState = null;
        setDeskHint("Hover a row · Drag the card");
      }

      function cardStep() {
        if (!swipeTrack || !swipeCards.length) return 0;
        var first = swipeCards[0];
        var gap = parseFloat(window.getComputedStyle(swipeTrack).gap) || 14;
        return first.getBoundingClientRect().width + gap;
      }

      function clampSwipeX(x) {
        var step = cardStep();
        if (!step) return 0;
        var minX = -step * (total - 1);
        return Math.max(minX, Math.min(0, x));
      }

      function applySwipeX(x, animate) {
        if (!swipeTrack) return;
        swipeX = x;
        swipeTrack.style.transition = animate === false ? "none" : "transform 0.45s cubic-bezier(0.22, 1, 0.36, 1)";
        swipeTrack.style.transform = "translate3d(" + x + "px,0,0)";
      }

      function layoutSwipe(index, animate) {
        if (!swipeTrack || !swipeCards.length) return;
        index = ((index % total) + total) % total;
        var step = cardStep();
        applySwipeX(clampSwipeX(-index * step), animate !== false);
        swipeCards.forEach(function (card, i) {
          card.classList.toggle("is-active", i === index);
        });
        if (prevBtn) prevBtn.disabled = index <= 0;
        if (nextBtn) nextBtn.disabled = index >= total - 1;
        if (swipeCountEl) swipeCountEl.textContent = pad(index + 1) + " / " + pad(total);
        if (swipeBarEl) {
          var progress = (index + 1) / total;
          swipeBarEl.style.transform = "scaleX(" + progress + ")";
        }
      }

      function layoutDeck(index, animate) {
        cards.forEach(function (card, i) {
          var offset = i - index;
          var abs = Math.abs(offset);
          var isOn = i === index;
          var x = offset * 28;
          var y = abs * 12 + (isOn ? 0 : 16);
          var rot = offset * 5.5;
          var scale = isOn ? 1 : Math.max(0.78, 0.94 - abs * 0.06);
          var opacity = abs > 3 ? 0 : (isOn ? 1 : Math.max(0.28, 0.8 - abs * 0.18));
          var z = 30 - abs;

          card.classList.toggle("is-active", isOn);
          card.style.zIndex = String(z);
          card.style.pointerEvents = isOn ? "auto" : "none";
          card._occHome = { x: x, y: y, rotation: rot, scale: scale, opacity: opacity };

          var props = {
            x: x,
            y: y,
            rotation: rot,
            scale: scale,
            opacity: opacity,
            transformOrigin: "50% 100%"
          };

          if (useGsap && window.gsap) {
            gsap.killTweensOf(card);
            if (animate === false) gsap.set(card, props);
            else gsap.to(card, Object.assign({ duration: 0.55, ease: "power3.out", overwrite: true }, props));
          } else {
            card.style.transition = animate === false ? "none" : "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.45s ease";
            card.style.transform = "translate3d(" + x + "px," + y + "px,0) rotate(" + rot + "deg) scale(" + scale + ")";
            card.style.opacity = String(opacity);
          }
        });
      }

      function setBackground(index, dir) {
        root.setAttribute("data-occ-dir", dir >= 0 ? "next" : "prev");
        bgs.forEach(function (img, i) {
          var on = i === index;
          if (on) {
            img.classList.remove("is-leave");
            img.classList.add("is-active");
          } else if (img.classList.contains("is-active")) {
            img.classList.remove("is-active");
            img.classList.add("is-leave");
            window.setTimeout(function () { img.classList.remove("is-leave"); }, 700);
          } else {
            img.classList.remove("is-active", "is-leave");
          }
        });
      }

      function setStory(index, animate) {
        index = ((index % total) + total) % total;
        if (index === active && animate !== "force") {
          layoutDeck(index, animate !== false);
          layoutSwipe(index, animate !== false);
          return;
        }

        var prev = active;
        var dir = index >= prev ? 1 : -1;
        active = index;
        pending = null;
        swipeLock = false;
        var story = STORIES[index];
        var label = pad(index + 1);
        var shouldAnimate = animate !== false;

        setBackground(index, dir);

        opts.forEach(function (btn, i) {
          var on = i === index;
          btn.classList.toggle("is-active", on);
          btn.setAttribute("aria-pressed", on ? "true" : "false");
        });

        if (idxEl) idxEl.textContent = label;
        if (countEl) countEl.textContent = label + " / " + pad(total);
        if (metaEl) metaEl.textContent = story.meta;
        if (linkEl) linkEl.setAttribute("href", story.href);

        var progress = (index + 1) / total;
        if (barEl) {
          if (useGsap && window.gsap && shouldAnimate) {
            gsap.to(barEl, { scaleX: progress, duration: 0.45, ease: "power2.out", overwrite: true });
          } else {
            barEl.style.transform = "scaleX(" + progress + ")";
          }
        }

        if (titleLine) {
          storyToken += 1;
          var token = storyToken;
          if (useGsap && window.gsap && shouldAnimate) {
            if (storyTl) storyTl.kill();
            gsap.killTweensOf([titleLine, metaEl].filter(Boolean));
            gsap.set(titleLine, { yPercent: 0, opacity: 1 });
            storyTl = gsap.timeline({
              onInterrupt: function () {
                if (token !== storyToken) return;
                titleLine.textContent = story.title;
                gsap.set(titleLine, { yPercent: 0, opacity: 1 });
                if (metaEl) gsap.set(metaEl, { y: 0, opacity: 1 });
              }
            });
            storyTl
              .to(titleLine, { yPercent: dir > 0 ? -110 : 110, opacity: 0, duration: 0.16, ease: "power2.in" })
              .add(function () {
                if (token !== storyToken) return;
                titleLine.textContent = story.title;
              })
              .fromTo(
                titleLine,
                { yPercent: dir > 0 ? 110 : -110, opacity: 0 },
                { yPercent: 0, opacity: 1, duration: 0.34, ease: "power3.out", immediateRender: false }
              );
            if (metaEl) {
              storyTl.fromTo(
                metaEl,
                { opacity: 0, y: dir > 0 ? 10 : -10 },
                { opacity: 1, y: 0, duration: 0.26, ease: "power2.out", immediateRender: false },
                "-=0.2"
              );
            }
          } else {
            titleLine.textContent = story.title;
            if (titleLine.style) {
              titleLine.style.opacity = "1";
              titleLine.style.transform = "";
            }
          }
        }

        layoutDeck(index, shouldAnimate);
        layoutSwipe(index, shouldAnimate);
      }

      function goTo(index, immediate) {
        if (dragState || swipeDrag) return;
        index = ((index % total) + total) % total;
        if (index === active && !immediate) return;

        if (immediate) {
          if (hoverTimer) {
            window.clearTimeout(hoverTimer);
            hoverTimer = null;
          }
          pending = null;
          setStory(index, true);
          return;
        }

        pending = index;
        if (hoverTimer) window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(function () {
          hoverTimer = null;
          if (pending == null || dragState) return;
          var next = pending;
          pending = null;
          setStory(next, true);
        }, 55);
      }

      opts.forEach(function (btn) {
        var i = parseInt(btn.getAttribute("data-occ-opt"), 10);
        btn.addEventListener("pointerenter", function () {
          if (!canHover.matches) return;
          goTo(i, false);
        });
        btn.addEventListener("focus", function () { goTo(i, true); });
        btn.addEventListener("click", function (e) {
          e.preventDefault();
          goTo(i, true);
        });
      });

      if (barEl) barEl.style.transformOrigin = "left center";
      setStory(0, false);

      function bindDrag(card) {
        card.addEventListener("pointerdown", function (e) {
          if (card !== cards[active]) return;
          if (e.button != null && e.button !== 0) return;
          if (swipeLock) return;
          e.preventDefault();
          var home = card._occHome || { x: 0, y: 0, rotation: 0, scale: 1, opacity: 1 };
          if (hoverTimer) {
            window.clearTimeout(hoverTimer);
            hoverTimer = null;
          }
          pending = null;
          dragState = {
            card: card,
            startX: e.clientX,
            dx: 0,
            home: home,
            pointerId: e.pointerId,
            from: active
          };
          card.classList.add("is-dragging");
          try { card.setPointerCapture(e.pointerId); } catch (err) {}
          if (useGsap && window.gsap) gsap.killTweensOf(card);
          setDeskHint("Release to change occasion");
        });

        card.addEventListener("pointermove", function (e) {
          if (!dragState || dragState.card !== card) return;
          var dx = e.clientX - dragState.startX;
          dragState.dx = dx;
          var rot = dx * 0.045;
          if (useGsap && window.gsap) {
            gsap.set(card, {
              x: dragState.home.x + dx,
              y: dragState.home.y,
              rotation: rot,
              scale: dragState.home.scale
            });
          } else {
            card.style.transform = "translate3d(" + (dragState.home.x + dx) + "px," + dragState.home.y + "px,0) rotate(" + rot + "deg) scale(" + dragState.home.scale + ")";
          }
        });

        function endDrag() {
          if (!dragState || dragState.card !== card) return;
          var dx = dragState.dx;
          var home = dragState.home;
          var from = dragState.from;
          var threshold = Math.min(110, (deck && deck.clientWidth ? deck.clientWidth : 240) * 0.28);
          clearDrag();

          if (Math.abs(dx) > threshold) {
            var next = from + (dx < 0 ? 1 : -1);
            next = Math.max(0, Math.min(total - 1, next));
            if (next === from) {
              layoutDeck(active, true);
              return;
            }
            if (useGsap && window.gsap) {
              swipeLock = true;
              var token = ++storyToken;
              gsap.to(card, {
                x: home.x + (dx < 0 ? -280 : 280),
                opacity: 0,
                rotation: dx < 0 ? -14 : 14,
                duration: 0.26,
                ease: "power2.in",
                overwrite: true,
                onComplete: function () {
                  if (token !== storyToken && active !== from) {
                    swipeLock = false;
                    layoutDeck(active, true);
                    return;
                  }
                  setStory(next, true);
                }
              });
            } else {
              setStory(next, true);
            }
          } else {
            layoutDeck(active, true);
          }
        }

        card.addEventListener("pointerup", endDrag);
        card.addEventListener("pointercancel", endDrag);
        card.addEventListener("lostpointercapture", function () {
          if (dragState && dragState.card === card) endDrag();
        });
      }

      if (!reduceMotion) cards.forEach(bindDrag);

      function bindMobileSwipe() {
        if (!swipeShell || !swipeTrack || !swipeCards.length) return;

        function endSwipeDrag() {
          if (!swipeDrag) return;
          var dx = swipeDrag.dx;
          var startIndex = swipeDrag.from;
          var step = cardStep() || 1;
          var threshold = Math.min(72, step * 0.22);
          var flicked = Math.abs(dx) > threshold;
          var next = startIndex;
          if (flicked) next = startIndex + (dx < 0 ? 1 : -1);
          else {
            var nearest = Math.round(-swipeX / step);
            next = nearest;
          }
          next = Math.max(0, Math.min(total - 1, next));
          swipeShell.classList.remove("is-dragging");
          try { swipeShell.releasePointerCapture(swipeDrag.pointerId); } catch (err) {}
          swipeDrag = null;
          if (next !== active) setStory(next, true);
          else layoutSwipe(active, true);
        }

        swipeShell.addEventListener("pointerdown", function (e) {
          if (!isMobileOcc.matches) return;
          if (e.button != null && e.button !== 0) return;
          if (e.target && e.target.closest && e.target.closest("a,button")) return;
          if (swipeLock) return;
          swipeDrag = {
            startX: e.clientX,
            originX: swipeX,
            dx: 0,
            from: active,
            pointerId: e.pointerId,
            moved: false
          };
          swipeShell.classList.add("is-dragging");
          try { swipeShell.setPointerCapture(e.pointerId); } catch (err) {}
        });

        swipeShell.addEventListener("pointermove", function (e) {
          if (!swipeDrag) return;
          var dx = e.clientX - swipeDrag.startX;
          swipeDrag.dx = dx;
          if (Math.abs(dx) > 6) swipeDrag.moved = true;
          applySwipeX(clampSwipeX(swipeDrag.originX + dx), false);
        });

        swipeShell.addEventListener("pointerup", endSwipeDrag);
        swipeShell.addEventListener("pointercancel", endSwipeDrag);
        swipeShell.addEventListener("lostpointercapture", function () {
          if (swipeDrag) endSwipeDrag();
        });

        if (prevBtn) {
          prevBtn.addEventListener("click", function () {
            if (!isMobileOcc.matches) return;
            goTo(active - 1, true);
          });
        }
        if (nextBtn) {
          nextBtn.addEventListener("click", function () {
            if (!isMobileOcc.matches) return;
            goTo(active + 1, true);
          });
        }

        window.addEventListener("resize", function () {
          if (!isMobileOcc.matches) return;
          layoutSwipe(active, false);
        });

        layoutSwipe(0, false);
      }

      bindMobileSwipe();

      window.addEventListener("blur", clearDrag);
      document.addEventListener("visibilitychange", function () {
        if (document.hidden) clearDrag();
      });
    }

    if (!window.gsap || !window.ScrollTrigger || reduceMotion) {
      var introFallback = document.querySelector("[data-intro]");
      if (introFallback) introFallback.classList.add("is-static", "is-complete");
      initOccStage(false);
      initHowJourney();
      initRequestSteps();
      forceVisible(document);
      return;
    }

    gsap.registerPlugin(ScrollTrigger);
    initOccStage(true);

    /* Homepage — How Booking Works: heading first, then curved cards (no pin) */
    (function initHowStepsArc() {
      var section = document.querySelector("[data-how-steps]");
      if (!section || !document.body.classList.contains("is-home")) return;

      var head = section.querySelector(".how-steps__head");
      var hand = section.querySelector(".how-steps__hand");
      var title = section.querySelector(".how-steps__title");
      var lede = section.querySelector(".how-steps__lede");
      var cards = gsap.utils.toArray(section.querySelectorAll("[data-how-card]"));
      if (!head || cards.length < 3) return;

      var textEls = [hand, title, lede].filter(Boolean);
      var mm = gsap.matchMedia();

      function showAll() {
        gsap.set(textEls.concat(cards).concat([head]), {
          clearProps: "opacity,transform,filter,visibility"
        });
        gsap.set(textEls.concat(cards), { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0 });
      }

      mm.add("(min-width: 981px)", function () {
        gsap.set(textEls, { opacity: 0, y: 36 });
        gsap.set(cards[0], { opacity: 0, y: 90, x: -48, rotate: -10, scale: 0.94 });
        gsap.set(cards[1], { opacity: 0, y: 110, x: 0, rotate: 0, scale: 0.94 });
        gsap.set(cards[2], { opacity: 0, y: 90, x: 48, rotate: 10, scale: 0.94 });

        var tl = gsap.timeline({
          defaults: { ease: "power3.out" },
          scrollTrigger: {
            trigger: section,
            start: "top 75%",
            end: "top 15%",
            scrub: 0.65,
            invalidateOnRefresh: true
          }
        });

        tl.to(hand, { opacity: 1, y: 0, duration: 0.35 }, 0)
          .to(title, { opacity: 1, y: 0, duration: 0.4 }, 0.06)
          .to(lede, { opacity: 1, y: 0, duration: 0.35 }, 0.14)
          .to({}, { duration: 0.18 })
          .to(
            cards[0],
            { opacity: 1, x: 0, y: 28, scale: 1, rotate: -3.5, duration: 0.55 },
            "cards"
          )
          .to(
            cards[1],
            { opacity: 1, x: 0, y: 0, scale: 1, rotate: 0, duration: 0.55 },
            "cards+=0.08"
          )
          .to(
            cards[2],
            { opacity: 1, x: 0, y: 28, scale: 1, rotate: 3.5, duration: 0.55 },
            "cards+=0.16"
          );

        return function () {
          if (tl.scrollTrigger) tl.scrollTrigger.kill();
          tl.kill();
          showAll();
        };
      });

      mm.add("(max-width: 980px)", function () {
        gsap.set(textEls, { opacity: 0, y: 24 });
        gsap.set(cards, { opacity: 0, y: 40, x: 0, rotate: 0, scale: 1 });

        var played = false;
        function playMobile() {
          if (played) return;
          played = true;
          gsap.to(textEls, {
            opacity: 1,
            y: 0,
            duration: 0.7,
            stagger: 0.08,
            ease: "power3.out",
            overwrite: "auto"
          });
          gsap.to(cards, {
            opacity: 1,
            y: 0,
            duration: 0.75,
            stagger: 0.12,
            ease: "power3.out",
            delay: 0.22,
            overwrite: "auto"
          });
        }

        var st = ScrollTrigger.create({
          trigger: section,
          start: "top 82%",
          once: true,
          onEnter: playMobile
        });

        requestAnimationFrame(function () {
          if (section.getBoundingClientRect().top < window.innerHeight * 0.85) playMobile();
        });

        return function () {
          st.kill();
          showAll();
        };
      });
    })();

    function revealIn(el, vars) {
      if (!el) return;
      gsap.fromTo(
        el,
        vars.from,
        Object.assign({
          duration: 0.85,
          ease: "power3.out",
          overwrite: "auto",
          immediateRender: false,
          onStart: function () { el.classList.add("is-inview"); },
          onComplete: function () {
            el.classList.add("is-inview");
            gsap.set(el, { clearProps: "opacity,transform,visibility" });
          },
          scrollTrigger: {
            trigger: el,
            start: "top 92%",
            toggleActions: "play none none none",
            once: true,
            onEnter: function () { el.classList.add("is-inview"); }
          }
        }, vars.to || {})
      );
    }

    /* Text / block reveals — animate TO visible, never leave hidden */
    gsap.utils.toArray("[data-reveal]").forEach(function (el, i) {
      var from = { y: 30, opacity: 0 };
      if (el.getAttribute("data-reveal") === "left") from = { x: -28, opacity: 0 };
      if (el.getAttribute("data-reveal") === "right") from = { x: 28, opacity: 0 };
      if (el.getAttribute("data-reveal") === "scale") from = { scale: 0.96, opacity: 0 };
      revealIn(el, {
        from: from,
        to: {
          x: 0,
          y: 0,
          scale: 1,
          opacity: 1,
          delay: Math.min(i % 6, 4) * 0.04
        }
      });
    });

    /* Headings with split words — CSS owns the reveal; only mark in-view.
       Driving transform with both CSS transition and GSAP left words stuck. */
    gsap.utils.toArray("[data-split]").forEach(function (el) {
      ScrollTrigger.create({
        trigger: el,
        start: "top 92%",
        once: true,
        onEnter: function () {
          el.classList.add("is-inview");
        }
      });
    });

    /* Image reveal masks */
    gsap.utils.toArray("[data-reveal-img]").forEach(function (wrap) {
      var img = wrap.querySelector("img");
      ScrollTrigger.create({
        trigger: wrap,
        start: "top 88%",
        once: true,
        onEnter: function () {
          wrap.classList.add("is-inview");
          gsap.fromTo(
            wrap,
            { clipPath: "inset(10% 8% round 20px)" },
            {
              clipPath: "inset(0% 0% round 0px)",
              duration: 1.05,
              ease: "power3.out",
              clearProps: "clipPath"
            }
          );
          if (img) {
            gsap.fromTo(
              img,
              { scale: 1.1 },
              {
                scale: 1,
                duration: 1.2,
                ease: "power2.out",
                clearProps: "transform"
              }
            );
          }
        }
      });
    });

    /* Card staggers — transform only so images with overlays stay painted */
    document.querySelectorAll(".svc-grid, .budget__grid, .city-grid, .why__list, .reels__frames").forEach(function (grid) {
      var cards = grid.querySelectorAll(".svc-card, .budget-card, .city-card, .why-item, .reel-frame");
      if (!cards.length) return;
      var isBudget = grid.classList.contains("budget__grid") || grid.hasAttribute("data-budget-grid");
      gsap.fromTo(
        cards,
        { y: isBudget ? 40 : 28, rotateX: isBudget ? 8 : 0, transformOrigin: "50% 100%" },
        {
          y: 0,
          rotateX: 0,
          duration: isBudget ? 0.9 : 0.7,
          stagger: isBudget ? 0.12 : 0.07,
          ease: "power3.out",
          clearProps: "transform",
          scrollTrigger: {
            trigger: grid,
            start: "top 88%",
            once: true
          }
        }
      );
      if (isBudget) {
        gsap.fromTo(
          grid.querySelectorAll(".budget-card__line"),
          { scaleX: 0 },
          {
            scaleX: function (i, el) {
              return el.closest(".budget-card--featured") ? 0.28 : 0;
            },
            duration: 0.7,
            stagger: 0.12,
            ease: "power3.out",
            delay: 0.25,
            scrollTrigger: {
              trigger: grid,
              start: "top 88%",
              once: true
            }
          }
        );
      }
    });

    /* Cam Reels — phone stage carousel */
    (function initReelsStage() {
      var root = document.querySelector("[data-reels]");
      if (!root) return;

      var phones = Array.prototype.slice.call(root.querySelectorAll("[data-reels-phone]"));
      var dots = Array.prototype.slice.call(root.querySelectorAll("[data-reels-dots] button"));
      var titleEl = root.querySelector("[data-reels-title]");
      var copyEl = root.querySelector("[data-reels-copy]");
      var prevBtn = root.querySelector("[data-reels-prev]");
      var nextBtn = root.querySelector("[data-reels-next]");
      if (phones.length < 2) return;

      var index = Math.max(0, phones.findIndex(function (p) { return p.classList.contains("is-active"); }));
      if (index < 0) index = 0;
      var timer = null;
      var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

      function render(i) {
        index = (i + phones.length) % phones.length;
        phones.forEach(function (phone, n) {
          phone.classList.remove("is-active", "is-left", "is-right");
          if (n === index) phone.classList.add("is-active");
          else if (n === (index - 1 + phones.length) % phones.length) phone.classList.add("is-left");
          else if (n === (index + 1) % phones.length) phone.classList.add("is-right");
        });
        dots.forEach(function (dot, n) {
          var on = n === index;
          dot.classList.toggle("is-active", on);
          dot.setAttribute("aria-selected", on ? "true" : "false");
        });
        var active = phones[index];
        if (titleEl) titleEl.textContent = active.getAttribute("data-title") || "";
        if (copyEl) copyEl.textContent = active.getAttribute("data-copy") || "";
      }

      function go(i) {
        render(i);
        restart();
      }

      function restart() {
        if (timer) window.clearInterval(timer);
        if (reduce) return;
        timer = window.setInterval(function () { go(index + 1); }, 4200);
      }

      phones.forEach(function (phone, n) {
        phone.addEventListener("click", function () { go(n); });
      });
      dots.forEach(function (dot, n) {
        dot.addEventListener("click", function () { go(n); });
      });
      if (prevBtn) prevBtn.addEventListener("click", function () { go(index - 1); });
      if (nextBtn) nextBtn.addEventListener("click", function () { go(index + 1); });

      var deck = root.querySelector("[data-reels-deck]");
      if (deck && window.PointerEvent) {
        var startX = 0;
        deck.addEventListener("pointerdown", function (e) { startX = e.clientX; });
        deck.addEventListener("pointerup", function (e) {
          var dx = e.clientX - startX;
          if (Math.abs(dx) < 40) return;
          go(index + (dx < 0 ? 1 : -1));
        });
      }

      render(index);
      restart();

      document.addEventListener("visibilitychange", function () {
        if (document.hidden) {
          if (timer) window.clearInterval(timer);
        } else restart();
      });
    })();

    /* Intro — sticky stage + scroll text highlight (no GSAP pin) */
    (function initIntroHighlight() {
      var intro = document.querySelector("[data-intro]");
      if (!intro) return;

      var track = intro.querySelector(".intro__track") || intro;
      var text = intro.querySelector("[data-intro-text]");
      var progressEl = intro.querySelector("[data-intro-progress]");
      var mobileMq = window.matchMedia("(max-width: 640px)");

      function settleIntro() {
        intro.classList.add("is-static", "is-complete");
        intro.classList.remove("is-animating");
        intro.querySelectorAll(".intro-word").forEach(function (word) {
          word.classList.add("is-lit");
          word.classList.remove("is-active");
          if (word.style) word.style.color = "";
        });
        if (progressEl) progressEl.style.transform = "scaleX(1)";
      }

      if (!text) {
        settleIntro();
        return;
      }

      function splitIntroWords(root) {
        if (root.getAttribute("data-intro-split") === "1") return;
        var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
          acceptNode: function (node) {
            if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
            if (node.parentNode && node.parentNode.closest(".intro-word")) return NodeFilter.FILTER_REJECT;
            return NodeFilter.FILTER_ACCEPT;
          }
        });
        var nodes = [];
        var n;
        while ((n = walker.nextNode())) nodes.push(n);

        nodes.forEach(function (node) {
          var accentHost = node.parentNode && node.parentNode.closest("[data-accent]");
          var frag = document.createDocumentFragment();
          var parts = node.nodeValue.split(/(\s+)/);
          parts.forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) {
              frag.appendChild(document.createTextNode(part));
              return;
            }
            var word = document.createElement("span");
            word.className = "intro-word" + (accentHost ? " is-accent" : "");
            word.textContent = part;
            frag.appendChild(word);
          });
          node.parentNode.replaceChild(frag, node);
        });

        root.querySelectorAll("[data-accent]").forEach(function (el) {
          if (el.tagName === "A") return;
          var kids = Array.prototype.slice.call(el.childNodes);
          if (!kids.length) {
            el.remove();
            return;
          }
          kids.forEach(function (kid) { el.parentNode.insertBefore(kid, el); });
          el.remove();
        });

        root.setAttribute("data-intro-split", "1");
      }

      splitIntroWords(text);
      var words = Array.prototype.slice.call(text.querySelectorAll(".intro-word"));
      if (!words.length) {
        settleIntro();
        return;
      }

      function paint(progress) {
        var p = Math.min(1, Math.max(0, progress));
        var exact = p * words.length;
        var idx = Math.floor(exact);

        words.forEach(function (word, i) {
          if (p >= 0.995 || i < idx) {
            word.classList.add("is-lit");
            word.classList.remove("is-active");
          } else if (p > 0 && i === idx) {
            word.classList.add("is-lit", "is-active");
          } else {
            word.classList.remove("is-lit", "is-active");
          }
        });

        if (progressEl) progressEl.style.transform = "scaleX(" + p + ")";
        intro.classList.toggle("is-complete", p > 0.86);
      }

      /* Progress follows the section itself, so scrolling up undoes the
         highlight and the next pass down plays it again. */
      function measure() {
        var rect = track.getBoundingClientRect();
        var view = window.innerHeight || 1;
        var range = rect.height - view;
        if (range > 80) return Math.min(1, Math.max(0, -rect.top / range));
        var start = view * 0.82;
        var end = Math.min(view * 0.28, start - 140);
        return Math.min(1, Math.max(0, (start - rect.top) / (start - end)));
      }

      intro.setAttribute("data-intro-live", "1");
      intro.classList.add("is-animating", "is-ready");
      intro.classList.remove("is-static");

      function requestSync() {
        paint(measure());
      }

      window.addEventListener("scroll", requestSync, { passive: true });
      window.addEventListener("resize", requestSync);
      if (mobileMq.addEventListener) mobileMq.addEventListener("change", requestSync);
      requestSync();
    })();

    /* How-it-works — left copy stays put, cards slide up over each other */
    function initHowJourney() {
      var root = document.querySelector("[data-how]");
      if (!root || root.getAttribute("data-how-ready")) return;
      root.setAttribute("data-how-ready", "1");

      var cards = Array.prototype.slice.call(root.querySelectorAll("[data-how-card]"));
      var indexes = Array.prototype.slice.call(root.querySelectorAll("[data-how-index]"));
      var bar = root.querySelector("[data-how-bar]");
      var count = root.querySelector("[data-how-count]");
      var desktopMq = window.matchMedia("(min-width: 981px)");
      var total = cards.length;
      var triggers = [];
      var lastShown = -1;

      if (!total) return;

      function pad(n) { return (n < 10 ? "0" : "") + n; }

      function setActive(index) {
        index = Math.max(0, Math.min(total - 1, index));
        if (index === lastShown) return;
        lastShown = index;
        indexes.forEach(function (item, i) {
          item.classList.toggle("is-active", i === index);
        });
        cards.forEach(function (card, i) {
          card.classList.toggle("is-active", i === index);
        });
        if (count) count.textContent = pad(index + 1) + " / " + pad(total);
        if (bar) {
          var scale = (index + 1) / total;
          if (window.gsap) gsap.set(bar, { scaleX: scale, transformOrigin: "left center" });
          else bar.style.transform = "scaleX(" + scale + ")";
        }
      }

      function clearMotion() {
        triggers.forEach(function (st) { if (st) st.kill(); });
        triggers = [];
        ["how-progress"].forEach(function (id) {
          if (!window.ScrollTrigger) return;
          var st = ScrollTrigger.getById(id);
          if (st) st.kill();
        });
        cards.forEach(function (card) {
          var face = card.querySelector(".how__card-face");
          if (face && window.gsap) {
            gsap.killTweensOf(face);
            gsap.set(face, { clearProps: "transform" });
          }
        });
      }

      function trackActive() {
        var header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 84;
        var mark = desktopMq.matches ? header + 36 : window.innerHeight * 0.42;
        var current = 0;
        cards.forEach(function (card, i) {
          if (card.getBoundingClientRect().top <= mark) current = i;
        });
        setActive(current);
      }

      function setup() {
        clearMotion();
        lastShown = -1;
        setActive(0);

        if (reduceMotion || !window.gsap || !window.ScrollTrigger) return;

        var header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 84;
        var stickOffset = desktopMq.matches ? header + 24 : header + 8;
        var stick = "top top+=" + Math.round(stickOffset);

        cards.forEach(function (card, i) {
          var face = card.querySelector(".how__card-face");
          if (!face) return;

          if (i < total - 1) {
            var cover = gsap.to(face, {
              scale: 0.94,
              transformOrigin: "center top",
              ease: "none",
              scrollTrigger: {
                id: "how-stack-" + i,
                trigger: cards[i + 1],
                start: "top bottom",
                end: stick,
                scrub: true
              }
            });
            if (cover.scrollTrigger) triggers.push(cover.scrollTrigger);
          }
        });

        triggers.push(ScrollTrigger.create({
          id: "how-progress",
          trigger: root,
          start: "top bottom",
          end: "bottom top",
          onUpdate: trackActive,
          onRefresh: trackActive
        }));
        trackActive();
      }

      function refreshTriggers() {
        if (!window.ScrollTrigger) return;
        triggers = triggers.filter(function (st) {
          return st && st.vars && ScrollTrigger.getById(st.vars.id) === st;
        });
        triggers.forEach(function (st) { st.refresh(); });
        trackActive();
      }

      window.requestAnimationFrame(function () {
        window.requestAnimationFrame(function () {
          setup();
          window.setTimeout(refreshTriggers, 900);
        });
      });

      window.addEventListener("scrollend", refreshTriggers, { passive: true });

      root.querySelectorAll("img").forEach(function (img) {
        if (img.complete) return;
        img.addEventListener("load", function () { setup(); }, { once: true });
      });

      onLoad(function () {
        window.setTimeout(setup, 120);
      });

      var resizeTimer = null;
      window.addEventListener("resize", function () {
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(setup, 180);
      });
      if (desktopMq.addEventListener) desktopMq.addEventListener("change", setup);
    }

    function initRequestSteps() {
      var root = document.querySelector("[data-req]");
      if (!root || root.getAttribute("data-req-ready")) return;
      root.setAttribute("data-req-ready", "1");

      var steps = Array.prototype.slice.call(root.querySelectorAll("[data-req-step]"));
      var jumps = Array.prototype.slice.call(root.querySelectorAll("[data-req-jump]"));
      var count = root.querySelector("[data-req-count]");
      var bar = root.querySelector("[data-req-bar]");
      var fill = root.querySelector("[data-req-fill]");
      var marker = root.querySelector("[data-req-marker]");
      var sheet = root.querySelector(".req__sheet");
      var total = steps.length;
      var spots = [];
      var current = -1;
      if (!total || !sheet) return;

      function pad(n) { return (n < 10 ? "0" : "") + n; }

      function layoutRail() {
        var rail = root.querySelector(".req__rail");
        if (!rail || !steps.length) return;
        var sheetTop = sheet.getBoundingClientRect().top;
        var centers = steps.map(function (step) {
          var num = step.querySelector(".req__num");
          var box = (num || step).getBoundingClientRect();
          return box.top + box.height / 2 - sheetTop;
        });
        var start = centers[0];
        var end = centers[centers.length - 1];
        rail.style.top = start + "px";
        rail.style.bottom = "auto";
        rail.style.height = Math.max(1, end - start) + "px";
        var markerH = marker ? marker.offsetHeight : 13;
        spots = centers.map(function (c) {
          return c - start - markerH / 2;
        });
      }

      function placeMarker(idx, immediate) {
        if (!marker || !fill || !window.gsap) return;
        layoutRail();
        var rail = root.querySelector(".req__rail");
        var railH = (rail && rail.offsetHeight) || 1;
        var markerH = marker.offsetHeight || 13;
        var y = spots[idx] || 0;
        var scale = Math.max(0, Math.min(1, (y + markerH / 2) / railH));
        var vars = { duration: immediate ? 0 : 0.45, ease: "power3.out", overwrite: "auto" };
        gsap.to(marker, Object.assign({ y: y }, vars));
        gsap.to(fill, Object.assign({ scaleY: scale, transformOrigin: "top center" }, vars));
      }

      function setIndex(idx) {
        if (idx === current) return;
        var immediate = current < 0;
        current = idx;
        steps.forEach(function (step, i) {
          step.classList.toggle("is-active", i === idx);
          step.classList.toggle("is-done", i < idx);
        });
        jumps.forEach(function (btn, i) {
          var on = i === idx;
          btn.classList.toggle("is-active", on);
          btn.classList.toggle("is-done", i < idx);
          if (on) btn.setAttribute("aria-current", "step");
          else btn.removeAttribute("aria-current");
        });
        root.classList.toggle("is-waiting", idx === 5);
        root.classList.toggle("is-paid", idx === 6);
        if (count) count.textContent = pad(idx + 1) + " / 0" + total;
        if (bar && window.gsap && !reduceMotion) {
          gsap.to(bar, {
            scaleX: (idx + 1) / total,
            duration: 0.35,
            ease: "power2.out",
            overwrite: "auto"
          });
        } else if (bar) {
          bar.style.transform = "scaleX(" + ((idx + 1) / total) + ")";
        }
        var activeBtn = jumps[idx];
        var nav = root.querySelector(".req__jumps");
        if (activeBtn && nav && window.matchMedia("(max-width: 860px)").matches) {
          nav.scrollTo({
            left: activeBtn.offsetLeft - nav.clientWidth / 2 + activeBtn.offsetWidth / 2,
            behavior: "smooth"
          });
        }
        placeMarker(idx, immediate);
      }

      function settle() {
        root.classList.add("is-static", "is-paid");
        root.classList.remove("is-waiting");
        steps.forEach(function (step, i) {
          step.classList.toggle("is-active", i === total - 1);
          step.classList.add("is-done");
        });
        jumps.forEach(function (btn, i) {
          btn.classList.add("is-done");
          btn.classList.toggle("is-active", i === total - 1);
          if (i === total - 1) btn.setAttribute("aria-current", "step");
          else btn.removeAttribute("aria-current");
        });
        if (count) count.textContent = pad(total) + " / 0" + total;
        if (bar) bar.style.transform = "scaleX(1)";
        layoutRail();
        if (marker) marker.style.transform = "translateY(" + (spots[total - 1] || 0) + "px)";
        if (fill) fill.style.transform = "scaleY(1)";
      }

      jumps.forEach(function (btn) {
        btn.addEventListener("click", function () {
          var i = parseInt(btn.getAttribute("data-req-jump"), 10);
          var step = steps[i];
          if (!step) return;
          setIndex(i);
          var line = window.innerHeight * 0.42;
          var top = step.getBoundingClientRect().top + window.pageYOffset - line;
          window.scrollTo({ top: Math.max(0, top), behavior: reduceMotion ? "auto" : "smooth" });
        });
      });

      if (reduceMotion || !window.gsap || !window.ScrollTrigger) {
        settle();
        return;
      }

      layoutRail();
      setIndex(0);

      function sync() {
        var first = steps[0].getBoundingClientRect();
        if (first.height < 8) return;
        var line = window.innerHeight * 0.46;
        var idx = 0;
        steps.forEach(function (step, i) {
          if (step.getBoundingClientRect().top <= line) idx = i;
        });
        setIndex(idx);
      }

      var ticking = false;
      function onScroll() {
        if (ticking) return;
        ticking = true;
        window.requestAnimationFrame(function () {
          ticking = false;
          sync();
        });
      }
      window.addEventListener("scroll", onScroll, { passive: true });
      window.addEventListener("scrollend", sync, { passive: true });
      window.addEventListener("resize", function () {
        if (current >= 0) placeMarker(current, true);
        sync();
      });
      onLoad(function () {
        if (current >= 0) placeMarker(current, true);
        sync();
      });
      window.requestAnimationFrame(sync);
    }

    initHowJourney();
    initRequestSteps();

    /* Soft parallax — transform only, never opacity.
       Keep .cta__bg out: yPercent on a full-bleed cover leaves edge gaps. */
    gsap.utils.toArray(".phero__banner img").forEach(function (img) {
      gsap.fromTo(
        img,
        { yPercent: -4 },
        {
          yPercent: 6,
          ease: "none",
          scrollTrigger: {
            trigger: img.parentElement || img,
            start: "top bottom",
            end: "bottom top",
            scrub: true
          }
        }
      );
    });

    /* Request flow — Signal Console dispatch theater */
    (function initFlowDispatch() {
      var section = document.querySelector("[data-flow]");
      if (!section) return;

      var stage = section.querySelector("[data-flow-stage]");
      var req = section.querySelector("[data-flow-req]");
      var slots = Array.prototype.slice.call(section.querySelectorAll("[data-flow-slot]"));
      var spokes = Array.prototype.slice.call(section.querySelectorAll("[data-flow-spoke]"));
      var packets = Array.prototype.slice.call(section.querySelectorAll("[data-flow-packet]"));
      var chips = Array.prototype.slice.call(section.querySelectorAll("[data-flow-chip]"));
      var countEl = section.querySelector("[data-flow-count]");
      var liveEl = section.querySelector("[data-flow-live]");
      var statusEl = section.querySelector("[data-flow-status]");
      var broadcastEl = section.querySelector("[data-flow-broadcast]");
      var liveLabel = section.querySelector("[data-flow-live-label]");
      var hudEl = section.querySelector("[data-flow-hud]");
      var meterEl = section.querySelector("[data-flow-meter]");
      var desktopMq = window.matchMedia("(min-width: 1025px)");
      var pace = 1.25;
      var activeTl = null;
      var loopTimer = null;
      var inView = false;
      var started = false;

      function pad(n) {
        return (n < 10 ? "0" : "") + n;
      }

      function setHud(text) {
        if (hudEl) hudEl.textContent = text;
      }

      function lightSlot(i) {
        var slot = slots[i];
        if (!slot) return;
        slot.classList.add("is-lit");
        var em = slot.querySelector("em");
        if (em && !slot.classList.contains("flow-slot--accept")) em.textContent = "Reached";
        if (liveEl) liveEl.textContent = String(i + 1);
        if (countEl) countEl.textContent = pad(i + 1);
        setHud("Signal " + pad(i + 1) + " / 06");
      }

      function acceptSlot() {
        var slot = section.querySelector(".flow-slot--accept");
        if (!slot) return;
        slot.classList.add("is-accepted");
        if (statusEl) statusEl.textContent = "Accepted";
        if (broadcastEl) broadcastEl.textContent = "Matched";
        if (liveLabel) liveLabel.textContent = "Live";
        setHud("Match locked");
        section.classList.add("is-matched");
        if (window.gsap) {
          gsap.fromTo(
            slot,
            { scale: 1.04 },
            { scale: 1, duration: 0.55 / pace, ease: "power3.out", overwrite: true }
          );
        }
      }

      function playPacket(packet, path, duration, delay) {
        if (!packet || !path || !path.getTotalLength) return;
        var len = path.getTotalLength();
        if (!len) return;
        var proxy = { d: 0 };
        gsap.to(proxy, {
          d: len,
          duration: duration / pace,
          delay: delay / pace,
          ease: "power1.inOut",
          onStart: function () {
            gsap.set(packet, { opacity: 1 });
          },
          onUpdate: function () {
            var pt = path.getPointAtLength(proxy.d);
            gsap.set(packet, { attr: { cx: pt.x, cy: pt.y } });
          },
          onComplete: function () {
            gsap.to(packet, { opacity: 0, duration: 0.22 / pace, ease: "power1.out" });
          }
        });
      }

      function resetCycle() {
        if (loopTimer) {
          window.clearTimeout(loopTimer);
          loopTimer = null;
        }
        if (activeTl) {
          activeTl.kill();
          activeTl = null;
        }
        if (window.gsap) {
          gsap.killTweensOf(packets);
          gsap.killTweensOf(spokes);
          if (req) gsap.killTweensOf(req);
          if (meterEl) gsap.killTweensOf(meterEl);
        }

        section.classList.remove("is-matched");
        slots.forEach(function (slot) {
          slot.classList.remove("is-lit", "is-accepted");
          var em = slot.querySelector("em");
          if (em) em.textContent = slot.classList.contains("flow-slot--accept") ? "Waiting" : "Pending";
          if (window.gsap) gsap.set(slot, { clearProps: "transform,scale" });
        });
        chips.forEach(function (chip) {
          chip.classList.remove("is-armed", "is-hot");
        });
        spokes.forEach(function (path) {
          if (!path.getTotalLength) return;
          var len = path.getTotalLength() || 280;
          if (window.gsap) {
            gsap.set(path, {
              strokeDasharray: len,
              strokeDashoffset: len,
              opacity: 0.12
            });
          }
        });
        packets.forEach(function (packet) {
          if (window.gsap) gsap.set(packet, { opacity: 0, attr: { cx: 0, cy: 210 } });
        });
        if (countEl) countEl.textContent = "00";
        if (liveEl) liveEl.textContent = "0";
        if (statusEl) statusEl.textContent = "Waiting";
        if (broadcastEl) broadcastEl.textContent = "Preparing";
        if (liveLabel) liveLabel.textContent = "Armed";
        if (meterEl) meterEl.style.width = "0%";
        setHud("Arming request");
      }

      function scheduleNext() {
        if (loopTimer) window.clearTimeout(loopTimer);
        loopTimer = window.setTimeout(function () {
          loopTimer = null;
          if (!inView || document.hidden) return;
          playCycle(false);
        }, Math.round(1800 / pace));
      }

      function playCycle(isFirst) {
        if (!inView || document.hidden) return;
        if (reduceMotion || !window.gsap) {
          settleFlow(section);
          return;
        }

        resetCycle();
        section.classList.add("is-inview", "is-played", "is-looping");
        started = true;

        var useCables = desktopMq.matches && spokes.length;
        var tl = gsap.timeline({
          defaults: { ease: "power2.out" },
          onComplete: function () {
            if (activeTl !== tl) return;
            activeTl = null;
            scheduleNext();
          }
        });
        tl.timeScale(pace);
        activeTl = tl;

        if (req && isFirst) {
          gsap.fromTo(
            req,
            { opacity: 0, x: useCables ? -22 : 0 },
            {
              opacity: 1,
              x: 0,
              duration: 0.7 / pace,
              ease: "power3.out",
              overwrite: true,
              clearProps: useCables ? "" : "transform"
            }
          );
        } else if (req) {
          gsap.set(req, { opacity: 1, clearProps: "transform,x,y,scale" });
        }

        setHud("Arming request");
        if (liveLabel) liveLabel.textContent = "Armed";
        if (broadcastEl) broadcastEl.textContent = "Preparing";

        chips.forEach(function (chip, i) {
          tl.add(function () {
            chip.classList.add("is-armed");
            if (i === 2) chip.classList.add("is-hot");
          }, 0.18 + i * 0.1);
        });

        if (meterEl) {
          gsap.set(meterEl, { width: "0%" });
          tl.to(meterEl, { width: "100%", duration: 0.85, ease: "power2.inOut" }, 0.25);
        }

        tl.add(function () {
          if (broadcastEl) broadcastEl.textContent = "Broadcasting";
          if (liveLabel) liveLabel.textContent = "Live";
          setHud("Dispatching");
        }, 1.05);

        if (useCables) {
          spokes.forEach(function (path, i) {
            var len = path.getTotalLength ? path.getTotalLength() : 280;
            var isAccept = path.classList.contains("flow__cable--accept");
            gsap.set(path, {
              strokeDasharray: len,
              strokeDashoffset: len,
              opacity: 0.12
            });
            tl.to(
              path,
              {
                strokeDashoffset: 0,
                opacity: isAccept ? 1 : 0.72,
                duration: 0.7,
                ease: "power2.inOut",
                onComplete: function () {
                  if (!isAccept) {
                    gsap.set(path, { strokeDasharray: "5 8", strokeDashoffset: 0 });
                  }
                }
              },
              1.1 + i * 0.09
            );
            if (packets[i]) {
              playPacket(packets[i], path, 0.82, 1.22 + i * 0.1);
            }
            tl.add(function () { lightSlot(i); }, 1.72 + i * 0.12);
          });
        } else {
          slots.forEach(function (_, i) {
            tl.add(function () { lightSlot(i); }, 1.15 + i * 0.11);
          });
          if (countEl) {
            var counter = { n: 0 };
            tl.to(
              counter,
              {
                n: 6,
                duration: 1.05,
                ease: "none",
                onUpdate: function () {
                  countEl.textContent = pad(Math.round(counter.n));
                }
              },
              1.15
            );
          }
        }

        tl.add(acceptSlot, useCables ? 2.75 : 2.0);

        if (req) {
          tl.add(function () {
            gsap.set(req, { clearProps: "transform,x,y,scale" });
            req.style.opacity = "1";
          });
        }
      }

      function startLoop() {
        if (!inView) return;
        if (reduceMotion || !window.gsap) {
          settleFlow(section);
          return;
        }
        if (activeTl || loopTimer) return;
        playCycle(!started);
      }

      function stopLoop() {
        if (loopTimer) {
          window.clearTimeout(loopTimer);
          loopTimer = null;
        }
        if (activeTl) {
          activeTl.kill();
          activeTl = null;
        }
        if (window.gsap) {
          gsap.killTweensOf(packets);
          gsap.killTweensOf(spokes);
        }
      }

      if (reduceMotion) {
        settleFlow(section);
        return;
      }

      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            var was = inView;
            inView = entry.isIntersecting && entry.intersectionRatio >= 0.2;
            if (inView && !was) startLoop();
            else if (!inView && was) stopLoop();
          });
        },
        { threshold: [0, 0.2, 0.35, 0.5] }
      );
      io.observe(stage || section);

      document.addEventListener("visibilitychange", function () {
        if (document.hidden) stopLoop();
        else if (inView) startLoop();
      });
    })();

    /* Locations atlas — hover map + city spotlight */
    (function initLocAtlas() {
      var section = document.querySelector("[data-loc]");
      if (!section) return;

      var CITIES = {
        delhi: {
          name: "Delhi",
          state: "NCR",
          blurb: "Capital light, grand venues and celebrations that move from old lanes to modern halls.",
          href: "/photographers/delhi",
          img: "/assets/img/svc-reception.jpg",
          alt: "Reception photography in Delhi"
        },
        mumbai: {
          name: "Mumbai",
          state: "Maharashtra",
          blurb: "Sea-facing evenings, packed calendars and city energy that films beautifully.",
          href: "/photographers/mumbai",
          img: "/assets/img/hero3.webp",
          alt: "Celebration photography in Mumbai"
        },
        pune: {
          name: "Pune",
          state: "Maharashtra",
          blurb: "Hills nearby, soft monsoon light and intimate pre-wedding moods.",
          href: "/photographers/pune",
          img: "/assets/img/category_pre_wedding.jpg",
          alt: "Pre-wedding photography in Pune"
        },
        hyderabad: {
          name: "Hyderabad",
          state: "Telangana",
          blurb: "Old city light, lakeside evenings and wedding seasons that stretch across the calendar.",
          href: "/photographers/hyderabad",
          img: "/assets/img/hyderabad-charminar.webp",
          alt: "Charminar, Hyderabad"
        },
        vijayawada: {
          name: "Vijayawada",
          state: "Andhra Pradesh",
          blurb: "River banks, temple hills and warm coastal-Andhra celebrations.",
          href: "/photographers/vijayawada",
          img: "/assets/img/vijayawada-krishna-river-indrakeeladri.webp",
          alt: "Krishna river and Indrakeeladri, Vijayawada"
        },
        visakhapatnam: {
          name: "Visakhapatnam",
          state: "Andhra Pradesh",
          blurb: "Beach mornings, hill curves and coastline frames made for destination shoots.",
          href: "/photographers/visakhapatnam",
          img: "/assets/img/visakhapatnam-rk-beach.webp",
          alt: "RK Beach, Visakhapatnam"
        },
        bengaluru: {
          name: "Bengaluru",
          state: "Karnataka",
          blurb: "Garden-city greens, cool evenings and polished urban wedding stories.",
          href: "/photographers/bengaluru",
          img: "/assets/img/bengaluru-vidhana-soudha.webp",
          alt: "Vidhana Soudha, Bengaluru"
        },
        chennai: {
          name: "Chennai",
          state: "Tamil Nadu",
          blurb: "Temple rituals, coastal light and South Indian wedding traditions in frame.",
          href: "/photographers/chennai",
          img: "/assets/img/svc-bride.jpg",
          alt: "Bridal photography in Chennai"
        }
      };

      var pins = Array.prototype.slice.call(section.querySelectorAll("[data-loc-pin]"));
      var panel = section.querySelector("[data-loc-panel]");
      var map = section.querySelector("[data-loc-canvas]");
      var glow = section.querySelector("[data-loc-glow]");
      var giantWrap = section.querySelector(".loc__giant");
      var giantEl = section.querySelector("[data-loc-giant]");
      var imgA = section.querySelector("[data-loc-img]");
      var imgB = section.querySelector("[data-loc-img-b]");
      var stateEl = section.querySelector("[data-loc-state]");
      var nameEl = section.querySelector("[data-loc-name]");
      var blurbEl = section.querySelector("[data-loc-blurb]");
      var linkEl = section.querySelector("[data-loc-link]");
      var hintEl = section.querySelector("[data-loc-hint]");
      var land = section.querySelector("[data-loc-land]");
      var active = "hyderabad";
      var swapTimer = null;
      var giantTimer = null;
      var imgFlip = false;
      var played = false;

      function settle() {
        section.classList.add("is-inview", "is-played");
        if (land) land.style.strokeDashoffset = "0";
      }

      function moveGlow(id) {
        var pin = section.querySelector('[data-loc-pin="' + id + '"]');
        if (!pin || !map) return;
        var x = pin.style.getPropertyValue("--x") || "50%";
        var y = pin.style.getPropertyValue("--y") || "50%";
        map.style.setProperty("--glow-x", x.trim());
        map.style.setProperty("--glow-y", y.trim());
        if (glow) {
          glow.style.left = x.trim();
          glow.style.top = y.trim();
        }
      }

      function swapImage(city, immediate) {
        if (!imgA) return;
        if (!imgB || immediate || reduceMotion) {
          imgA.src = city.img;
          imgA.alt = city.alt;
          imgA.classList.add("is-shown");
          if (imgB) imgB.classList.remove("is-shown");
          return;
        }
        var next = imgFlip ? imgA : imgB;
        var prev = imgFlip ? imgB : imgA;
        next.src = city.img;
        next.alt = city.alt;
        next.classList.add("is-shown");
        prev.classList.remove("is-shown");
        imgA.alt = city.alt;
        imgFlip = !imgFlip;
      }

      function setCity(id, opts) {
        var city = CITIES[id];
        if (!city || (id === active && !(opts && opts.immediate))) return;
        var immediate = opts && opts.immediate;
        active = id;

        pins.forEach(function (pin) {
          var on = pin.getAttribute("data-loc-pin") === id;
          pin.classList.toggle("is-active", on);
          pin.setAttribute("aria-pressed", on ? "true" : "false");
        });
        moveGlow(id);

        function apply() {
          if (stateEl) stateEl.textContent = city.state;
          if (nameEl) nameEl.textContent = city.name;
          if (blurbEl) blurbEl.textContent = city.blurb;
          if (linkEl) {
            linkEl.href = city.href;
            linkEl.innerHTML =
              "Explore " +
              city.name +
              ' <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true"><path d="M2 10L10 2M10 2H4M10 2V8" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
          }
          if (hintEl) hintEl.textContent = city.name + " · Not a live map";
          swapImage(city, immediate);

          if (giantEl) {
            if (immediate || reduceMotion) {
              giantEl.textContent = city.name;
              if (giantWrap) giantWrap.classList.remove("is-swap");
            } else {
              if (giantWrap) giantWrap.classList.add("is-swap");
              window.clearTimeout(giantTimer);
              giantTimer = window.setTimeout(function () {
                giantEl.textContent = city.name;
                if (giantWrap) giantWrap.classList.remove("is-swap");
              }, 180);
            }
          }

          if (panel) panel.classList.remove("is-swap");
        }

        if (immediate || reduceMotion) {
          apply();
          return;
        }

        if (panel) panel.classList.add("is-swap");
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(apply, 140);
      }

      pins.forEach(function (pin) {
        var id = pin.getAttribute("data-loc-pin");
        pin.addEventListener("mouseenter", function () { setCity(id); });
        pin.addEventListener("focus", function () { setCity(id); });
        pin.addEventListener("click", function () { setCity(id); });
      });

      function play() {
        if (played) return;
        played = true;
        settle();
        if (reduceMotion) return;
        if (window.gsap && land && land.getTotalLength) {
          var len = land.getTotalLength();
          gsap.set(land, { strokeDasharray: len, strokeDashoffset: len });
          gsap.to(land, { strokeDashoffset: 0, duration: 2.4, ease: "power2.out" });
        }
      }

      setCity(active, { immediate: true });

      if (reduceMotion) {
        settle();
        return;
      }

      if (window.ScrollTrigger) {
        ScrollTrigger.create({
          trigger: section.querySelector("[data-loc-atlas]") || section,
          start: "top 75%",
          once: true,
          onEnter: play
        });
      } else {
        section.classList.add("is-inview");
        play();
      }

      window.setTimeout(function () {
        if (!played) {
          var rect = section.getBoundingClientRect();
          if (rect.top < window.innerHeight && rect.bottom > 0) settle();
        }
      }, 2500);
    })();

    /* Services — popular guides preview index */
    (function initGuidesIndex() {
      var root = document.querySelector("[data-guides]");
      if (!root) return;

      var items = Array.prototype.slice.call(root.querySelectorAll("[data-guides-item]"));
      var preview = root.querySelector("[data-guides-preview]");
      var imgEl = root.querySelector("[data-guides-img]");
      var catEl = root.querySelector("[data-guides-cat]");
      var titleEl = root.querySelector("[data-guides-title]");
      var swapTimer = null;
      var active = items.find(function (el) { return el.classList.contains("is-active"); }) || items[0];

      function setActive(item, immediate) {
        if (!item) return;
        items.forEach(function (el) { el.classList.toggle("is-active", el === item); });
        var cat = item.getAttribute("data-cat") || "";
        var title = (item.querySelector(".guides-item__name") || {}).textContent || "";
        var src = item.getAttribute("data-img") || "";
        var alt = item.getAttribute("data-alt") || title;

        function apply() {
          if (catEl) catEl.textContent = cat;
          if (titleEl) titleEl.textContent = title;
          if (imgEl && src) {
            imgEl.src = src;
            imgEl.alt = alt;
          }
          if (preview) preview.classList.remove("is-swap");
        }

        if (!preview || immediate || reduceMotion) {
          apply();
          return;
        }

        preview.classList.add("is-swap");
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(apply, 180);
      }

      items.forEach(function (item) {
        item.addEventListener("mouseenter", function () { setActive(item); });
        item.addEventListener("focus", function () { setActive(item); });
      });

      setActive(active, true);

      if (!reduceMotion && window.gsap && window.ScrollTrigger) {
        gsap.fromTo(
          items,
          { y: 18, opacity: 0.2 },
          {
            y: 0,
            opacity: 1,
            duration: 0.55,
            stagger: 0.04,
            ease: "power2.out",
            clearProps: "transform,opacity",
            scrollTrigger: {
              trigger: root.querySelector("[data-guides-index]") || root,
              start: "top 85%",
              once: true
            }
          }
        );
      }
    })();

    /* Services — how-it-works process rail */
    (function initSvcPath() {
      var root = document.querySelector("[data-svc-path]");
      if (!root) return;

      var steps = Array.prototype.slice.call(root.querySelectorAll("[data-path-step]"));
      var dots = Array.prototype.slice.call(root.querySelectorAll("[data-path-dot]"));
      var fill = root.querySelector("[data-path-fill]");
      var visual = root.querySelector("[data-path-visual]");
      var imgEl = root.querySelector("[data-path-img-el]");
      if (!steps.length) return;

      var activeIndex = 0;
      var swapTimer = null;
      var verticalFill = false;
      var mqRail = window.matchMedia("(max-width: 1024px)");

      function measureFillAxis() {
        verticalFill = mqRail.matches;
      }

      function setFill(index) {
        if (!fill) return;
        var ratio = steps.length <= 1 ? 1 : index / (steps.length - 1);
        var amount = Math.max(0.12, ratio || 0.12);
        fill.style.transform = verticalFill
          ? "scaleY(" + amount + ")"
          : "scaleX(" + amount + ")";
      }

      function setVisual(step) {
        if (!imgEl || !step) return;
        var nextSrc = step.getAttribute("data-path-img");
        var nextAlt = step.getAttribute("data-path-alt") || "";
        if (!nextSrc || imgEl.getAttribute("src") === nextSrc) return;
        if (reduceMotion) {
          imgEl.setAttribute("src", nextSrc);
          imgEl.setAttribute("alt", nextAlt);
          return;
        }
        if (visual) visual.classList.add("is-swap");
        window.clearTimeout(swapTimer);
        swapTimer = window.setTimeout(function () {
          imgEl.setAttribute("src", nextSrc);
          imgEl.setAttribute("alt", nextAlt);
          if (visual) visual.classList.remove("is-swap");
        }, 180);
      }

      function setActive(index) {
        activeIndex = index;
        steps.forEach(function (step, i) {
          var on = i === index;
          step.classList.toggle("is-active", on);
          if (i <= index) step.classList.add("is-seen");
        });
        dots.forEach(function (dot, i) {
          var on = i === index;
          var seen = i <= index;
          dot.classList.toggle("is-active", seen);
          if (on) dot.setAttribute("aria-current", "step");
          else dot.removeAttribute("aria-current");
        });
        setFill(index);
        setVisual(steps[index]);
      }

      measureFillAxis();
      setActive(0);

      dots.forEach(function (dot, i) {
        dot.addEventListener("click", function () {
          setActive(i);
        });
      });

      window.addEventListener("resize", function () {
        measureFillAxis();
        setFill(activeIndex);
      });

      if (reduceMotion) {
        steps.forEach(function (step) { step.classList.add("is-seen", "is-active"); });
        setFill(steps.length - 1);
        return;
      }

      if (window.ScrollTrigger) {
        steps.forEach(function (step, i) {
          ScrollTrigger.create({
            trigger: step,
            start: "top 72%",
            end: "bottom 42%",
            onEnter: function () { setActive(i); },
            onEnterBack: function () { setActive(i); }
          });
        });
      }
    })();

    /* About page — thesis word highlight, counters, flow, camartes */
    (function initAboutPage() {
      var thesis = document.querySelector("[data-about-thesis]");
      if (thesis) {
        var text = thesis.querySelector("[data-about-thesis-text]");
        if (text) {
          var walker = document.createTreeWalker(text, NodeFilter.SHOW_TEXT, {
            acceptNode: function (node) {
              if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
              if (node.parentNode && node.parentNode.closest(".about-thesis-word")) return NodeFilter.FILTER_REJECT;
              return NodeFilter.FILTER_ACCEPT;
            }
          });
          var nodes = [];
          while (walker.nextNode()) nodes.push(walker.currentNode);
          nodes.forEach(function (node) {
            var accentHost = node.parentNode && node.parentNode.closest("[data-accent]");
            var parts = node.nodeValue.split(/(\s+)/);
            var frag = document.createDocumentFragment();
            parts.forEach(function (part) {
              if (!part) return;
              if (/^\s+$/.test(part)) {
                frag.appendChild(document.createTextNode(part));
                return;
              }
              var span = document.createElement("span");
              span.className = "about-thesis-word" + (accentHost ? " is-accent" : "");
              span.textContent = part;
              frag.appendChild(span);
            });
            node.parentNode.replaceChild(frag, node);
          });
          text.querySelectorAll("[data-accent]").forEach(function (el) {
            if (el.tagName === "A") return;
            var kids = Array.prototype.slice.call(el.childNodes);
            kids.forEach(function (kid) { el.parentNode.insertBefore(kid, el); });
            el.remove();
          });

          var words = Array.prototype.slice.call(text.querySelectorAll(".about-thesis-word"));
          function paintThesis(progress) {
            var p = Math.min(1, Math.max(0, progress));
            var exact = p * Math.max(1, words.length);
            var idx = Math.floor(exact);
            words.forEach(function (word, i) {
              if (p >= 0.995 || i < idx) {
                word.classList.add("is-lit");
                word.classList.remove("is-active");
              } else if (p > 0 && i === idx) {
                word.classList.add("is-lit", "is-active");
              } else {
                word.classList.remove("is-lit", "is-active");
              }
            });
            thesis.classList.toggle("is-complete", p > 0.9);
          }

          /* Progress follows the heading through the viewport so scroll-up
             undoes the highlight and the next pass down plays it again. */
          function measureThesis() {
            var target = text.getBoundingClientRect();
            var view = window.innerHeight || 1;
            var start = view * 0.88; /* progress 0 — heading near bottom */
            var end = view * 0.18;   /* progress 1 — heading near top */
            var span = Math.max(220, start - end);
            return Math.min(1, Math.max(0, (start - target.top) / span));
          }

          if (reduceMotion || !words.length) {
            thesis.classList.add("is-static", "is-complete");
            words.forEach(function (w) { w.classList.add("is-lit"); });
          } else {
            thesis.setAttribute("data-about-thesis-live", "1");
            thesis.classList.add("is-animating");
            thesis.classList.remove("is-static");

            var thesisRaf = 0;
            function syncThesis() {
              if (thesisRaf) return;
              thesisRaf = window.requestAnimationFrame(function () {
                thesisRaf = 0;
                paintThesis(measureThesis());
              });
            }

            window.addEventListener("scroll", syncThesis, { passive: true });
            window.addEventListener("resize", syncThesis);
            paintThesis(measureThesis());
          }
        }
      }

      var reason = document.querySelector("[data-about-reason]");
      if (reason && window.gsap && window.ScrollTrigger && !reduceMotion) {
        var counters = reason.querySelectorAll("[data-about-count]");
        counters.forEach(function (el) {
          var target = parseInt(el.getAttribute("data-to") || "0", 10);
          var obj = { n: 0 };
          ScrollTrigger.create({
            trigger: el,
            start: "top 85%",
            once: true,
            onEnter: function () {
              gsap.to(obj, {
                n: target,
                duration: 1.2,
                ease: "power2.out",
                onUpdate: function () {
                  el.textContent = String(Math.round(obj.n)).padStart(2, "0");
                }
              });
            }
          });
        });
      } else if (reason) {
        reason.querySelectorAll("[data-about-count]").forEach(function (el) {
          var target = parseInt(el.getAttribute("data-to") || "0", 10);
          el.textContent = String(target).padStart(2, "0");
        });
      }

      var flow = document.querySelector("[data-about-flow]");
      if (flow) {
        var steps = Array.prototype.slice.call(flow.querySelectorAll("[data-about-flow-step]"));
        var fill = flow.querySelector("[data-about-flow-fill]");
        function setFlow(index) {
          steps.forEach(function (step, i) {
            step.classList.toggle("is-active", i === index);
            if (i <= index) step.classList.add("is-seen");
          });
          if (fill) {
            var ratio = steps.length <= 1 ? 1 : index / (steps.length - 1);
            fill.style.transform = "scaleX(" + Math.max(0.12, ratio) + ")";
          }
        }
        if (reduceMotion) {
          steps.forEach(function (s) { s.classList.add("is-active", "is-seen"); });
          if (fill) fill.style.transform = "scaleX(1)";
        } else if (window.ScrollTrigger) {
          setFlow(0);
          steps.forEach(function (step, i) {
            ScrollTrigger.create({
              trigger: step,
              start: "top 72%",
              end: "bottom 45%",
              onEnter: function () { setFlow(i); },
              onEnterBack: function () { setFlow(i); }
            });
          });
        }
      }

      /* Camartes chain is static — no entrance animation needed */
    })();

    /* Failsafe after ScrollTriggers are created */
    window.setTimeout(function () {
      forceVisible(document);
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    }, 1800);

    onLoad(function () {
      ScrollTrigger.refresh();
      forceVisible(document);
    });
  });
})();
