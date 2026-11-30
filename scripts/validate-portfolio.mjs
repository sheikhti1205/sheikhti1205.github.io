#!/usr/bin/env node
/**
 * Validates data/projects.json before it is committed or served.
 * Fails closed: anything unexpected stops the sync.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

const FILE = path.join(process.cwd(), "data", "projects.json");
const CATEGORIES = new Set(["web", "mobile", "desktop", "backend", "embedded", "tooling", "experiment", "other"]);
const FORBIDDEN_KEYS = ["token", "secret", "password", "private", "email", "key"];
const MAX_PROJECTS = 200;

const errors = [];

function fail(message) {
  errors.push(message);
}

function isHttps(value) {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

const raw = await readFile(FILE, "utf8").catch(() => {
  console.error(`validate-portfolio: cannot read ${FILE}`);
  process.exit(1);
});

let data;
try {
  data = JSON.parse(raw);
} catch (error) {
  console.error(`validate-portfolio: invalid JSON: ${error.message}`);
  process.exit(1);
}

if (data.schemaVersion !== 1) fail("schemaVersion must be 1");
if (!Array.isArray(data.projects)) fail("projects must be an array");
if (Array.isArray(data.projects) && data.projects.length > MAX_PROJECTS) {
  fail(`projects must not exceed ${MAX_PROJECTS} entries`);
}

for (const [index, project] of (data.projects || []).entries()) {
  const where = `projects[${index}]`;
  if (!project || typeof project !== "object") {
    fail(`${where} must be an object`);
    continue;
  }
  for (const key of Object.keys(project)) {
    if (FORBIDDEN_KEYS.some((forbidden) => key.toLowerCase().includes(forbidden))) {
      fail(`${where}.${key} looks like private data and must not be published`);
    }
  }
  if (typeof project.name !== "string" || !project.name.trim()) fail(`${where}.name is required`);
  if (typeof project.summary !== "string" || project.summary.length > 220) fail(`${where}.summary must be a string of at most 220 characters`);
  if (!CATEGORIES.has(project.category)) fail(`${where}.category "${project.category}" is not allowed`);
  if (!isHttps(project.htmlUrl)) fail(`${where}.htmlUrl must be an https URL`);
  if (project.homepage !== null && project.homepage !== undefined && !isHttps(project.homepage)) {
    fail(`${where}.homepage must be https or null`);
  }
  if (project.featured !== false) fail(`${where}.featured must stay false for discovered repositories`);
}

if (errors.length) {
  console.error("validate-portfolio: failed");
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

console.log(`validate-portfolio: ${data.projects.length} entries valid`);
