# Erin’s Field of Preservation

While running the inn, Erin uses Field of Preservation to keep a cooked meal ready to reheat. Later she says Octavia’s work needs to grow outside because the inn’s Field of Preservation would keep it from changing. The chapter names both the skill and the reason to cross the boundary. The locally held English web-serial reading copies are `twi7.html`, 5.07 P131–P140, and `twi18.html`, 7.32 D P1047–P1053. Paragraph numbering counts the local HTML paragraph elements within each displayed chapter. [5.07](https://wanderinginn.com/2018/07/28/5-07/) · [7.32 D](https://wanderinginn.com/2020/07/05/7-32-d/)

| Design check | Record |
| --- | --- |
| Player seat | From Village, open **Beginning** and choose **The Wandering Inn · The preservation field**. Erin already holds both the innkeeper claim and the Skill. She can put a single marked plate on the shelf, observe it, and take that same plate outside to Octavia. |
| Fit | The native held-compartment clock pauses exposure while the plate sits on its protected shelf. Erin needs the innkeeper claim, the active Skill, the correct room, and sufficient handling effort to move the plate through that shelf. The route keeps her claim, body and Skill when she walks outside. |
| Bounded comparison | Both waits take three minutes. The shelf, sample, handling effort and timing are authored. The effect uses the one kitchen shelf and one marked plate. Special foods, other storage sites and other innkeepers remain open. |
| Consequence | After the indoor wait the plate has zero exposure. After the outdoor wait it has three, and the identified item changes condition. Octavia can take the changed plate and its exact title. There is one plate through the whole route. |
| Proved | Fresh desktop browser entry, 1920×1080 and 1536×864 at 14 and 21 px, two native Save/reload and literal file transfers to an independent origin, and zero page errors. Installed and human play remain open. |

The rebuild served JavaScript SHA-256
`0ac5f1f5dbb39818aa7f402c323b0cde7a5ef57146af306e2698873ed69ea146`.
The replay kept the role and Skill fixed, tested the stalled plate, played two
minutes outside before verifying that it was still fresh, then played the last
minute and handed the changed plate to Octavia. Opening and handling the shelf
spent the authored four units of effort. That cost belongs to handling the
plate.

```sh
BUILD_OUT=.local/inn-skill-luck/inn npm run build
node tests/wandering_inn_preservation_browser.mjs
```

[Machine receipt](proof.json) · [Protected plate on desktop](protected-desktop.png) · [Delivered plate at 14 px](delivered-laptop-14px.png) · [Delivered plate at 21 px](delivered-laptop-21px.png)
