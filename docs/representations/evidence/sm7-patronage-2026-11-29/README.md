# SM7 patronage proof

Normal game entry (`/`), rebuilt bundle, fresh test origin, Village life, 1366x768 and 1920x1080.
Offer with preview under Growth, idle ticks that commit nothing, acceptance (10 coins) and its Reports line,
two returned kit rounds, the due line (40 coins), then Save, reload, Export and Import with the standing and purse
unchanged. Zero page errors and zero horizontal overflow. `proof.json` holds the bundle hash and per-viewport results.

## Save compatibility decision

`village_career.patronage` is an optional, additive slice (`patronage@1`), like `roles` before it. The career schema
stays 4. A save without it loads with no standing and no invented offer state; the offer appears once the career
qualifies. Validation rejects unknown rows, unknown states and a standing whose base exceeds returned kits. Paid
aid stays owned after a withdrawal. Legacy fixture: `tests/fixtures/patronage/legacy-career.json`
(`tests/patronage.test.js`). Older builds ignore the field.
