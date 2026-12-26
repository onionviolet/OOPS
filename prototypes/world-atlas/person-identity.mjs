// Who someone IS, in a few words: their work, their post, or whose family they are.
// Only a plain role phrase counts ("Hogwarts gamekeeper", "Potions teacher"). It has to come up early
// in what the book says about them, and coming up again counts for more. One late remark never wins.
const WORK = 'king|queen|emperor|empress|captain|admiral|officer|inspector|detective|hunter|teacher|professor|headmaster|headmistress|doctor|healer|nurse|matron|priest|priestess|bishop|archbishop|pope|deacon|merchant|trader|owner|gamekeeper|caretaker|librarian|servant|maid|maidservant|butler|valet|housekeeper|cook|sailor|pirate|navigator|boatswain|bosun|leader|chief|director|minister|secretary|clerk|knight|soldier|guard|bodyguard|author|writer|novelist|poet|playwright|journalist|reporter|elder|alchemist|landlady|landlord|lawyer|banker|smith|innkeeper|prefect|seeker|beater|chaser|commentator|auror|astronomer|scientist|scholar|historian|explorer|mercenary|battlemage|steward|commissioner|mayor|bartender|barman|student|undergraduate|graduate|pupil|prince|princess|duke|duchess|earl|viscount|baron|baroness|heir|heiress|instructor|tutor|assistant|house-elf|vampire|dog|puppeteer|messenger|matriarch|patriarch|founder|driver|gardener|tailor|hostess|fisherman|physician|surgeon|editor|magician|mage|wizard|witch|shepherd|monk|lich|swordsman|shifter|morlock|ghost|spider|apprentice|noblewoman|nobleman|orphan|manager|president|principal|lieutenant|major|colonel|head|keeper|master|adventurer|consultant|psychologist|engineer|miner|farmer|blacksmith|hero|villain|programmer|cultivator|swordswoman|ranger|rogue|paladin|cleric|druid|sorcerer|sorceress|warlock|necromancer|chancellor|governor|ambassador|marquis|count|countess|spy master|gang leader|general';
const KIN = 'brother|sister|mother|father|son|daughter|wife|husband|uncle|aunt|cousin|nephew|niece|grandmother|grandfather|grandson|granddaughter|godfather|godson|fiance|fiancee|stepmother|stepfather|mum|dad';
const LAST = new RegExp('^(?:' + WORK + '|' + KIN + ')$', 'i'), IS_KIN = new RegExp('^(?:' + KIN + ')$', 'i');
// Small words that may stand before the role. Anything else has to be a name ("Slytherin", "Night Watch").
const FINE = new RegExp('^(?:' + WORK + '|' + KIN + '|senior|junior|deputy|vice|vice-captain|chief|head|assistant|class|clan|tribe|team|squad|caravan|house|household|school|academy|university|library|clinic|crime|bounty|treasure|private|great|storm|street|sword|war|warrior|ship|ship\'s|gang|guild|tavern|bar|inn|shop|store|bookshop|museum|estate|village|city|town|town\'s|council|police|military|army|navy|royal|noble|fortune|flying|history|combat|magic|potions|charms|herbalism|medicine|hall|bestselling|popular|famous|retired|former|ex|elder|eldest|younger|older|youngest|little|big|twin|half|second|third|fourth|fifth|sixth|golden|black|white|teaching|student|research|transfer|first-year|third-year|exchange|soul|wolf|cat|supreme|external|sect|family|company|bank|newspaper|gossip|sports|girls\'|boys\'|quidditch|spare|self-taught|ancient|undead|personal|lady\'s|carriage|stage|puppet|gu|spirit|beast|blood|dark|high|grand|arch|path|demonic|righteous|fire|water|wood|earth|wind|healing|scarred|young|teenage|girl|boy|branch|temple|palace|hospital)$', 'i');
const JOIN = /^(?:of|at|for|aboard|on|in|to)$/i, SMALL = /^(?:the|a|an|of|and|for|de|von|her|his|their)$/i;
const BAD = /^(?:rank|only|dead|late|fake|false|so-called|unnamed|unknown|new|old|acting|temporary|missing|would-be|supposed|disguised|suspected|captured|I|T|S|U|K|today|yesterday|tomorrow|now|then|again|there|here|too|also|monday|tuesday|wednesday|thursday|friday|saturday|sunday)$/i;
const SHADOW = /\b(?:disguis\w*|alias\w*|pretend\w*|pos(?:es|ed|ing)|cover|persona|puppet|clone|simulacrum|suspect\w*|spy|traitor|secretly|supposed\w*|claim\w*|not|never|no longer|wants?|hopes?|dreams of|dreamed|dreamt|if|would|could|might|may|perhaps|maybe|likely|guess\w*|rumou?r\w*|mistaken|thinks?|believes?|impersonat\w*|fake|imagin\w*|joke\w*|called|calls)\b/i;
const low = s => s.toLocaleLowerCase('en'), cap = s => s && s[0].toLocaleUpperCase('en') + s.slice(1), named = w => /^["“']?\p{Lu}/u.test(w);
const TITLE = /^(?:mr|mrs|ms|miss|the|old|lord|lady|clan|aunt|uncle|professor|sir|dr|gu|yue|elder|leader|young|master|king|queen|prince|princess|captain|big|little|first|gen|madam|madame|number|two|one)\.?$/i;
export function ownNames(person) {
    const label = person.label.replace(/\s*\([^)]*\)/g, ''), words = label.split(/\s+/), own = new Set([low(label)]);
    for (const w of [words[0], words.at(-1)]) if (w.length > 2 && !TITLE.test(w)) own.add(low(w));
    for (const alias of person.aliases || []) {const parts = low(alias).split(/\s+/); if (alias.length < 40 && parts.some(w => own.has(w) || low(label).split(/\s+/).includes(w) && !TITLE.test(w))) own.add(low(alias));}
    return own;
}
// "gamekeeper at Hogwarts (broadcast)" becomes "gamekeeper at Hogwarts". Returns null unless it is only a role.
export function rolePhrase(raw, own = new Set(), proper = new Set()) {
    let text = raw.trim().replace(/^(?:an?|the|one of the|one of|now|still|currently|works as|serves as|working as|acts as)\s+/i, '').replace(/^(?:an?|the)\s+/i, '').replace(/^rank[- ](?:one|two|three|four|five|six|\d)\s+/i, '');
    text = text.split(/[;,(:“"]| — | - |\.(?:\s|$)|\s(?:and|who|which|that|when|while|because|but|since|after|before|whose|where|during|with|under|by|from|as|aged|named|then|until|like|over)\s/i)[0].trim();
    const words = text.split(/\s+/); if (!words[0] || words.length > 10 || /[\d?!/]/.test(text)) return null;
    let end = -1;
    for (let i = 0; i < words.length; i++) {
        const w = words[i].replace(/['’]s$/, ''), bare = low(w);
        if (JOIN.test(w)) break;
        if (BAD.test(w)) return null;
        if (LAST.test(bare)) {end = i; continue;}
        if (FINE.test(bare) || i > 0 && named(w) || i === 0 && named(w) && (/['’]s$/.test(words[0]) || proper.has(bare) || !/(?:s|ed|ing)$/.test(w))) continue;
        return null;
    }
    if (end < 0) return null;
    let next = end + 1, tail = [];
    if (next < words.length) {
        if (!JOIN.test(words[next])) return null;
        if (/^in$/i.test(words[next]) && !/^(?:student|pupil|assistant)$/i.test(words[end])) words.length = next;
        const rest = words.slice(next + 1), known = rest.filter(w => !SMALL.test(w));
        // Where they work has to have a name, or be one plain word: "of the Golden Dream", "at the academy".
        const plain = known.length === 1 && /^(?:academy|school|university|library|clinic|bank|museum|church|palace|hospital)$/i.test(known[0]) && !/^(?:in|on|to)$/i.test(words[next]);
        const good = known.length && (known.every(w => named(w) || FINE.test(w)) && known.some(named) || plain) && !known.some(w => BAD.test(w));
        if (good && !own.has(low(rest.filter(w => !/^the$/i.test(w)).join(' ')))) tail = words.slice(next); else if (IS_KIN.test(words[end])) return null;
    }
    const front = words.slice(0, end + 1), key = low(front.at(-1)).replace('bosun', 'boatswain'), kin = IS_KIN.test(key), owner = front.findIndex(w => /['’]s$/.test(w));
    if (owner >= 0 && own.has(low(front.slice(0, owner + 1).join(' ').replace(/['’]s$/, '')))) return null;
    if (kin && !tail.length && owner < 0) return null;
    // Bare "master", "head", "keeper" and "leader" say nothing until we know of what.
    if (/^(?:master|head|keeper|owner|chief|founder|assistant|major|count|elder|president|cultivator|general)$/.test(key) && front.length === 1 && !tail.length) return null;
    const what = [...front, ...tail].join(' ');
    return {text: cap(what), key, kin, words: front.length + tail.length, placed: !!tail.length || front.some((w, i) => i < end && named(w))};
}
const POST = [[/^(?:clan |tribe |tribal |school |house |team |gang |faction |council |supreme |external |young |deputy |vice |former |family |branch )*(leader|head|chief|captain|founder|commander|president|director|elder|master|prefect|heir|mayor|principal|king|queen|priest|bishop|teacher|detective|officer|guard|librarian|manager|matriarch|patriarch|editor|minister)(?: of)?$/i, r => cap(low(r.kind.replace(/ of$/i, '').replace(/\b(?:clan|tribe|tribal|family|house|faction|team|council|gang) (?=.)/gi, '')))],
    [/^(?:head of house|house head)$/i, () => 'Head'], [/^(?:employee|staff|employer)$/i, () => 'Works for'], [/^(?:member|membership|clan member|clansman|sect member|team member|member of|tribe member|tribesman|affiliation|family member|house member|crew member)$/i, () => 'Member'], [/^(?:player|team player)$/i, () => 'Plays for'], [/^from$/i, () => 'From']];
const TIES = [[/^twins?(?: brother| sister)?$/i, 'Twin of', 3], [/^(?:spouse|husband|wife|married|married couple)$/i, 'Married to', 2.2], [/^(?:(?:older|elder|eldest|younger|youngest|little|big|half)[- ])?(?:siblings?|brothers?|sisters?)$/i, 'Sibling of', 1.7], [/^cousins?$/i, 'Cousin of', 1.5],
    [/^(?:best friend|close friend|friend|friends)$/i, 'Friend of', 1], [/^(?:partner|companion|teammate|housemate|classmate|schoolmate|colleague|crewmate|shipmate)$/i, '', .8]];
const kindOf = r => String(r.kind || '').split(/[,;(/]/)[0].trim(), NOBODY = /^(?:father|mother|attendant|guard|servant|maid|clerk|driver|stranger|boy|girl|man|woman)\b| who |simulacrum|unnamed/i;
const SURE = r => r.label !== 'I' && r.label !== 'U';

// when(locator) gives a number in story order or null; nameOf(id) gives {label, type}.
export function identities(person, {when = () => null, nameOf = () => null, proper} = {}) {
    const own = ownNames(person), facts = person.facts || [], routine = person.routine || [], relations = person.relations || [];
    // An alias list can hold a brother's name by mistake.
    for (const r of relations) {const who = nameOf(r.with); if (who && low(who.label) !== low(person.label)) own.delete(low(who.label));}
    const order = [...new Set([...facts, ...routine, ...relations].map(f => when(f.locator)).filter(n => n != null))].sort((a, b) => a - b);
    const early = n => {if (n == null || order.length < 2) return .4; const i = order.findIndex(c => c >= n); return i < 0 ? 1 : i / order.length;};
    const groups = new Map(), chapter = f => (f.locator || '').replace(/ p[\d-]+$/, '');
    const put = (role, f, weight = 1) => {
        const g = groups.get(role.key) || {...role, rows: []}; groups.set(role.key, g);
        g.rows.push({...role, label: f.label, locator: f.locator, at: early(when(f.locator)), chapter: chapter(f), weight});
    };
    const teach = (text, f) => {const m = /^(?:\S+(?: \S+)? )?teach(?:es|ing) (?:double |all |the )?((?:\p{Lu}\S*)(?: (?:of|the|and|Against|\p{Lu}\S*))*)/u.exec(text); if (!m) return; const what = m[1].replace(/^Double /, '').replace(/[;,.]$/, '').replace(/ (?:of|the|and)$/, ''); if (/Class|Lesson|^Rank|^(?:Year|First|Second|Third)/i.test(what) || nameLike(what)) return; put({text: cap(what) + ' teacher', key: 'teacher', kin: false, words: 3, placed: true}, f);};
    const people = new Set(relations.map(r => nameOf(r.with)).filter(n => n?.type === 'people').flatMap(n => [low(n.label), ...low(n.label).split(/\s+/)])), nameLike = what => people.has(low(what)) || people.has(low(what.split(' ')[0]));
    for (const f of facts) {
        if (!SURE(f) || SHADOW.test(f.what)) continue;
        const is = /^(?:the )?(.{2,40}?)(?: \([^)]*\))? (?:is|was|works as|worked as|serves as|remains) (.+)$/i.exec(f.what);
        if (is && own.has(low(is[1]))) {const role = rolePhrase(is[2].replace(/^(?:titled|styled) /, ''), own, proper); if (role) put(role, f, / was /.test(f.what) ? .7 : 1); teach(f.what, f); continue;}
        const after = /^(.{2,40}?)(?:: | \(|, )(.+)$/.exec(f.what);
        if (after && own.has(low(after[1]))) for (const part of after[2].replace(/\).*$/, '').split(/[,;] /).slice(0, 2)) {const role = rolePhrase(part, own, proper); if (role) put(role, f, .8);}
        const says = /^(\S+(?: \S+)?) teaches /.exec(f.what); if (says && own.has(low(says[1]))) teach(f.what, f);
    }
    for (const r of routine) if (r.what && SURE(r) && !SHADOW.test(r.what)) {const role = rolePhrase(r.what.split(/[;,]/)[0], own, proper); if (role) put(role, r, .7); if (/^teach/i.test(r.what)) teach(r.what, r); const plays = /^plays (?:as )?(.+)$/i.exec(r.what); if (plays) {const part = rolePhrase(plays[1], own); if (part && /^(?:seeker|chaser|beater|keeper|captain)$/.test(part.key)) put(part, r, .7);}}
    const orgs = new Map();
    for (const r of relations) {
        const org = nameOf(r.with); if (!r.kind || !SURE(r) || !org || org.type !== 'groups' || org.kind === 'deity' || [...own].some(n => low(org.label).includes(n))) continue;
        const hit = POST.find(([re]) => re.test(kindOf(r))); if (!hit) continue;
        const word = hit[1]({kind: kindOf(r)}), key = word + '@' + r.with, o = orgs.get(key) || {word, org: org.label, member: word === 'Member', rows: []}; orgs.set(key, o); o.rows.push({label: r.label, locator: r.locator, at: early(when(r.locator)), chapter: chapter(r)});
    }
    const out = [], count = rows => new Set(rows.map(r => r.chapter)).size, start = rows => Math.min(...rows.map(r => r.at)), age = at => at <= .5 ? 1 - 1.3 * at : .08;
    const tell = (text, rows, weight, more = {}) => {
        const n = count(rows), at = start(rows), first = rows.filter(r => r.same !== false).sort((a, b) => a.at - b.at)[0];
        // A late role still counts when it keeps coming back, but only when nothing earlier is known.
        out.push({text, label: first.label, locator: first.locator, n, at, ...more, score: Math.log2(1 + n) * age(at) * weight, late: n >= 2 ? Math.log2(1 + n) * weight : 0});
    };
    for (const g of groups.values()) {
        const bare = r => low(r.text).replace(/\b(?:the|third|fourth|fifth|sixth) /g, '').replace('bosun', 'boatswain').replace(/ (?:on|aboard|at) /, ' of '), same = Map.groupBy(g.rows, bare), often = r => same.get(bare(r)).length;
        const pick = g.rows.map(r => ({r, s: Math.min(1.6, Math.log2(1 + often(r))) + (r.placed ? often(r) > 1 ? 2 : .8 : 0) + (r.words > 1 ? .5 : 0) + r.weight - Math.max(0, r.words - 6) * .4 - (r.at > .5 ? 2 : r.at)})).sort((a, b) => b.s - a.s)[0].r;
        const common = /^gu master$/i.test(pick.text) ? .3 : /^(?:student|pupil|vampire|ghost|dog|witch|wizard|orphan)$/.test(g.key) && pick.words === 1 ? .8 : 1;
        tell(pick.text, g.rows.map(r => ({...r, same: bare(r) === bare(pick)})), (g.kin ? .8 : 1) * (pick.placed ? 1.15 : 1) * common, {kin: g.kin});
    }
    for (const o of orgs.values()) {
        const words = o.org.split(' '), last = low(words.at(-1)), proper = words.length > 1 && words.slice(1).some(named) || /^(?:clan|family|tribe|faction|sect|path|house|gang)$/.test(last);
        const plain = words.length > 1 && !proper || /^(?:Pirates|Vampires|Caravan|Guards|Academy|Ministry|Police|Church|Navy|Military|Students|Merchants)$/.test(o.org);
        const org = /^the /i.test(o.org) ? o.org.replace(/^The /, 'the ') : plain ? 'the ' + (/^(?:invasion|clan|exploration|medicine|upper|lower|secret|city|royal|school|pirates|vampires|caravan|guards|academy|ministry|police|church|navy|military|students|merchants)$/i.test(words[0]) ? low(o.org[0]) : o.org[0]) + o.org.slice(1) : words.length === 1 || /^House |['’]s /.test(o.org) || o.word === 'From' || !(/ of /.test(o.org) || /(?:s|clan|family|tribe|watch|order|sect|council|club|faction|team|school|army|church|path|guild|web|police|group|department|league|association|society|party|nine|house|committee|board|corps|bureau|court|union|alliance|company|temple|abbey|gang|squad|squadron|division|unit)$/.test(last)) ? o.org : 'the ' + o.org;
        if (o.member && plain) continue;
        if (/^(?:Detective|Officer|Guard|Teacher|Librarian)$/.test(o.word)) {tell(o.word + ' ' + (o.word === 'Teacher' ? 'at ' : 'with ') + org, o.rows, .9, {org: true}); continue;}
        tell((/^(?:Works for|Plays for|From)$/.test(o.word) ? o.word : o.word + ' of') + ' ' + org, o.rows, (o.member ? .45 : .9) * (plain ? .7 : 1), {org: true});
    }
    const ties = new Map();
    for (const r of relations) {
        const who = nameOf(r.with), hit = who?.type === 'people' && r.kind && SURE(r) && TIES.find(([re]) => re.test(kindOf(r))); if (!hit || own.has(low(who.label)) || NOBODY.test(who.label)) continue;
        const word = hit[1] || cap(low(kindOf(r))) + ' of', key = word + r.with, less = (who.seen ?? 0) < (person.seen ?? 0) * .8, t = ties.get(key) || {word, who: who.label, w: hit[2] * .33, less: less && !/^(?:Twin|Married)/.test(word), rows: []}; ties.set(key, t); t.rows.push({label: r.label, locator: r.locator, at: early(when(r.locator)), chapter: chapter(r)});
    }
    for (const t of ties.values()) tell(t.word + ' ' + t.who, t.rows, t.w * (count(t.rows) > 1 ? 1 : .6) * (t.less ? .35 : 1), {tie: true, less: t.less});
    const sure = out.filter(o => o.score >= .2).sort((a, b) => b.score - a.score);
    if (sure.length) return sure;
    const again = out.filter(o => o.late * (o.less ? 3 : 1) >= .5).sort((a, b) => b.late - a.late);
    // Whose clan or family they are in stays true however late it is written down.
    return (again.length ? again : out.filter(o => o.org || o.kin)).slice(0, 2);
}
