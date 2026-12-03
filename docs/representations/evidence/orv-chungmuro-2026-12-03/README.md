# Omniscient Reader at Chungmuro

From a new Village game, open **Capability runs → Omniscient Reader · Familiar tracks**. The visit puts you in Kim Dokja’s seat. It keeps its own money, belongings, authority and discoveries.

| Palette row | What plays | Supplied English edition |
| --- | --- | --- |
| **NC15 · Paid intervention** | Spend 5,000 coins on Gold membership and 15,000 more on the contract and ten potions. The Defense Master’s agreement gives you authority over Gong Pildu. Hand a potion to Yoo Sangah. Pildu takes it and recovers his magic. Give the protective order using one command and leave for the theatre with your party clear of his turrets. | ch36 b34–49 gives the prices and purchase. b97–124 shows the Defense Master’s terms, signature, roles and authority. b125–146 shows Sangah delivering a potion, Pildu’s recovery and the actual command. The seat opens with an authored balance of 21,000 coins. It settles the first handoff and one order. The five-year contract and ten commands per day are stated terms. The later contract calendar remains open. |
| **NC28 · Remembered passage and divergence** | Inspect the theatre Dokja remembers. Keep his recollection that only he and Yoo Joonghyuk ought to know the place. Overhear a stranger say the prophets already sold the location, and keep that account alongside the recollection. The stranger already holds the information before Dokja arrives. | ch37 b84–103 gives the overheard 1,000-coin claim and Dokja’s comparison with his remembered book. The strangers’ presence corroborates wider knowledge. The speaker’s price remains an attributed account. |
| **NC15 and NC28 · Recipient knowledge** | Answer Heewon’s question on the stairs or leave it open. If you answer, her saved knowledge gives Dokja as the source for the two things she heard. The earlier route memory and buyer’s tip stay with their observers. | ch43 b56–67 and b99–109 shows Dokja telling Heewon privately that he knows part of the future and never read her future. Leaving the question open is an authored alternative. |

The source is singNsong’s supplied English illustrated EPUB in the local Calibre library, SHA-256 24cf71786db0c6e91a5ec12a1047a993a25c6bf4d5a72deb0ee2c417436655bf. The located file is the same edition used for the existing full-book dossier. The numbered blocks above refer to the XHTML chapter members 00036, 00037 and 00043. Translation provenance remains unresolved. In this edition, ch43 b34 calls Probability a deterrent of the Star Stream, and b34–39 gives Dokja’s partial account. An earned Story with a later practical use, institutional Probability expenditure and broader sponsor contracts remain open. This visit uses the source’s coin purchase and subsequent intervention.

The bounded cut skips the Theatre Dungeon expedition between the lobby and the conversation. It uses actual engine stock, a named agreement and per-holder knowledge inside the existing optional-save envelope. A new character or an earlier save starts the visit only when the player chooses it. The existing Village save keeps its inventory and Reports.

## Verification

- Rebuilt bundle c3092f07bd8139183321ca229c2b3ede42b9edd3924624c92181b82634d5689d. Played from the Village through both closing choices. The browser reported zero page errors. The 1536 × 864 view fit horizontally at measured 14 and 21 px text, and the disclosure button worked at 21 px.
- Passed Save, reload, Export and literal file Import after purchase and after disclosure. At the finish, Dokja retained 1,000 coins, nine potions and nine commands. The silence branch reloaded with zero records on Heewon. The disclosure branch imported with exactly two attributed records on her. The Village life’s world, location, inventory and sources stayed the same. [Rebuilt browser receipt](proof.json)
- Passed 14 focused tests, the generated registration check, architecture and rules. The rules check reported 12 warnings in untouched files.

Reproduce through the actual browser controls on two fresh local origins.

~~~sh
BUILD_OUT="$PWD/.local/orv-stories-1203/game" npm run build
node tests/orv_chungmuro_browser.mjs
~~~
