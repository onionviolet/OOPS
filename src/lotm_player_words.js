// Timed work is saved with its own words and checked against its definition on load, so those definitions stay as they are.
// Where a definition's words turned out wrong, the better ones go in as the work is written down.
const BETTER=[['while the lamps burned low','until the hour was up'],[', an authored span)',')']];
export const playerWords=text=>BETTER.reduce((t,[was,now])=>t.replace(was,now),text);
export const inPlayerWords=effects=>effects.map(e=>e.type==='knowledge'&&typeof e.value==='string'?{...e,value:playerWords(e.value)}:e);
