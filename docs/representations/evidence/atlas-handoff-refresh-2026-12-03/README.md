# Atlas handoffs during an archive refresh

A full reading archive refresh held up the Atlas shell even after the saved handoff was ready. The Workbench can now open a saved handoff from its own queue while the Atlas fetches the archive in the background. When the data arrives, the open handoff form keeps its text and focus.

| Preflight | Scope |
| --- | --- |
| Surface and owner | World Atlas → Workbench → Implementation handoffs. The Atlas shell controls routes. The existing queue endpoint supplies the proposal and its evidence. |
| Pending and failed archive | Reading views show “Loading world records…” while the archive builds. If loading fails, the reading view offers Retry. Saved handoffs remain available. |
| Freshness and writes | The normal archive request still detects new collections. Explicit Refresh Atlas uses the existing single build. The reader publishes its snapshot and the Workbench reads its original proposal. |
| Checks | AD36, AD43, UR70–UR75. Browser desktop and laptop routes use an isolated archive and queue. |

The browser starts the real Atlas server with a disposable snapshot. A test fixture supplies the arrival of one collection and holds the real refresh at its entry. Chromium opens the saved handoff while the build is held. Reading pipeline waits until release, then opens with the new snapshot. Two snapshot requests and a concurrent explicit request share one build. An explicit refresh from the header produces one later snapshot, which is reused on reload. The proof compares the original proposal bytes and checks that an unsent field on the handoff keeps its value and focus during archive hydration.

[Browser proof](proof.json) · [Handoff with the build held](handoff-during-refresh.png)
