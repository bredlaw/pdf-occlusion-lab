# PDF Occlusion Lab

**Five PDFs render to the same 497,664 pixels. Which one still gives up the ID?** A reviewer can see a black rectangle. A local agent can retrieve a pinned rule, reopen each file, locate a surviving identifier and show where a second parser disagrees.

![Original and two covered controls](samples/strip.png)

| Switch in the offline desk | What changes under the same picture | Result |
|---|---|---|
| Overlay | The original text remains underneath the paint | FOUND · page 1 |
| Removed | The writer omits the text operation | NOT_FOUND_IN_SCOPE |
| Title | Only the document title retains the ID | FOUND · document info |
| Split ID | Two nearby text runs carry the ID across lines | REVIEW · readers disagree |
| Repeat | A second control label sits behind the mask | INCONCLUSIVE · control count 2 |

The test renders all five independently with PDF.js 6.5.438 at 2× and compares SHA-256 digests of every RGBA byte. The original three-control check also counts the exact differing pixels, checks all 27,200 mask pixels and protects the content outside the mask. See [measurements](evidence/readback.json), [independent results](evidence/cases.json) and [the five-way test](lab/raster.test.mjs).

## Try it

Node 22.13+ with npm. Keep the optional canvas dependency. Installation may require the registry. The checks run locally after installation.

```sh
npm ci --include=optional --ignore-scripts --no-fund --no-audit
npm test
npm run desk
```

Open the generated **desk.html** directly in a modern browser. Switch among five synthetic files, expand the selected knowledge card, then inspect a local PDF. PDF.js runs in the page. The desk shows the recorded pypdf observations for built-in files only. No upload, server, model, login or saved file history. The reader and generated desk use PDF.js under Apache-2.0. Build the desk from the locked modules rather than trusting a downloaded page.

For an independent parser, install [pypdf](requirements.txt) into a virtual environment and set PYTHON to its Python executable. Run the live verification and enter two identifiers interactively for a local document.

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
export PYTHON="$PWD/.venv/bin/python"
npm run verify
npm run demo
npm run dispatch
node inspect.mjs samples/overlay.pdf
```

For the sample enter `MATCH-8042`, then `SAFE-117`. On Windows use the Python executable under .venv/Scripts. For automation, pipe a JSON object with a target string and an optional control string to stdin. Exit codes are 0 for no hit in scope, 1 for a failed invocation, 2 for a literal hit, 3 for review and 4 for an inconclusive read. Code 0 gives no release authorization. Do not paste private values into command history. The CLI emits locations, a file digest and proof references. Treat those as private too.

## A supplier copy printed from Chrome

The dispatch team needs to keep order `Q-7315` visible while withholding job reference `JOB-4092`. Three synthetic dispatch notes were made with Chrome's actual print engine and pypdf. Each has identical rendered pixels at 864 × 648. The underlying evidence calls for three different guides.

| File | What the agent can report | Verified guide |
|---|---|---|
| [Painted after printing](workflow/painted.pdf) | Both readers found the job reference under the rectangle on page 1. | visual twins |
| [Reprinted with stale title](workflow/stale-title.pdf) | Page text no longer contains it. Both readers found it in the title. | catalog traces |
| [Reissued from source](workflow/reissued.pdf) | The public order occurs once. No matching private ID in scope. | receipt boundaries |

![Fictional supplier copy printed by Chrome](workflow/preview.png)

Use `npm run dispatch` for the three live observations and a deliberate attempt to cite the wrong guide. It checks all 20,672 mask pixels, compares the full raster digests, reopens all three files with both readers, verifies the citations and checks the [archived readings](evidence/dispatch.json). This real printing workflow uses fictional orders. No customer records, deployment data or human accuracy estimates are involved.

Regeneration is optional. The [print script](workflow/print.mjs) used Chrome 159.0.8154.110, Playwright 1.62.1, ReportLab 4.4.9 for the bundled [Vera font](workflow/bitstream-vera-license.txt) and pypdf 6.21.4. Install those optional packages separately and run `node workflow/print.mjs` followed by `node workflow/replay.mjs --capture` in a disposable copy. Browser and font versions can change the file bytes. The ordinary verification command checks the archived prints without launching Chrome.

## Why both readers matter

In two cases, PDF.js returns separate text runs while pypdf returns a contiguous match. Both observations stay visible and the decision is REVIEW. In the control failure case a confirmed literal hit still takes priority. A broken PDF or unavailable second reader cannot earn a clean negative in the CLI. The corpus contains 43 document/query pairs across 42 byte-distinct inputs, including a deliberately invalid file and two different searches of the same Chinese title. This is a regression set. It does not estimate accuracy on unseen PDFs.

For a second **writer**, install `reportlab==4.4.9` in the same environment and run `npm run independent`. This optional suite creates 14 compressed PDFs with different page geometry and fresh identifiers. Each one passes through the CLI as an actual file. It checks exit codes, both readers, proof selection and accidental disclosure of the test filename and identifiers. Cases include a Chinese document title, invisible text, a text annotation, spatially separate columns and a hit on page two.

The second reader independently extracts page text, six Info fields and annotation contents. PDF.js also examines available XMP strings and selected form values. Both inputs stay local. The browser does not launch Python or verify receipts. The CLI verifies the selected rule before displaying its result.

## Will a plain-language question find the right guide?

Run `npm run search` to replay [the question set](evidence/queries.json) over a fresh stdio MCP mount. Each entry has one intended topic. The script checks the ranked results against the [recorded response summary](evidence/retrieval.json) for the pinned image. It retains no private queries. Titles and exact search tags remain useful for deterministic routing.

The five development examples guided the rewrite. They all rank first. The separate holdout was supplied by independent AI review after the new image was frozen. It contains two questions per intent and three unrelated prompts. It uses no human query logs. The expected guide ranks first for 10 of 12 and within the first three for 11 of 12. A question about how far to generalize one check ranked the limits guide third. A capitalization question missed the fragments guide.

Two unrelated questions returned nothing. A bicycle question returned partial matches. That is a retrieval error. A raw search hit cannot authorize a document decision. The host selects the necessary rule from the measured channel and verifies the exact saved receipt. This small set is a regression fixture after disclosure.

## Replay the Knolo evidence

```text
sha256     cc0961918fa379daf70c28927035296a5aa811e9a8b07f885314de769d6f20be
stateRoot  sha256-e75f9ee3fe6b21123707786de5bb5867b5893a594dfaf528e0bdf2b06dab5be6
```

[Six exported receipts and CLI outputs](evidence/cards.json) · [verify](evidence/verify.json) · [cite](evidence/cite.json) · [image](pack/skills.v5)

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/cards/catalog.json --pack pack/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/cards/catalog.json --pack pack/skills.v5
node mount.mjs .local-reader
node node_modules/@knolo/mcp/bin/knolo-mcp.mjs --config .local-reader/knolo-mcp.json
```

Call knolo_search with `{"imageIds":["skills"],"query":"catalog traces","limit":1}`. Pass imageId, objectId and stateRoot from the hit to knolo_get. Other queries are `visual twins`, `fragment review`, `extraction control`, `raster coordinates` and `receipt boundaries`. Only synthetic queries are exported. A redacted receipt still contains its query. Keep local mounts and logs private.

The image contains only the six [original guides](guides). A receipt proves retrieval integrity. Only an independent read of the actual bytes can support an observation. The host remeasures the document, checks every returned field and verifies the required rule. An ephemeral, keyed request tag binds the PDF digest, target and control in one local process. The tag stays in memory. It is separate from the shareable retrieval proof. Try the title case with the valid overlay receipt. Both receipts verify individually, but the host refuses the wrong one. It assumes a trusted local checkout and an operator-chosen query.

- **npm test** remeasures PDF.js observations against a frozen independent record, checks the five-way rendering, performs a clean build, opens two actual MCP mounts, searches and reads the cards and replays the fresh and archived receipts. It also exercises image, receipt and PDF substitutions.
- **npm run demo** performs five live claim checks and refuses three misleading proposals. One reuses a valid receipt for a different rule. The other two change the target while preserving every measured field, once for a negative result and once for two real hits on the same page.
- **npm run verify** regenerates independent readings in memory, checks them against the archived data and exercises the live host decisions before rerunning the Knolo proof.
- **npm run rebuild** intentionally replaces synthetic evidence and image artifacts. Receipt IDs and timestamps change. A normal test leaves the distributed artifacts untouched.

## Limits

Read-only preflight for one specified identifier. At most 12 MiB and 60 pages. Reviews up to four neighboring runs in horizontal text. An identifier touching a Han character can warrant review even when no space separates the runs. A longer Latin or numeric identifier remains distinct. Eleven UTF-16 title cases separately exercise Han adjacency, full-width text, invisible separators, spaces and longer IDs. The optional control must appear exactly once in page text. Empty pages, unsupported input and parser disagreement limit negative conclusions. No OCR, no redaction, no certification. Outlined glyphs, nonstandard encodings, vertical layouts, embedded files, prior revisions, form appearances and some metadata can conceal text beyond this check. Do not use this example as a sandbox for hostile PDFs.

Apache-2.0. AI assistance was used for the code, synthetic fixtures, guides, tests and documentation. All distributed sample identifiers are fictional.
