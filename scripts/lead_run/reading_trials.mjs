// Select a passage only when a named question is still missing in the indexed reading.
// A text match nominates a question. It never proves that the source supports a rule.
export const trialQuestions = {
    decisions: {
        signal:/\b(?:rent|deposit|debt|loan|fee|pay|wages?|prices?|paid|borrow|credit|repay|bargain|payment|upfront|collateral)\b/i,
        covered:/\b(?:refundable|nonrefundable|due date|cash flow|recurring|sunk cost|repayment schedule|opportunity cost)\b/i,
        question:'Was a price offered, agreed, paid, locked up temporarily, due later or forgiven? Specify exactly what is shown about the balance, units and time. Do not convert currencies or infer refunds. Test changing a single constraint while keeping income and time fixed.'
    },
    relationships: {
        signal:/\b(?:asked|promised|refused|agreed|withheld|warned|waited|told|entrusted|delegated|obligation|insisted)\b/i,
        covered:/\b(?:without (?:being|the)|other commitments|offscreen|independent plan|independently chose|own schedule)\b/i,
        question:'Track a secondary person with their own commitment. What did they choose or arrange on their own, who could have noticed, and what evidence would still exist if the viewpoint character left early? Test that absence. Do not invent unseen events.'
    },
    structure: {
        signal:/\b(?:delay|failed|fails|blocked|refusal|postponed|instead|retry|fallback|reversal|late|consequence|abandon|rescue)\b/i,
        covered:/\b(?:recovery route|second attempt|alternative route|cost of recovery|irreversible loss)\b/i,
        question:'Which concrete loss survived a reversal? Did a second route recover some but not all of a failed objective? Separate an available fallback from one actually taken. Test what a returning player could still do after missing the first chance.'
    },
    craft: {
        signal:/\b(?:silence|short|interruption|withheld|repetition|pause|question|dialogue|rhythm|repeated|abrupt|delay|contrast|humor|irony)\b/i,
        covered:/\b(?:player predicts|earlier reveal|disclosure order|before the choice|earlier disclosure|first action)\b/i,
        question:'Identify the exact information available before a pause, interruption, joke or shift of voice and the evidence after it. Design a controlled timing test for original game text, changing order while keeping facts constant. What first action would distinguish the versions?'
    },
    continuity: {
        signal:/\b(?:power|ability|spell|technique|skill|talent|ritual|pathway|artifact|magic|gu|ability|mana|techniques)\b/i,
        covered:/\b(?:deliberate non-use|chose not to|chose against|ready but|available but|voluntary restraint|consent required)\b/i,
        question:'Look for a specific power that was refused, unused, interrupted, substituted or ineffective. Separate lack of a prerequisite from deliberate restraint, lack of consent and lack of opportunity. Cite the choice and the limit. Absence alone proves no choice.'
    }
};
export function missingTrial(note,lens) {
    const task=Object.hasOwn(trialQuestions,lens)?trialQuestions[lens]:null;
    return !!task && !!note?.first && note.lens===lens && note.scope==='author' &&
        task.signal.test(note.evidence) && !task.covered.test([note.evidence,note.reading,note.trial].join(' '));
}
export function trialInstruction(lens,anchor){
    if(!Object.hasOwn(trialQuestions,lens)||!/^c\d+p\d+$/.test(anchor))throw Error('Invalid trial request');
    return ['Focus on the event at '+anchor+'.',trialQuestions[lens].question,
        'Return at most one note, with the focus paragraph as one of the two anchors. Include a second distinct paragraph establishing the linked cause, constraint or change. If unsupported, return zero.',
        'Keep the evidence, observer knowledge, rival cause and private test separate. The private test needs one change and an observable result that would count against the interpretation. No real-world instructions for harming people.'].join(' ');
}
