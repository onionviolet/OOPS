# Folded Glasshouse · Work behind a closed doorway

The optional Folded Glasshouse now has an inside latch that works once the
frame has been repaired. Close the doorway while Joss is packing a paid
batch. Joss and the player stay inside, and his job keeps its original
completion time. Iona’s supplies remain in Village until the door opens.

## Play the route

1. Speak with the Village elder. Buy two rough wood logs from the Village home
   supplier. Meet Iona, take her pattern route and ask about the folded frame.
2. Leave the two logs with Iona. Open the doorway for one coin and enter. Meet
   Joss and repair the frame, or let him fund the repair and hear what he did.
3. Order two survey kits. Joss reserves two of his own logs and one stamina,
   and the order reserves two of your coins. Shut the doorway while he works.
4. Try to receive Iona’s delivery. She keeps the two logs outside. Wait for
   Joss to finish, lift the repaired latch from inside and receive the logs.
5. Return through the usual doorway to Village with your kits and gear.

The open-door control uses the same paid job and timing. Iona can pass her
two held logs while Joss’s local order is running. Closing the doorway keeps
that paid order supported and stops only the exterior handoff. It does not
change who owns the resident’s template, the place’s identity, or items the
player carries. The latch can reopen the same doorway from inside without
charging again. A new opening from Village still costs one coin.

## Verification

The rebuilt browser began in a fresh Village. It bought the wood, earned
Iona’s lead and the doorway, and waited for Joss’s own repair. It exported the
open paid order. In the played visit, closing the door left Iona’s two logs
outside while the local clock advanced and settled the job. A fresh import of
the original file confirmed that the open doorway could supply the same job. The latch remained unavailable
while the job required supervision. The same repaired latch reopened the
passage. The resident received the two logs once and the player exited with
the same inventory and equipment the body held before stepping out.

Save, reload, Export and fresh-profile Import were exercised while the door
was sealed and the paid job was pending, and again after the exit. The sealed
state uses the existing connection closure receipt, current visit and repaired
frame. The exterior staging and handoff use existing command completions and
inventory owners. Earlier saves add no stock or migration. This is the
original Glasshouse’s played clock and route. The change adds no separate
calendar or moving doorway.

[Browser receipt](proof.json) · [Sealed paid work](sealed-1920.jpg) ·
[Supply refusal after settlement at 21 px](sealed-settled-1536-21.jpg)

[Original realm and supplied bench](../../../gm/dispatch/minecraft-cultivation-mods-2026-10-25/implementation-2026-10-26/L6.md)
· [HC5 palette](../../../gm/dispatch/refinement-audits-2026-10-31/DIFFICULT_CONCEPT_ABSORPTION_PALETTE.md)

Reproduce with `npm run build` and
`node tests/pocket_realm_closure_browser.mjs . .local/glasshouse-closure`.
Installed-app and human review remain open.
