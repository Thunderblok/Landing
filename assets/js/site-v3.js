(() => {
  document.documentElement.classList.add('js');
  const toggle = document.querySelector('.menu-toggle');
  const links = document.getElementById('site-links');
  if (toggle && links) {
    const regions = [...document.querySelectorAll('main, footer')];
    const close = (restore = false) => {
      links.classList.remove('open');
      document.body.classList.remove('menu-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      regions.forEach(el => { el.inert = false; });
      if (restore) toggle.focus();
    };
    toggle.addEventListener('click', () => {
      const open = !links.classList.contains('open');
      links.classList.toggle('open', open);
      document.body.classList.toggle('menu-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      regions.forEach(el => { el.inert = open; });
      if (open) links.querySelector('a')?.focus();
    });
    links.addEventListener('click', e => { if (e.target.closest('a')) close(); });
    document.addEventListener('keydown', e => {
      if (!links.classList.contains('open')) return;
      if (e.key === 'Escape') { close(true); return; }
      if (e.key === 'Tab') {
        const focusables = [...links.querySelectorAll('a')];
        if (e.shiftKey && document.activeElement === focusables[0]) { e.preventDefault(); focusables.at(-1).focus(); }
        else if (!e.shiftKey && document.activeElement === focusables.at(-1)) { e.preventDefault(); focusables[0].focus(); }
      }
    });
    window.addEventListener('resize', () => { if (innerWidth > 1050 && links.classList.contains('open')) close(true); }, { passive: true });
  }

  const frame = document.getElementById('scene-frame');
  const activate = document.getElementById('activate-scene');
  if (frame && activate) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
    const status = document.getElementById('scene-status');
    const label = activate.querySelector('.scene-control-label');
    const outcome = 'Illustrated route: approval → local draft → review record. External send refused.';
    let scene;
    let loading = false;
    let unavailable = false;
    let completed = false;
    let showOutcome = false;
    let previewFrame = 0;
    let pointer;

    const syncControl = () => {
      const staticMode = unavailable || reduced.matches;
      const playing = Boolean(scene?.isPlaying());
      activate.hidden = false;
      activate.disabled = loading && !staticMode;
      label.textContent = staticMode ? 'Show route outcome'
        : loading ? 'Loading animation…'
        : playing ? 'Animation playing'
        : completed ? 'Replay animation' : 'Play animation';
      frame.classList.toggle('scene-can-play', !staticMode);
      frame.classList.toggle('scene-playing', playing);
      const message = showOutcome ? outcome : staticMode ? 'Static illustration. No live system shown.'
        : 'Interactive illustration. No live system shown.';
      if (status.textContent !== message) status.textContent = message;
    };

    const startScene = async (point, requested = true) => {
      if (reduced.matches || unavailable) {
        showOutcome = requested;
        syncControl();
        return;
      }
      if (loading || scene?.isPlaying()) return;

      // Import WebGL only after a deliberate click or tap; the poster carries first paint.
      if (!scene) {
        loading = true;
        syncControl();
        try {
          const { initSubstrateHero } = await import('./substrate-hero.js');
          if (reduced.matches) return;
          scene = initSubstrateHero(frame, () => {
            scene = undefined;
            unavailable = true;
            syncControl();
          }, finished => {
            completed ||= finished;
            syncControl();
          });
        } catch {
          unavailable = true;
          showOutcome = requested;
        } finally {
          loading = false;
          syncControl();
        }
      }

      if (!scene || reduced.matches || document.hidden) return;
      scene.play(point);
      syncControl();
    };

    reduced.addEventListener('change', () => {
      scene?.stop();
      frame.classList.remove('has-preview');
      showOutcome = false;
      syncControl();
    });

    activate.addEventListener('click', () => startScene());
    frame.addEventListener('pointerup', event => {
      if (event.target.closest('button') || !event.isPrimary || event.button !== 0) return;
      const bounds = frame.getBoundingClientRect();
      frame.style.setProperty('--tap-x', `${event.clientX - bounds.left}px`);
      frame.style.setProperty('--tap-y', `${event.clientY - bounds.top}px`);
      frame.classList.remove('scene-tapped');
      requestAnimationFrame(() => frame.classList.add('scene-tapped'));
      startScene({ clientX: event.clientX, clientY: event.clientY });
    }, { passive: true });

    // Move the preview halo once per pointer frame; the renderer stays idle.
    frame.addEventListener('pointermove', event => {
      if (!finePointer.matches || event.pointerType !== 'mouse' || reduced.matches || unavailable) return;
      pointer = event;
      if (previewFrame) return;
      previewFrame = requestAnimationFrame(() => {
        previewFrame = 0;
        if (reduced.matches || unavailable) return;
        const bounds = frame.getBoundingClientRect();
        frame.style.setProperty('--pointer-x', `${pointer.clientX - bounds.left}px`);
        frame.style.setProperty('--pointer-y', `${pointer.clientY - bounds.top}px`);
        frame.classList.add('has-preview');
      });
    }, { passive: true });

    frame.addEventListener('pointerleave', () => {
      cancelAnimationFrame(previewFrame);
      previewFrame = 0;
      frame.classList.remove('has-preview');
    });
    syncControl();
  }

  const receipt = document.querySelector('.receipt-visual');
  const allow = document.getElementById('decision-allow');
  const deny = document.getElementById('decision-deny');
  const result = document.getElementById('decision-result');
  const gate = document.getElementById('gate-result');
  const receiptState = document.getElementById('receipt-state');
  const fields = document.getElementById('receipt-fields');
  const action = document.getElementById('decision-action');
  const refusal = document.getElementById('refusal-notice');
  if (receipt && allow && deny && result && gate && receiptState && fields && action && refusal) {
    result.closest('.decision-lab').hidden = false;
    const setDecision = accepted => {
      // Replaying the selected route confirms a deliberate tap as well as a changed choice.
      const repeated = allow.getAttribute('aria-pressed') === String(accepted);
      receipt.classList.remove('trace-decision');
      receipt.classList.toggle('is-denied', !accepted);
      allow.setAttribute('aria-pressed', String(accepted));
      deny.setAttribute('aria-pressed', String(!accepted));
      action.textContent = accepted ? 'Local draft' : 'External send';
      gate.textContent = accepted ? 'Allowed' : 'Refused';
      receiptState.textContent = accepted ? 'Sample record' : 'No action record';
      fields.hidden = !accepted;
      refusal.hidden = accepted;
      result.textContent = accepted
        ? repeated ? 'Local draft allowed again in this illustration.' : 'Illustrated outcome: local draft allowed.'
        : repeated ? 'External send refused again in this illustration.' : 'Illustrated outcome: external send refused.';
      requestAnimationFrame(() => requestAnimationFrame(() => receipt.classList.add('trace-decision')));
    };
    allow.addEventListener('click', () => setDecision(true));
    deny.addEventListener('click', () => setDecision(false));
  }
})();
