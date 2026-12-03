# Ryan’s Firenze checkpoint, spring 2018

From a fresh Village life, open **Capability runs → Ryan Romano · Firenze, 2018**. Load the rabbit probe and choose whether to stop before the pulse. Starting the experiment makes Alchemo witness stable readings. Lifting the hatch puts the probe on the bench and lets Alchemo see it move on its own. You can withdraw, or stay to read the second pulse and trigger the authored fatal breach.

After the breach, choose **Return to the save point**. The newly active checkpoint restores both people alive, the energized accelerator, its closed hatch, the probe inside and Alchemo’s knowledge of the stable readings. Alchemo has no memory of the later breach. Ryan remembers it and can now stop time and shut down the accelerator before opening it. A final inspection records the camera’s lack of readable data. The rabbit’s changed behavior can be observed through the hatch, but its memory remains a question.

## Source and adaptation

- *The Perfect Run*, held English edition, chapter 50, “Past Fragment: How to Tame Your Plushie,” `rr:36735:630893:p0029–p0046` describes stable readings, an opened hatch, strange movement and a fatal probe attack on Alchemo. In `p0051–p0059` a return puts Ryan minutes before the disaster, with Alchemo alive at the controls. Ryan had expected to go back to the prior night and can only speculate about why the point moved. The encounter also gives him reason to suspect that the probe remembers.
- In `p0123–p0129` Ryan shuts the experiment down by using stopped time immediately after a return, and the camera cannot supply useful footage. The prepared chapter's SHA-256 is `ea1c5109cb9ee87f4a4a7f197eef706be01aa08422dd59fc39df0ea150d8c2ca`.
- The initial cancellation, the probe causing Ryan’s death during the fictional breach, the moment chosen for the checkpoint and the option to withdraw from the open hatch are authored variations. This is a separate 2018 visit alongside the older New Rome run. New Rome and Wyvern have their own saves and evidence. [New Rome evidence](../../../gm/dispatch/protagonist-foundations-2026-11-25/RYAN_RUN_2026-11-26.md)

The capability run uses the existing engine-world serializer to capture one complete point. Capture removes the previous stored point before serialization. Return restores the physical snapshot and preserves Ryan’s observed memory via the existing Perfect Run state keys. [World code](../../../../src/world_packs/perfect_run_firenze.js)

## Browser replay

The rebuilt game reached the Firenze seat from a fresh Village origin. A save made with the probe loaded reopened with the original point still at minute 0. Cancellation returned the probe to the bench. After the fatal breach at minute 726, return restored the energized trial at minute 724. Both bodies were alive, the hatch and probe returned to their earlier positions, and the two accounts diverged. Ryan used that knowledge to shut down before opening the hatch and then checked the camera with Alchemo.

Save, reload, Export and literal Import into fresh browser contexts on alternating origins preserved the armed, fatal and settled states. The Village inventory and world also persisted. The browser checked 1920×1080 at 14px and 1536×864 at 14 and 21px. On the larger-text laptop view the player scrolls below the capability-run selector to reach the encounter. The installed app is a separate adoption gate. [Proof](proof.json) · [Return](returned-1920-14.jpg) · [Shutdown](settled-1920.jpg) · [Replay script](../../../../tests/ryan_firenze_browser.mjs)
