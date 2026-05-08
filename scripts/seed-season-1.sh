#!/usr/bin/env bash
# Create Season 1: Titanic and assign existing published posts to it.
# Usage: TOKEN=... ./scripts/seed-season-1.sh
set -euo pipefail
: "${TOKEN:?Set TOKEN env var to a valid bearer token}"
API=${API:-https://api.jackrea.co.uk}

PROMPT_FILE="$(dirname "$0")/season-1-prompt.txt"
PROMPT_JSON=$(jq -Rs '.' < "$PROMPT_FILE")

echo "==> Creating Season 1: Titanic"
RESPONSE=$(curl -sS -X POST "$API/admin/seasons" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d @- <<EOF
{
  "number": 1,
  "title": "Titanic",
  "slug": "titanic",
  "status": "active",
  "description": "Edwardian elegance, oceanic melancholy. The maiden voyage of stories.",
  "heading_font": "Playfair Display",
  "body_font": "Libre Baskerville",
  "script_font": "Pinyon Script",
  "brand_colors": {
    "bg": "#0b1f3a",
    "accent": "#c9a44c",
    "ink": "#f5f1e6",
    "muted": "#6b7a8f",
    "glow": "#9ec5ff"
  },
  "decks": [
    {"key": "first",  "name": "First Class"},
    {"key": "second", "name": "Second Class"},
    {"key": "third",  "name": "Third Class"}
  ],
  "launch_date": "2026-04-18",
  "prompt": $PROMPT_JSON,
  "prompt_notes": "Initial creative direction for Season 1: Titanic. Used to design the homepage hero, season banner system, journal-style post cards, and deck-based navigation."
}
EOF
)
SEASON_ID=$(echo "$RESPONSE" | jq -r '.id')
echo "Season ID: $SEASON_ID"

echo "==> Assigning existing posts to Season 1 (First Class)"
POSTS=$(curl -sS "$API/micropub" -H "Authorization: Bearer $TOKEN" | jq -r '.items[].id')
for id in $POSTS; do
  echo "  - assigning post $id"
  curl -sS -X POST "$API/micropub" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{\"action\":\"update\",\"url\":\"https://blog.jackrea.co.uk/posts/$id\",\"replace\":{\"mp-season\":[\"$SEASON_ID\"],\"mp-deck\":[\"first\"]}}" -o /dev/null
done

echo "Done."
