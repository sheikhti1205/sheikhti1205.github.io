# sheikhti1205.github.io

Personal portfolio for Sheikh Tawsif Bin Aftab — a static site with no build
step, no framework and no runtime dependencies.

Live: <https://sheikhti1205.github.io/>

## Structure

```
index.html                    home: identity, selected work, capabilities, evidence
work/index.html               project catalogue with filters and search
work/norfold.html             case study
work/reifold.html             case study
work/lnotes.html              case study
work/minutemeadow.html        case study
work/ai-desk-assistant.html   case study
work/dbms.html                case study: interactive schema map, ledger and posters
notes/index.html              engineering notes index
notes/*.html                  individual notes
resume.html                   one-page résumé with print styles
404.html                      not-found page
assets/css/site.css           design tokens, themes and layout
assets/css/dbms.css           DBMS case study exhibit layer
assets/css/posters.css        embedded HTML poster typography
assets/js/site.js             theme switch, navigation, carousel, catalogue filters
assets/js/dbms.js             DBMS schema map, table navigator, tour, compare and posters
assets/icons/sprite.svg       interface icon sprite (Tabler-style outline set)
assets/fonts/                 self-hosted poster fonts with OFL licences
assets/img/                   project marks
assets/erd-original.png       source ERD export for the compare wipe
data/projects.json            generated catalogue data
scripts/                      repository discovery and validation
```

## Design system

One token set in `assets/css/site.css` drives three themes — light, dark and
black — selected through `data-theme` on the root element. The choice is stored
in `localStorage` under `portfolio-theme` and falls back to the system
preference. Colours, borders and focus states are all token-driven; there is no
second stylesheet per theme.

Typography is Inter with JetBrains Mono for metadata, loaded from Google Fonts.
Interface icons come from a local sprite so the icon set stays consistent.

## Project catalogue

The catalogue page is curated by hand and extended automatically:

1. `.github/workflows/portfolio-sync.yml` runs every six hours, on manual
   dispatch, and when the sync scripts change.
2. `scripts/discover-repositories.mjs` lists public repositories owned by the
   account, excludes private, forked, archived, disabled and empty ones, and
   writes `data/projects.json`.
3. `scripts/validate-portfolio.mjs` checks the result before it is committed.
4. `assets/js/site.js` appends any repository that is not already curated.

A new public repository appears in the catalogue on the next successful sync.
It does not become a featured project: featuring stays a manual decision.

### Repository manifest

A repository can override its catalogue entry with an optional
`.portfolio/portfolio.json`:

```json
{
  "displayName": "Example Product",
  "summary": "One sentence about the product.",
  "category": "mobile",
  "status": "in-development",
  "hidden": false
}
```

`hidden: true` keeps a public repository out of the catalogue. Unknown fields
are ignored. Precedence is manifest, then the `CURATED` table in
`scripts/discover-repositories.mjs` (hand-written copy for the projects with a
case study), then the GitHub description, topics and language.

Without either, the repository name, description, topics and language are used.

## Deployment

GitHub Pages serves the repository root from `main`. `.nojekyll` disables Jekyll
processing. No build step runs in CI; `site-checks.yml` only verifies structure
and internal links.

## Files that must not be renamed

- `googlede85975afa72d0cf.html` — Google Search Console ownership file. Its
  exact content is required for the property to stay verified.
- `robots.txt` and `sitemap.xml` — served from the site root; the sitemap lists
  every public page.

## Local preview

Any static file server works, for example:

```sh
python -m http.server 8080
```

Open <http://localhost:8080/>. Root-absolute asset paths (`/assets/...`) are
resolved against the server root.
