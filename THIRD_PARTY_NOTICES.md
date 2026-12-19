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
