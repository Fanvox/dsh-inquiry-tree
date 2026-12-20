# Third-party notices

Inquiry Tree's own source and documentation are released under the MIT License
in [LICENSE](LICENSE).

## KaTeX

- **Version:** 0.19.1
- **Project:** <https://katex.org/>
- **Source:** the npm package archive `katex-0.19.1.tgz` from the npm registry
- **License:** MIT — © 2013–2020 Khan Academy and other contributors

KaTeX is bundled locally under [`vendor/katex/`](vendor/katex/) so formulas render
without a CDN. The upstream license is kept verbatim at
[`vendor/katex/LICENSE`](vendor/katex/LICENSE). The files included and their
source are recorded in [`vendor/katex/VERSION.json`](vendor/katex/VERSION.json).

The bundled set contains the KaTeX stylesheet, the browser script, the ESM build
used by the tests, and the twenty WOFF2 fonts referenced by the stylesheet.

## highlight.js

- **Version:** 11.13.0
- **Project:** <https://highlightjs.org/>
- **Source:** the npm package archive `@highlightjs/cdn-assets-11.13.0.tgz`
- **License:** BSD-3-Clause — © 2006–2026 Josh Goebel and other contributors

The common browser build is bundled as `vendor/highlight/highlight.min.js`; its
original license is kept at [`vendor/highlight/LICENSE`](vendor/highlight/LICENSE).
The version and source are recorded in
[`vendor/highlight/VERSION.json`](vendor/highlight/VERSION.json).
