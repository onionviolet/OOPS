// A proposal, an implementation report and a playtest are distinct evidence.
export function sourcesMatch(row, source) {
    const kind=row.kind.endsWith('_other')?'other':row.kind;
    return source.book===row.key && source.prefix===row.prefix && source.pass===row.pass &&
        source.kind===kind && source.contentHash==='sha256:'+row.revision &&
        source.fileLines.some(([first,last])=>row.line>=first && row.line<=last);
}

export function playState(entry,check) {
    const reports=entry.implementationReports || [];
    if(!reports.length) return 'Proposal · no implementation report';
    if(reports.some(r=>r.files?.consumer?.status!=='unchanged' || r.files?.receipt?.status!=='unchanged'))
        return 'Report attached · files changed or unavailable';
    if(!reports.some(r=>r.playtests?.length)) return 'Implemented · no playtest attached';
    if(reports.flatMap(r=>r.playtests||[]).every(p=>['changed','unavailable'].includes(p.files?.proof?.status)))
        return 'Playtest changed or unavailable';
    if(check?.exact) return 'Playtest matches local build';
    if(check?.other) return 'Playtested on another build';
    return 'Playtest attached · build unverified';
}

export function outputPath(row) {
    return [row.key,row.prefix,row.pass,row.kind.endsWith('_other')?'other':row.kind].map(encodeURIComponent).join('/');
}

export async function matchRecord(row,getPage) {
    // An A/B observation cannot silently become a production proposal.
    for(let offset=0;;) {
        const page=await getPage(outputPath(row),offset);
        if(!page.inspected || page.contentHash!=='sha256:'+row.revision) return null;
        const records=page.records.filter(record=>record.fileLines.some(([a,b])=>a<=row.line && b>=row.line));
        if(records.length) return {...page,records};
        if(!page.size || page.offset+page.size<=offset || page.offset+page.size>=page.total) return null;
        offset=page.offset+page.size;
    }
}

// Every paragraph a locator names, as c12p3.
export function anchorsIn(locator) {
    return [...String(locator||'').matchAll(/(?:c|第)(\d+)章?\s*p(\d+)/g)].map(m=>'c'+Number(m[1])+'p'+Number(m[2]));
}
// A returned reading that became a game choice. One stored line can hold many
// observations, so only those inside the scene's paragraphs are marked.
export function ideasFor(row,marks) {
    const at=anchorsIn(row.locator);
    return marks.filter(m=>m.key===row.key&&m.file===row.file&&m.line===row.line&&at.some(a=>m.at.includes(a))).map(m=>m.idea);
}
