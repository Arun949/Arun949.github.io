const root = document.documentElement;
const SITE_ROOT = new URL('.', document.currentScript?.src || location.href);
const isFrench = root.lang === 'fr';
const tr = (en, fr) => (isFrench ? fr : en);
const storage = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* storage unavailable */ } }
};

/* Theme: follows the system until the visitor picks one. */
const themeToggle = document.querySelector('.theme-toggle');
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
const currentTheme = () => root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');
const syncThemeToggle = () => {
  if (!themeToggle) return;
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  themeToggle.querySelector('.theme-label').textContent = next === 'dark' ? tr('Dark', 'Sombre') : tr('Light', 'Clair');
  themeToggle.setAttribute('aria-label', next === 'dark' ? tr('Switch to dark theme', 'Passer au thème sombre') : tr('Switch to light theme', 'Passer au thème clair'));
};
themeToggle?.addEventListener('click', () => {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  root.dataset.theme = next;
  storage.set('theme', next);
  syncThemeToggle();
});
darkQuery.addEventListener?.('change', syncThemeToggle);
syncThemeToggle();

/* Mobile menu */
const menuButton = document.querySelector('.menu-toggle');
const navLinks = document.querySelector('.nav-links');
const setMenu = open => {
  navLinks?.classList.toggle('open', open);
  menuButton?.setAttribute('aria-expanded', String(open));
  if (menuButton) menuButton.textContent = open ? tr('Close', 'Fermer') : 'Menu';
};
menuButton?.addEventListener('click', () => setMenu(!navLinks.classList.contains('open')));
navLinks?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && navLinks?.classList.contains('open')) {
    setMenu(false);
    menuButton?.focus();
  }
});

/* Highlight the section in view */
const sectionLinks = new Map();
navLinks?.querySelectorAll('a[href^="#"]').forEach(link => {
  const section = document.querySelector(link.getAttribute('href'));
  if (section) sectionLinks.set(section, link);
});
if (sectionLinks.size && 'IntersectionObserver' in window) {
  const navObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      sectionLinks.forEach(link => link.removeAttribute('aria-current'));
      sectionLinks.get(entry.target)?.setAttribute('aria-current', 'true');
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  sectionLinks.forEach((_, section) => navObserver.observe(section));
}

/* Gentle reveal on scroll (skipped for reduced motion) */
const revealItems = document.querySelectorAll('.reveal');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (revealItems.length && !reduceMotion && 'IntersectionObserver' in window) {
  root.classList.add('can-reveal');
  const revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add('is-visible');
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  revealItems.forEach(item => revealObserver.observe(item));
}

/* Reading progress on articles */
const progress = document.querySelector('.reading-progress');
const article = document.querySelector('.post-body');
if (progress && article) {
  let ticking = false;
  const update = () => {
    const start = article.offsetTop;
    const span = Math.max(article.offsetHeight - window.innerHeight, 1);
    const ratio = Math.min(Math.max((window.scrollY - start + window.innerHeight * 0.3) / span, 0), 1);
    progress.style.transform = `scaleX(${ratio})`;
    ticking = false;
  };
  window.addEventListener('scroll', () => {
    if (!ticking) { ticking = true; requestAnimationFrame(update); }
  }, { passive: true });
  update();
}

/* Back arrow: return to the previous page on this site, otherwise go to the page's parent */
document.querySelectorAll('[data-back]').forEach(link => link.addEventListener('click', event => {
  let cameFromSite = false;
  try { cameFromSite = Boolean(document.referrer) && new URL(document.referrer).origin === location.origin; } catch { /* ignore */ }
  if (cameFromSite && history.length > 1) {
    event.preventDefault();
    history.back();
  }
}));

/* Writer tools: only shown in a browser connected on the Write page */
if (storage.get('gh-token')) {
  document.querySelectorAll('.write-link, .post-edit').forEach(node => { node.hidden = false; });
}

/* Homepage: feature the newest post from articles.json */
const latestPost = document.querySelector('[data-latest-post]');
if (latestPost) {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  fetch(new URL('articles.json', SITE_ROOT), { cache: 'no-cache' })
    .then(response => response.ok ? response.json() : [])
    .then(list => {
      const newest = (Array.isArray(list) ? list : [])
        .filter(a => a.url && !a.external)
        .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
      if (!newest) return;
      const postTracks = Array.isArray(newest.tracks) ? newest.tracks : [newest.track];
      const label = document.querySelector('[data-latest-label]');
      if (label) {
        label.textContent = postTracks.length === 1
          ? (postTracks[0] === 'research' ? tr('Latest from my research', 'Dernier article : ma recherche') : tr('Latest from my journey', 'Dernier article : mon parcours'))
          : tr('Latest from my blog', 'Dernier article du blog');
      }
      const image = newest.image || 'assets/og-card.jpg';
      latestPost.innerHTML = `<img src="${new URL(image, SITE_ROOT).href}" alt="${esc(newest.imageAlt || '')}" width="1400" height="788" loading="lazy">`
        + `<div><p class="project-number">${esc([newest.category, newest.readTime].filter(Boolean).join(' · ').toUpperCase())}</p>`
        + `<h3>${esc(newest.title)}</h3><p>${esc(newest.summary)}</p>`
        + `<p class="text-links"><a href="${new URL(newest.url, SITE_ROOT).href}">${tr('Read article', 'Lire l’article')}</a><a href="${new URL('blog.html', SITE_ROOT).href}">${tr('View all posts', 'Tous les articles')}</a></p></div>`;
    })
    .catch(() => { /* keep the static fallback */ });
}

/* Footer year */
document.querySelectorAll('[data-year]').forEach(node => { node.textContent = new Date().getFullYear(); });

/* Copy email */
document.querySelectorAll('.copy-email').forEach(button => {
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.email);
      button.textContent = tr('Copied', 'Copié');
    } catch {
      button.textContent = tr('Press Ctrl+C', 'Faites Ctrl+C');
      const range = document.createRange();
      range.selectNodeContents(button.previousElementSibling);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    setTimeout(() => { button.textContent = tr('Copy', 'Copier'); }, 2000);
  });
});

/* Contact form.
   With a Web3Forms access key the message is delivered straight to the inbox.
   The key is public by design (it can only send mail to its owner's address).
   Without a key, or if sending fails, it falls back to opening the visitor's email app. */
const FORM_ACCESS_KEY = '8a3928f9-ee58-4734-b80b-27746d892e68';
const CONTACT_EMAIL = 'aluruarunkumar19@gmail.com';
const contactForm = document.querySelector('#contact-form');
const formStatus = document.querySelector('#form-status');
const formLoadedAt = Date.now();

const setFormStatus = (text, state = '') => {
  formStatus.textContent = text;
  formStatus.dataset.state = state;
};
const openMailApp = (name, email, message) => {
  const subject = encodeURIComponent(`Portfolio message from ${name}`);
  const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
  window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
};

contactForm?.addEventListener('submit', async event => {
  event.preventDefault();
  const formData = new FormData(contactForm);
  const name = formData.get('name').trim();
  const email = formData.get('email').trim();
  const message = formData.get('message').trim();
  const honeypot = formData.get('company').trim();

  if (honeypot || Date.now() - formLoadedAt < 2500) {
    setFormStatus(tr('Unable to send this message. Please use the email link below.', 'Impossible d’envoyer ce message. Utilisez l’adresse e-mail ci-dessous.'), 'error');
    return;
  }

  const fields = [
    ['name', name.length >= 2],
    ['email', contactForm.querySelector('#email').validity.valid && email.length > 0],
    ['message', message.length >= 20]
  ];
  fields.forEach(([id, ok]) => contactForm.querySelector(`#${id}`).setAttribute('aria-invalid', String(!ok)));
  const firstInvalid = fields.find(([, ok]) => !ok);
  if (firstInvalid) {
    setFormStatus(tr('Please enter your name, a valid email address, and a message of at least 20 characters.', 'Indiquez votre nom, une adresse e-mail valide et un message d’au moins 20 caractères.'), 'error');
    contactForm.querySelector(`#${firstInvalid[0]}`).focus();
    return;
  }

  if (!FORM_ACCESS_KEY) {
    setFormStatus(tr('Opening your email app with your message.', 'Ouverture de votre messagerie avec votre message.'));
    openMailApp(name, email, message);
    return;
  }

  const button = contactForm.querySelector('button[type="submit"]');
  const label = button.textContent;
  button.disabled = true;
  button.textContent = tr('Sending…', 'Envoi…');
  setFormStatus('');
  try {
    const response = await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        access_key: FORM_ACCESS_KEY,
        subject: `Portfolio message from ${name}`,
        from_name: 'arunkumaraluru.dev',
        name,
        email,
        replyto: email,
        message,
        botcheck: ''
      })
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.success === false) throw new Error(result.message || `HTTP ${response.status}`);
    contactForm.reset();
    contactForm.querySelectorAll('[aria-invalid]').forEach(field => field.removeAttribute('aria-invalid'));
    track('contact/sent', 'Contact form sent');
    setFormStatus(tr(`Thank you, ${name.split(' ')[0]}! Your message has been sent. I'll reply to ${email} soon.`, `Merci, ${name.split(' ')[0]} ! Votre message a bien été envoyé. Je répondrai bientôt à ${email}.`), 'success');
  } catch {
    setFormStatus(tr('Sorry, the message could not be sent right now. Please try again, or email me directly using the address below.', 'Désolé, le message n’a pas pu être envoyé. Réessayez ou écrivez-moi directement à l’adresse ci-dessous.'), 'error');
  } finally {
    button.disabled = false;
    button.textContent = label;
  }
});

/* ------------------------------------------------------------------ */
/* Shared helpers for the features below                              */
/* ------------------------------------------------------------------ */
const escapeText = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const loadJson = name => fetch(new URL(name, SITE_ROOT), { cache: 'no-cache' }).then(r => (r.ok ? r.json() : [])).catch(() => []);

/* Visitor statistics (GoatCounter: free, no cookies). Paste your code, e.g. 'arunkumar'. */
const GOATCOUNTER_CODE = '';
if (GOATCOUNTER_CODE && !/^(localhost|127\.)/.test(location.hostname)) {
  const counter = document.createElement('script');
  counter.async = true;
  counter.src = 'https://gc.zgo.at/count.js';
  counter.dataset.goatcounter = `https://${GOATCOUNTER_CODE}.goatcounter.com/count`;
  counter.addEventListener('load', () => { (window.__gcQueue || []).forEach(fn => fn()); window.__gcQueue = []; });
  document.head.appendChild(counter);
}
/* Anonymous events (no cookies): what visitors click and which bot questions go unanswered. */
function track(name, title) {
  if (!GOATCOUNTER_CODE) return;
  const send = () => { try { window.goatcounter.count({ path: name, title: title || name, event: true }); } catch { /* ignore */ } };
  if (window.goatcounter?.count) send(); else (window.__gcQueue = window.__gcQueue || []).push(send);
}
// Remove anything that looks like contact details before a typed question is counted.
const scrub = text => String(text).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[email]').replace(/\+?\d[\d\s().-]{5,}\d/g, '[number]').trim().slice(0, 90);
document.addEventListener('click', event => {
  const link = event.target.closest('a[href]');
  if (!link) return;
  const href = link.getAttribute('href');
  if (/\.pdf($|\?)/i.test(href)) track('click/cv-pdf', 'Downloaded CV PDF');
  else if (/^mailto:/.test(href)) track('click/email', 'Clicked email');
  else if (/^https?:/.test(href) && !href.includes(location.hostname)) {
    const host = new URL(href).hostname.replace(/^www\./, '');
    track(`out/${host}`, `Opened ${host}`);
  }
});

/* Print buttons */
document.querySelectorAll('[data-print]').forEach(button => button.addEventListener('click', () => window.print()));

/* Project filters on the homepage */
const filterBar = document.querySelector('.project-filters');
if (filterBar) {
  const items = document.querySelectorAll('#work [data-filters]');
  const count = filterBar.querySelector('.project-filter-count');
  const apply = key => {
    let shown = 0;
    items.forEach(item => {
      const match = key === 'all' || item.dataset.filters.split(' ').includes(key);
      item.hidden = !match;
      if (match) shown++;
    });
    filterBar.querySelectorAll('[data-project-filter]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.projectFilter === key)));
    count.textContent = key === 'all' ? '' : tr(`${shown} project${shown === 1 ? '' : 's'}`, `${shown} projet${shown === 1 ? '' : 's'}`);
    const more = document.querySelector('.more-work');
    if (more) more.hidden = key !== 'all' && !more.querySelector('[data-filters]:not([hidden])');
  };
  filterBar.addEventListener('click', event => {
    const button = event.target.closest('[data-project-filter]');
    if (button) apply(button.dataset.projectFilter);
  });
}

/* Sticky "Get in touch" button on phones: shown after the hero, hidden near the contact form */
const stickyContact = document.querySelector('.sticky-contact');
const heroSection = document.querySelector('.hero');
const contactSection = document.querySelector('#contact');
if (stickyContact && heroSection && contactSection && 'IntersectionObserver' in window) {
  let pastHero = false;
  let atContact = false;
  const sync = () => { stickyContact.hidden = !(pastHero && !atContact); };
  new IntersectionObserver(([entry]) => { pastHero = !entry.isIntersecting; sync(); }).observe(heroSection);
  new IntersectionObserver(([entry]) => { atContact = entry.isIntersecting; sync(); }, { rootMargin: '0px 0px -20% 0px' }).observe(contactSection);
}

/* Articles: table of contents, share links, related posts */
const postBody = document.querySelector('.post-body');
if (postBody) {
  const headings = [...postBody.querySelectorAll(':scope > h2')];
  headings.forEach((h, i) => {
    if (!h.id) h.id = (h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section') + (document.getElementById(h.id) ? `-${i}` : '');
  });
  if (headings.length >= 4) {
    const toc = document.createElement('details');
    toc.className = 'post-toc';
    toc.open = window.matchMedia('(min-width: 900px)').matches;
    toc.innerHTML = `<summary>${tr('Contents', 'Sommaire')}</summary><ol>${headings.map(h => `<li><a href="#${h.id}">${escapeText(h.textContent)}</a></li>`).join('')}</ol>`;
    const lead = postBody.querySelector('.post-lead');
    (lead || postBody.firstElementChild).insertAdjacentElement(lead ? 'afterend' : 'beforebegin', toc);
  }

  const canonical = document.querySelector('link[rel="canonical"]')?.href || location.href;
  const share = document.createElement('div');
  share.className = 'post-share';
  share.innerHTML = `<p>${tr('Share this', 'Partager')}</p>`
    + `<a class="button button-outline" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(canonical)}" target="_blank" rel="noopener noreferrer">${tr('Share on LinkedIn', 'Partager sur LinkedIn')} ↗</a>`
    + `<button class="button button-outline" type="button" data-copy-link>${tr('Copy link', 'Copier le lien')}</button>`;
  const back = postBody.querySelector('.post-back, .project-next');
  postBody.insertBefore(share, back || null);
  share.querySelector('[data-copy-link]').addEventListener('click', async event => {
    try { await navigator.clipboard.writeText(canonical); event.target.textContent = tr('Link copied', 'Lien copié'); } catch { event.target.textContent = canonical; }
    setTimeout(() => { event.target.textContent = tr('Copy link', 'Copier le lien'); }, 2200);
  });

  if (/\/posts\//.test(location.pathname)) {
    loadJson('articles.json').then(list => {
      const here = location.pathname.split('/').pop();
      const current = list.find(a => a.url && a.url.endsWith(here));
      const tracks = current?.tracks || [];
      const related = list
        .filter(a => a !== current && a.url && !a.external)
        .map(a => ({ a, score: (a.tracks || []).filter(x => tracks.includes(x)).length * 10 + (a.date || '').localeCompare('2000') }))
        .sort((x, y) => y.score - x.score)
        .slice(0, 2)
        .map(x => x.a);
      if (!related.length) return;
      const section = document.createElement('section');
      section.className = 'related-posts';
      section.setAttribute('aria-labelledby', 'related-heading');
      section.innerHTML = `<h2 id="related-heading">${tr('Keep reading', 'À lire aussi')}</h2><div class="related-grid">${related.map(a => `<a class="related-card" href="${new URL(a.url, SITE_ROOT).href}"><span class="project-number">${escapeText(a.category || '')}</span><strong>${escapeText(a.title)}</strong><span>${escapeText(a.summary || '')}</span></a>`).join('')}</div>`;
      postBody.insertBefore(section, postBody.querySelector('.post-back') || null);
    });
  }
}

/* Command palette: press / or Ctrl/Cmd + K, or use the search button in the header.
   Empty query shows quick actions and pages; typing searches actions, pages, case studies and articles. */
const navEnd = document.querySelector('.nav-end');
if (navEnd) {
  const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  const searchButton = document.createElement('button');
  searchButton.type = 'button';
  searchButton.className = 'search-toggle';
  searchButton.setAttribute('aria-label', tr('Open command palette', 'Ouvrir la palette de commandes'));
  searchButton.setAttribute('aria-keyshortcuts', 'Control+K Meta+K /');
  searchButton.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><circle cx="11" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><kbd aria-hidden="true">${isMac ? '⌘K' : 'Ctrl K'}</kbd>`;
  navEnd.insertBefore(searchButton, navEnd.querySelector('.theme-toggle'));

  const dialog = document.createElement('dialog');
  dialog.className = 'search-dialog';
  dialog.setAttribute('aria-label', tr('Command palette', 'Palette de commandes'));
  dialog.innerHTML = `<form method="dialog" class="search-form" role="search"><label class="search-label" for="site-search">${tr('Search or run a command', 'Rechercher ou lancer une commande')}</label><input id="site-search" type="search" autocomplete="off" spellcheck="false" role="combobox" aria-expanded="true" aria-controls="palette-results" placeholder="${tr('Try “RAG”, “dark”, “CV”, “email”…', 'Essayez « RAG », « sombre », « CV », « e-mail »…')}"><button class="search-close" type="submit" aria-label="${tr('Close', 'Fermer')}">Esc</button></form><ul class="search-results" id="palette-results" role="listbox" aria-label="${tr('Results', 'Résultats')}"></ul><p class="search-hint">${tr('↑ ↓ to move · Enter to open · Esc to close', '↑ ↓ pour naviguer · Entrée pour ouvrir · Échap pour fermer')}</p>`;
  document.body.appendChild(dialog);
  const input = dialog.querySelector('input');
  const results = dialog.querySelector('.search-results');
  const hint = dialog.querySelector('.search-hint');
  const hintText = hint.textContent;
  let entries = null;
  let shown = [];
  let active = 0;

  const flash = text => { hint.textContent = text; setTimeout(() => { hint.textContent = hintText; }, 1800); };
  const go = url => { location.href = new URL(url, SITE_ROOT).href; };
  const home = isFrench ? 'fr/index.html' : 'index.html';
  const actions = [
    { title: tr('Switch to dark or light theme', 'Basculer thème clair ou sombre'), text: 'theme dark light mode sombre clair', run: () => { document.querySelector('.theme-toggle')?.click(); flash(tr('Theme switched.', 'Thème changé.')); return true; } },
    { title: tr('Copy my email address', 'Copier mon adresse e-mail'), text: 'email mail contact copy courriel', run: async () => { try { await navigator.clipboard.writeText('aluruarunkumar19@gmail.com'); flash(tr('Email copied: aluruarunkumar19@gmail.com', 'E-mail copié : aluruarunkumar19@gmail.com')); } catch { flash('aluruarunkumar19@gmail.com'); } return true; } },
    { title: tr('Download CV (PDF)', 'Télécharger le CV (PDF)'), text: 'cv resume pdf download curriculum', key: '↓', run: () => go(isFrench ? 'assets/Arunkumar_Aluru_CV_FR.pdf' : 'assets/Arunkumar_Aluru_CV.pdf') },
    { title: tr('Ask a question about me', 'Me poser une question'), text: 'ask question bot chat about who skills experience available', key: '?', run: () => { const q = input.value.trim(); dialog.close(); window.openAskBot?.(q.length > 12 ? q : ''); } },
    { title: tr('Send me a message', 'M’envoyer un message'), text: 'contact message hire form write', run: () => go(`${home}#contact`) },
    { title: tr('Open GitHub', 'Ouvrir GitHub'), text: 'github code repositories', key: '↗', run: () => { window.open('https://github.com/Arun949', '_blank', 'noopener'); } },
    { title: tr('Open LinkedIn', 'Ouvrir LinkedIn'), text: 'linkedin profile network', key: '↗', run: () => { window.open('https://www.linkedin.com/in/arunkumaraluru/', '_blank', 'noopener'); } },
    { title: isFrench ? 'Read this site in English' : 'Lire ce site en français', text: 'french français english anglais language langue', run: () => go(isFrench ? 'index.html' : 'fr/index.html') },
    { title: tr('Copy link to this page', 'Copier le lien de cette page'), text: 'share link url copy partager', run: async () => { try { await navigator.clipboard.writeText(location.href.split('#')[0]); flash(tr('Link copied.', 'Lien copié.')); } catch { flash(location.href); } return true; } }
  ].map(a => ({ ...a, kind: tr('Action', 'Action'), group: 'actions' }));
  const staticPages = [
    { title: tr('About', 'À propos'), text: 'profile EPITA Matvi Consulting AI engineer right now energy forecast', url: `${home}#about` },
    { title: tr('Journey', 'Parcours'), text: 'experience education timeline Teachnook Kalasalingam', url: `${home}#journey` },
    { title: tr('Selected work', 'Projets'), text: 'projects portfolio', url: `${home}#work` },
    { title: tr('Contact', 'Contact'), text: 'email message hire collaborate', url: `${home}#contact` },
    { title: 'CV', text: 'resume curriculum vitae skills experience', url: isFrench ? 'fr/cv.html' : 'cv.html' },
    { title: tr('Research profile', 'Profil de recherche'), text: 'research phd interests methodology results publication ieee scholar papers recherche doctorat', url: 'research.html' },
    { title: tr('Blog', 'Blog'), text: 'articles my journey my research', url: 'blog.html' }
  ].map(p => ({ ...p, kind: tr('Page', 'Page'), group: 'pages' }));
  const GROUPS = { actions: tr('Actions', 'Actions'), pages: tr('Jump to', 'Aller à'), work: tr('Case studies', 'Études de cas'), posts: tr('Articles', 'Articles') };
  const ensureEntries = async () => {
    if (entries) return entries;
    const [posts, projects] = await Promise.all([loadJson('articles.json'), loadJson('projects.json')]);
    entries = [
      ...actions,
      ...staticPages,
      ...projects.map(p => ({ title: p.title, kind: tr('Case study', 'Étude de cas'), group: 'work', text: `${p.category} ${p.summary} ${(p.stack || []).join(' ')}`, url: p.url })),
      ...posts.map(p => ({ title: p.title, kind: tr('Article', 'Article'), group: 'posts', text: `${p.category || ''} ${p.summary || ''}`, url: p.url, external: p.external }))
    ];
    return entries;
  };
  const render = list => {
    active = 0;
    shown = list;
    if (!list.length) { results.innerHTML = `<li class="search-empty">${tr('No results. Try another word.', 'Aucun résultat. Essayez un autre mot.')}</li>`; return; }
    let html = '';
    let last = '';
    list.forEach((e, i) => {
      if (e.group !== last) { html += `<li class="search-group" role="presentation">${GROUPS[e.group]}</li>`; last = e.group; }
      const inner = e.run
        ? `<button type="button" class="search-action" tabindex="-1" data-index="${i}"><strong>${escapeText(e.title)}</strong>${e.key ? `<span class="search-key" aria-hidden="true">${escapeText(e.key)}</span>` : ''}</button>`
        : `<a href="${e.external ? escapeText(e.url) : new URL(e.url, SITE_ROOT).href}"${e.external ? ' target="_blank" rel="noopener noreferrer"' : ''} tabindex="-1"><span class="search-kind">${escapeText(e.kind)}</span><strong>${escapeText(e.title)}</strong></a>`;
      html += `<li role="option" id="palette-opt-${i}" aria-selected="${i === 0}">${inner}</li>`;
    });
    results.innerHTML = html;
    input.setAttribute('aria-activedescendant', 'palette-opt-0');
  };
  const search = async () => {
    const all = await ensureEntries();
    const terms = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    if (!terms.length) { render([...actions.slice(0, 4), ...staticPages]); return; }
    const scored = all.map((e, order) => {
      const hay = `${e.title} ${e.text}`.toLowerCase();
      const title = e.title.toLowerCase();
      let score = 0;
      for (const term of terms) {
        if (!hay.includes(term)) return null;
        score += title.startsWith(term) ? 5 : title.includes(term) ? 3 : 1;
      }
      return { e, score, order };
    }).filter(Boolean);
    // Keep groups together, ordered by each group's best match.
    const best = {};
    scored.forEach(x => { best[x.e.group] = Math.max(best[x.e.group] || 0, x.score); });
    scored.sort((a, b) => (best[b.e.group] - best[a.e.group]) || a.e.group.localeCompare(b.e.group) || (b.score - a.score) || (a.order - b.order));
    render(scored.slice(0, 12).map(x => x.e));
  };
  const open = () => {
    if (dialog.open) return;
    dialog.showModal();
    input.value = '';
    hint.textContent = hintText;
    search();
    input.focus();
  };
  const select = index => {
    const options = [...results.querySelectorAll('[role="option"]')];
    if (!options.length) return;
    active = (index + options.length) % options.length;
    options.forEach((o, i) => o.setAttribute('aria-selected', String(i === active)));
    options[active].scrollIntoView({ block: 'nearest' });
    input.setAttribute('aria-activedescendant', options[active].id);
  };
  const runEntry = async index => {
    const entry = shown[index];
    if (!entry) return;
    if (entry.run) {
      track(`palette/${entry.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}`, `Palette: ${entry.title}`);
      const stay = await entry.run();
      if (!stay) dialog.close();
      return;
    }
    const link = results.querySelector(`#palette-opt-${index} a`);
    if (link) { dialog.close(); link.click(); }
  };
  searchButton.addEventListener('click', open);
  input.addEventListener('input', search);
  input.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown') { event.preventDefault(); select(active + 1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); select(active - 1); }
    if (event.key === 'Enter') { event.preventDefault(); runEntry(active); }
  });
  results.addEventListener('click', event => {
    const action = event.target.closest('.search-action');
    if (action) { runEntry(Number(action.dataset.index)); return; }
    if (event.target.closest('a')) dialog.close();
  });
  results.addEventListener('pointermove', event => {
    const option = event.target.closest('[role="option"]');
    if (option) { const i = [...results.querySelectorAll('[role="option"]')].indexOf(option); if (i !== active) select(i); }
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  document.addEventListener('keydown', event => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((event.key.toLowerCase() === 'k' && (event.metaKey || event.ctrlKey)) || (event.key === '/' && !typing)) {
      event.preventDefault();
      dialog.open ? dialog.close() : open();
    }
  });
}

/* ------------------------------------------------------------------ */
/* Living hero: faint forecast lines that drift and lean toward the cursor */
/* ------------------------------------------------------------------ */
const heroCanvas = document.querySelector('.hero-canvas');
if (heroCanvas && heroCanvas.getContext) {
  const ctx = heroCanvas.getContext('2d');
  const hero = heroCanvas.parentElement;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let width = 0, height = 0, dpr = 1, running = false, frame = 0, visible = true;
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999 };
  let lines = [];
  const colors = () => {
    const style = getComputedStyle(root);
    const paper = style.getPropertyValue('--paper').trim();
    const dark = /^#[0-9a-f]{6}$/i.test(paper) && parseInt(paper.slice(1, 3), 16) < 90;
    return { line: dark ? '#8fa69f' : (style.getPropertyValue('--line').trim() || '#9ca9a1'), accent: style.getPropertyValue('--acid').trim() || '#9c3d25', dark };
  };
  let palette = colors();
  const STEP = 8;
  let points = 0;
  const resize = () => {
    const rect = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width; height = rect.height;
    heroCanvas.width = Math.round(width * dpr); heroCanvas.height = Math.round(height * dpr);
    heroCanvas.style.width = `${width}px`; heroCanvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = width < 700 ? 9 : 16;
    points = Math.ceil(width / STEP) + 2;
    lines = Array.from({ length: count }, (_, i) => ({
      base: height * (0.18 + 0.7 * (i / (count - 1))),
      amp: 10 + Math.random() * 26,
      freq: 0.0025 + Math.random() * 0.004,
      speed: 0.00018 + Math.random() * 0.00035,
      phase: Math.random() * Math.PI * 2,
      highlight: i === Math.floor(count * 0.62),
      // Each line is an elastic string: an offset and a velocity per point.
      off: new Float32Array(points),
      vel: new Float32Array(points),
      ys: new Float32Array(points)
    }));
  };
  const REACH = 26000;   // how far the pointer's pull spreads (px squared)
  const draw = time => {
    ctx.clearRect(0, 0, width, height);
    // Ease the pointer itself so fast flicks still feel soft.
    pointer.x += (pointer.tx - pointer.x) * 0.12;
    pointer.y += (pointer.ty - pointer.y) * 0.12;
    const active = pointer.tx > -1000;
    for (const l of lines) {
      const { off, vel, ys } = l;
      for (let i = 0; i < points; i++) {
        const x = i * STEP;
        const rest = l.base + Math.sin(x * l.freq + l.phase + time * l.speed) * l.amp + Math.sin(x * l.freq * 2.3 + time * l.speed * 1.7) * l.amp * 0.35;
        let target = 0;
        if (active) {
          const dx = x - pointer.x, dy = rest - pointer.y;
          target = (pointer.y - rest) * Math.exp(-(dx * dx + dy * dy) / REACH) * 0.55;
        }
        // Spring toward the target, plus tension from neighbours so a pull ripples along the line.
        const left = i > 0 ? off[i - 1] : off[i];
        const right = i < points - 1 ? off[i + 1] : off[i];
        vel[i] = (vel[i] + (target - off[i]) * 0.045 + (left + right - 2 * off[i]) * 0.12) * 0.9;
        ys[i] = rest;
      }
      for (let i = 0; i < points; i++) { off[i] += vel[i]; ys[i] += off[i]; }
      // Smooth curve through the midpoints of each segment.
      ctx.beginPath();
      ctx.moveTo(0, ys[0]);
      for (let i = 1; i < points - 1; i++) {
        ctx.quadraticCurveTo(i * STEP, ys[i], (i + 0.5) * STEP, (ys[i] + ys[i + 1]) / 2);
      }
      ctx.lineTo((points - 1) * STEP, ys[points - 1]);
      ctx.strokeStyle = l.highlight ? palette.accent : palette.line;
      ctx.globalAlpha = palette.dark ? (l.highlight ? 0.7 : 0.32) : (l.highlight ? 0.45 : 0.28);
      ctx.lineWidth = l.highlight ? 1.6 : 1;
      ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  };
  const loop = time => {
    if (!running) return;
    draw(time);
    frame = requestAnimationFrame(loop);
  };
  const start = () => { if (still || running || !visible || document.hidden) return; running = true; frame = requestAnimationFrame(loop); };
  const stop = () => { running = false; cancelAnimationFrame(frame); };
  resize();
  draw(0);
  start();
  window.addEventListener('resize', () => { resize(); draw(performance.now()); }, { passive: true });
  hero.addEventListener('pointermove', event => {
    const rect = hero.getBoundingClientRect();
    pointer.tx = event.clientX - rect.left; pointer.ty = event.clientY - rect.top;
    if (pointer.x < -1000) { pointer.x = pointer.tx; pointer.y = pointer.ty; }
  }, { passive: true });
  const release = () => { pointer.tx = -9999; pointer.ty = -9999; };
  hero.addEventListener('pointerleave', release);
  hero.addEventListener('pointerup', event => { if (event.pointerType !== 'mouse') release(); });
  hero.addEventListener('pointercancel', release);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; visible ? start() : stop(); }).observe(hero);
  }
  new MutationObserver(() => { palette = colors(); draw(performance.now()); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
  darkQuery.addEventListener?.('change', () => { palette = colors(); });
}

/* ------------------------------------------------------------------ */
/* Toolkit: pick a tool to see where it was used                       */
/* ------------------------------------------------------------------ */
const skillUsage = document.querySelector('.skill-usage');
if (skillUsage) {
  const P = {
    rag: { name: 'Business Law RAG AI Assistant', url: 'projects/business-law-rag.html' },
    electro: { name: 'ElectroPicks recommender', url: 'projects/electropicks.html' },
    bike: { name: 'Real-Time Bike Demand Forecasting', url: 'projects/bike-demand-forecasting.html' },
    health: { name: 'HealthInsight AWS pipeline', url: 'projects/healthinsight-pipeline.html' },
    energy: { name: 'Renewable energy prediction (IEEE)', url: 'posts/renewable-energy-paper.html' },
    pneumonia: { name: 'Pneumonia detection from X-rays', url: 'https://github.com/Arun949/Automated-Pneumonia-Detection-from-Chest-X-Rays-Using-Deep-Learning' },
    ragpost: { name: 'Article: Building RAG systems you can trust', url: 'posts/building-rag-systems.html' }
  };
  const USES = {
    pytorch: ['electro', 'pneumonia'], tensorflow: ['energy'], keras: ['energy'], sklearn: ['bike', 'health', 'energy'],
    pandas: ['electro', 'bike', 'health', 'energy'], numpy: ['electro', 'bike', 'energy'], cuda: ['electro'],
    openai: ['rag'], rag: ['rag', 'ragpost'], faiss: ['rag', 'electro'], bm25: ['rag', 'ragpost'], embeddings: ['rag', 'electro'],
    mcp: ['rag'], evaluation: ['rag', 'electro'], agents: ['rag'],
    fastapi: ['bike', 'electro'], streamlit: ['bike', 'electro'], airflow: ['bike'], mlflow: ['bike'], docker: ['bike', 'electro'],
    gx: ['bike'], grafana: ['bike'],
    aws: ['health'], sagemaker: ['health'], glue: ['health'], athena: ['health'], lambda: ['health'], s3: ['health'], dynamodb: ['health'],
    postgres: ['bike', 'electro'], git: ['rag', 'electro', 'bike', 'health']
  };
  const buttons = document.querySelectorAll('[data-skill]');
  const show = button => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    const used = USES[button.dataset.skill] || [];
    const label = escapeText(button.textContent);
    skillUsage.innerHTML = used.length
      ? `<p class="skill-usage-title">${tr('Where I used', 'Où j’ai utilisé')} <strong>${label}</strong></p><ul class="skill-usage-list">${used.map(k => {
          const p = P[k]; const external = /^https?:/.test(p.url);
          return `<li><a href="${external ? p.url : new URL(p.url, SITE_ROOT).href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeText(p.name)}</a></li>`;
        }).join('')}</ul>`
      : `<p class="skill-usage-title"><strong>${label}</strong>: ${tr('used in coursework and experiments.', 'utilisé en cours et en expérimentation.')}</p>`;
  };
  buttons.forEach(b => { b.setAttribute('aria-pressed', 'false'); b.addEventListener('click', () => show(b)); });
}

/* ------------------------------------------------------------------ */
/* Numbers count up when they come into view                          */
/* ------------------------------------------------------------------ */
const factNumbers = document.querySelectorAll('.facts dt');
if (factNumbers.length && 'IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const animate = el => {
    const text = el.textContent.trim();
    const m = text.match(/^(\d+(?:\.\d+)?)(.*)$/);
    if (!m || /^\d{4}$/.test(text)) return;
    const target = parseFloat(m[1]);
    const decimals = (m[1].split('.')[1] || '').length;
    const pad = m[1].length;
    const suffix = m[2];
    const t0 = performance.now();
    const step = now => {
      const k = Math.min((now - t0) / 1400, 1);
      const eased = 1 - Math.pow(1 - k, 3);
      let value = (target * eased).toFixed(decimals);
      if (!decimals && pad > 1) value = value.padStart(pad, '0');
      el.textContent = value + suffix;
      if (k < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if (entry.isIntersecting) { animate(entry.target); io.unobserve(entry.target); }
  }), { threshold: 0.6 });
  factNumbers.forEach(el => io.observe(el));
}

/* A small hello for curious developers */
if (window.console && !window.__hello) {
  window.__hello = true;
  console.log('%cHi there 👋', 'font: 600 16px Georgia, serif; color: #9c3d25');
  console.log(tr(
    'Curious how this site works? It is plain HTML, CSS and JavaScript on GitHub Pages, with a small Markdown editor that publishes through the GitHub API.\nSource: https://github.com/Arun949/Arun949.github.io\nLet’s talk: https://arunkumaraluru.dev/#contact',
    'Curieux de savoir comment ce site fonctionne ? Du HTML, CSS et JavaScript sur GitHub Pages, avec un petit éditeur Markdown qui publie via l’API GitHub.\nCode : https://github.com/Arun949/Arun949.github.io\nParlons-en : https://arunkumaraluru.dev/fr/#contact'
  ));
}

/* ------------------------------------------------------------------ */
/* Live renewable outlook: Open-Meteo forecast for Bretignolles-sur-Mer */
/* ------------------------------------------------------------------ */
const energyPanel = document.querySelector('[data-energy]');
if (energyPanel) {
  const chartBox = energyPanel.querySelector('[data-energy-chart]');
  const out = name => energyPanel.querySelector(`[data-energy-out="${name}"]`);
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PAD_T = 26, PAD_B = 26;
  let W = 800, H = 210, lastData = null, drawn = false;
  const locale = isFrench ? 'fr-FR' : 'en-GB';
  const hourFmt = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
  const dayFmt = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'Europe/Paris' });
  const pct = v => `${Math.round(v * 100)}%`;
  // Simple, explainable models: panel output ~ irradiance, turbine follows a cubic power curve.
  const solarCf = ghi => Math.max(0, Math.min(1, (ghi / 1000) * 0.9));
  const windCf = v => (v < 3 || v > 25 ? 0 : v >= 12 ? 1 : (v ** 3 - 27) / (1728 - 27));

  const fail = () => { chartBox.innerHTML = `<p class="energy-status">${tr('The live forecast is unavailable right now. Try again later.', 'La prévision en direct est indisponible pour le moment.')}</p>`; };
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=46.63&longitude=-1.87&hourly=shortwave_radiation,wind_speed_100m&forecast_days=2&timezone=Europe%2FParis&wind_speed_unit=ms&timeformat=unixtime';

  const build = data => {
    lastData = data;
    W = Math.max(280, Math.round(chartBox.clientWidth || 800));
    H = W < 560 ? 190 : 220;
    const h = data.hourly;
    const n = h.time.length;
    if (!n) return fail();
    const pts = h.time.map((t, i) => ({ t: t * 1000, ghi: h.shortwave_radiation[i] ?? 0, wind: h.wind_speed_100m[i] ?? 0 }))
      .map(p => ({ ...p, solar: solarCf(p.ghi), windCf: windCf(p.wind) }));
    const x = i => (i / (n - 1)) * W;
    const y = v => PAD_T + (1 - v) * (H - PAD_T - PAD_B);
    const path = key => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');
    const nowIdx = Math.max(0, Math.min(n - 1, pts.findIndex(p => p.t > Date.now()) - 1));

    // Best 3-hour window tomorrow by combined solar + wind output.
    const startTomorrow = 24;
    let bestStart = startTomorrow, bestScore = -1;
    for (let i = startTomorrow; i + 2 < n; i++) {
      const score = [0, 1, 2].reduce((sum, k) => sum + pts[i + k].solar + pts[i + k].windCf, 0);
      if (score > bestScore) { bestScore = score; bestStart = i; }
    }

    const el = (tag, attrs, text) => {
      const node = document.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
      if (text) node.textContent = text;
      return node;
    };
    const svg = el('svg', { viewBox: `0 0 ${W} ${H}`, role: 'img', tabindex: '0', 'aria-label': tr('Chart of estimated solar and wind output for today and tomorrow. Use the left and right arrow keys to read each hour.', 'Graphique de la production solaire et éolienne estimée pour aujourd’hui et demain. Utilisez les flèches gauche et droite pour lire chaque heure.') });
    // Night bands where the sun gives nothing.
    let nightStart = null;
    pts.forEach((p, i) => {
      const dark = p.ghi < 5;
      if (dark && nightStart === null) nightStart = i;
      if ((!dark || i === n - 1) && nightStart !== null) {
        const end = dark ? i : i - 1;
        svg.appendChild(el('rect', { class: 'night', x: x(nightStart), y: PAD_T, width: Math.max(0, x(end) - x(nightStart)), height: H - PAD_T - PAD_B }));
        nightStart = null;
      }
    });
    svg.appendChild(el('rect', { class: 'window', x: x(bestStart), y: PAD_T, width: x(bestStart + 2) - x(bestStart), height: H - PAD_T - PAD_B }));
    [0, 0.5, 1].forEach(v => {
      svg.appendChild(el('line', { class: 'grid', x1: 0, x2: W, y1: y(v), y2: y(v) }));
    });
    svg.appendChild(el('text', { class: 'tick', x: W, y: y(1) - 6, 'text-anchor': 'end' }, '100%'));
    pts.forEach((p, i) => {
      const hour = Number(hourFmt.format(p.t).slice(0, 2));
      if (hour % 6 === 0) svg.appendChild(el('text', { class: 'tick', x: x(i), y: H - 8, 'text-anchor': i === 0 ? 'start' : 'middle' }, hourFmt.format(p.t).slice(0, 2)));
      if (hour === 0) svg.appendChild(el('text', { class: 'day', x: x(i) + (i ? 4 : 0), y: 12 }, i === 0 ? tr('Today', 'Aujourd’hui') : tr('Tomorrow', 'Demain')));
      if (hour === 0 && i) svg.appendChild(el('line', { class: 'grid', x1: x(i), x2: x(i), y1: 0, y2: H - PAD_B }));
    });
    svg.appendChild(el('path', { class: 'series series-wind', d: path('windCf'), pathLength: 1 }));
    svg.appendChild(el('path', { class: 'series series-solar', d: path('solar'), pathLength: 1 }));
    svg.appendChild(el('line', { class: 'now-line', x1: x(nowIdx), x2: x(nowIdx), y1: PAD_T - 4, y2: H - PAD_B }));
    svg.appendChild(el('text', { class: 'tick', x: x(nowIdx) + 4, y: PAD_T - 8 }, tr('now', 'maintenant')));
    const cursor = el('line', { class: 'cursor', x1: 0, x2: 0, y1: PAD_T - 4, y2: H - PAD_B, visibility: 'hidden' });
    const dotSolar = el('circle', { class: 'cursor-dot-solar', r: 3.5, visibility: 'hidden' });
    const dotWind = el('circle', { class: 'cursor-dot-wind', r: 3.5, visibility: 'hidden' });
    svg.append(cursor, dotSolar, dotWind);

    chartBox.replaceChildren(svg);
    energyPanel.querySelector('.energy-legend')?.remove();
    const legend = document.createElement('p');
    legend.className = 'energy-legend';
    legend.innerHTML = `<span class="l-solar">${tr('Solar', 'Solaire')}</span><span class="l-wind">${tr('Wind', 'Éolien')}</span><span class="l-window">${tr('Best window', 'Meilleur créneau')}</span>`;
    chartBox.after(legend);

    const now = pts[nowIdx];
    out('solar').innerHTML = `${pct(now.solar)}<small>${Math.round(now.ghi)} W/m²</small>`;
    out('wind').innerHTML = `${pct(now.windCf)}<small>${now.wind.toFixed(1)} m/s ${tr('at 100 m', 'à 100 m')}</small>`;
    const endT = pts[Math.min(n - 1, bestStart + 2)].t + 3600000;
    out('window').innerHTML = `${hourFmt.format(pts[bestStart].t)}–${hourFmt.format(endT)}<small>${tr('average', 'moyenne')} ${pct(bestScore / 6)} ${tr('combined output', 'de production combinée')}</small>`;

    let current = nowIdx;
    const show = i => {
      current = Math.max(0, Math.min(n - 1, i));
      const p = pts[current];
      cursor.setAttribute('x1', x(current)); cursor.setAttribute('x2', x(current));
      dotSolar.setAttribute('cx', x(current)); dotSolar.setAttribute('cy', y(p.solar));
      dotWind.setAttribute('cx', x(current)); dotWind.setAttribute('cy', y(p.windCf));
      [cursor, dotSolar, dotWind].forEach(node => node.setAttribute('visibility', 'visible'));
      out('readout').textContent = `${dayFmt.format(p.t)} ${hourFmt.format(p.t)} · ${tr('Solar', 'Solaire')} ${pct(p.solar)} · ${tr('Wind', 'Éolien')} ${pct(p.windCf)} (${p.wind.toFixed(1)} m/s)`;
    };
    const fromPointer = event => {
      const rect = svg.getBoundingClientRect();
      show(Math.round(((event.clientX - rect.left) / rect.width) * (n - 1)));
    };
    svg.addEventListener('pointermove', fromPointer);
    svg.addEventListener('pointerdown', fromPointer);
    svg.addEventListener('keydown', event => {
      if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); show(current + (event.key === 'ArrowRight' ? 1 : -1)); }
    });
    svg.addEventListener('focus', () => show(current));
    show(nowIdx);
    // Draw the lines in once, on the first build only.
    const series = svg.querySelectorAll('.series');
    if (drawn || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    drawn = true;
    series.forEach(sp => { sp.style.strokeDasharray = '1'; sp.style.strokeDashoffset = '1'; });
    requestAnimationFrame(() => requestAnimationFrame(() => series.forEach(sp => {
      sp.style.transition = 'stroke-dashoffset 2.2s cubic-bezier(.2,.7,.2,1)';
      sp.style.strokeDashoffset = '0';
    })));
  };
  let resizeTimer = 0, lastWidth = 0;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { const w = chartBox.clientWidth; if (lastData && Math.abs(w - lastWidth) > 4) { lastWidth = w; build(lastData); } }, 200);
  }, { passive: true });

  const load = () => {
    let cached = null;
    try { cached = JSON.parse(sessionStorage.getItem('energy-forecast') || 'null'); } catch { /* storage blocked */ }
    if (cached && Date.now() - cached.at < 30 * 60 * 1000) { build(cached.data); return; }
    fetch(url).then(r => (r.ok ? r.json() : Promise.reject())).then(data => {
      try { sessionStorage.setItem('energy-forecast', JSON.stringify({ at: Date.now(), data })); } catch { /* ignore */ }
      build(data);
    }).catch(fail);
  };
  // Only fetch when the panel is close to the screen.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { io.disconnect(); load(); } }, { rootMargin: '400px' });
    io.observe(energyPanel);
  } else load();
}

/* Case-study "system at a glance": hover, focus or tap a stage to read it */
document.querySelectorAll('[data-arch]').forEach(arch => {
  const detail = arch.querySelector('.spec-arch-detail');
  const buttons = [...arch.querySelectorAll('button[data-detail]')];
  const pick = button => {
    buttons.forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    detail.textContent = button.dataset.detail;
  };
  buttons.forEach(button => {
    button.addEventListener('click', () => pick(button));
    button.addEventListener('focus', () => pick(button));
    button.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') pick(button); });
  });
});

/* ------------------------------------------------------------------ */
/* Ask about me: a small search engine over ask.json, no AI model.     */
/* Answers only come from notes written from this site and the CV.     */
/* ------------------------------------------------------------------ */
(() => {
  if (!document.querySelector('.site-header') || document.body.classList.contains('writer-page')) return;
  const STOP = new Set('a an and are as at be been but by can could did do does for had has have he her his him how i if in into is it its me my of on or our she so tell that the their them there these they to was we were what when where which whom why will with would you your yours about please any much many some'.split(' '));
  // Words that say little about the topic on their own.
  const GENERIC = new Set('experience work worked know use used good built build done have like any ai ia travail travaille fait utilise bon'.split(' ').map(w => (w.length > 3 && w.endsWith('s') ? w.slice(0, -1) : w)));
  // French stop words, so questions typed on the French pages match too.
  'a au aux avec ce ces cet cette d de des du elle en est et il ils je j la le les l leur lui ma me mes mon ne nous on ou par pas pour qu que quel quelle quels quelles sa se ses son sur ta te tes ton tu un une vos votre vous y est-ce comment combien quoi donc c'.split(' ').forEach(w => STOP.add(w));
  const norm = text => String(text).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const stem = w => (w.length > 5 && w.endsWith('ing') ? w.slice(0, -3) : w.length > 4 && w.endsWith('ed') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);
  const tokens = text => norm(text).split(/[^a-z0-9.+#-]+/).map(w => w.replace(/^[.-]+|[.-]+$/g, '').replace(/-(t-)?(il|elle|on)$/, '')).filter(w => w && !STOP.has(w)).map(stem);
  const near = (a, b) => {
    if (Math.abs(a.length - b.length) > 1) return false;
    let i = 0, j = 0, edits = 0;
    while (i < a.length && j < b.length) {
      if (a[i] === b[j]) { i++; j++; continue; }
      if (++edits > 1) return false;
      if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
    }
    return edits + (a.length - i) + (b.length - j) <= 1;
  };

  let kb = null, index = null;
  const load = async () => {
    if (kb) return kb;
    kb = await fetch(new URL('ask.json', SITE_ROOT)).then(r => r.json()).catch(() => ({ entries: [], starters: [], fallback: '' }));
    const df = new Map();
    index = kb.entries.map(e => {
      const fields = isFrench && e.q_fr
        ? [[new Set([...tokens(e.q_fr), ...tokens(e.q)]), 3], [new Set(tokens(`${e.keys || ''} ${e.keys_fr || ''}`)), 2.2], [new Set([...tokens(e.a_fr), ...tokens(e.a)]), 1]]
        : [[new Set(tokens(e.q)), 3], [new Set(tokens(e.keys || '')), 2.2], [new Set(tokens(e.a)), 1]];
      const all = new Set(fields.flatMap(([set]) => [...set]));
      all.forEach(t => df.set(t, (df.get(t) || 0) + 1));
      return { e, fields, all };
    });
    const n = index.length;
    index.idf = t => Math.log(1 + n / (df.get(t) || n));
    index.vocab = [...df.keys()];
    return kb;
  };
  const answer = question => {
    let q = tokens(question);
    // Fix small typos against the known vocabulary ("experiance" -> "experience").
    q = q.map(t => (t.length >= 5 && !index.vocab.includes(t) ? index.vocab.find(v => near(t, v)) || t : t));
    if (!q.length) return null;
    let best = null, bestScore = 0;
    const specific = q.some(t => !GENERIC.has(t));
    for (const item of index) {
      let score = 0, strong = false;
      for (const t of q) {
        let w = 0;
        for (const [set, weight] of item.fields) {
          if (set.has(t) || (t.length >= 4 && [...set].some(s => s.length >= 4 && (s.startsWith(t) || t.startsWith(s))))) w = Math.max(w, weight);
        }
        if (GENERIC.has(t) && specific) w *= 0.4; else if (w >= 2.2) strong = true;
        score += w * index.idf(t);
      }
      if (!strong) continue;
      if (score > bestScore) { bestScore = score; best = item.e; }
    }
    return bestScore >= 2.4 ? best : null;
  };

  const linkify = text => escapeText(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
      const external = /^https?:/.test(url);
      const href = external ? url : new URL(url, SITE_ROOT).href;
      return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ''}>${label}</a>`;
    })
    .replace(/(^|[\s(])([\w.+-]+@[\w-]+\.[\w.]+[a-z])/g, '$1<a href="mailto:$2">$2</a>');

  const launcher = document.createElement('button');
  launcher.type = 'button';
  launcher.className = 'ask-launcher';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.innerHTML = `<span class="ask-launcher-dot" aria-hidden="true"></span>${tr('Ask about me', 'Me poser une question')}`;
  document.body.appendChild(launcher);

  const dialog = document.createElement('dialog');
  dialog.className = 'ask-dialog';
  dialog.setAttribute('aria-labelledby', 'ask-title');
  dialog.innerHTML = `
    <header class="ask-head">
      <div><p class="ask-title" id="ask-title">${tr('Ask about Arunkumar', 'Questions sur Arunkumar')}</p>
      <p class="ask-sub">${tr('Answers come only from this site and his CV. No AI model, nothing made up.', 'Réponses tirées uniquement de ce site et du CV. Aucun modèle d’IA, rien d’inventé.')}</p></div>
      <button type="button" class="ask-close" aria-label="${tr('Close', 'Fermer')}">Esc</button>
    </header>
    <div class="ask-log" role="log" aria-live="polite"></div>
    <form class="ask-form"><label class="visually-hidden" for="ask-input">${tr('Your question', 'Votre question')}</label><input id="ask-input" type="text" autocomplete="off" maxlength="200" placeholder="${tr('e.g. Has he worked with AWS?', 'ex. A-t-il travaillé avec AWS ?')}"><button type="submit" class="ask-send">${tr('Ask', 'Envoyer')}</button></form>`;
  document.body.appendChild(dialog);
  const log = dialog.querySelector('.ask-log');
  const input = dialog.querySelector('input');
  const byId = id => kb.entries.find(e => e.id === id);
  const Q = e => (isFrench && e.q_fr) || e.q;
  const A = e => (isFrench && e.a_fr) || e.a;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const chips = ids => {
    const list = ids.map(byId).filter(Boolean);
    return list.length ? `<div class="ask-chips">${list.map(e => `<button type="button" data-ask="${escapeText(e.id)}">${escapeText(Q(e))}</button>`).join('')}</div>` : '';
  };
  const add = (who, html) => {
    const row = document.createElement('div');
    row.className = `ask-msg ask-${who}`;
    row.innerHTML = html;
    log.appendChild(row);
    // Long answers: show their start. Short ones: stick to the bottom.
    log.scrollTop = row.offsetHeight > log.clientHeight * 0.7 ? row.offsetTop - 12 : log.scrollHeight;
    return row;
  };
  // Reveal an answer one word at a time. The full text is in the page from the start,
  // so screen readers read it at once; only its visibility is animated.
  let finishStream = null;
  const stream = row => new Promise(resolve => {
    const words = [];
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) if (!walker.currentNode.parentElement.closest('.ask-chips')) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
        const span = document.createElement('span');
        span.className = 'ask-w';
        span.textContent = part;
        words.push(span);
        frag.appendChild(span);
      });
      node.replaceWith(frag);
    });
    const extras = [...row.querySelectorAll('.ask-chips, .ask-try')];
    extras.forEach(el => el.classList.add('ask-later'));
    const stick = log.scrollHeight - log.scrollTop - log.clientHeight < 40;
    let i = 0, timer = 0;
    const done = () => {
      clearTimeout(timer);
      words.forEach(w => w.classList.add('on'));
      extras.forEach(el => el.classList.remove('ask-later'));
      finishStream = null;
      if (stick && row.offsetHeight <= log.clientHeight * 0.7) log.scrollTop = log.scrollHeight;
      resolve();
    };
    finishStream = done;
    const step = () => {
      if (i >= words.length || document.hidden) { done(); return; }
      words[i].classList.add('on');
      // Pause a little longer after punctuation, like someone speaking.
      const word = words[i++].textContent;
      if (stick && row.offsetHeight <= log.clientHeight * 0.7) log.scrollTop = log.scrollHeight;
      timer = setTimeout(step, /[.!?:]$/.test(word) ? 120 : /[,;]$/.test(word) ? 70 : 26);
    };
    step();
  });
  const reply = async (entry, fallbackFor) => {
    finishStream?.();
    const typing = add('bot', '<span class="ask-typing" aria-label="…"><i></i><i></i><i></i></span>');
    if (!still) await new Promise(r => setTimeout(r, 380));
    typing.remove();
    let row;
    if (entry) {
      track(`bot/${entry.id}`, `Bot answered: ${entry.q}`);
      row = add('bot', `<p>${linkify(A(entry))}</p>${chips(entry.related || [])}`);
    } else {
      row = add('bot', `<p>${linkify((isFrench && kb.fallback_fr) || kb.fallback)}</p><p class="ask-try">${tr('You could try:', 'Essayez :')}</p>${chips(kb.starters.slice(0, 4))}`);
      if (fallbackFor) {
        track(`bot-miss/${scrub(fallbackFor).toLowerCase().replace(/[^a-z0-9à-ÿ]+/g, '-').replace(/^-|-$/g, '').slice(0, 60)}`, `Bot could not answer: ${scrub(fallbackFor)}`);
        try { const misses = JSON.parse(sessionStorage.getItem('ask-misses') || '[]'); misses.push(fallbackFor); sessionStorage.setItem('ask-misses', JSON.stringify(misses.slice(-20))); } catch { /* ignore */ }
      }
    }
    if (!still) await stream(row);
  };
  const ask = async text => {
    const question = text.trim();
    if (!question) return;
    await load();
    add('user', `<p>${escapeText(question)}</p>`);
    reply(answer(question), question);
  };
  const open = async question => {
    await load();
    if (!dialog.open) dialog.showModal();
    if (!log.childElementCount) {
      const greet = add('bot', `<p>${tr('Hi! I can answer questions about Arunkumar’s work, studies, projects, and availability. Pick one or type your own.', 'Bonjour ! Je peux répondre aux questions sur le travail, les études, les projets et la disponibilité d’Arunkumar. Choisissez ou tapez votre question.')}</p>${chips(kb.starters)}`);
      if (!still) stream(greet);
    }
    if (question) ask(question);
    input.focus();
  };
  window.openAskBot = open;

  launcher.addEventListener('click', () => { track('bot/open', 'Opened Ask about me'); open(); });
  document.querySelectorAll('[data-open-ask]').forEach(button => button.addEventListener('click', () => open()));
  // Show the floating launcher once the visitor scrolls past the first screen.
  const placeLauncher = () => {
    const away = window.scrollY < window.innerHeight * 0.6;
    launcher.classList.toggle('is-away', away);
    launcher.toggleAttribute('inert', away);
  };
  placeLauncher();
  window.addEventListener('scroll', placeLauncher, { passive: true });
  dialog.querySelector('.ask-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target === dialog) { dialog.close(); return; }
    const chip = event.target.closest('[data-ask]');
    if (chip) {
      const entry = byId(chip.dataset.ask);
      add('user', `<p>${escapeText(Q(entry))}</p>`);
      reply(entry);
      input.focus();
    }
  });
  dialog.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    ask(input.value);
    input.value = '';
  });
  dialog.addEventListener('close', () => launcher.focus({ preventScroll: true }));
  // Keep the launcher out of the way of the sticky contact button on very small screens.
  const sticky = document.querySelector('.sticky-contact');
  if (sticky) new MutationObserver(() => launcher.classList.toggle('with-contact', !sticky.hidden)).observe(sticky, { attributes: true, attributeFilter: ['hidden'] });
})();

/* Research pages: copy BibTeX */
document.querySelectorAll('[data-copy-bibtex]').forEach(button => {
  button.addEventListener('click', async () => {
    const text = button.previousElementSibling.textContent;
    try { await navigator.clipboard.writeText(text); button.textContent = tr('Copied', 'Copié'); track('click/bibtex', 'Copied BibTeX'); } catch { button.textContent = tr('Select the text above to copy', 'Sélectionnez le texte ci-dessus'); }
    setTimeout(() => { button.textContent = tr('Copy BibTeX', 'Copier le BibTeX'); }, 2000);
  });
});
