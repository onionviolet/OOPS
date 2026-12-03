# Combined world checks

Candidate `88289c86a` contains the committed playable bundle `d3ac488e32314605ebd35b1705699cdb0270b52c1e1e5f285c1fd1fc8c7b61cf`. Each replay below served that bundle from a detached checkout with the local pack inputs available.

- Subaru’s side-street save imported on a fresh origin. He returned to the fruit stall with the date he had learned, while the seller treated him as a new customer. The settled file transferred back. [Capital replay](capital-return.json)
- Erin’s door ran dry, leaving the sample with her in Celum. Cancelling the recharge kept the mage’s contribution available. Finishing it let her return and deliver the sample once. Both pending and completed files transferred. [Inn replay](inn-door.json)
- All four historical save fixtures passed load, idle advance, save, reload and file import in the rebuilt game. The existing Ryan continuation remained selectable. [Save gate](legacy-saves.json)

A full suite against an earlier core candidate ran 8,909 tests. Its 50 failures included repeated Village table-reader failures which prevented multiple suites from reaching their assertions. Fixes on the integration branch cover those missing patrol constants, Atlas citations, route registration expectations, party victory credit, and native fixture-worker cancellation. The 79-case focused rerun spanning the Village families and four Atlas suites passed. A later 10-case Atlas card rerun also passed. The release gate still needs a passing full suite on the final candidate.

On rebuilt commit `fdd0f0b89`, the Canal station played both dry deliveries and the witnessed breach. Four literal export/import transfers preserved the copied power, pledge and one-time settlement. [Combined canal replay](canal-continuity.json).

The same bundle also restored Seo’s forest checkpoint with his teacher and lesson remembered, leaving his old reserve behind. Three exports captured the end of his earlier life, his new practice and the recovered form. Erin kept the same Skill while her plate accumulated no exposure on the inn shelf and three minutes of exposure outdoors. Both of Erin’s files transferred. [Forest return](forest-return.json) · [Inn preservation](inn-preservation.json).

Candidate `089f15c65` passed the save gate, architecture, rules, docs, bundle comparison, 14-route layout walk and crowded idle limit. Its full suite reported 8,919 passes, one failure and 14 skips across 8,934 tests. The failing Cyoria check included ten later practice commands in its historical digest. Commit `6207de0a6` verifies the additions separately and retains the original digest. The registry suite passed all five cases after that fix.

The full release gate exited 0 on `3c671239c`. It ran 8,947 tests: 8,933 passed, 14 skipped, zero failed or cancelled. Four save fixtures, the rebuilt bundle check and 14 layout routes passed. Crowded idle task time was 52.5% against the 78% limit on this 64 GiB Mac. [Gate results and timings](release-gate-3c671239.json).
