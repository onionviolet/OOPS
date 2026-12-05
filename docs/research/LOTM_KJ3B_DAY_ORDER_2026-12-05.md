# LOTM volume 1, day order from ch165 P063 to ch171 P048

Source: official English volume 1, private edition file
`docs/research/novels/lord-of-mysteries/private/editions-2026-10-30/lotm-official.jsonl`.
Read only for time words. Locators are chapter.paragraph. Labels: SHOWN = the scene
itself plays out in that slot; STATED = the text names the time; INFERENCE = deduced.

## Scene table

| Scene | Locators | Day | Part of day | Evidence |
|---|---|---|---|---|
| Recreation room, Klein, Seeka, Frye wait; Dunn calls Klein out, examiner has arrived | 165.63 to 165.71 | Friday | Morning | STATED 165.63 (opens with the weekday and "morning") |
| Alchemy room: Cesimir examines Klein, secrets talk, pass announced | 166.1 to 167.75 | Friday | Morning | SHOWN, continuous with 165.71 (no time break; 166.1 follows straight on) |
| Potion brewed and drunk, advance, Cesimir's warnings and departure | 168.1 to 169.59 | Friday | Morning | SHOWN, continuous; the wait is "a few minutes" (168.18) |
| Recreation room again, sunlight; Dunn's office chat, day off, red eyeballs | 169.60 to 170.31 | Friday | Morning | STATED 169.60 (sunlight in the room); 170.26 says the combat class is "this afternoon", so still before noon |
| Azik's house, whistle messenger | 170.32 to 170.90 | Friday | Late morning, before noon | STATED 170.36 (sun not yet at its peak); SHOWN as the next errand after the office, 170.32 |
| Alger arrives at the Backlund harbor | 170.91 to 170.94 | Unfixed | Daytime ("under the sun", 170.93) | INFERENCE only; no weekday, no link to Klein's clock |
| Klein home, Bella, one o'clock tea order, Cogitation, sleep | 171.1 to 171.32 | Friday | Late morning into midday | STATED 171.4 (Bella finished "the tasks for the morning"); STATED 171.13 (knock "at one in the afternoon"); INFERENCE that it is still Friday, since 171.14 talks of the coming weekend and 171.34 says "afternoon" |
| Combat training with Gawain | 171.33 to 171.47 | Friday | Afternoon, from three | STATED 171.35 ("Three in the afternoon"); same-day link by 170.26 |
| Dunn's office, salary and promotion talk, then the Maynard case | 171.48 to 171.66 | Sunday | Morning, before ten | STATED 171.48 (Sunday morning); STATED 171.60 ("Before it was ten") |

## Verdict

- Examination: Friday morning. Stated in the scene's first line (165.63), and the exam runs straight on from it.
- Clown advance: Friday morning too. It is the same unbroken scene (167.75 to 169.59), a few minutes of brewing, then the potion.
- Dunn office chat (day off, eyeballs) and the Azik visit: Friday, both before noon. Dunn's chat is in the sunlit recreation-room morning; Azik's sun is below its peak.
- Bella and the tea order are Friday late morning, and training is Friday at three.
- Sunday promotion and salary talk: Sunday morning, before ten, with Maynard's death arriving as a case in the same scene.
- The existing world fact `book.lotm.kj3bj.friday-reached` holds for the examination: Friday is right. The earlier "Saturday" read is the error.

## Elapsed time, advance to ch171 P048

About two days: Friday morning to Sunday morning, roughly 44 to 48 hours. Saturday is never narrated. It is only referenced backward by Dunn ("yesterday", 171.50) and forward by Klein ("tomorrow", 171.15).

## Contradictions and tensions in the text

1. 171.15 vs 171.50 and the gap between them. On Friday Klein resolves to raise his pay "tomorrow" (Saturday). On Sunday Dunn says he forgot to tell him "yesterday". The two lines are compatible only if a Saturday exchange happened off-page, with Dunn forgetting. Nothing shows Klein raising it Saturday.
2. 170.26 (a "day off") vs 171.33 to 171.36. Klein trains anyway the same afternoon. Not a contradiction, since 170.26 lets him choose, but 171.33 says he did not mean to "waste" the afternoon.
3. 171.30 ("past few days" of nightmares) fits a death some days before Friday; the text gives no date for the death, so it can't be checked against the week.
4. 168.4 is Klein's own guess that Cesimir arrived "two days ago", while Dunn announces him as just arrived (165.70). This is a character guess, not a fixed timeline fact.
5. 171.41 ("Two or three days") is Gawain's estimate of future training need, not elapsed time, so it must not be read as the Friday-to-Sunday gap.
6. 171.60 sets Dunn's Sunday scene before ten, yet 171.64 has Dunn saying the Pryer comes "next week", which fits a Sunday but also fits any weekday; it is not evidence either way.
7. The Alger harbor scene (170.91 to 170.94) is wedged between two Friday scenes with no weekday, so any placement on Friday is INFERENCE.

No paragraph in the range names Saturday as the examination or advance day.

## Conflict found on the ch172 spot-check (Dec 5)

A haiku check of ch172 found a second relative reference that this note missed: ch172 P013 says Klein advanced "the day before" the Maynard call, which is Sunday. With Dunn's "yesterday" at 171.50, two relative references put the advance on Saturday. Two explicit weekday lines (165.63 Friday, 171.48 Sunday) put it on Friday. The exam and the advance are one unbroken scene, so the source contradicts itself.

The KJ3BN candidate follows the explicit weekdays: Friday for everything through Gawain, then a weekend-passes act to Sunday morning. That reading keeps the existing `book.lotm.kj3bj.friday-reached` fact true. The other reading would move the examination to Saturday and drop the weekend-passes act. Open for Weibao: which anchor wins. Until then the episode keeps the weekday reading.
