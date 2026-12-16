(() => {
  const index = document.querySelector('#investor-diligence');
  const progress = document.querySelector('.diligence-progress');

  if (index && progress && 'IntersectionObserver' in window) {
    const currentLabel = progress.querySelector('.diligence-progress-current');
    const mobileSections = progress.querySelector('.diligence-progress-mobile');
    const progressLists = [...progress.querySelectorAll('.diligence-progress-list')];
    const sections = [...index.querySelectorAll('a')].map(link => {
      const heading = document.querySelector(link.hash);
      const copies = progressLists.map(list => list.appendChild(link.cloneNode(true)));
      return { link, copies, section: heading.closest('section') };
    });
    let activeIndex = -1;
    let observer;

    mobileSections.addEventListener('click', event => {
      if (event.target.closest('a')) mobileSections.open = false;
    });
    mobileSections.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !mobileSections.open) return;
      mobileSections.open = false;
      mobileSections.querySelector('summary').focus();
    });

    function activate(nextIndex) {
      if (nextIndex === activeIndex) return;

      const previous = sections[activeIndex];
      if (previous) {
        for (const anchor of [previous.link, ...previous.copies]) {
          anchor.removeAttribute('aria-current');
        }
      }

      const { link, copies } = sections[nextIndex];
      for (const anchor of [link, ...copies]) anchor.setAttribute('aria-current', 'location');
      currentLabel.textContent = link.textContent;
      activeIndex = nextIndex;
    }

    function observeReadingLine() {
      observer?.disconnect();
      const readingLine = Math.min(130, window.innerHeight - 2);
      // Observe a one-pixel reading line below the sticky controls. Geometry is
      // checked at crossings, including hash jumps and disclosure reflows.
      observer = new IntersectionObserver(() => {
        const showProgress = index.getBoundingClientRect().bottom <= readingLine + 1;
        progress.toggleAttribute('data-active', showProgress);
        if (!showProgress) return;

        const following = sections.findIndex(({ section }) =>
          section.getBoundingClientRect().top > readingLine + 1);
        activate(following < 0 ? sections.length - 1 : Math.max(0, following - 1));
      }, { rootMargin: `-${readingLine}px 0px -${window.innerHeight - readingLine - 1}px 0px` });

      observer.observe(index);
      for (const { section } of sections) observer.observe(section);
    }

    progress.hidden = false;
    observeReadingLine();
    addEventListener('resize', observeReadingLine);
  }

  const productMap = document.querySelector('.investor-product-index');
  if (productMap) {
    const cards = [...productMap.querySelectorAll('[data-product]')];
    const segments = [...document.querySelectorAll('[data-relationship]')];
    const caption = document.querySelector('.product-relationship-caption');
    const fineHover = matchMedia('(hover: hover) and (pointer: fine)');
    const descriptions = {
      platform: 'Thunderline defines what AI agents may do.',
      workspace: 'ThunderBlock applies those controls to beta task approval and review.',
      examples: 'Prism and ACORN are wireframes visitors can inspect.'
    };
    let touchedCard = null;

    function syncRelationship() {
      // Keep the visible explanation tied to the focused, hovered, or tapped card.
      const card = cards.find(item => item.matches(':focus')) ||
        (fineHover.matches && cards.find(item => item.matches(':hover'))) || touchedCard;
      segments.forEach(segment => {
        segment.toggleAttribute('data-highlight', segment.dataset.relationship === card?.dataset.product);
      });
      caption.textContent = descriptions[card?.dataset.product] || 'Explore a product to see how it fits.';
    }

    for (const name of ['pointerover', 'pointerout', 'focusin', 'focusout']) {
      productMap.addEventListener(name, () => requestAnimationFrame(syncRelationship));
    }
    productMap.addEventListener('pointerdown', event => {
      touchedCard = event.target.closest('[data-product]');
      syncRelationship();
    });
  }
})();
