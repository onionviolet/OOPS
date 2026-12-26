// The Empty Shelf, original Atlas edition. Each row points to one paragraph
// in this edition. IDs distinguish people, books and places with shared names.
export const edition = 'The Empty Shelf · Atlas edition';
export const loanIdea = 'idea-0112';

const subjects = [
    {id:'riverfold', label:'Riverfold', kind:'Town', passage:'shelf'},
    {id:'washhouse', label:'Riverfold Washhouse', kind:'Place', town:'riverfold', passage:'shelf'},
    {id:'edda', label:'Edda Holt', kind:'Person', place:'washhouse', passage:'shelf'},
    {id:'tom', label:'Tom Vale', kind:'Person', place:'washhouse', passage:'rumor'},
    {id:'eastbank', label:'Eastbank', kind:'Town', passage:'account'},
    {id:'mutual', label:'Eastbank Mutual', kind:'Institution', town:'eastbank', passage:'account'},
    {id:'mara', label:'Mara Vale', kind:'Person', place:'mutual', passage:'account'},
    {id:'red-ledger', label:'Red Ledger', kind:'Register', place:'mutual', passage:'receipt'},
];

const passages = [
    {id:'shelf', chapter:1, paragraph:2, voice:'Narrator', title:'A clean space in the dust',
        text:'On Monday, Edda Holt stopped on the threshold of Riverfold Washhouse. The shelf still held the oilcan and the folded cloth. Between them was a clean rectangle where the wringer had been.',
        type:'Observation', place:'washhouse', subjects:['riverfold','washhouse','edda']},
    {id:'rumor', chapter:1, paragraph:5, voice:'Tom Vale', title:'A name on the slip',
        text:'“The slip said Vale,” Tom Vale told Edda at the washhouse door. “I know a clerk by that name. She must have taken the wringer for her office.”',
        type:'Witness claim', disputed:true, place:'washhouse', subjects:['tom','edda']},
    {id:'account', chapter:2, paragraph:3, voice:'Mara Vale', title:'A different account',
        text:'At Eastbank Mutual in Eastbank, Mara Vale turned the slip over. “That is the broker’s stamp. We share a name. I didn’t collect the wringer. Look for the terms on the signed copy.”',
        type:'Witness claim', place:'mutual', subjects:['mara','eastbank','mutual'], respondsTo:'rumor'},
    {id:'cart', chapter:2, paragraph:7, voice:'Mara Vale', title:'A cart after dark',
        text:'“Someone heard a cart after dark,” said Mara. “They couldn’t tell me whose it was or where they heard it.”',
        type:'Unplaced report', subjects:['mara']},
    {id:'receipt', chapter:3, paragraph:4, voice:'Signed collection receipt', title:'The fourth payment',
        text:'The Red Ledger at Eastbank Mutual kept the signed copy. The agreement was six weeks old. Three instalments bought use of the Riverfold Washhouse wringer. Title passed only with a fourth payment equal to those three put together. The collector signed on Friday as Vale Brokerage.',
        type:'Document', place:'mutual', subjects:['red-ledger','mutual','washhouse'], resolves:'rumor', playable:true},
];

export function readLore(params) {
    const cursor = params.get('through') ?? '1';
    if (!/^[1-3]$/.test(cursor)) return null;
    const through = Number(cursor);
    const visible = passages.filter(passage => passage.chapter <= through);
    const known = new Set(visible.map(passage => passage.id));
    return {
        edition, through,
        subjects: subjects.filter(subject => known.has(subject.passage)),
        passages: visible.map(({resolves, ...passage}) => ({
            ...passage,
            ...(resolves && known.has(resolves) ? {resolves} : {}),
            ...(passage.disputed ? {assessment:visible.some(source => source.resolves === passage.id)
                ? 'Contradicted by the signed receipt' : 'Unconfirmed · surname only'} : {}),
        })),
    };
}

export function loreTrip(params, reading = readLore(params)) {
    const clue = reading?.passages.find(passage => passage.playable &&
        passage.id === params.get('clue') && passage.place === params.get('place'));
    return clue ? new URLSearchParams({through:String(reading.through), place:clue.place, clue:clue.id}) : null;
}
