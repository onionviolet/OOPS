// Explicit capture-to-receipt joins. Filenames or neighboring files alone
// do not establish a capture's date, scope, played build or comparability.
function frame(id,receipt,dir,file,fingerprint,label,description,width=1920,height=1080) {
    return {id,receipt,path:'docs/representations/evidence/'+dir+'/'+file,file,fingerprint,label,description,width,height};
}
function paired(dir,names,fingerprints,labels,descriptions,phase) {
    return ['before','after'].map((id,i)=>frame(id,names[i],dir,`${id}-1920${phase}.png`,fingerprints[i],labels[i],descriptions[i]));
}
function single(scope,one) {
    return {kind:'capture',scope,frames:[one]};
}
export const browserHistories={
    'harry-library': {
        kind:'pair',match:'library',
        scope:'Same Astronomy chart-book setup and library controls at 1920×1080. The newer frame applies the shared workroom row spacing, height and hairline rules. A separate Nox adjustment also changed the game bundle.',
        frames:paired('harry-library-standard-2026-11-26',['harry-library-standard','harry-library-standard'],[
            '11e5e3a8f37f837920ca4d274e1a0bd809df635969f0bc3a8f5d154803eeb7e8',
            '799bc8d52bb06da20eeec669f82f12e1b6fc23069db6d8f733103c02f65aca4e',
        ],['Before the row update','After the row update'],[
            'Library choices and blocked copy reason before the shared row layout.',
            'Shared action height and spacing, with costs and blocked reasons directly below the action.',
        ],''),
    },
    'fang-kitchen': {
        kind:'pair',match:'stylesheet',
        scope:'Same composed kitchen task and running hand cut at 1920×1080. Both the JavaScript bundle and the stylesheet changed between the recorded captures.',
        frames:paired('fang-kitchen-standard-2026-11-26',['fang-kitchen-before','fang-kitchen-after'],[
            '370b10386e69a09b26c59e0badde6bbbfc1658e58edb92f15a84d56c423ef8c9',
            '44d43ea7b7a0d62c810a4c0e1f1922d2e49983034304e9e37cbd904df82af244',
        ],['Before the kitchen board','After the kitchen board'],[
            'Running hand cutting in the earlier kitchen controls.',
            'One Village kitchens panel keeps the methods, timing, blocked reasons and active stop control together.',
        ],'-active'),
    },
    'klein-office': {
        kind:'pair',match:'stylesheet',
        scope:'Same composed Blackthorn start and running office lesson at 1920×1080. The receipts pin the same JavaScript bundle and different stylesheet revisions.',
        frames:paired('klein-office-day-standard-2026-11-26',['klein-office-before','klein-office-after'],[
            'b52b416f62dac63082ef0e9041fe7e391c67fdecdb1fb9e2ce80ce737532c5f6',
            '7e11842b3b21edea328c01a54790b953936cacfc8f211d942a1be33183f62d91',
        ],['Before the office panel update','After the office panel update'],[
            'The same running chart lesson in the previous Work & merit layout.',
            'A framed work panel groups shifts, Seer practice, pay, rent and the active lesson.',
        ],'-active'),
    },
    'fang-first-night':single('Separate desktop capture on a controlled three-piece fixture for the later individual-stone action.',
        frame('piece','fang-stone-desktop','fang-yuan-first-night-2026-11-26','individual-stone-selected-1280.png',
            '6501cd38e7f21edf33623a0c410aacc5cb150d5be452b3269fe1b5e475ac4e1e','Selected stone piece','The chosen partly depleted stone is selected at the draw control.',1280,720)),
    'village-watch-relay':single('The completed watch caption comes from the ordinary native replay linked on this card.',
        frame('watch-completed','village-watch-relay','village-watch-relay-2026-11-25','watch-complete-1920.png',
            '6b4215c15fc03b8e0528825a3b6df119d7db272584c9319e6e8255254a856069','Completed watch','Local life after the earned watch, before the mentor visit.')),
    'tingen-local':single('The exact-close branch of the ordinary local boundary replay, separate from Edwin’s later errands.',
        frame('exact-close','tingen-local-boundaries','lotm-tent-incident-2026-11-25/final-boundaries','exact-close.png',
            '798febf382bdab1be7f9b8d53b5e19066702803ac2f9dff668c35450fc310ee5','Tent at closing','The exact-close branch retains an unobserved incident with the watch unavailable.')),
    'tingen-klein':single('The paid continuation at the tent, distinct from shopping, the free reading and the later market return.',
        frame('paid-round','tingen-klein-closure','lotm-tent-incident-2026-11-25/klein-paid-closure-0675','klein-paid-round.png',
            'cf1ea5bdc15929b4f8843243abcbea0deaf481df57f8e237e9beeae93106b116','Klein’s paid tent round','The clean paid continuation on the tested tent build.')),
    'tingen-clerk-launch':single('The Alfred Miller seat of the fresh launch replay.',
        frame('clerk-work','tingen-clerk-launch','new-game-lives-2026-12-03','tingen-work.jpg',
            'd4330a83f56767432522f2ea4b91fb30cb278ce0674528fc09d59fd8ab7c1c24','Clerk at work','Alfred’s ordinary clerical work after the fresh inherited-life choice.')),
    'ri-gu-keeper-launch':single('The local Gu keeper seat of the fresh launch replay.',
        frame('gu-house','ri-gu-keeper-launch','new-game-lives-2026-12-03','gu-work.jpg',
            'e50e0c653f38d41035aa5aa2b91f798768d579fdfe615fce099129eae08b460d','Gu house work','Local keeper chores on the fresh Gu house route.')),
    'wandering-inn-door':single('One capture of delivery in the replay of Erin’s return from Celum.',
        frame('sample-delivered','wandering-inn-door','wandering-inn-door-2026-12-03','delivered-1536.png',
            '5cfa6b08bf172144015492267964ed8e4a70d8e3b438737aca057a0b7a4b5a3b','Sample delivered',
            'Erin returned through the restored door and handed the sealed sample to Lyonette.',1536,864)),
    'starting-insight':single('Captured from the +1 insight branch after the used-state file Import.',
        frame('insight-imported','starting-insight','cheat-starting-insight-normal-2026-11-25','extra-insight-used-imported.jpg',
            'fa648fa46402f76144a530a2ac12a15ee9ab8a374a59f34916ffda01ebb31b73','Used insight after import','The extra-insight branch after its actual appraisal and file import.')),
    'loaded-dice':single('The historical held-card HIGH branch of the matched native loot replay.',
        frame('high-result','loaded-dice','cheat-loaded-dice-normal-2026-11-25','high-native-result.jpg',
            '3eab1daac453b099c96b017cad02d4007354f4959964eb29e111fa39dc0e9c37','HIGH result','The resolved HIGH case on its tested build, separate from later acquisition work.')),
};
