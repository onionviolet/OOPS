// A repeated utterance suggests a question. It does not establish delivery or intent.
// Feed one edition at a time. Keep the words local and return only paragraph references.
export function repeatedLines(windows) {
    const matches=new Map(),seen=new Map();
    for(const {text,id} of windows){
        for(const line of text.split('\n')){
            const m=/^(c(\d+)p\d+)\s+(.+)$/.exec(line);
            if(!m)continue;
            const [,point,chapter,body]=m;
            if(seen.has(point)){
                if(seen.get(point)!==body)throw Error('Conflicting editions at '+point);
                continue;
            }
            seen.set(point,body);
            // Only whole, self-contained lines. Single proper names are frequent false positives.
            if(!/^[「『“"【\[].+[」』”"】\]]$/u.test(body))continue;
            const key=body.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
            const size=/\p{Script=Han}/u.test(key)?key.replaceAll(' ','').length:key.split(' ').length;
            if(size<4||size>60)continue;
            if(!matches.has(key))matches.set(key,[]);
            matches.get(key).push({point,chapter:+chapter,id});
        }
    }
    const result=[];
    for(const entries of matches.values()){
        if(entries.length!==2)continue;
        const [a,b]=entries.sort((x,y)=>x.chapter-y.chapter);
        if(a.id===b.id||a.chapter===b.chapter)continue;
        result.push({first:a.point,second:b.point,from:a.id,to:b.id,gap:b.chapter-a.chapter});
    }
    return result;
}

// Keep both sides in the same request. Select by evidence, never by a proposed answer.
export function echoGuide({first,second},points) {
    if(!points.has(first)||!points.has(second)||points.get(first).chapter===points.get(second).chapter)
        throw Error('Need two distinct chapters in the selection');
    return [
        'Check the repeated wording at '+first+' and '+second+'. Give exactly one note anchored at those IDs in that order, or none if unsupported.',
        'Try coincidence, stock dialogue, ritual, two events, the same event from another viewpoint, a message reaching someone, or a deliberate reprise. Decide only what the surrounding evidence distinguishes. Never count chapter distance as elapsed time.',
        'Use evidence for concrete differences at each end. Use reading for the strongest interpretation, and rival for the strongest alternative and a check that could change your mind. If the link is weak, say why and mark it unsettled.',
        'Distinguish drafting from seeing, seeing from understanding, and understanding from acting. Name the specific observer at each end and what they can know. Do not infer motive, compliance, causation or chronology from the repeated words alone.'
    ].join('\n');
}
