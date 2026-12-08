#!/usr/bin/env node
/* Builds the research pages from research/src/*.json:

     node scripts/build-research.js

   index.json      -> research.html (research profile: interests, methodology, results, code)
   <slug>.json     -> research/<slug>.html (detailed publication and case-study pages)

   Profile links: set "scholar" or "orcid" in research/src/index.json to show them. */
const fs = require('fs');
const path = require('path');
const core = require('../write-core.js');

const root = path.join(__dirname, '..');
const srcDir = path.join(root, 'research', 'src');
const { SITE, escapeHtml, inline, markdownToHtml, plainTitle } = core;
const version = core.EDITOR_VERSION;

const pages = fs.readdirSync(srcDir).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(path.join(srcDir, f), 'utf8')));
const hub = pages.find(p => p.slug === 'index');
const details = pages.filter(p => p.slug !== 'index').sort((a, b) => (a.order || 99) - (b.order || 99));

const ARROW = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M19 12H5M11 18l-6-6 6-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const titleHtml = t => escapeHtml(t).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const isExternal = url => /^https?:\/\//.test(url);
const buttons = (links, cls = '') => `<p class="post-actions ${cls}">${links.map((l, i) =>
  `<a class="button ${i === 0 ? 'button-solid' : 'button-outline'}" href="${escapeHtml(l.url)}"${isExternal(l.url) ? ' target="_blank" rel="noopener noreferrer"' : ''}>${escapeHtml(l.label)}${isExternal(l.url) ? ' ↗' : ''}</a>`).join('')}</p>`;

function profileLinks(p) {
  const pr = hub.profiles || {};
  return [
    pr.scholar && { label: 'Google Scholar', url: pr.scholar },
    pr.orcid && { label: 'ORCID', url: pr.orcid },
    pr.ieee && { label: 'IEEE Xplore publication', url: pr.ieee },
    pr.github && { label: 'GitHub repositories', url: pr.github }
  ].filter(Boolean);
}

function page(p) {
  const isHub = p === hub;
  const pre = isHub ? '' : '../';
  const file = isHub ? 'research.html' : `research/${p.slug}.html`;
  const url = `${SITE}/${file}`;
  const plain = plainTitle(p.title).replace(/[.]$/, '');
  const docTitle = isHub ? 'Research | Arunkumar Aluru' : `${plain} | Research | Arunkumar Aluru`;
  const jsonLd = isHub
    ? { '@context': 'https://schema.org', '@type': 'ProfilePage', name: docTitle, url, description: p.summary,
        mainEntity: { '@type': 'Person', name: 'Arunkumar Aluru', url: `${SITE}/`, sameAs: Object.values(hub.profiles || {}).filter(Boolean) } }
    : { '@context': 'https://schema.org', '@type': p.kind === 'Publication' ? 'ScholarlyArticle' : 'Article', headline: plain, description: p.summary, url,
        author: { '@type': 'Person', name: 'Arunkumar Aluru', url: `${SITE}/` },
        ...(p.bibtex ? { sameAs: 'https://doi.org/10.1109/ICICNIS64247.2024.10823172', datePublished: '2024' } : {}) };
  const spec = p.spec ? `
      <section class="spec-sheet" aria-label="${escapeHtml(p.kind)} details">
        <dl class="spec-grid">${p.spec.map(([k, v]) => `<div><dt>${escapeHtml(k)}</dt><dd>${inline(v)}</dd></div>`).join('')}</dl>
      </section>` : '';
  const bib = p.bibtex ? `
        <h2 id="cite">Cite this paper</h2>
        <div class="bibtex"><pre><code>${escapeHtml(p.bibtex)}</code></pre><button class="button button-outline" type="button" data-copy-bibtex>Copy BibTeX</button></div>` : '';
  const others = details.filter(d => d !== p);
  const more = isHub
    ? `\n        ${buttons(profileLinks(p), 'post-actions-end')}`
    : `
        ${buttons(p.links, 'post-actions-end')}
        <nav class="project-next" aria-label="More research">
          <p class="latest-label">More research</p>
          ${others.map(o => `<a href="${o.slug}.html"><span>${escapeHtml(plainTitle(o.title).replace(/[.]$/, ''))}</span><small>${escapeHtml(o.kind)}</small></a>`).join('\n          ')}
          <a href="../research.html"><span>Research profile: interests, methods and results</span><small>Research</small></a>
        </nav>`;
  const head = isHub
    ? `<p class="eyebrow">Research</p><h1>${titleHtml(p.title)}</h1><p class="post-dek">${escapeHtml(p.dek)}</p><p class="availability"><span class="availability-dot" aria-hidden="true"></span><span>${escapeHtml(p.status)}</span></p>${buttons(profileLinks(p))}`
    : `<p class="eyebrow"><a href="../research.html">Research</a> / ${escapeHtml(p.kind)}</p><h1>${titleHtml(p.title)}</h1><p class="post-dek">${escapeHtml(p.dek)}</p>${buttons(p.links)}`;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="description" content="${escapeHtml(p.summary)}">
  <meta name="robots" content="index, follow">
  <meta name="theme-color" content="#e9e7df" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#111b1a" media="(prefers-color-scheme: dark)">
  <meta name="color-scheme" content="light dark">
  <link rel="canonical" href="${url}">
  <meta property="og:type" content="${isHub ? 'profile' : 'article'}">
  <meta property="og:site_name" content="Arunkumar Aluru">
  <meta property="og:url" content="${url}">
  <meta property="og:title" content="${escapeHtml(docTitle)}">
  <meta property="og:description" content="${escapeHtml(p.summary)}">
  <meta property="og:image" content="${SITE}/assets/og-card.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <title>${escapeHtml(docTitle)}</title>
  <link rel="icon" href="${pre}assets/favicon.svg" type="image/svg+xml">
  <script>try{var t=localStorage.getItem('theme');if(t)document.documentElement.dataset.theme=t}catch(e){}</script>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=Manrope:wght@400;500;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${pre}styles.css?v=${version}">
  <script type="application/ld+json">
  ${JSON.stringify(jsonLd, null, 2).replace(/</g, '\\u003c').split('\n').join('\n  ')}
  </script>
</head>
<body class="research-page">
  <a class="skip-link" href="#main-content">Skip to content</a>
  <div class="reading-progress" aria-hidden="true"></div>
  <header class="site-header"><nav class="nav container" aria-label="Primary navigation"><div class="nav-start"><a class="back-link" href="${isHub ? 'index.html#writing' : '../research.html'}" data-back aria-label="Go back">${ARROW}</a><a class="wordmark" href="${pre}index.html">Arunkumar<span>.</span></a></div><div class="nav-end"><a class="nav-back" href="${isHub ? 'index.html' : '../research.html'}">${isHub ? 'Portfolio' : 'Research'}</a><button class="theme-toggle" type="button" aria-label="Switch colour theme"><span class="theme-label">Dark</span></button></div></nav></header>
  <main id="main-content">
    <article class="post project-page research-doc container">
      <header class="post-header">${head}</header>${spec}
      <div class="post-body">
        ${markdownToHtml(p.body)}${bib}${more}
      </div>
    </article>
  </main>
  <footer class="footer container"><span>© <span data-year>2026</span> Arunkumar Aluru</span><span class="footer-links"><a href="${pre}research.html">Research</a><a href="${pre}blog.html">Blog</a><a href="${pre}index.html">Portfolio</a></span></footer>
  <script src="${pre}script.js?v=${version}"></script>
</body>
</html>
`;
}

for (const p of [hub, ...details]) {
  const out = p === hub ? 'research.html' : path.join('research', `${p.slug}.html`);
  fs.writeFileSync(path.join(root, out), page(p));
  console.log(`built ${out}`);
}

// Keep the sitemap in step.
const sitemapPath = path.join(root, 'sitemap.xml');
let sitemap = fs.readFileSync(sitemapPath, 'utf8');
const today = new Date().toISOString().slice(0, 10);
for (const loc of ['research.html', ...details.map(d => `research/${d.slug}.html`)].map(f => `${SITE}/${f}`)) {
  if (sitemap.includes(`<loc>${loc}</loc>`)) continue;
  sitemap = sitemap.replace('</urlset>', `  <url>\n    <loc>${loc}</loc>\n    <lastmod>${today}</lastmod>\n    <changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>\n</urlset>`);
}
fs.writeFileSync(sitemapPath, sitemap);
