# sheikhti1205.github.io

Personal portfolio site for **Sheikh Tawsif Bin Aftab**, published with GitHub
Pages at <https://sheikhti1205.github.io/>.

The site is a single static page. There is no build step and no dependencies:
`index.html` carries the markup, styles and the theme script.

## Files

| File           | Purpose                                            |
| -------------- | -------------------------------------------------- |
| `index.html`   | The whole site — content, styles and theme script. |
| `robots.txt`   | Allows crawlers and points to the sitemap.         |
| `sitemap.xml`  | Single-URL sitemap for search engines.             |
| `.nojekyll`    | Serves files as-is instead of running Jekyll.      |
| `googlede85975afa72d0cf.html` | Google Search Console ownership file. |

Keep `googlede85975afa72d0cf.html` at the repository root with its exact name and
contents. Search Console checks it periodically, and deleting it revokes the
site's verified ownership.

## Editing

- **Projects** — each entry is an `<article class="project">` block inside the
  `.projects` grid. The status pill is a `<span class="status">`.
- **Colours** — theme tokens live in `:root` for light mode and
  `[data-theme="dark"]` for dark mode.
- **Theme choice** — the toggle stores the visitor's preference under the
  `portfolio-theme` key in `localStorage`, falling back to the operating
  system preference.

## Publishing

Pages serves the repository root from `main`. Commit to `main` and the site
redeploys automatically; a change usually appears within a minute or two.
