# Arunkumar Aluru — Portfolio

Personal site and blog of Arunkumar Aluru, AI Engineer Intern at Matvi Consulting and Master's student in Artificial Intelligence Systems at EPITA.

**Live:** [arunkumaraluru.dev](https://arunkumaraluru.dev)

## Stack

Plain HTML, CSS, and JavaScript served by GitHub Pages. There is no build step and no dependencies: edit a file, push to `main`, and Pages deploys it.

## Structure

```
index.html                 Portfolio: hero, profile, blog, journey, toolkit, work (with filters), research, contact
cv.html                    Web CV; PDF in assets/ is generated from it
projects/                  Case-study pages, built from projects/src/*.json
research.html, research/   Research profile (PhD interests, methodology, results, code) and detailed research pages, built from research/src/*.json
fr/                        French versions of the homepage and CV, built from i18n/fr.json
feed.xml                   RSS feed of the blog
blog.html                  "Let's talk about" blog: My journey and My research tracks, rendered from articles.json
posts/*.html               One file per article
articles.json              Blog article list, written by the editor
ask.json                   Knowledge for the "Ask about me" bot
write.html, write.js       Private editor that publishes posts to this repository
write-core.js              Markdown + article template, shared by the editor and scripts/build-posts.js
posts/src/*.json           Editable source for each post
blog.js                    Renders the blog index
script.js                  Theme toggle, mobile menu, active nav, scroll reveal, reading progress, contact form
styles.css                 Design tokens (light + dark) and all page styles
404.html                   Not-found page
assets/                    Portrait, blog covers, social preview image, favicon
sitemap.xml, robots.txt    Search engine hints
```

## Features

- Light and dark themes that follow the system setting, with a toggle that remembers the visitor's choice
- Section-aware navigation and a gentle scroll reveal that switches off under `prefers-reduced-motion`
- Accessible by default: skip link, visible focus rings, labelled form fields, keyboard-closable menu
- Structured data (`Person`, `BlogPosting`), Open Graph and Twitter cards, canonical URLs, sitemap
- Contact form via Web3Forms, with a honeypot and inline validation; no cookies
- Command palette (Ctrl/Cmd + K or /): quick actions, jump to sections, and search across posts and case studies
- Live renewable outlook on the homepage: today's and tomorrow's estimated solar and wind output for Bretignolles-sur-Mer from the free Open-Meteo API (no key), cached for 30 minutes per visit
- "Ask about me" bot: a small in-browser search engine over `ask.json` (no AI model, so it can't invent answers). To teach it something new, add an entry with `q` (question shown), `keys` (words people might use), `a` (answer, `[text](url)` links allowed) and `related` ids, plus French `q_fr`, `keys_fr`, `a_fr` used on French pages. Questions it couldn't answer this visit are kept in `sessionStorage` under `ask-misses`
- Case-study datasheets: facts from the `spec` object in `projects/src/*.json`, plus a clickable "system at a glance" strip built from the last `=>` pipeline in the body

## Writing a new post

Use the private editor at [`/write.html`](https://arunkumaraluru.dev/write.html) (it is not linked publicly; a **Write** button appears in the blog header once your browser is connected).

1. **Connect once per browser.** Create a fine-grained GitHub token with access to only this repository and **Contents: Read and write**, then paste it on the Write page. It is stored only in that browser's local storage. Revoke it any time at github.com/settings/personal-access-tokens.
2. **Write.** Title, which track(s) it belongs to (My journey, My research, or both), topic, summary, optional cover image, and the post in simple Markdown, with a live preview. Drafts autosave in the browser.
3. **Publish.** One commit adds `posts/<slug>.html`, `posts/src/<slug>.json` (the editable source), the cover in `assets/posts/`, and updates `articles.json` and `sitemap.xml`. GitHub Pages deploys it in about a minute.
4. **Edit or remove** posts from the "Your posts" list, or with the **Edit** link on any post written in the editor.

All posts, including the first two, have editable sources in `posts/src/`. If the article template in `write-core.js` changes, run `node scripts/build-posts.js` to rebuild every post page from its source.

## Building generated pages

Some pages are generated from source files. After editing the source, run the matching script and commit the output:

| You changed | Run | It updates |
|---|---|---|
| `projects/src/*.json` (case studies) | `node scripts/build-projects.js` | `projects/*.html`, `projects.json` |
| `research/src/*.json` (research pages; add your Google Scholar or ORCID link under `profiles` in `index.json`) | `node scripts/build-research.js` | `research.html`, `research/*.html`, `sitemap.xml` |
| The article template in `write-core.js` | `node scripts/build-posts.js` | `posts/*.html`, `articles.json`, `feed.xml` |
| `index.html`, `cv.html`, or `i18n/fr.json` | `node scripts/build-fr.js` | `fr/index.html`, `fr/cv.html` (lists any text missing a translation) |
| `cv.html` | `scripts/build-cv-pdf.sh` | `assets/Arunkumar_Aluru_CV.pdf` and the French PDF |

Posts published from the Write page update `articles.json`, `feed.xml` and `sitemap.xml` themselves.

## Automatic checks

`.github/workflows/site-checks.yml` runs on every push, every pull request and weekly: HTML validation, broken links (lychee), and Lighthouse accessibility, SEO, best practices and performance on key pages. A failing check shows a red ✗ on the commit and GitHub emails you.

## Visitor statistics

Create a free account at goatcounter.com (no cookies, no consent banner needed), then put your site code in `GOATCOUNTER_CODE` near the top of the features section in `script.js`. Besides page views it then records anonymous events: `bot/<id>` (question answered), `bot-miss/<question>` (question the bot could not answer, with emails and phone numbers removed), `out/<site>` (GitHub, LinkedIn, IEEE clicks), `click/cv-pdf`, `click/email`, `contact/sent`, and `palette/<action>`.

## Local preview

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

## Design rules

See `AGENTS.md`. In short: editorial serif headings, mono labels, paper-and-teal palette, no gradients, drop shadows, neon, icon libraries, or animated arrows.
