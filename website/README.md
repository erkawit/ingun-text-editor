# IngUn Text Editor website

Static site, no build step. Vercel serves this folder.

- `release.js`: version, download URLs and sizes. While `published` is `false`, the site offers no download.
- `index.html`: Thai text. English text is in `EN` in `app.js`, matched by `data-i`.
- `style.css`: layout follows the IngUn Explorer site; colours come from this app's logo.
- `img/logo.png`, `img/logo-large.webp`, the favicons and `img/og.jpg` come from the logo PlayCH supplied.
- `og:image` and `og:url` are absolute; change them if the domain changes.

Font: Anuphan, SIL Open Font License (`fonts/OFL.txt`).
