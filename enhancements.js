/* ==========================================================================
   enhancements.js: presentation layer only.

   script.js is NOT modified and NOT called from here. It still fetches the
   posts, builds the cards and handles Read More / comments / errors itself.
   This file only watches the DOM that script.js produces and adds:

     1. Styling hooks (classes) on the cards, so style.css can target them
     2. A cover image for every post (1200 x 630)
     3. "Load more posts": 10 posts at a time instead of all 100 at once
     4. Scroll reveal for cards
     5. State flags for the CSS (loading / ready / error, open / closed)
     6. Small accessibility details (aria-expanded, labels)

   Nothing here changes a function, variable, API call or event listener
   from script.js. Load this file AFTER script.js.
   ========================================================================== */
(() => {
  'use strict';

  const container = document.querySelector('.posts-container');
  if (!container) return;

  /* ---------- Settings ---------- */
  const PAGE_SIZE = 10; // posts shown first, and added per click on "Load more posts"

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const loadBtn = document.querySelector('[data-feed-more]');
  const retryBtn = document.querySelector('[data-feed-retry]');
  const shownEl = document.querySelector('[data-feed-shown]');
  const totalEl = document.querySelector('[data-feed-total]');
  const endEl = document.querySelector('[data-feed-end]');
  const meterEl = document.querySelector('.feed-meter');

  const posts = []; // { card, n, fig, img, started, retried }


  /* ==========================================================================
     Images: https://picsum.photos (stable CDN, always returns the exact size).
     The API text is placeholder Latin, so there is no real topic to match.
     Each post gets its own photo, picked deterministically from its number,
     cropped to the same 1200 x 630 frame.
     ========================================================================== */
  const MISSING_IDS = new Set([86, 97, 105, 138]); // ids that do not exist on picsum
  const POOL = [];
  for (let id = 10; id <= 140; id++) if (!MISSING_IDS.has(id)) POOL.push(id); // 127 photos

  // 37 and 127 share no factors, so 100 posts map to 100 different photos
  const imageIdFor = (n) => POOL[((n - 1) * 37) % POOL.length];
  const photo = (id, w) => `https://picsum.photos/id/${id}/${w}/${Math.round((w * 630) / 1200)}`;

  function buildMedia(n) {
    const fig = document.createElement('figure');
    fig.className = 'post-card__media';
    fig.style.setProperty('--hue', String((n * 47) % 360));

    const img = document.createElement('img');
    img.alt = '';
    img.width = 1200;
    img.height = 630;
    img.decoding = 'async';
    img.loading = 'lazy';
    img.sizes = n === 1 ? '(min-width: 900px) 700px, 100vw' : '(min-width: 760px) 480px, 100vw';

    const chip = document.createElement('span');
    chip.className = 'post-card__chip';
    chip.textContent = `Post ${n}`;

    fig.append(img, chip);
    return { fig, img };
  }

  /* Image is only requested when its card becomes visible */
  function startImage(post) {
    if (post.started) return;
    post.started = true;
    const { img, fig, n } = post;
    const id = imageIdFor(n);

    img.addEventListener('load', () => fig.classList.add('is-loaded'));
    img.addEventListener('error', () => {
      if (!post.retried) {
        // second source, same ratio
        post.retried = true;
        img.removeAttribute('srcset');
        img.src = `https://picsum.photos/seed/post-${n}/1200/630`;
      } else {
        fig.classList.add('is-fallback'); // clean gradient frame, same size
      }
    });

    img.srcset = `${photo(id, 480)} 480w, ${photo(id, 800)} 800w, ${photo(id, 1200)} 1200w`;
    img.src = photo(id, 800);
    if (img.complete && img.naturalWidth) fig.classList.add('is-loaded');
  }


  /* ==========================================================================
     Scroll reveal
     ========================================================================== */
  const io =
    !reduceMotion && 'IntersectionObserver' in window
      ? new IntersectionObserver(
          (entries) => {
            entries
              .filter((e) => e.isIntersecting)
              .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
              .forEach((e, i) => {
                e.target.style.setProperty('--reveal-delay', `${Math.min(i, 4) * 70}ms`);
                e.target.classList.add('is-in');
                io.unobserve(e.target);
              });
          },
          { threshold: 0.08, rootMargin: '0px 0px -4% 0px' }
        )
      : null;

  function watch(card) {
    if (!io) return;
    card.setAttribute('data-reveal', '');
    io.observe(card);
  }


  /* ==========================================================================
     Cards: add hooks, image, labels
     ========================================================================== */
  function register(card) {
    const title = card.querySelector(':scope > h2');
    const paragraphs = card.querySelectorAll(':scope > p');
    const button = card.querySelector(':scope > button');
    const panel = card.querySelector(':scope > div');

    // Unknown structure: leave the card exactly as script.js made it
    if (!title || paragraphs.length < 2 || !button || !panel) return;

    const n = posts.length + 1;
    const [excerpt, status] = paragraphs;

    card.classList.add('post-card');
    if (n === 1) card.classList.add('post-card--featured');
    title.classList.add('post-card__title');
    excerpt.classList.add('post-card__excerpt');
    button.classList.add('btn', 'btn--toggle', 'post-card__toggle');
    status.classList.add('post-card__status');
    panel.classList.add('post-card__comments');

    // accessibility: the generic "Read More" button gets the post title as context
    title.id = `post-title-${n}`;
    panel.id = `post-comments-${n}`;
    button.setAttribute('aria-describedby', title.id);
    button.setAttribute('aria-controls', panel.id);
    button.setAttribute('aria-expanded', 'false');

    const { fig, img } = buildMedia(n);
    card.prepend(fig);

    const post = { card, n, fig, img, started: false, retried: false };
    posts.push(post);
    card.hidden = true; // revealed by showMore()
    syncCard(card);
  }

  /* Mirrors what script.js is doing so CSS can react to it */
  function syncCard(card) {
    const panel = card.querySelector(':scope > .post-card__comments');
    const button = card.querySelector(':scope > .post-card__toggle');
    const status = card.querySelector(':scope > .post-card__status');
    if (!panel || !button || !status) return;

    const count = panel.children.length;
    card.classList.toggle('is-open', count > 0);
    button.setAttribute('aria-expanded', String(count > 0));
    panel.dataset.label = `${count} ${count === 1 ? 'comment' : 'comments'}`;
    status.classList.toggle('is-error', /wrong|fail|error/i.test(status.textContent));
  }


  /* ==========================================================================
     Load more
     ========================================================================== */
  const visibleCount = () => posts.filter((p) => !p.card.hidden).length;

  function updateFooter() {
    const total = posts.length;
    const shown = visibleCount();
    const done = shown >= total;

    if (shownEl) shownEl.textContent = String(shown);
    if (totalEl) totalEl.textContent = String(total);
    if (meterEl) meterEl.style.setProperty('--p', total ? String(shown / total) : '0');
    if (loadBtn) loadBtn.hidden = done;
    if (endEl) endEl.hidden = !done;
  }

  function showMore(count, moveFocus) {
    const next = posts.filter((p) => p.card.hidden).slice(0, Math.max(0, count));
    next.forEach((p) => {
      p.card.hidden = false;
      startImage(p);
      watch(p.card);
    });
    updateFooter();

    // keyboard + screen reader users land on the first new post
    if (moveFocus && next.length) {
      const heading = next[0].card.querySelector('.post-card__title');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({ preventScroll: true });
      }
    }
  }

  if (loadBtn) loadBtn.addEventListener('click', () => showMore(PAGE_SIZE, true));
  if (retryBtn) retryBtn.addEventListener('click', () => window.location.reload());


  /* ==========================================================================
     Page state: loading -> ready | error  (CSS reads data-state)
     ========================================================================== */
  function setState(state) {
    if (container.dataset.state === state) return;
    container.dataset.state = state;
    container.setAttribute('aria-busy', String(state === 'loading'));
  }

  function syncContainer() {
    if (posts.length) {
      setState('ready');
      return;
    }
    const lead = container.querySelector(':scope > p');
    if (lead && /wrong|fail|error/i.test(lead.textContent)) setState('error');
  }


  /* ==========================================================================
     Watch what script.js renders
     ========================================================================== */
  function process(records) {
    const fresh = [];
    const touched = new Set();

    records.forEach((r) => {
      if (r.target === container) {
        r.addedNodes.forEach((node) => {
          if (node.nodeType === 1 && node.tagName === 'DIV' && !node.classList.contains('post-card')) {
            fresh.push(node);
          }
        });
      }
      const el = r.target.nodeType === 1 ? r.target : r.target.parentElement;
      const card = el && el.closest('.post-card');
      if (card) touched.add(card);
    });

    if (fresh.length) {
      fresh.forEach(register);
      showMore(PAGE_SIZE - visibleCount(), false); // first page only
    }

    touched.forEach(syncCard);
    syncContainer();
  }

  new MutationObserver(process).observe(container, { childList: true, subtree: true });

  // In case anything was rendered before this file ran
  const existing = Array.from(container.children).filter((el) => el.tagName === 'DIV');
  if (existing.length) {
    existing.forEach(register);
    showMore(PAGE_SIZE, false);
  }
  syncContainer();
})();
