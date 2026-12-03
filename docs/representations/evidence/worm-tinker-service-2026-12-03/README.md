# Worm · Harbor linen press

From **Village → Beginning → Worm · Harbor linen press**, help Inez run an original civilian depot shift. Reserve a housing for Inez to commission the depot’s press, then send Ada a trial carrier. Inez needs one service pack and her own case to clear the same press for the dispatch load. Leaving the case at the Harbor depot keeps the dispatch available.

If you send Inez’s case with Noor to the North depot, the temporary clearance lasts three minutes and the dispatch job takes five. Starting the dispatch then settles as a failed job. The linen returns unpacked, Ada keeps the finished trial carrier, and the original press stays at the bench. Noor can return the exact case. Inez uses the second service pack and clears the same press. The next attempt sends Ada the second carrier.

## Source and adaptation

- *Worm*, W229, Interlude 21, paragraphs 388–394. Around p392 Lily says that her equipment will stop working without Tinker maintenance. The scene states the dependency through Lily. It gives neither a service interval nor a test of which Tinker could maintain it. Held chapter SHA-256 `a22b83b56d21819d0894e253f9f656dac41a67e3186f233ae841ba025f4e4fa8`.
- W190, Migration 17.8, paragraphs 43–51. Accord describes accumulated specialized tooling improving later work and says that losing Blasto’s accumulated tools would set him back. This is Accord’s assessment of a particular case. Held chapter SHA-256 `7b831184722595b58b047a6bf87c1d1e4b4f080dbba6e7814eb3ce79938345db`.
- The press, depot, staff, supply counts, clearance window and recovery costs are authored. This scenario uses the two dependencies in a civilian linen service. The existing typed beginning, timed jobs, completion gates and item custody carry the press and its work. [Native pack](../../../../src/world_packs/book_worm_tinker_service.js)

## Verified play

The replay first cancelled a funded commission and recovered the single housing, then completed the commission and trial. The comparison branches began at the same saved state after the first service. Keeping the case completed the dispatch with one service pack still in stock. Lending the case produced a pending dispatch that lost clearance before completion. It returned the reserved linen and left Ada with the first carrier. The recovery branch brought the same case back without restoring service, then spent the remaining pack before packing the second carrier. Each branch ended with two packed carriers at Ada’s desk and one unpacked bundle held.

On the final build, Save, reload, Export and literal Import into fresh browser contexts on alternating origins preserved the in-progress outage and the recovered dispatch. The replay checked 1920×1080 at 14px and 1536×864 at 14 and 21px. Installed-app adoption is open. [Proof](proof.json) · [Laptop choices](ready-1536-21.jpg) · [Interruption](interrupted-1920.jpg) · [Recovery](recovered-1920.jpg) · [Replay script](../../../../tests/worm_tinker_service_browser.mjs)
