# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project overview

A personal blog (Jack's Blog) that doubles as a portfolio of a child's beginner Python lessons. It is a **static site served by GitHub Pages** at `blog.jackrea.co.uk` (see `CNAME`) — the entire site is `index.html` at the repo root. There is no build step, package manager, or test suite.

## Architecture

Two loosely-coupled parts live side-by-side in this repo:

1. **The blog site** — `index.html` + `images/`. A single hand-edited HTML file styled with Tailwind loaded from CDN (`https://cdn.tailwindcss.com`). New blog posts are added by prepending a new `<article>` block inside `<main>` in `index.html`; each article embeds a screenshot from `images/` and the Python source it is about, inlined inside `<pre><code>`. The inlined code is a copy — editing the `.py` file does not update the blog, and vice versa.

2. **The lesson code** — `lessons/lesson{1,2,3}/*.py` + `libs/easy_shapes.py`. The lesson scripts `import from libs import easy_shapes`, so they are designed to be run **from the repo root** (`python lessons/lesson2/shapes.py`), not from inside the lesson directory. `libs/easy_shapes.py` is a pygame wrapper exposing a minimal beginner-friendly drawing API (`setup`, `draw_circle`, `draw_rectangle`, `draw_square`, `draw_triangle`, `draw_star`, `finish`). Shapes are animated stroke-by-stroke via `pygame.draw.line` with a global `PEN_THICKNESS`; `finish()` enters an infinite event loop to keep the window open.

## Publishing

Pushes to `main` are live — GitHub Pages serves the repo directly, there is no staging environment. To preview locally, open `index.html` in a browser (Tailwind and analytics load from CDN, no server needed).

## When editing the blog

- Keep the inlined code snippet in `index.html` in sync with the corresponding file under `lessons/` when the lesson changes, since they are independent copies.
- The existing articles use `<pre>` with leading whitespace for indentation; preserve that convention when adding new posts.
- Image widths use `width="100%"` on `<img>`; custom CSS is limited to the `<pre>` wrapping rules in `<style>`.
