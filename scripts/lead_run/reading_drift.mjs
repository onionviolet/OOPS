// Candidate review only. Matching words may mark a genuine callback, so never move a citation here.
const ignore=new Set(('going should would could because after about while before there their other where still which until doing himself herself being through having might these those under despite something anything against without another during instead people doesn think nothing knows wants thing saying suddenly throughout chapter though later thought asked first again around behind makes starts three eight seven every takes needs finally further tells cannot').split(' '));
const terms=text=>new Set((text.toLowerCase().match(/[a-z]{5,}/g)||[]).filter(x=>!ignore.has(x)));

// Prepare a single English window. IDs and passages must be from the original request.
export function chapterCheck({text,points}) {
    const words=new Map(),byParagraph=new Map(),frequency=new Map();
    for(const line of text.split('\n')){
        const id=line.slice(0,line.indexOf(' ')),location=points.get(id);
        if(!location)continue;
        const tokens=terms(line.slice(id.length+1));
        words.set(id,tokens);
        const p=location.paragraph;
        if(!byParagraph.has(p))byParagraph.set(p,[]);
        byParagraph.get(p).push(id);
        for(const token of tokens)frequency.set(token,(frequency.get(token)||0)+1);
    }
    if(words.size!==points.size)throw Error('Source and paragraph map disagree');
    const limit=Math.max(4,words.size*.02);
    return note=>{
        const anchors=[note.first,note.second].filter(Boolean);
        if(!anchors.every(a=>words.has(a)))throw Error('Validate locators before chapter review');
        const distinctive=[...terms(note.evidence)].filter(t=>frequency.get(t)<=limit);
        if(distinctive.length<3)return [];
        const missing=distinctive.filter(t=>!anchors.some(id=>{
            const {chapter,paragraph}=points.get(id);
            return [-1,0,1].some(delta=>words.get('c'+chapter+'p'+(+paragraph+delta))?.has(t));
        }));
        if(missing.length<3)return [];
        const result=[];
        for(const cited of anchors){
            if(distinctive.some(t=>words.get(cited).has(t)))continue;
            for(const candidate of byParagraph.get(points.get(cited).paragraph)){
                if(anchors.includes(candidate))continue;
                const hits=missing.filter(t=>words.get(candidate).has(t)).length;
                if(hits>=3)result.push({id:note.id,cited,candidate,hits});
            }
        }
        return result;
    };
}
