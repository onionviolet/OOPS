// BE-seat Clown advancement (AD48 brief B-Clown, vol 1 ch168 P058-P071): the lead life's Seer chain steps to Sequence 8 Clown.
// PROPOSAL (AD32): option (a), a second source `book.lotm.be_clown` beside the Seer source, plus one flag. Rejected: (b) a step on the
// Seer source (a source is the unit of grant and expiry; a stage would need a new field on a shared record and could not carry Clown
// grants later); the Tingen ladder in book_world_lotm_path.js (not seat-neutral: it reads Tingen flags `ingested`/`promoted`, the
// allocated dose and the Tingen Clown source I.clown, so it is left alone); a new pool (Seer and Clown are one pathway, so the Seer
// spirituality pool and its Cogitation carry over unchanged, and the one-pool-per-source rule holds because the Clown source has none).
// Persistence: additive. The only new state is one source row (`book.lotm.be_clown`) and one actor fact (`book.lotm.be.clown.ingested`);
// a save without them is a Sequence 9 Seer and loads and validates unchanged. No schema bump, no migration; an older save is never rewritten.
// Gating: the engine refuses a Clown without a stabilized Seer chain (beClownAssertions, run by validateLotmState); acts gate with
// beClownDrinkRequires(). The "cleared to advance" world fact is the content act's own gate: pass it as `extra`.
// Canon grants (body coordination, balance, a short foresight of an opponent's next move) are text on the source; no ability row yet.
// Follow-up: one Clown ability row (the foresight) on this source when a fight consumer exists.
import {LOTM_IDS as I} from './book_world_lotm_ids.js';
import {BE_PROFILE_ID} from './seat_profiles.js';
import {BE_SEER_SOURCE} from './book_world_lotm_be_seer.js';
export const BE_CLOWN_SOURCE='book.lotm.be_clown';
export const BE_CLOWN_FLAGS=Object.freeze(['be.clown.ingested']);
const fact=(key,value=true)=>({type:'fact',scope:'actor',actor:'player',key:`book.lotm.${key}`,value});
// The second potion is taken: the Clown source and its recorded drink arrive together. Seer source, pool and flags are untouched.
export const beClownDrinkEffects=()=>[
 {type:'source',actor:'player',sourceId:BE_CLOWN_SOURCE,operation:'grant',origin:'acquired',awakened:true,active:true},
 fact('be.clown.ingested')];
// Act gate: a held, stabilized Seer chain, no Clown yet, plus any extra rule the content act owns (for example its cleared-to-advance fact).
export const beClownDrinkRequires=(...extra)=>({all:[
 {fact:'lotm.beSeer.supported',op:'eq',value:true,reason:'You need the Seer potion in you first.'},
 {fact:'lotm.flag.be.seer.stabilized',op:'eq',value:true,reason:'The Seer potion has not settled against the whispers.'},
 {fact:'lotm.beClown.supported',op:'eq',value:false,reason:'You have already become a Clown.'},...extra]});
export const beClownSources=[{id:BE_CLOWN_SOURCE,revision:1,label:'Clown source (the lead\'s own second drink)',kind:'trait',origin:'acquired',grants:[],bioDetail:'A second drunk potion on the Seer\'s own pathway, Sequence 8. Canon: body coordination and balance, and a short foresight of an opponent\'s next move. The Seer\'s spirituality and Cogitation carry over.'}];
export const beClownFacts=(state,f,{enrolled})=>{
 const src=state.actors?.player?.sources?.[BE_CLOWN_SOURCE],fac=state.simulation?.faculties?.player?.[BE_CLOWN_SOURCE];
 f['lotm.beClown.supported']=enrolled&&!!src&&(src.expiresAt==null||src.expiresAt>state.clock)&&fac?.awakened===true&&fac.active===true&&!fac.suppressed;
 // Sequence read model for the book life: 0 before the potion, 9 Seer, 8 Clown. Held state, not a flag read.
 f['lotm.beSequence']=enrolled?(f['lotm.beClown.supported']?8:f['lotm.beSeer.supported']?9:0):0;
};
const NAMES={9:'Seer',8:'Clown'};
// One player-readable line for the resident view, or null before any potion.
export const beSequenceView=f=>{const n=f['lotm.beSequence']||0;return n?{number:n,name:NAMES[n],label:`Sequence ${n} · ${NAMES[n]}`}:null;};
export function beClownAssertions(state,{a,has,assert}){
 const src=a.player.sources?.[BE_CLOWN_SOURCE],ing=has('be.clown.ingested');
 assert(!!src===ing,'The book life\'s Clown source and its recorded drink go together.');
 assert(!src||state.lotm.entryProfile===BE_PROFILE_ID,'The book life\'s Clown advancement belongs to the book life.');
 assert(!src||!!a.player.sources?.[BE_SEER_SOURCE]&&has('be.seer.stabilized'),'The Clown potion needs the Seer potion drunk and steadied first.');
 assert(!src||!a.player.sources?.[I.clown],'The book life holds its own Clown source, not the Tingen one.');
}
