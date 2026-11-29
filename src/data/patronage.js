// One row per patron offer. The law in ../patronage.js reads these fields and nothing else.
//   channel  what grants aid: offer (asked and agreed), tithe (paid up), devotion (kept faith), task (work done)
//   aid[]    what is granted and when it arrives (accept | due); kind is resource, ability, protection or information
//   price    what the holder gives up at acceptance; obligation is what must be done before aid marked due arrives
//   sours    a fact that withdraws the patron; aid already issued stays owned (GTR13)
export const AID_KINDS = ['resource', 'ability', 'protection', 'information'];
export const CHANNELS = ['offer', 'tithe', 'devotion', 'task'];

export const villagePatronage = {
    id: 'village.elder.backing', world: 'base.frontier',
    patron: {id: 'elder', name: 'the Village elder', kind: 'person'},
    channel: 'offer', eligibility: ['promoted', 'clear'],
    aid: [{when: 'due', kind: 'resource', resource: 'coins', amount: 40}],
    price: {kind: 'coin', amount: 10, when: 'accept'},
    obligation: {counter: 'returned', need: 2, text: 'return the kit from two more completed patrol rounds'},
    sours: {fact: 'keptKit', text: 'keep a loaned kit instead of returning it'},
    sources: [],
};

// Held-out rows: each is bound to the census record that classified it under SM7. Reader rows are private, so
// these keep only the record id and locator and the shape of the channel, never the book's wording. No host
// reads them yet; a world adopts one by supplying the facts it names and the effect applier for its aid kinds.
const held = (id, world, name, channel, extra, sources) => ({id, world, patron: {id, name, kind: extra.kind ?? 'god'}, channel,
    eligibility: [], aid: extra.aid, price: extra.price ?? {kind: 'none'}, obligation: extra.obligation ?? null,
    sours: extra.sours ?? null, sources});
export const patronageCases = [
    held('dcc.sponsor.box', 'dcc', 'a sponsor', 'offer', {kind: 'sponsor',
        aid: [{when: 'due', kind: 'resource', resource: 'gift box', amount: 1}],
        obligation: {counter: 'rating', need: 1, text: 'hold a rating the sponsor will bid on'}},
    [['dcc.custom.patron-boxes', 'en b1 c4 p68'], ['dcc.institution.sponsor-broadcast', 'en b7 c21 p19'],
     ['DC1', 'census row: a fee does not guarantee aid; ratings drive it']]),
    held('ph.blessing.terms', 'ph', 'a blessing god', 'devotion', {
        aid: [{when: 'accept', kind: 'ability', ref: 'blessing'}],
        price: {kind: 'devotion', when: 'accept'}, sours: {fact: 'termsBroken', text: 'break the blessing terms'}},
    [['ph.law.blessing-terms', 'en b16 c53 p27'], ['ph.ability.divine-bargain', 'en b14 c53 p37']]),
    held('hwfwm.donor.essence', 'hwfwm', 'a gold-rank donor', 'task', {kind: 'person',
        aid: [{when: 'accept', kind: 'ability', ref: 'essence'}], sours: {fact: 'revoked', text: 'lose the donor’s connection'}},
    [['hwfwm.institution.gold-ranker-patron', 'en b12 c59 p8'], ['HW3', 'census row: the donor connection can be revoked']]),
    held('poa.path.reward', 'poa', 'a path authority', 'task', {kind: 'institution',
        aid: [{when: 'due', kind: 'protection', ref: 'path reward'}],
        obligation: {counter: 'paths', need: 1, text: 'complete a path'}},
    [['poa.custom.path-completion-rewards', 'en b10 c29 p44']]),
];
