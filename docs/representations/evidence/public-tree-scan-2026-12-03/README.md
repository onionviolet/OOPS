# M4 public-tree source-text scan, December 3, 2026

I scanned Git tree `9318e108715f458fe895797a66d7619b3ccfa3b1` at candidate `59adf03a99ff4ccab8ca8287fb5fe9f9ed95fe77` against 1,597 distinct readable EPUB files on the Mac. The scan found 56 distinct exact normalized spans of 20 or more consecutive tokens across 12 tracked paths. Every matched blob was already present byte for byte on fetched `origin/master` at `b348e14963b6df8c201fcc57f8df72a57795f96c`. None of the 181 paths in the candidate's tree diff against that remote ref matched. This comparison establishes branch-tree exposure at those refs. It does not inspect earlier commits that a push may publish.

| Requested scope | Result |
| --- | --- |
| Whole pinned tracked tree | 12 paths with exact overlaps. The longest is 90 numeric tokens. |
| Runtime source and tracked web bundle | Zero at the cutoff in 2,131 normalized `src/` units and 10 `dist/` units. |
| Atlas and other textual representation evidence | Zero at the cutoff in 699 normalized units under `docs/representations/`. |
| Save gate fixtures | Zero at the cutoff in the 5 normalized units, including `klein-ch129.save.txt`. |

## Findings

All 12 matched paths also have identical blobs at `a05865e31d0643801d03094055722d496fa4dac8`, the November 26 [OQ3 decision record](../../../OPEN_QUESTIONS.md). That record reports 1,295 EPUBs and zero matches at 20 words. The older scanner and its exact input manifest were unavailable here. The current run uses a wider known corpus and normalizes numbers as tokens, so the results are not directly comparable.

| Longest | Tracked location | Local review |
| ---: | --- | --- |
| 90 | `docs/research/your-chronicle/COVERAGE.json` | Numeric arrays overlap numeric navigation runs. |
| 49 | `docs/research/SOURCE_LIBRARY_CATALOGUE.md` | Bibliographic table rows overlap ebook front matter and title or credit lists. |
| 47 | `docs/research/tale-of-immortal/pass-2026-10-14/FINDINGS.json` | Numeric arrays overlap numeric navigation runs. |
| 32 | `docs/gm/dispatch/research-tech-2026-10-14/t9-build/sweep.json` | Numeric arrays overlap numeric navigation runs. |
| 28 | `docs/gm/dispatch/source-gap/NEW_SOURCE_INTAKE_2026_10_04.json` | Sequential entry labels overlap an EPUB table of contents. |
| 25 | `docs/research/power-systems/wiki-digests/DUMPS.json` | Wiki page titles overlap book section text. |
| 24 | `docs/coverage/eberron_labels.json` | An artifact name field overlaps an EPUB table or description. The field has prose-like text, so its label alone is inconclusive. |
| 24 | `docs/worlds/progression-gates-2026-10-23/STUBBORN_SKILL_GRINDER.md:187` | The supplemental corpus found a substantive sentence fragment in a research table cell that also appears inside an EPUB chapter. |
| 23 | `scripts/gu_move_slots.py:421` | A self-test string literal overlaps interior chapter text. Its embedding in a test does not alter the text match. |
| 21 | `docs/coverage/dnd5e_2014_rules.json` | The statement for `dnd5e_2014.rule.2076` overlaps book text. The record identifies the book as a commercial design reference. |
| 21 | `docs/coverage/wus_powers.jsonl` | The note on `wus.power.lifeweaving` overlaps internal chapter prose in multiple volumes. |
| 20 | `docs/coverage/toaru_powers.jsonl` | A power note overlaps an internal passage in a local novel edition. |

Of the 56 distinct normalized spans, 39 contain numeric tokens only. The remaining 17 include bibliographic and navigation text, names and titles, book prose in research notes, and a test literal. No match was cleared as public-domain material. Exact equality establishes textual overlap. For mixed or short matches, it does not establish the direction of copying, the origin of a phrase, or the status of any rights.

## Inputs and checks

- The candidate contains 29,810 tracked blob paths and 28,994 distinct blobs. The scan checked 26,937 direct text paths and 495 extracted text members from 32 archive paths. It excluded 2,841 image, media and font paths and one PNG inside an archive. It checked 97,853,626 normalized tokens in 29,909 tracked text units.
- The first pass enumerated 1,329 Mac paths across Calibre (192), the canonical Source Library (1,080), and Source Library staging (57). It read 1,229 distinct files after skipping 75 byte-identical paths. The 25 unreadable EPUB-named files were all in staging. The second pass enumerated 437 ignored project EPUBs under `docs/`. It read 368 additional distinct files after skipping 69 duplicates. All opened HTML members decoded. The two passes compared 158,318 ebook member streams with 390,415,579 tokens.
- The cutoff was **20 or more consecutive normalized Unicode alphanumeric tokens**, including numbers, using NFKC and case folding. The scanner read Git blob bytes, decoded UTF-8 or BOM-marked UTF-16, expanded gzip and tar.xz evidence, and checked visible HTML and supported escaped-text variants. It compared ebooks one rendered HTML/XHTML member at a time. A synthetic control exercised all 11 anchor alignments at 20 tokens and rejected a 19-token match. An independent verification step compared the original normalized tokens for all 1,783 hash candidates. It rejected zero and coalesced them into 525 maximal occurrences across both passes. Repeated copies across editions, files and scan variants account for multiple occurrences of one span.
- The scan does not cover image text, DRM, malformed EPUB archives, untranslated or paraphrased wording, other source formats such as PDF and web captures, Unicode segmentation for unspaced languages, spans crossing ebook member boundaries, untracked changes, or Git history outside the two sets of tree comparisons. Older corpus parity remains unverified. Local scan code and manifests are kept in `.local/public-tree-scan/`. The scan used no paid calls and published no excerpts.

## Local remediation

The follow-up replaced the prose overlaps in six locations identified above. The Stubborn Skill Grinder research table keeps its chapter locator. The Gu parser self-test uses a rewritten list with the same named slots and assertions for their parsed roles. The tabletop rule, trinket description, and two power notes have concise paraphrases. Their ledger IDs, locators, reader provenance, states and mechanics metadata remain intact.

Three deterministic generators now emit the revised public text when rerun on the original private reads. The isolated replays reproduced the corrected D&D rules file and Eberron labels byte for byte, and reproduced the exact affected Eberron artifact, Toaru and Wish Upon the Stars ledger rows. Existing proof receipts still identify their original inputs. The numeric matches, source catalogue rows, chapter headings and wiki titles in the baseline findings remain as evidence. This patch changes the candidate's current tree. The earlier remote tree and historical commits still contain the old blobs.

The Gu Python self-test and 31 focused Node tests passed. The repository-wide coverage check reports 324 failures. Its output was byte-identical when rerun with the three original ledger inputs, so the remediation introduced no coverage-check changes.

The follow-up matched the original readable corpus by SHA-256. It compared 14 normalized units from the ten edited research, ledger and tooling files against all 158,318 EPUB member streams. The rescan produced **zero exact matches at the 20-token cutoff**, with no omitted units in those ten files. That result covers the remediation files. The combined delivery candidate has its own incremental scan gate.
