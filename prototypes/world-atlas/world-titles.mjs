const TITLES = {
    lotm: 'Lord of the Mysteries', ri: 'Reverend Insanity', hp: 'Harry Potter', mol: 'Mother of Learning', ss: 'Shadow Slave',
    rezero: 'Re:Zero', orv: 'Omniscient Reader', sss: 'SSS-Class Revival Hunter', riverward: 'Riverward Hall',
    coi: 'Circle of Inevitability', asl: 'A Soldier’s Life', worm: 'Worm', twi: 'The Wandering Inn',
    ttks1: 'Wizard, Hello, I’m an Imposter', ttks2: 'One Entry a Year, and a Simulated One Counts?', ttks3: 'Jujutsu Kaisen: Special-Grade Me Goes to Fight Sukuna',
    ttks4: 'Heir of All Humanity', ttks5: 'Wasteland Border Inspector', yas: 'You Are Summoned', wus: 'Wish Upon the Stars', gc: 'Godclads',
    pr: 'The Perfect Run', sup: 'Super Supportive', rtoc: 'A Regressor’s Tale of Cultivation', motf: 'Mark of the Fool', toa: 'Tree of Aeons',
    rg: 'The Legend of Randidly Ghosthound', eld: 'Elydes', stc: 'Street Cultivation', rak: 'The Books of the Raksura', pl: 'Pale Lights',
    pge: 'A Practical Guide to Evil', wtc: 'Worth the Candle', mb: '12 Miles Below', boc: 'Beware of Chicken', sg: 'The Stubborn Skill-Grinder in a Time Loop',
    poa: 'The Path of Ascension', mm: 'Mana Mirror', dc: 'Dungeon Core', dl: 'Dungeon Life', az: 'Azarinth Healer', hwfwm: 'He Who Fights with Monsters',
    sth: 'Small Town Hero', vs: 'Virtuous Sons', bdm: 'Beneath the Dragoneye Moons', fod: 'Forge of Destiny', rune: 'The Runesmith', ark: 'Ar’Kendrithyst',
};

export const worldTitle = id => TITLES[id] || id;
