/* ==========================================================================
   OKO Site Progressive Enhancement — Round 3 (zero dependencies)
   - Sticky glass header firm-up on scroll
   - Scroll reveals, staggered cards, self-drawing dividers (transform/opacity only)
   - Monospace HUD micro-label decode (once, short, 0 CLS)
   - Animated counters strictly on real v3 platform numbers (12, 1, 0, 3)
   - ThunderBlock receipt demo sequence (allowed -> refused -> waiting -> sealed stamp/flash)
   - Cursor-follow light on dark cards & subtle magnetic hover on primary CTAs
   - Off-screen dark-band aurora pausing for 60fps efficiency
   - Fully disabled/instant under prefers-reduced-motion; 100% readable with JS off
   ========================================================================== */
(function () {
  "use strict";

  const root = document.documentElement;
  const REDUCED_QUERY = "(prefers-reduced-motion: reduce)";
  const reducedMotion = window.matchMedia(REDUCED_QUERY);
  const finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");

  // Query fresh MQL for live checks so polling inside rAF never suppresses Blink's change event on reducedMotion
  function isReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia(REDUCED_QUERY).matches);
  }

  // ------------------------------------------------------------------------
  // 1. Copy-to-clipboard buttons (emails & code snippets)
  // ------------------------------------------------------------------------
  document.addEventListener("click", function (ev) {
    const btn = ev.target.closest("[data-copy]");
    if (!btn) return;
    const text = btn.getAttribute("data-copy");
    if (!text) return;

    const container = btn.parentElement;
    const status = container ? container.querySelector(".copy-status") : null;

    function announce(msg) {
      if (status) {
        status.textContent = msg;
        setTimeout(function () { status.textContent = ""; }, 2600);
      }
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        announce("Copied " + text);
      }, function () {
        announce("Select and copy: " + text);
      });
    } else {
      announce("Select and copy: " + text);
    }
  });

  // ------------------------------------------------------------------------
  // 2. Mobile <details> drawer ergonomics (Escape & desktop resize)
  // ------------------------------------------------------------------------
  const mobileNav = document.querySelector(".mobile-nav");
  if (mobileNav) {
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && mobileNav.open) {
        mobileNav.open = false;
        const summary = mobileNav.querySelector("summary");
        if (summary) summary.focus();
      }
    });

    const mq = window.matchMedia("(min-width: 961px)");
    mq.addEventListener("change", function (ev) {
      if (ev.matches && mobileNav.open) mobileNav.open = false;
    });
  }

  // ------------------------------------------------------------------------
  // 3. Observatory stage live-region announcement (visual tabs work in pure CSS)
  // ------------------------------------------------------------------------
  const obsForm = document.querySelector(".obs-fieldset");
  if (obsForm) {
    const live = document.getElementById("obs-live");
    const messages = {
      "obs-s1": "Stage 1 of 4: Proposal waiting for human approval.",
      "obs-s2": "Stage 2 of 4: Local draft approved; external send stays outside scope.",
      "obs-s3": "Stage 3 of 4: Local draft ready; external send refused.",
      "obs-s4": "Stage 4 of 4: Sample record ready for review. Illustration only."
    };

    const params = new URLSearchParams(window.location.search);
    if (params.get("stage") === "review") {
      const s4 = document.getElementById("obs-s4");
      if (s4) s4.checked = true;
    }

    obsForm.addEventListener("change", function (ev) {
      if (ev.target && ev.target.name === "obs-stage" && live) {
        live.textContent = messages[ev.target.id] || "";
      }
    });
  }

  // ------------------------------------------------------------------------
  // 4. Sticky glass header firms up on scroll
  // ------------------------------------------------------------------------
  let scrollTicking = false;
  function syncScrollHeader() {
    scrollTicking = false;
    root.classList.toggle("is-scrolled", window.scrollY > 18);
  }
  syncScrollHeader();
  window.addEventListener("scroll", function () {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(syncScrollHeader);
    }
  }, { passive: true });

  // Stop all motion enhancements cleanly when user prefers reduced motion
  if (isReducedMotion()) {
    return;
  }

  let motionActive = true;
  const teardownHooks = [];
  let tornDown = false;

  function teardownMotion() {
    if (tornDown) return;
    tornDown = true;
    motionActive = false;
    root.classList.remove("oko-anim");
    for (let i = 0; i < teardownHooks.length; i++) {
      teardownHooks[i]();
    }
  }

  function canAnimate() {
    if (!motionActive) return false;
    if (isReducedMotion()) {
      teardownMotion();
      return false;
    }
    return true;
  }

  root.classList.add("oko-anim");

  function onReducedMotionChange(ev) {
    if ((ev && ev.matches) || isReducedMotion()) {
      teardownMotion();
    }
  }
  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener("change", onReducedMotionChange);
  } else if (reducedMotion.addListener) {
    reducedMotion.addListener(onReducedMotionChange);
  }

  // ------------------------------------------------------------------------
  // 5. Off-screen dark-band aurora pausing (keeps GPU idle off-screen)
  // ------------------------------------------------------------------------
  if ("IntersectionObserver" in window) {
    const darkBands = document.querySelectorAll(".band-dark, .band-panel, .page-hero, .site-footer");
    let bandIO = new IntersectionObserver(function (entries) {
      if (!canAnimate()) return;
      for (let i = 0; i < entries.length; i++) {
        entries[i].target.classList.toggle("is-inview", entries[i].isIntersecting);
      }
    }, { rootMargin: "140px 0px" });
    for (let i = 0; i < darkBands.length; i++) {
      bandIO.observe(darkBands[i]);
    }
    teardownHooks.push(function () {
      if (bandIO) {
        bandIO.disconnect();
        bandIO = null;
      }
      for (let i = 0; i < darkBands.length; i++) {
        darkBands[i].classList.remove("is-inview");
      }
    });
  }

  // ------------------------------------------------------------------------
  // 6. Scroll reveals, staggered card entry & self-drawing plate dividers
  //    (Content visible by default with JS off; only below-fold items arm)
  // ------------------------------------------------------------------------
  const staggerContainers = document.querySelectorAll(
    ".grid-2, .grid-3, .grid-4, .thesis-grid, .metric-strip, .stat-grid"
  );
  for (let c = 0; c < staggerContainers.length; c++) {
    const kids = staggerContainers[c].children;
    for (let k = 0; k < kids.length; k++) {
      kids[k].style.setProperty("--reveal-delay", Math.min(k * 65, 360) + "ms");
    }
  }

  const revealTargets = document.querySelectorAll(
    ".plate-head, .card, .thesis-item, .metric-tile, .block-instrument, .ivar-feature, .diagram-plate, .stat-box, .table-wrap, .obs-stage-box, .snippet-card"
  );

  const vh = window.innerHeight || 900;
  const armed = [];

  for (let i = 0; i < revealTargets.length; i++) {
    const el = revealTargets[i];
    const rect = el.getBoundingClientRect();
    // Never hide elements already inside or above the initial viewport
    if (rect.top >= vh * 0.96) {
      el.classList.add("will-reveal");
      armed.push(el);
    }
  }

  function revealElement(el) {
    el.classList.remove("will-reveal");
    el.classList.add("is-revealed");
  }

  let revealIO = null;
  let revealScrollRaf = 0;
  let onRevealScroll = null;
  let flushPassedReveals = null;

  if (armed.length && "IntersectionObserver" in window) {
    revealIO = new IntersectionObserver(function (entries) {
      if (!canAnimate()) return;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          revealElement(entries[i].target);
          if (revealIO) revealIO.unobserve(entries[i].target);
        }
      }
    }, { threshold: 0.05, rootMargin: "0px 0px -24px 0px" });

    for (let i = 0; i < armed.length; i++) {
      revealIO.observe(armed[i]);
    }

    // Safety net for anchor jumps & fast scroll: reveal anything in view or scrolled past
    flushPassedReveals = function () {
      revealScrollRaf = 0;
      if (!canAnimate()) return;
      const curH = window.innerHeight || 900;
      for (let i = 0; i < armed.length; i++) {
        const el = armed[i];
        if (el.classList.contains("will-reveal")) {
          const r = el.getBoundingClientRect();
          if (r.top < curH * 0.98) {
            revealElement(el);
            if (revealIO) revealIO.unobserve(el);
          }
        }
      }
    };
    onRevealScroll = function () {
      if (!canAnimate()) return;
      if (!revealScrollRaf) {
        revealScrollRaf = requestAnimationFrame(flushPassedReveals);
      }
    };
    window.addEventListener("scroll", onRevealScroll, { passive: true });
    window.addEventListener("hashchange", flushPassedReveals);
  } else {
    for (let i = 0; i < armed.length; i++) {
      revealElement(armed[i]);
    }
  }

  teardownHooks.push(function () {
    if (revealScrollRaf) {
      cancelAnimationFrame(revealScrollRaf);
      revealScrollRaf = 0;
    }
    if (revealIO) {
      revealIO.disconnect();
      revealIO = null;
    }
    if (onRevealScroll) {
      window.removeEventListener("scroll", onRevealScroll);
    }
    if (flushPassedReveals) {
      window.removeEventListener("hashchange", flushPassedReveals);
    }
    for (let i = 0; i < armed.length; i++) {
      revealElement(armed[i]);
      armed[i].style.removeProperty("--reveal-delay");
    }
    for (let c = 0; c < staggerContainers.length; c++) {
      const kids = staggerContainers[c].children;
      for (let k = 0; k < kids.length; k++) {
        kids[k].style.removeProperty("--reveal-delay");
      }
    }
  });

  // ------------------------------------------------------------------------
  // 7. Monospace HUD micro-label decode (once, short, zero CLS)
  // ------------------------------------------------------------------------
  const GLYPHS = "0123456789ABCDEF/_:#";
  const activeDecodes = new Set();

  function finishDecode(job) {
    if (job.rafId) {
      cancelAnimationFrame(job.rafId);
      job.rafId = 0;
    }
    if (job.timerId) {
      clearTimeout(job.timerId);
      job.timerId = 0;
    }
    job.el.textContent = job.original;
    job.el.removeAttribute("aria-label");
    activeDecodes.delete(job);
  }

  function runDecode(el) {
    if (!canAnimate()) return;
    if (el.dataset.decoded === "1") return;
    if (el.children.length > 0) return;
    const original = el.textContent;
    if (!original || original.trim().length < 3) return;
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    el.dataset.decoded = "1";
    el.setAttribute("aria-label", original);

    const len = original.length;
    const duration = 380;
    const start = performance.now();
    const job = { el: el, original: original, rafId: 0, timerId: 0 };
    activeDecodes.add(job);

    function frame(now) {
      job.rafId = 0;
      if (!canAnimate()) {
        finishDecode(job);
        return;
      }
      const p = Math.min(1, (now - start) / duration);
      const locked = Math.floor(p * len);
      let out = "";
      for (let i = 0; i < len; i++) {
        const ch = original[i];
        if (i < locked || ch === " " || ch === "·" || ch === "§") {
          out += ch;
        } else {
          out += GLYPHS[(i * 7 + Math.floor(now * 0.06)) % GLYPHS.length];
        }
      }
      el.textContent = out;
      if (p < 1) {
        job.rafId = requestAnimationFrame(frame);
      } else {
        finishDecode(job);
      }
    }
    job.rafId = requestAnimationFrame(frame);
    // Fallback: rAF can stall (background tab, throttled renderer); always restore the real text.
    job.timerId = setTimeout(function () { finishDecode(job); }, duration + 120);
  }

  const eyebrows = document.querySelectorAll(".eyebrow");
  let decodeIO = null;
  if (eyebrows.length && "IntersectionObserver" in window) {
    decodeIO = new IntersectionObserver(function (entries) {
      if (!canAnimate()) return;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          runDecode(entries[i].target);
          if (decodeIO) decodeIO.unobserve(entries[i].target);
        }
      }
    }, { threshold: 0.2 });

    for (let i = 0; i < eyebrows.length; i++) {
      const eb = eyebrows[i];
      if (eb.children.length === 0) {
        decodeIO.observe(eb);
      }
    }
  }

  teardownHooks.push(function () {
    if (decodeIO) {
      decodeIO.disconnect();
      decodeIO = null;
    }
    const jobs = Array.from(activeDecodes);
    for (let i = 0; i < jobs.length; i++) {
      finishDecode(jobs[i]);
    }
    for (let i = 0; i < eyebrows.length; i++) {
      const eb = eyebrows[i];
      const lbl = eb.getAttribute("aria-label");
      if (eb.dataset.decoded === "1" && lbl) {
        eb.textContent = lbl;
        eb.removeAttribute("aria-label");
      }
    }
  });

  // ------------------------------------------------------------------------
  // 8. Animated Counters strictly on real v3 platform numbers (12, 1, 0, 3)
  // ------------------------------------------------------------------------
  const counters = document.querySelectorAll("[data-count]");
  const activeCounters = new Set();
  let countIO = null;

  function finishCounter(job) {
    if (job.rafId) {
      cancelAnimationFrame(job.rafId);
      job.rafId = 0;
    }
    job.el.textContent = String(job.target);
    activeCounters.delete(job);
  }

  if (counters.length && "IntersectionObserver" in window) {
    function animateCounter(el) {
      if (el.dataset.counted === "1") return;
      const target = parseInt(el.getAttribute("data-count"), 10);
      if (isNaN(target)) return;
      el.dataset.counted = "1";
      if (!canAnimate()) {
        el.textContent = String(target);
        return;
      }

      const duration = 740;
      const start = performance.now();
      const job = { el: el, target: target, rafId: 0 };
      activeCounters.add(job);

      function tick(now) {
        job.rafId = 0;
        if (!canAnimate()) {
          finishCounter(job);
          return;
        }
        const t = Math.min(1, (now - start) / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const val = Math.round(eased * target);
        el.textContent = String(val);
        if (t < 1) {
          job.rafId = requestAnimationFrame(tick);
        } else {
          finishCounter(job);
        }
      }
      job.rafId = requestAnimationFrame(tick);
    }

    countIO = new IntersectionObserver(function (entries) {
      if (!canAnimate()) return;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].isIntersecting) {
          animateCounter(entries[i].target);
          if (countIO) countIO.unobserve(entries[i].target);
        }
      }
    }, { threshold: 0.25 });

    for (let i = 0; i < counters.length; i++) {
      countIO.observe(counters[i]);
    }
  }

  teardownHooks.push(function () {
    if (countIO) {
      countIO.disconnect();
      countIO = null;
    }
    const jobs = Array.from(activeCounters);
    for (let i = 0; i < jobs.length; i++) {
      finishCounter(jobs[i]);
    }
    for (let i = 0; i < counters.length; i++) {
      const target = parseInt(counters[i].getAttribute("data-count"), 10);
      if (!isNaN(target)) {
        counters[i].textContent = String(target);
        counters[i].dataset.counted = "1";
      }
    }
  });

  // ------------------------------------------------------------------------
  // 9. ThunderBlock Receipt Demo Sequence (allowed -> refused -> waiting -> sealed)
  // ------------------------------------------------------------------------
  const receiptDemo = document.querySelector("[data-receipt-demo]");
  if (receiptDemo) {
    const rows = receiptDemo.querySelectorAll(".run-row");
    const receiptCard = receiptDemo.querySelector(".block-receipt");
    const replayBtn = document.getElementById("receipt-replay");
    let timers = [];
    let seqRaf1 = 0;
    let seqRaf2 = 0;
    let seqIO = null;
    let playedOnce = false;

    function clearTimers() {
      if (seqRaf1) {
        cancelAnimationFrame(seqRaf1);
        seqRaf1 = 0;
      }
      if (seqRaf2) {
        cancelAnimationFrame(seqRaf2);
        seqRaf2 = 0;
      }
      for (let i = 0; i < timers.length; i++) clearTimeout(timers[i]);
      timers = [];
    }

    function revealReceiptStatic() {
      clearTimers();
      receiptDemo.classList.remove("seq-armed");
      for (let i = 0; i < rows.length; i++) {
        rows[i].classList.remove("step-active");
      }
      if (receiptCard) receiptCard.classList.remove("is-sealed");
    }

    function playReceiptSequence() {
      if (!canAnimate()) {
        revealReceiptStatic();
        return;
      }
      clearTimers();
      receiptDemo.classList.add("seq-armed");
      for (let i = 0; i < rows.length; i++) {
        rows[i].classList.remove("step-active");
      }
      if (receiptCard) receiptCard.classList.remove("is-sealed");

      // Schedule next paint cleanly before stepping through Allowed -> Refused -> Waiting -> Sealed
      seqRaf1 = requestAnimationFrame(function () {
        seqRaf1 = 0;
        if (!canAnimate()) {
          revealReceiptStatic();
          return;
        }
        seqRaf2 = requestAnimationFrame(function () {
          seqRaf2 = 0;
          if (!canAnimate()) {
            revealReceiptStatic();
            return;
          }
          const delays = [90, 470, 940, 1360];
          for (let i = 0; i < rows.length; i++) {
            (function (idx) {
              timers.push(setTimeout(function () {
                if (!canAnimate()) return;
                rows[idx].classList.add("step-active");
              }, delays[idx] || idx * 400));
            })(i);
          }
          if (receiptCard) {
            timers.push(setTimeout(function () {
              if (!canAnimate()) return;
              receiptCard.classList.add("is-sealed");
            }, 1660));
          }
        });
      });
    }

    // Arm only if below initial viewport so above-fold isn't hidden
    if (receiptDemo.getBoundingClientRect().top >= vh * 0.9) {
      receiptDemo.classList.add("seq-armed");
    }

    if ("IntersectionObserver" in window) {
      seqIO = new IntersectionObserver(function (entries) {
        if (!canAnimate()) return;
        if (entries[0].isIntersecting && !playedOnce) {
          playedOnce = true;
          playReceiptSequence();
          if (seqIO) seqIO.unobserve(receiptDemo);
        }
      }, { threshold: 0.25 });
      seqIO.observe(receiptDemo);
    }

    function onReplayClick() {
      if (!canAnimate()) return;
      playedOnce = true;
      playReceiptSequence();
    }

    if (replayBtn) {
      replayBtn.addEventListener("click", onReplayClick);
    }

    teardownHooks.push(function () {
      if (seqIO) {
        seqIO.disconnect();
        seqIO = null;
      }
      if (replayBtn) {
        replayBtn.removeEventListener("click", onReplayClick);
      }
      revealReceiptStatic();
    });
  }

  // ------------------------------------------------------------------------
  // 10. Cursor-follow spotlight on dark cards (CSS custom properties --mx, --my)
  // ------------------------------------------------------------------------
  if (finePointer.matches) {
    let activeCard = null;
    let cardRaf = 0;
    let lastClientX = 0;
    let lastClientY = 0;
    const spotlightCards = document.querySelectorAll(
      ".card-dark, .stat-box, .diagram-plate, .metric-tile, .hero-pillar-card"
    );

    function updateCardLight() {
      cardRaf = 0;
      if (!canAnimate() || !activeCard) {
        activeCard = null;
        return;
      }
      const r = activeCard.getBoundingClientRect();
      activeCard.style.setProperty("--mx", (lastClientX - r.left).toFixed(1) + "px");
      activeCard.style.setProperty("--my", (lastClientY - r.top).toFixed(1) + "px");
    }

    function onDocPointerMove(ev) {
      if (!canAnimate()) return;
      const card = ev.target.closest(".card-dark, .stat-box, .diagram-plate, .metric-tile, .hero-pillar-card");
      if (!card) {
        activeCard = null;
        return;
      }
      activeCard = card;
      lastClientX = ev.clientX;
      lastClientY = ev.clientY;
      if (!cardRaf) {
        cardRaf = requestAnimationFrame(updateCardLight);
      }
    }

    document.addEventListener("pointermove", onDocPointerMove, { passive: true });

    teardownHooks.push(function () {
      if (cardRaf) {
        cancelAnimationFrame(cardRaf);
        cardRaf = 0;
      }
      activeCard = null;
      document.removeEventListener("pointermove", onDocPointerMove);
      for (let i = 0; i < spotlightCards.length; i++) {
        spotlightCards[i].style.removeProperty("--mx");
        spotlightCards[i].style.removeProperty("--my");
      }
    });

    // ----------------------------------------------------------------------
    // 11. Subtle magnetic hover on primary CTA buttons (capped +-4px X, +-3px Y)
    // ----------------------------------------------------------------------
    const magButtons = document.querySelectorAll(".btn-tungsten, .btn-carbon, .nav-cta");
    const magCleanups = [];
    for (let i = 0; i < magButtons.length; i++) {
      (function (btn) {
        function resetMag() {
          btn.style.removeProperty("--mag-x");
          btn.style.removeProperty("--mag-y");
        }
        function onMagMove(ev) {
          if (!canAnimate()) {
            resetMag();
            return;
          }
          const r = btn.getBoundingClientRect();
          const dx = (ev.clientX - (r.left + r.width * 0.5)) / (r.width * 0.5);
          const dy = (ev.clientY - (r.top + r.height * 0.5)) / (r.height * 0.5);
          const mx = Math.max(-4, Math.min(4, dx * 4.2));
          const my = Math.max(-3, Math.min(3, dy * 3.0));
          btn.style.setProperty("--mag-x", mx.toFixed(1) + "px");
          btn.style.setProperty("--mag-y", my.toFixed(1) + "px");
        }
        btn.addEventListener("pointermove", onMagMove, { passive: true });
        btn.addEventListener("pointerleave", resetMag, { passive: true });
        btn.addEventListener("blur", resetMag);
        magCleanups.push(function () {
          btn.removeEventListener("pointermove", onMagMove);
          btn.removeEventListener("pointerleave", resetMag);
          btn.removeEventListener("blur", resetMag);
          resetMag();
        });
      })(magButtons[i]);
    }

    teardownHooks.push(function () {
      for (let i = 0; i < magCleanups.length; i++) {
        magCleanups[i]();
      }
    });
  }
})();
