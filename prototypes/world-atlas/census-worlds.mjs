export const censusWorlds = {
    'azarinth-healer':['az','Azarinth Healer'], 'dragoneye-moons':['bdm','Beneath the Dragoneye Moons'],
    'he-who-fights-with-monsters':['hwfwm','He Who Fights with Monsters'], 'wandering-inn':['twi','The Wandering Inn'],
    'primal-hunter':['ph','The Primal Hunter'], 'dungeon-crawler-carl':['dcc','Dungeon Crawler Carl'],
    chrysalis:['chry','Chrysalis'], 'tree-of-aeons':['toa','Tree of Aeons'], 'randidly-ghosthound':['rg','Randidly Ghosthound'],
    'path-of-ascension':['poa','The Path of Ascension'], 'millennial-mage':['mlm','Millennial Mage'],
    threadbare:['thr','Threadbare'], 'cinnamon-bun':['cbun','Cinnamon Bun'], 'menocht-loop':['mnl','The Menocht Loop'],
    'mark-of-the-fool':['motf','Mark of the Fool'], elydes:['eld','Elydes'], 'street-cultivation':['stc','Street Cultivation'],
    'pale-lights':['pl','Pale Lights'], 'worth-the-candle':['wtc','Worth the Candle'], '12-miles-below':['mb','12 Miles Below'],
    'beware-of-chicken':['boc','Beware of Chicken'], 'skill-grinder':['sg','The Stubborn Skill-Grinder in a Time Loop'],
    'mana-mirror':['mm','Mana Mirror'], 'dungeon-core':['dc','Dungeon Core'], 'dungeon-life':['dl','Dungeon Life'],
    runesmith:['rune','The Runesmith'], arkendrithyst:['ark','Ar’Kendrithyst'],
    cyberpunk:['cyberpunk','Cyberpunk rulebooks','2026-11-28'], shadowrun:['shadowrun','Shadowrun rulebooks','2026-11-28'],
};
// The third entry names a lead run other than the first campaign's. Census reads only the top of that folder.
export const censusDirectory=slug=>`docs/research/novels/${slug}/private/lead-run-${censusWorlds[slug][2]??'2026-10-30'}`;
