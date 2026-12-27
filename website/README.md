# IngUn Text Editor website

Static site, no build step. Vercel serves this folder.

- `release.js`: version, download URLs and sizes. While `published` is `false`, the site lists the files without links. A platform with `soon: true` is listed without links. When a release has its files, set `published` to `true`, remove `soon`, and update `version`, the feature table and the `f3` text.
- `index.html`: Thai text. English text is in `EN` in `app.js`, matched by `data-i`.
- `manual.html`, `manual.css`, `manual.js`: the user guide at `/manual`, which the app opens. Its words are in `manual-text.js`; describe only what `docs/FEATURES.md` lists.
- `img/app/`: the app screenshots from `docs/screenshots`. The laptop frame is adapted from modern-devices.css (`licenses/modern-devices.txt`).
- `style.css`: layout follows the IngUn Explorer site; colours come from this app's logo.
- `img/logo.png`, `img/logo-large.webp`, the favicons and `img/og.jpg` come from the logo PlayCH supplied.
- `og:image` and `og:url` are absolute; change them if the domain changes.

Font: Anuphan, SIL Open Font License (`fonts/OFL.txt`).
