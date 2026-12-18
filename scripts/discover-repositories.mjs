#!/usr/bin/env node
/**
 * Discovers public repositories owned by the portfolio account and writes
 * data/projects.json for the catalogue page.
 *
 * Design rules:
 * - Build-time only. No token ever reaches the browser.
 * - Only repositories in PUBLIC are ever written. Everything else is treated as
 *   private and never reaches data/projects.json or the browser.
 * - Private, forked, archived, disabled and empty repositories are excluded.
 * - A repository may opt out or override metadata with .portfolio/portfolio.json.
 * - On any API failure the existing data file is left untouched and the job fails.
 */

import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

const OWNER = process.env.PORTFOLIO_OWNER || "sheikhti1205";
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
const API = "https://api.github.com";
const OUT = path.join(process.cwd(), "data", "projects.json");

const PUBLIC = new Set([
  "Norfold",
  "NorlithCleaner",
  "reifold",
  "MinuteMeadow",
  "AI-Desk-Assistant",
  "DBMS_Project",
  "LNotes",
]);

const CATEGORIES = new Set(["web", "mobile", "desktop", "backend", "embedded", "tooling", "experiment", "other"]);

/**
 * Hand-maintained metadata for projects with a case study. A repository
 * manifest still wins over this table, and this table wins over the GitHub
 * description, so a scheduled regeneration cannot flatten curated copy.
 */
const CURATED = {
  Norfold: {
    displayName: "Norfold",
    summary: "A lost-and-found network (formerly FindBack) for reporting, matching and recovering lost items. Smart Search and match suggestions run on device.",
    category: "mobile",
    status: "beta",
  },
  reifold: {
    displayName: "ReiFold",
    summary: "A local-first Kanban workspace and command-line tool sharing one JSON workspace model.",
    category: "tooling",
    status: "live",
  },
  LNotes: {
    displayName: "LNotes",
    summary: "A local-first, Markdown-first notes project with a web prototype and a native Android app.",
    category: "mobile",
    status: "alpha",
  },
  MinuteMeadow: {
    displayName: "MinuteMeadow",
    summary: "An Android focus timer with sessions, breaks, laps and device-local history.",
    category: "mobile",
    status: "in-development",
  },
  "AI-Desk-Assistant": {
    displayName: "AI Desk Assistant",
    summary: "An ESP32-S3 voice assistant with a round display and a local FastAPI bridge.",
    category: "embedded",
    status: "prototype",
  },
  NorlithCleaner: {
    displayName: "Norlith Cleaner",
    summary: "A compact Windows 11 memory utility and successor to Windows Memory Cleaner, with a floating edge rail. Rust rewrite in progress; v1.0.0-beta.3 is the latest pre-release.",
    category: "desktop",
    status: "beta",
  },
  DBMS_Project: {
    displayName: "DBMS Project",
    summary: "A normalized Bangladesh environmental database built with SQLite, MySQL/MariaDB and Python tooling.",
    category: "backend",
    status: "coursework",
  },
};

if (!TOKEN) {
  console.error("discover-repositories: GITHUB_TOKEN is required.");
  process.exit(1);
}

const headers = {
  Accept: "application/vnd.github+json",
  Authorization: `Bearer ${TOKEN}`,
  "X-GitHub-Api-Version": "2022-11-28",
  "User-Agent": "portfolio-sync",
};

async function api(url) {
  const response = await fetch(url, { headers });
  if (!response.ok) {
    const error = new Error(`${response.status} ${response.statusText} for ${url}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

function clean(value, limit) {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim();
  return text.length > limit ? text.slice(0, limit - 1).trimEnd() + "\u2026" : text;
}

function inferCategory(repo, topics) {
  const language = repo.language || "";
  if (topics.some((topic) => ["esp32", "embedded", "arduino", "firmware"].includes(topic))) return "embedded";
  if (topics.some((topic) => ["android", "kotlin", "flutter", "mobile", "ios"].includes(topic))) return "mobile";
  if (["Kotlin", "Dart", "Swift"].includes(language)) return "mobile";
  if (["C", "C++", "Rust"].includes(language)) return "embedded";
  if (topics.some((topic) => ["cli", "developer-tool", "tooling"].includes(topic))) return "tooling";
  if (topics.some((topic) => ["desktop", "windows", "electron"].includes(topic))) return "desktop";
  return "web";
}

async function readManifest(repo) {
  const url = `${API}/repos/${OWNER}/${repo.name}/contents/.portfolio/portfolio.json?ref=${encodeURIComponent(repo.default_branch)}`;
  try {
    const response = await fetch(url, { headers: { ...headers, Accept: "application/vnd.github.raw" } });
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`${response.status} for ${url}`);
    const text = await response.text();
    const manifest = JSON.parse(text);
    return manifest && typeof manifest === "object" ? manifest : null;
  } catch (error) {
    if (error.status === 404) return null;
    console.warn(`discover-repositories: ignoring manifest for ${repo.name}: ${error.message}`);
    return null;
  }
}

/**
 * Reads the version field from a package.json on the default branch. Not every
 * project is an npm package, so a missing file is normal and returns null.
 */
async function readPackageVersion(repo) {
  const branch = encodeURIComponent(repo.default_branch || "main");
  const url = `https://raw.githubusercontent.com/${OWNER}/${repo.name}/${branch}/package.json`;
  try {
    const response = await fetch(url, { headers: { "User-Agent": "portfolio-sync" } });
    if (!response.ok) return null;
    const pkg = await response.json();
    const version = typeof pkg?.version === "string" ? pkg.version.trim() : "";
    return /^v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?$/.test(version) ? version : null;
  } catch {
    return null;
  }
}

/**
 * Returns the newest published release, including pre-releases. The
 * releases/latest endpoint skips pre-releases, which is why this lists them.
 */
async function readLatestRelease(repo) {
  const url = `${API}/repos/${OWNER}/${repo.name}/releases?per_page=5`;
  try {
    const releases = await api(url);
    if (!Array.isArray(releases)) return null;
    const release = releases.find((item) => item && item.draft !== true && item.tag_name);
    if (!release) return null;
    return {
      tag: clean(release.tag_name, 80),
      name: clean(release.name || release.tag_name, 120),
      publishedAt: release.published_at || null,
      prerelease: release.prerelease === true,
    };
  } catch (error) {
    console.warn(`discover-repositories: no release for ${repo.name}: ${error.message}`);
    return null;
  }
}

async function listRepositories() {
  const repositories = [];
  for (let page = 1; page <= 10; page += 1) {
    const batch = await api(`${API}/users/${OWNER}/repos?type=public&per_page=100&page=${page}&sort=updated`);
    repositories.push(...batch);
    if (batch.length < 100) break;
  }
  return repositories;
}

function isEligible(repo, manifest) {
  if (repo.private || repo.fork || repo.archived || repo.disabled) return false;
  if (!repo.size || repo.size <= 0) return false;
  if (!PUBLIC.has(repo.name)) return false;
  if (manifest && manifest.hidden === true) return false;
  return true;
}

function toProject(repo, manifest, live) {
  const curated = CURATED[repo.name] || {};
  const topics = Array.isArray(repo.topics) ? repo.topics.slice(0, 8) : [];
  const candidateCategory = manifest?.category || curated.category;
  const category = CATEGORIES.has(candidateCategory) ? candidateCategory : inferCategory(repo, topics);
  const name = clean(manifest?.displayName || curated.displayName || repo.name, 80);
  const summary = clean(manifest?.summary || curated.summary || repo.description || "Public repository.", 220);
  const status = clean(manifest?.status || curated.status || "in-development", 24);

  return {
    name: repo.name,
    displayName: name,
    summary,
    category,
    status,
    language: clean(repo.language || "", 40),
    topics,
    htmlUrl: repo.html_url,
    homepage: typeof repo.homepage === "string" && repo.homepage.startsWith("https://") ? repo.homepage : null,
    pushedAt: repo.pushed_at,
    sourceVersion: live?.sourceVersion || null,
    release: live?.release || null,
    featured: false,
  };
}

async function main() {
  const repositories = await listRepositories();
  const projects = [];

  for (const repo of repositories) {
    // Check the allowlist before any per-repository API call.
    if (!PUBLIC.has(repo.name)) continue;
    if (repo.private || repo.fork || repo.archived || repo.disabled || !repo.size) continue;
    const manifest = await readManifest(repo);
    if (!isEligible(repo, manifest)) continue;
    const [sourceVersion, release] = await Promise.all([
      readPackageVersion(repo),
      readLatestRelease(repo),
    ]);
    projects.push(toProject(repo, manifest, { sourceVersion, release }));
  }

  projects.sort((a, b) => String(b.pushedAt).localeCompare(String(a.pushedAt)));

  const payload = {
    schemaVersion: 2,
    owner: OWNER,
    generatedAt: new Date().toISOString(),
    source: `https://api.github.com/users/${OWNER}/repos`,
    projects,
  };

  await mkdir(path.dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(payload, null, 2)}\n`, "utf8");
  const withVersion = projects.filter((project) => project.sourceVersion || project.release).length;
  console.log(`discover-repositories: wrote ${projects.length} public repositories (${withVersion} with a version) to ${path.relative(process.cwd(), OUT)}`);
}

main().catch((error) => {
  console.error(`discover-repositories: failed, keeping the previous data file. ${error.message}`);
  process.exit(1);
});
