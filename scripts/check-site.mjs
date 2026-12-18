#!/usr/bin/env node
/**
 * Static integrity checks for the portfolio. No dependencies, no browser.
 * Run in CI before a push is accepted.
 */

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const SITE = "https://sheikhti1205.github.io";
const errors = [];
const warnings = [];

const REQUIRED_FILES = [
  "index.html",
  "404.html",
  "work/index.html",
  "notes/index.html",
  "resume.html",
  "resume.pdf",
  "favicon.svg",
  "robots.txt",
  "sitemap.xml",
  ".nojekyll",
  "googlede85975afa72d0cf.html",
  "assets/css/site.css",
  "assets/js/site.js",
  "assets/icons/sprite.svg",
  "assets/img/og-card.png",
  "data/projects.json",
];

const GOOGLE_FILE = "googlede85975afa72d0cf.html";
const GOOGLE_CONTENT = "google-site-verification: googlede85975afa72d0cf.html";

async function walk(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await walk(full));
    else files.push(full);
  }
  return files;
}

function toRepoPath(urlPath) {
  const clean = decodeURIComponent(urlPath.split("#")[0].split("?")[0]);
  if (!clean.startsWith("/")) return null;
  return path.join(ROOT, clean.slice(1));
}

async function exists(target) {
  try {
    const info = await stat(target);
    return info.isFile();
  } catch {
    return false;
  }
}

async function resolveTarget(urlPath) {
  const base = toRepoPath(urlPath);
  if (!base) return true;
  if (urlPath.endsWith("/") || (await stat(base).then((info) => info.isDirectory()).catch(() => false))) {
    return exists(path.join(base, "index.html"));
  }
  if (await exists(base)) return true;
  if (!path.extname(base) && await exists(`${base}.html`)) return true;
  return false;
}

const files = await walk(ROOT);
const htmlFiles = files.filter((file) => file.endsWith(".html"));

for (const required of REQUIRED_FILES) {
  if (!await exists(path.join(ROOT, required))) errors.push(`missing required file: ${required}`);
}

const google = await readFile(path.join(ROOT, GOOGLE_FILE), "utf8").catch(() => null);
if (google !== null && google.trim() !== GOOGLE_CONTENT) {
  errors.push(`${GOOGLE_FILE} changed; Search Console verification would break`);
}

for (const file of htmlFiles) {
  const relative = path.relative(ROOT, file).replace(/\\/g, "/");
  if (relative === GOOGLE_FILE) continue; // ownership token, not a page
  const html = await readFile(file, "utf8");

  if (!/<html[^>]+lang="/i.test(html)) errors.push(`${relative}: missing html lang`);
  if (!/<title>[^<]{10,}<\/title>/i.test(html)) errors.push(`${relative}: missing or short title`);
  if (!/<meta name="viewport"/i.test(html)) errors.push(`${relative}: missing viewport meta`);
  if (!/<main id="main"/i.test(html)) errors.push(`${relative}: missing main landmark`);
  if (!relative.startsWith("404") && !/<meta name="description" content="[^"]{40,}"/i.test(html)) {
    errors.push(`${relative}: missing meta description`);
  }
  if (!/class="skip-link"/i.test(html) && !relative.startsWith("404")) errors.push(`${relative}: missing skip link`);

  if (!relative.startsWith("404")) {
    if (!/<meta name="twitter:card" content="summary_large_image"/i.test(html)) {
      errors.push(`${relative}: missing summary_large_image card`);
    }
    const ogImage = /<meta property="og:image" content="([^"]+)"/i.exec(html);
    if (!ogImage) {
      errors.push(`${relative}: missing og:image`);
    } else if (!ogImage[1].startsWith(`${SITE}/`)) {
      errors.push(`${relative}: og:image is outside ${SITE}: ${ogImage[1]}`);
    } else {
      const target = toRepoPath(ogImage[1].slice(SITE.length));
      if (!target || !await exists(target)) errors.push(`${relative}: og:image does not resolve: ${ogImage[1]}`);
    }
  }

  const attributes = html.matchAll(/\s(?:href|src)="([^"]+)"/g);
  for (const match of attributes) {
    const value = match[1];
    if (!value || value.startsWith("#")) continue;
    if (/^(mailto:|tel:|data:|https?:|\/\/)/i.test(value)) continue;
    if (!value.startsWith("/")) {
      warnings.push(`${relative}: relative link "${value}" (prefer root-absolute)`);
      continue;
    }
    if (!await resolveTarget(value)) errors.push(`${relative}: broken internal link ${value}`);
  }
}

const sitemap = await readFile(path.join(ROOT, "sitemap.xml"), "utf8").catch(() => "");
const locations = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (!locations.length) errors.push("sitemap.xml has no <loc> entries");
for (const location of locations) {
  if (!location.startsWith(SITE)) {
    errors.push(`sitemap.xml entry is outside ${SITE}: ${location}`);
    continue;
  }
  const relative = location.slice(SITE.length) || "/";
  if (!await resolveTarget(relative)) errors.push(`sitemap.xml entry does not resolve: ${location}`);
}

const data = JSON.parse(await readFile(path.join(ROOT, "data", "projects.json"), "utf8").catch(() => "{}"));
if (!Array.isArray(data.projects)) errors.push("data/projects.json has no projects array");

for (const warning of warnings) console.warn(`warn  ${warning}`);
if (errors.length) {
  console.error(`\ncheck-site: ${errors.length} problem(s)`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`check-site: ${htmlFiles.length} pages checked, ${locations.length} sitemap entries, no broken internal links`);
