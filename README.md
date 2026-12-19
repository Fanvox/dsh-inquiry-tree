# dsh-inquiry-tree · 追问树

**English** · [简体中文](README.zh-CN.md)

Inquiry Tree is a local, open-source plugin for DeepSeek Harness (DSH). It turns the key terms in an AI answer into clickable entry points, lets you choose or write follow-up questions, and saves every answer as a branch in a tree you can revisit.

The GitHub repository and package name are `dsh-inquiry-tree`; inside DSH, the plugin is still displayed as **Inquiry tree / 追问树**.

Prototype `v0.1.0`, tested with DeepSeek Harness `0.3.0-rc.4`.

![Inquiry Tree open in DSH's right sidebar](docs/screenshots/tree-wide.webp)

## The problem we are solving

A normal AI conversation is linear: question, answer, question, answer. Learning is not linear.

- **Terms get lost in long answers.** You notice a word you want to understand, but by the next reply it has scrolled away.
- **Context gets lost between chats.** Starting a fresh conversation means explaining the background again, often from the beginning.
- **The path gets lost in history.** A chat log records what was said, not which term led to which question, or which answers belong to the same line of thought.
- **Exploring several directions is awkward.** If you want to compare two ideas or pull on two terms, you end up sending long messages or opening disconnected chats.

Inquiry Tree keeps that exploration structure next to the conversation:

| A linear chat | Inquiry Tree |
| --- | --- |
| The useful term scrolls away in a long answer. | Key terms stay visible as buttons in the answer. |
| A follow-up is another reply in the same flat log. | Each follow-up becomes a child node under its term and question. |
| Finding an earlier question means scrolling back. | The root question, exploration map, and breadcrumbs stay available. |
| Comparing directions means asking separately. | Select several suggestions or add up to four custom questions in one follow-up. |

It is a personal learning aid, not a course knowledge graph. It does not modify the model, the agent's prompts, or the normal answer strategy of your conversation; it makes separate, auxiliary one-shot calls through your current default DSH model.

## Screenshots

These are real DSH sessions with the panel cropped out of the rest of the window. The demo content is a Chinese black-hole learning tree and temporary formula/language test trees.

### Main view: an answer, its terms, and the path back

![Exploration map and answer in the right sidebar](docs/screenshots/tree-wide.webp)

The left-hand **Exploration map** shows where the current answer came from. Click any node to reopen its answer. Breadcrumbs at the top show the root → term → follow-up path. The original question stays at the top of the tree.

### Follow-up suggestions, multiple answers, and your own questions

![Selecting suggested follow-ups or writing custom questions](docs/screenshots/custom-follow-ups.webp)

Opening a term produces three different follow-up suggestions. Tick as many as you like, choose **Something else** to write your own question, or use **Add another question** to add another row. Ticked and handwritten questions merge into one follow-up, up to six unique questions in total.

### Math with LaTeX and KaTeX

![Inline and display formulas rendered with KaTeX](docs/screenshots/math.webp)

Answers support inline and display LaTeX. KaTeX 0.19.1 is bundled locally with its CSS and fonts, so formulas render offline and match the surrounding theme.

### A complete English interface

![English root answer and clickable English terms](docs/screenshots/english-root.webp)

UI text follows DSH's language setting; answer language follows the question. An English question gets an answer, term buttons, and follow-up suggestions in English. [See the English follow-up suggestions](docs/screenshots/english-options.webp).

### Seven color themes

![Color-theme picker with seven two-tone swatches](docs/screenshots/theme-picker.webp)

![Inquiry Tree with the Ocean color theme applied](docs/screenshots/theme-ocean.webp)

The palette button at the right of the header offers Classic, Ocean, Teal, Forest, Amber, Rose, and Violet. The choice is saved in the browser and is separate from DSH's global theme.

### Narrow sidebars

![Inquiry Tree in a narrow sidebar](docs/screenshots/tree-narrow.webp)

At 720 px of panel width or less, the exploration map and answer stack into one column instead of being squeezed side by side.

## Install and first run

Inquiry Tree is a DSH plugin, not a standalone web app. It runs inside DeepSeek Harness Desktop and uses DSH's right sidebar, default model, authentication, and local data directory. It was tested with **DeepSeek Harness 0.3.0-rc.4**.

### Before you start

- Install DeepSeek Harness Desktop, open it, and confirm that you can send a normal message.
- Make sure a **default model** is selected and working. Inquiry Tree uses the current default DSH model and does not ask for another API key.
- Download the release zip and extract it. You need the **`dsh-inquiry-tree` folder** that directly contains `package.json` (alongside `index.js`, `client.js`, and the other files). Select that folder — not the zip file and not its parent folder.

### Install the plugin

1. Open DSH's **Plugins** page from the left sidebar.
2. Choose **Add plugin** and select the extracted `dsh-inquiry-tree` folder.
3. When DSH finishes, confirm that the plugin entry **追问树 / Inquiry tree** is listed and enabled. If it is listed but turned off, switch it on.
4. There is no `npm install` or build step. The test commands below are optional checks for the package, not part of installing it.

### First run: from a question to a branch

1. Open any conversation. Below the message composer, find **追问树 / Inquiry tree** and click it. DSH opens the Inquiry tree page as a tab in its built-in right sidebar. The right sidebar's Start guide page has the same entry.
2. Type your original question into the large field, for example *“I'm new to black holes — what is a black hole?”* Press **开始追问 / Start exploring**. A progress note appears while the answer is being written; press Escape or Cancel to stop.
3. When the answer arrives, key terms appear as highlighted buttons in the text. Click one. After a moment, three suggested follow-up questions appear under **Follow this term**.
4. Tick one or more suggestions, or click **其他 / Something else** and type a question of your own. Use **增加其他提问 / Add another question** for another custom row (up to four rows; each can be removed). Press **追问所选 / Ask follow-up**.
5. The answer becomes a new branch. The left-hand **探索轨迹 / Exploration map** now shows root → term → child; click any node to reopen its answer. The breadcrumbs at the top do the same.
6. Continue from a new highlighted term, or click **新建追问树 / New tree** to start again with a new root. Older trees stay in the selector. You can stop at any node; no branch has to be finished.

### Everyday controls

- **Go back:** click a node in the Exploration map or a breadcrumb at the top. The highlighted node is the answer currently shown.
- **Start another tree:** use **新建追问树 / New tree**; choose a saved tree later from the dropdown at the top right (title and node count are shown).
- **Change colors:** click the palette button at the right end of the Inquiry Tree header and pick one of the seven swatches. The choice is saved in this browser.
- **Change the language:** use DSH's **Settings → General → Language**. The page copy follows DSH; the answer follows the language of your question. You can write an English question in a Chinese UI, or the reverse.
- **Change the model:** switch DSH's current default model. Inquiry Tree uses that model on the next request.
- **Stop or retry:** press Escape, click **取消 / Cancel**, or close the tab to abort a generation. If a step fails, the page shows the reason and a retry action.

### Update, disable, or remove

- To disable or remove the plugin, use its entry in DSH's **Plugins** page. Saved trees remain on disk when the plugin is disabled or uninstalled.
- To update from a new release, stop the plugin, replace the plugin folder at its current path with the new release (or install the new folder through **Plugins → Add plugin** if you keep versions in separate places), and enable it again. Restart DSH if the new client code is not picked up. Back up your saved trees first.
- Saved trees live in `$DSH_HOME/inquiry-tree/store.json` — usually `%USERPROFILE%\.dsh\inquiry-tree\store.json` on Windows or `~/.dsh/inquiry-tree/store.json` on macOS/Linux. To start completely fresh, disable the plugin, back up that file, then remove it.

### If something does not appear

- **No Inquiry tree on the Plugins page:** make sure you selected the folder that contains `package.json`, not the zip or its parent folder. Check that the entry is enabled, then open a new conversation or reload DSH.
- **Plugin is enabled, but there is no launcher:** open a regular conversation and look below the message composer. The right sidebar's Start guide page also has a link. Reload DSH or re-enable the plugin if necessary.
- **The panel opens, but generation fails:** check that normal chat works with the current default model in DSH. Look at DSH's account/model settings, then try again. Error messages from the plugin stay inside the tree panel.
- **A LaTeX formula is plain text:** old saved answers without LaTeX delimiters are kept as they were; ask a new question or continue a branch to see the new rendering.

When reporting a problem, please include your DSH version, operating system, the steps you took, and the exact error text. That is enough to reproduce most issues quickly.

## Design details

- **Terms are buttons, not decoration.** The prompt asks for 3–5 important terms on a root answer and 2–4 new ones on a follow-up. Markers are removed from the model's reading context and from the plain text shown to you. A tolerant normaliser handles harmless slips such as `<term>`, `【【term】】`, backticks, bold markers, or stray quotes.
- **Three suggestions with different angles.** They ask what the term is or is made of, why or how it happens, and how it differs from neighbouring concepts or why it matters. If the model returns a fenced JSON array, a wrapped object, or a numbered list, the parser still tries to turn it into usable options.
- **Free-form is a first-class option.** Up to four custom questions can be added after clicking a term; each row can be removed. Blank rows are ignored. Suggestions and custom questions are merged in order and de-duplicated, with six unique questions as the limit.
- **A real tree.** A node stores its parent, the term, the question list, the answer, and cached suggestions. Asking the exact same set of questions under the same term from the same node reuses the existing branch instead of making another model call.
- **Keeps the useful context, not the whole archive.** For a follow-up, the model receives the root question and the most recent path to the current node, with answer excerpts (about 1,500 characters; about 1,600 for suggestions). Old branches do not bury the current one.
- **Native sidebar, not an overlay.** The plugin uses DSH's composer launcher, `sidebarRightTabs.register`, and `sidebar.right.pane.tab`. DSH handles resizing, collapsing, fullscreen, and remembering the layout. A container query switches the page to one column at 720 px or below.
- **Offline math.** Prompts ask for LaTeX (`$...$` / `\(...\)` inline and `$$...$$` / `\[...\]` display). Parsing runs after term parsing so markdown and markers do not collide with formulas. The local KaTeX bundle includes its script, CSS, and twenty woff2 fonts. Display equations scroll horizontally; if KaTeX fails to load, the original TeX remains readable. Existing answers are not rewritten.
- **Two languages, separately chosen.** Interface strings have complete Chinese and English dictionaries and follow DSH's locale. Answers follow the language of the question. English guidance uses about twelve words for a suggestion, accepts up to 160 characters, handles singular/plural node counts, and maps backend error codes to local messages. Other UI languages currently fall back to English.
- **Color themes built on host tokens.** Seven palettes are derived with `color-mix` from the host's base tokens, so surfaces follow light or dark mode. The choice is stored in `localStorage` under `inquiry-tree.color-theme` and applies to the sidebar page and the composer launcher only.
- **Calls can be cancelled.** Cancel, Escape, or closing the tab aborts the browser request, HTTP handler, service, and the DSH model stream through an `AbortController` chain. A partial branch is never saved and the busy lock is released.
- **Validation at the boundary.** The service prevents concurrent generations; checks that a term still exists in the node and that selected options are still cached; trims and validates input; enforces question and custom-question limits. Model responses get two attempts when terms or options are unusable; each model call has a 90-second timeout and uses the lightest advertised reasoning level for these auxiliary calls.
- **Local data and small surfaces.** Trees live in `$DSH_HOME/inquiry-tree/store.json`; there is no telemetry or upload. Saves write a temporary file then rename. An unreadable store is kept as `store.json.corrupt-<timestamp>`. JSON and asset routes require DSH authentication and an owner principal; request bodies are capped at 256 KB; the asset handler rejects path traversal. Closing or uninstalling the plugin leaves saved trees on disk.
- **Accessible controls.** Terms are buttons with labels, suggestions are checkboxes, the palette is a radio group with a close button, focus outlines are visible, Escape closes the palette before the composer, and reduced-motion preferences are respected.
- **No build step.** The client is a single readable `client.js`; the host is plain ESM. There is no bundler, framework dependency, or package install needed.

## What has been tested

The complete loop works in the real DSH desktop UI: root answer → clickable terms → three candidates → multi-select → multiple custom questions → child and grandchild answers → a sibling branch from the root → breadcrumbs and the exploration map → reload and disable/enable the plugin → the tree is restored from disk.

Focused checks:

- **Formulas:** a temporary Newton's-laws question returned inline and display LaTeX; KaTeX rendered vectors, subscripts, superscripts, and fractions with the bundled fonts. The temporary tree was removed afterwards.
- **English:** with DSH set to English, a question about the Schwarzschild radius returned natural English, rendered LaTeX, clickable English terms, and English follow-up suggestions. The UI was restored to Chinese and the temporary tree removed.
- **Themes:** all seven swatches appeared; Ocean was applied to the whole panel and survived a client reload. Only dark mode was checked visually; light mode is derived from host tokens and has not had a separate screenshot walkthrough.

The suite has **19 tests** in four files. No install is required; from the package root run:

```sh
node test/core.test.mjs
node test/static.test.mjs
node test/abort.test.mjs
node test/math.test.mjs
```

They cover validation and normalisation, option parsing, merging multiple custom questions, caching and branch reuse, the store, cancellation propagation, manifest/theme-token checks, and offline KaTeX rendering with every referenced font present.

## Project layout

| Path | Contents |
| --- | --- |
| `index.js` | Host entry: service, authenticated API and asset routes, `inquiry_tree` agent tool. |
| `lib/core.js` | Pure helpers: validation, term markers, option parsing, merging follow-ups, ancestry. No DSH or disk dependency. |
| `lib/engine.js` | The three prompts and auxiliary one-shot model calls. |
| `lib/service.js` | Operations shared by UI and agent tool: create, options, expand, caching, de-duplication. |
| `lib/store.js` | Local JSON store, temporary-file save, corrupt-file backup. |
| `lib/http.js`, `lib/assets.js` | Authenticated JSON bridge and static asset handler. |
| `client.js` | Single-file React client: launcher, sidebar page, KaTeX rendering, color themes, zh/en dictionaries. |
| `vendor/katex/` | KaTeX 0.19.1 with its MIT licence and fonts. |
| `locale/` | Plugin title and description for DSH's plugin list. |
| `test/` | The 19 checks above. |
| `docs/screenshots/` | Sidebar-only documentation images. |

## Limits

- Each root question is a separate tree; this is not a curriculum knowledge graph and does not connect to ZHIXU's course graph.
- Answers appear as a completed block, not streamed. A model call times out after 90 seconds and the UI offers a retry.
- Existing saved answers are not translated or rewritten, and plain-text formulas without LaTeX delimiters are not converted retroactively.
- Data is local and single-owner; there is no multi-user sharing, export, or dedicated mobile layout.
- Complete UI dictionaries exist for Chinese and English; other DSH UI locales fall back to English. DSH records a tab title when the tab is opened, so after a live interface-language switch the tab label may refresh only when reopened.
- The seven palettes are color themes, not background-image themes or a fully custom color picker. They are scoped to Inquiry Tree and do not change DSH's global appearance.
- Development and testing targeted DSH desktop 0.3.0-rc.4; future DSH API changes may require an update.

## License and credits

The plugin's own code and documentation are released under the **MIT License** — see [LICENSE](LICENSE). KaTeX is also MIT-licensed; its original license is kept at [vendor/katex/LICENSE](vendor/katex/LICENSE), with version and file list in [vendor/katex/VERSION.json](vendor/katex/VERSION.json). A short summary is in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Thanks to the KaTeX authors for local mathematical typesetting, and to the DSH extension points that let this plugin live inside a real conversation without rebuilding the rest of the room.
