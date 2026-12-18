# PDF Occlusion Lab

**Which black box still hides searchable text?** Ask a Knolo agent to retrieve `visual twins`. Then check the answer with three synthetic PDFs. The middle and right pages rendered identically. PDF.js recovered the target from the middle page and found no match on the right.

![The source shows MATCH-8042 and SAFE-117. The other two pages show an opaque rectangle and SAFE-117.](samples/strip.png)

| Saved page, left to right | MATCH-8042 hits | SAFE-117 hits | Opaque black pixels in mask |
| --- | ---: | ---: | ---: |
| [Source](samples/source.pdf) | 1 | 1 | 0 |
| [Painted over](samples/overlay.pdf) | 1 | 1 | 27,200 |
| [Text operation omitted](samples/removed.pdf) | 0 | 1 | 27,200 |

**Two checks answer different questions.** The [receipt](evidence/receipt.json) records retrieval of a passage from a pinned image. The [readback](evidence/readback.json) measures the files independently at 864 × 576 pixels, including every RGBA channel. Zero unequal pixels between the covered pages says nothing about their underlying text. These results apply to the generated fixtures and this reader. This lab cannot certify other PDFs for release.

## Run the experiment

Use Node.js 22.13+ (tested on 24.14.0) and npm. Keep optional dependencies enabled for the PDF.js canvas backend. Installation may need registry access. After installation the smoke test runs offline, without an account, model or database.

```sh
npm ci --include=optional --ignore-scripts
npm test
```

The test stages just four named Markdown files in a fresh home, builds and exports with `@knolo/box@0.1.2`, and compares the resulting bytes with the shipped image. It queries both mounts over real `@knolo/mcp@0.2.4` stdio, checks repeated hits and misses, then exports, verifies and cites a fresh query using `@knolo/cli@6.2.11`. It also replays the saved bundle and checks regenerated PDF bytes and counts. A flipped image byte, a changed receipt query and a substituted lookalike PDF must each fail the appropriate check.

## Check just the saved evidence

```sh
node node_modules/@knolo/cli/bin/knolo.mjs receipt verify evidence/receipt.json --pack pack/skills.v5
node node_modules/@knolo/cli/bin/knolo.mjs receipt cite evidence/receipt.json --pack pack/skills.v5
node lab/verify.mjs samples
```

See the captured [verify output](evidence/verify.json) and [cite output](evidence/cite.json). The citation binds the bundle file hash to this [image pin](pack/pin.json). The receipt's `returned` entry identifies the retrieved object. Neither establishes the truth of a sentence.

```text
sha256     165f667e620640152e6511033947beed0d140bf498f00fd68b658b22db704032
stateRoot  sha256-21fb1f35db165a35439469da569fccbd7da7b5fa0d95a5b8b8f7e9101b78b267
```

## Mount the pack in a local agent

Run the first line once from the repository root. Use the second as your host's stdio command in the same directory. The generated config contains local paths and its audit directory records queries. Keep both private.

```sh
node mount.mjs .local-reader
node node_modules/@knolo/mcp/bin/knolo-mcp.mjs --config .local-reader/knolo-mcp.json
```

Call `knolo_search` with `{"imageIds":["skills"],"query":"visual twins","limit":1}`. Other queries are [extraction control](guides/control.md), [raster coordinates](guides/raster.md) and [receipt boundaries](guides/limits.md). Each `skills/<name>/SKILL.md` corresponds to `guides/<name>.md`. The first query returns [twins](guides/twins.md).

`npm run rebuild` replaces the distributed capture. With unchanged sources, the image pin stays fixed while receipt IDs, times and bundle hashes change. See Knolo's [mount guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/pack-share-mount.md), [receipt guide](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/receipt-bundle.md) and [citation semantics](https://github.com/HiveForensics-AI/knolo-core/blob/main/docs/guides/verified-answer.md).

## License

[Apache-2.0](LICENSE) covers the original guides, V5 image, code, synthetic fixtures and captured examples. Created with AI assistance. Dependencies retain their respective licenses.
