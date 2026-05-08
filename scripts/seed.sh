#!/usr/bin/env bash
# One-off seed of the three original posts via the Micropub API.
# Usage: TOKEN=... ./scripts/seed.sh
set -euo pipefail

: "${TOKEN:?Set TOKEN env var to a valid bearer token}"

API=${API:-https://api.jackrea.co.uk}

post() {
  local title="$1"
  local content="$2"
  local published_iso="$3"
  curl -sS -X POST "$API/micropub" \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -i \
    -d "{\"type\":[\"h-entry\"],\"properties\":{\"name\":[$(jq -Rn --arg s "$title" '$s')], \"content\":[$(jq -Rn --arg s "$content" '$s')], \"published\":[\"$published_iso\"], \"post-status\":[\"published\"]}}" \
    | head -3
  echo
}

post "I learnt how to make 10 circles using loops." \
"<p>Here I am trying to make different patterns.</p>
<p><img src=\"https://blog.jackrea.co.uk/images/jacks_lesson_3.png\" alt=\"\"/></p>
<pre><code>from libs import easy_shapes

easy_shapes.setup()

# Jacks work here ...
easy_shapes.draw_circle(101,101,100,\"green\")

for i in range(0,10):
    easy_shapes.draw_circle(101*i,101,100,\"blue\")

easy_shapes.finish()  # Keep window open
</code></pre>" \
"2025-03-20T00:00:00Z"

post "A coding program that you can make shapes." \
"<p>You can make shapes just using coding.</p>
<p><img src=\"https://blog.jackrea.co.uk/images/shapes.png\" alt=\"\"/></p>
<pre><code>from libs import easy_shapes

easy_shapes.setup()
easy_shapes.draw_circle(100, 100, 50, \"red\")
easy_shapes.draw_square(200, 100, 60, \"blue\")
easy_shapes.draw_triangle(300, 200, 80, \"green\")
easy_shapes.draw_star(400, 100, 50, \"yellow\")

# Jack's work here ...
easy_shapes.draw_circle(101, 101, 100, \"green\")
easy_shapes.draw_circle(150, 150, 100, \"blue\")

easy_shapes.finish()
</code></pre>" \
"2025-03-17T00:00:00Z"

post "My first Python function" \
"<p>This Python function will multiply two numbers I give it.</p>
<pre><code>def multiply(number1, number2):
    print(number1 * number2)

if __name__ == '__main__':
    multiply(2, 4)
    multiply(16, 18)
    multiply(1234, 1234567)
</code></pre>" \
"2025-03-15T00:00:00Z"

echo "Done."
