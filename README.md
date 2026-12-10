# Cheng Yin homepage

Source of <https://chengyin00.github.io>. A static site: no build step, no dependencies to install.

## Files

- `index.html`: all content, styles and the page script. Every visible text exists twice, in an element with class `en` and one with class `zh`; the language switch shows one of them.
- `cv.js`: builds the downloadable CV (PDF) in the browser, at the moment the "Download CV" button is pressed, from the **English** content of `index.html`. It loads jsPDF from cdnjs. There is no separate CV file to maintain.

## Editing content

Change the text in both the `en` and the `zh` element. The CV follows the English text automatically.

| Section | Where in `index.html` | Notes |
|---|---|---|
| Opening lines | `section#top` | `.role`, `h1`, `.thesis`, `.sub` |
| Research | `section#research` | `ul.duo` (Now / Before), `p.tools` lines (Methods, Tools, Languages) |
| Path | `section#path` | one `.stage` per institution (`data-cv-name`, `data-place`); degree and GPA sit in `.stage-n.en` inside `span[data-cv="degree"]` and `span[data-cv="gpa"]`; projects are `ul.proj > li` with `.t` (title) and `.d` (dates) |
| Publications | `ul#pubs > li` | `data-type` is `journal` or `conference`; keep `.pub-t`, `.pub-a` (own name in `<b>`), `.pub-v` with `<cite>`, the link with `data-cv="url"`, and the Cite block; a tag with `data-cv="metric"` holds the impact factor; update the three counts in the filter buttons |
| Honors | `ul#honor-list > li` | `.y` year, `.n` name with the issuer in `<small>`; an item with the `hidden` attribute only shows after "Show all" |
| Beyond research | `section#beyond` | `ul.trio > li` |
| Contact | `section#contact` | links marked `data-cv-link` also appear in the CV header |

Do not rename the ids, classes and `data-cv*` attributes listed above: `cv.js` finds the content through them.

The CV layout itself (fonts, section order, spacing) is in `cv.js`.

## Publishing

Commit the changed files to the `main` branch (on github.com: Add file, Upload files, Commit changes). GitHub Pages redeploys within a few minutes.

