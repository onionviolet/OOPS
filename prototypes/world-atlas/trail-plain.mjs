/** Ordinary moments come from raw reading notes, the signs from written lines. Side by side in the first
 *  reading that difference would give the signs away, so only notes that read as a sentence about someone
 *  doing something are used, lightly cleaned. Everything else is left out rather than reworded. */
const VERBS = new Set(`is are was were has have had does did do can could will would must might goes went gets got gives gave
takes took makes made says said tells told sees saw hears heard finds found thinks thought knows knew comes came
leaves left keeps kept holds held brings brought buys bought sells sold sends sent sits sat stands stood runs ran
falls fell feels felt loses lost wins won pays paid meets met reads writes wrote speaks spoke begins began breaks broke
wears wore hides hid drinks drank eats ate sleeps slept wakes woke teaches taught fights fought throws threw catches caught
flies flew rides rode swears swore steals stole forgets forgot forgives forgave becomes became lets let puts put cuts cut hits hit
rises rose shows showed`.split(/\s+/));
const NOT_VERBS = /^(years|months|weeks|days|hours|minutes|points|times|always|perhaps|towards|less|its|his|this|as|thus|across|hundred|red)$/;
const PLACE = /\b(room|hall|corridor|path|classroom|dormitory|street|building|shop|tower|field|forest|house|city|village|mountain|valley|cave)\b/i;
const PLACED = /^(is|are|was|were|has|had|stands|stood|sits|lies|lay)$/;
const NOTE_WORDS = /\b(ids?|inferred|duration|measure|source|note:|unnamed|mentioned|chapter|paragraph)\b/i;

const isVerb = word => VERBS.has(word) || (/^[a-z]{3,}(ed|s)$/.test(word) && !/(ous|ss)$/.test(word) && !NOT_VERBS.test(word));

/** The cleaned sentence, or '' when the note should not be shown. */
export function plainMoment(text, names) {
    const line = text.trim().replace(/\s*\([^()]*\)\.?$/, '').replace(/\s+/g, ' ').split(';')[0];
    if (/[;:()[\]/=]|c\d+p\d+/.test(line) || NOTE_WORDS.test(line)) return '';
    const words = line.replace(/[.,!?"“”]/g, '').split(' ');
    if (words.length < 4 || words.length > 24 || !/^[A-Z]/.test(line)) return '';
    const bare = words.map(word => word.replace(/['’]s?$/, ''));
    const someone = names.has(bare[0]) || /^(The|A|An|He|She|They|His|Her|Two|Three|One|Nobody|Everyone|Someone|Mr|Mrs|Ms|Dr|Professor)$/.test(words[0]);
    if (!someone) return '';
    // The verb should come soon after whoever the sentence is about.
    let start = 1;
    while (names.has(bare[start]) && start < 4) start++;
    const at = words.slice(start, start + 5).findIndex(word => isVerb(word));
    if (at < 0) return '';
    const verb = words[start + at], before = words.slice(0, start + at).join(' ');
    if (PLACED.test(verb) && PLACE.test(before)) return '';
    // "Field defrosted by someone" is a caption, not a sentence.
    if (/ed$/.test(verb) && words[start + at + 1] === 'by') return '';
    return /[.!?]$/.test(line) ? line : line + '.';
}

/** Every part of every known name, so "Harry" and "Potter" both count. */
export const nameWords = people => new Set(people.flatMap(person => person.name.split(/\s+/)).filter(word => /^[A-Z]/.test(word)));
