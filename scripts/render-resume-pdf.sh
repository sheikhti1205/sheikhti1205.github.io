#!/usr/bin/env bash
# Renders resume.html to a print-ready PDF with headless Chrome.
# Used by .github/workflows/resume-pdf.yml; it is not part of the served site.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-${ROOT}/resume.pdf}"
PORT="${PORT:-8123}"
BASE="http://127.0.0.1:${PORT}"

CHROME="$(command -v google-chrome || command -v google-chrome-stable || command -v chromium || command -v chromium-browser || true)"
if [ -z "${CHROME}" ]; then
  echo "render-resume-pdf: no Chrome binary found" >&2
  exit 1
fi

# Serve the repository root so root-absolute asset paths resolve.
python3 -m http.server "${PORT}" --bind 127.0.0.1 --directory "${ROOT}" >/tmp/resume-http.log 2>&1 &
SERVER_PID=$!
trap 'kill "${SERVER_PID}" 2>/dev/null || true' EXIT

ready=""
for _ in $(seq 1 50); do
  if curl -fsS "${BASE}/resume.html" >/dev/null 2>&1; then
    ready=1
    break
  fi
  sleep 0.2
done
if [ -z "${ready}" ]; then
  echo "render-resume-pdf: the local server did not start" >&2
  cat /tmp/resume-http.log >&2 || true
  exit 1
fi

PROFILE="$(mktemp -d)"

render() {
  rm -f "${OUT}"
  "${CHROME}" "$1" \
    --disable-gpu \
    --no-sandbox \
    --disable-dev-shm-usage \
    --hide-scrollbars \
    --no-first-run \
    --no-default-browser-check \
    --user-data-dir="${PROFILE}" \
    --virtual-time-budget=20000 \
    --run-all-compositor-stages-before-draw \
    --no-pdf-header-footer \
    --print-to-pdf-no-header \
    --print-to-pdf="${OUT}" \
    "${BASE}/resume.html" >/tmp/resume-chrome.log 2>&1 || true
}

render --headless=new
if [ ! -s "${OUT}" ]; then
  render --headless
fi
if [ ! -s "${OUT}" ]; then
  echo "render-resume-pdf: Chrome produced no PDF" >&2
  cat /tmp/resume-chrome.log >&2 || true
  exit 1
fi

echo "render-resume-pdf: wrote $(wc -c <"${OUT}") bytes to ${OUT}"
