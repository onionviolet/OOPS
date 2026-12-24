// Injected into the hidden installed WebKit by milestone-acceptance.mjs.
(() => {
    const cfg = globalThis.milestoneAcceptance;
    if (location.pathname !== '/index.html' || self !== top) return;
    const send = payload => fetch('/__harness/report', {method: 'POST', body: JSON.stringify(payload)});
    const RealDate = Date;
    globalThis.Date = class extends RealDate {
        constructor(...args) { super(...(args.length ? args : [cfg.clock])); }
        static now() { return cfg.clock; }
    };
    const errors = [];
    addEventListener('error', event => errors.push(event.message));
    addEventListener('unhandledrejection', event => errors.push(String(event.reason)));
    const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
    const requireThat = (condition, message) => { if (!condition) throw Error(message); };
    const text = el => el.innerText.replace(/\s+/g, ' ').trim();
    const shown = el => el && el.getClientRects().length && getComputedStyle(el).visibility === 'visible';
    const query = selector => document.querySelector(selector);
    const button = (label, selector = 'button') => [...document.querySelectorAll(selector)].find(el =>
        shown(el) && (label.test(text(el)) || label.test(el.getAttribute('aria-label') || '')));
    async function wait(find, label) {
        const until = performance.now() + 20_000;
        while (performance.now() < until) {
            const result = find();
            if (result) return result;
            await delay(30);
        }
        throw Error(`Timed out waiting for ${label}`);
    }
    const control = selector => wait(() => shown(query(selector)) && query(selector), selector);
    const press = async (label, selector) => (await wait(() => button(label, selector), label)).click();
    const act = selector => wait(() => shown(query(selector)) && !query(selector).disabled && query(selector), `enabled ${selector}`);
    const fresh = ['tingen-clerk', 'gu-keeper'].includes(cfg.phase);
    const ready = async () => {
        await wait(() => globalThis.simulationTestHooks &&
            (shown(query('#loading_screen_play_button')) || query('#loading_screen')?.style.visibility === 'hidden'), 'game engine and Play');
        simulationTestHooks.pause();
        if (!fresh && shown(query('#loading_screen_play_button'))) query('#loading_screen_play_button').click();
    };
    const importFile = file => {
        // The native compatibility frame retains the current save on rejection.
        addEventListener('message', event => {
            if (/^save-probe-(ready|result)$/.test(event.data?.type)) {
                send({type: event.data.type, origin: event.origin, ok: event.data.ok});
            }
        });
        const log = new MutationObserver(() => {
            const failure = [...document.querySelectorAll('.message_critical')].find(el => text(el).includes('Import rejected'));
            if (failure) {
                log.disconnect();
                send({type: 'failed', error: text(failure), origin: location.origin, errors}).then(() => fetch('/__harness/exit', {method: 'POST'}));
            }
        });
        log.observe(document.body, {subtree: true, childList: true});
        const transfer = new DataTransfer();
        transfer.items.add(new File([file], 'milestone-save.txt', {type: 'text/plain'}));
        const input = query('#saved_file_input');
        input.files = transfer.files;
        input.dispatchEvent(new Event('change', {bubbles: true}));
    };
    async function exportFile() {
        const create = URL.createObjectURL;
        const click = HTMLAnchorElement.prototype.click;
        let file;
        URL.createObjectURL = function (object) {
            file = object.text();
            return create.call(this, object);
        };
        HTMLAnchorElement.prototype.click = function () {
            // Capture the Export control's Blob without opening a download UI.
            if (!file || !this.download) click.call(this);
        };
        try { (await control('#save_to_file_button')).click(); }
        finally { URL.createObjectURL = create; HTMLAnchorElement.prototype.click = click; }
        requireThat(file, 'Export did not create a file');
        return file;
    }
    const snapshot = () => simulationTestHooks.snapshot();
    const bank = () => simulationTestHooks.project('awayBank');
    const fang = () => {
        const saved = snapshot();
        const player = saved.expansion.actors.player;
        const items = saved.inventories.person.main_character;
        const count = id => items[JSON.stringify({id: `book.ri.lead.${id}`})]?.count ?? 0;
        return {
            minute: saved.expansion.clock, sleeping: saved.is_sleeping === true,
            essence: saved.expansion.simulation.energies.player['book.ri.lead.primeval'].reserve,
            bank: bank().bankedMinutes, stones: count('refinement.primeval_stone'), wine: count('vital.bamboo_wine'),
            roomPaid: player.completed['book.ri.lead.vital.leave'] ?? 0,
            winePaid: player.completed['book.ri.lead.vital.buy_wine'] ?? 0,
            scene: player.facts['book.ri.lead.vital.scene'] ?? 'home',
        };
    };
    async function reports(selector) {
        if (!shown(query(selector))) {
            const named = button(/^Reports\b/);
            if (named) named.click();
            else await panel('messages');
        }
        return text(await control(selector));
    }
    async function readyButton(label) {
        const list = await wait(() => query('#pinned_band_ready_list'), 'Ready now list');
        if (list.matches(':popover-open') && !button(label, '#pinned_band_ready_list button')) list.hidePopover();
        if (!list.matches(':popover-open')) {
            // An open list holds its existing rows. Give the band one render after an action changes them.
            await wait(() => [...list.querySelectorAll('button')].some(el => label.test(el.textContent.trim())), `${label} to arrive in Ready now`);
            (await control('.pinned-band__ready-head')).click();
        }
        return wait(() => button(label, '#pinned_band_ready_list button'), label);
    }
    async function panel(id) {
        const select = await wait(() => [...document.querySelectorAll('#workspace_navigation select')]
            .find(el => [...el.options].some(option => option.value === id)), `${id} panel`);
        select.value = id;
        select.dispatchEvent(new Event('change', {bubbles: true}));
    }
    async function spendEightHours(afterSpend) {
        const initialReports = await reports('#return_digest');
        requireThat(/You were away 8 h/.test(initialReports), 'Reports did not acknowledge the eight-hour gap');
        for (let hours = 8; hours > 0; hours--) {
            document.querySelector('.return-digest-bank-how').open = true;
            (await control('#away_bank_spend')).click();
            await wait(() => !bank().busy && bank().bankedMinutes === (hours - 1) * 60, `bank to spend hour ${9 - hours}`);
            await afterSpend?.(hours - 1);
        }
        return initialReports;
    }
    async function playFangReturn() {
        const before = fang();
        requireThat(before.sleeping && before.essence === 14 && before.bank === 480 && before.stones === 6, `Wrong away return: ${JSON.stringify(before)}`);
        const initialReports = await spendEightHours();
        const rested = fang();
        const digest = text(await control('#return_digest'));
        requireThat(rested.minute - before.minute === 480 && rested.essence === 44 && rested.stones === 6, 'Eight hours should only recover essence and consume the away budget');
        requireThat(/44\/44.*Your sea is full/.test(digest), `Reports did not explain the recovered reserve: ${digest}`);
        (await control('#action_end_div')).click();
        requireThat(!fang().sleeping, 'Wake up kept Fang asleep');
        (await readyButton(/^Go on with your current reserve/)).click();
        await panel('beginning');
        await press(/^Choose Fang Yuan’s search after the rain/);
        const inn = await readyButton(/^Take a room at the inn/);
        const innQuote = text(inn);
        requireThat(/20 min.*needs 2.*primeval stone/i.test(innQuote), `Unexpected inn terms: ${innQuote}`);
        inn.click();
        simulationTestHooks.workTicks(20);
        const wine = await readyButton(/^Buy green bamboo wine/);
        const wineQuote = text(wine);
        requireThat(/5 min.*needs 2.*primeval stone/i.test(wineQuote), `Unexpected wine terms: ${wineQuote}`);
        wine.click();
        simulationTestHooks.workTicks(5);
        const facts = fang();
        requireThat(facts.scene === 'grove' && facts.stones === 2 && facts.wine === 1 && facts.roomPaid === 1 && facts.winePaid === 1,
            `Wrong consequence: ${JSON.stringify(facts)}`);
        await readyButton(/^Set the wine out in the bamboo grove/);
        (await control('#save_button')).click();
        return {route: 'spent eight hours in Reports, paid for a room and wine, reached the grove',
            initialReports, digest, before, rested, facts, innQuote, wineQuote, exportFile: await exportFile()};
    }
    async function playGuWall() {
        const wall = 'book.ri.lead.wall_night';
        const selector = suffix => `[data-structured-action="${wall}.${suffix}"]`;
        await panel('beginning');
        (await act(`[data-structured-extension="${wall}"]`)).click();
        for (const [name, minutes] of [
            ['quote_the_leaves_to_ye', 20], ['set_terms_with_jiang_ya', 8], ['wait_above_the_valley', 25],
            ['offer_the_vine_route', 10], ['refine_the_bear_gu_together', 35], ['read_the_requisition', 10],
            ['plan_the_rank_three_push', 15], ['answer_the_sirens', 20],
        ]) {
            (await act(selector(name))).click();
            simulationTestHooks.workTicks(minutes);
        }
        const holdId = 'hold_the_wall_against_a_bold_wolf';
        const hold = await act(selector(holdId));
        const quote = text(hold.closest('.structured-pack-action') || hold.parentElement);
        const before = fang();
        hold.click();
        const job = snapshot().expansion.simulation.jobs.find(row => row.commandId === `${wall}.${holdId}`);
        const pending = fang();
        requireThat(job && before.essence - pending.essence === 24 && pending.essence === 12, 'The four Gu activations did not reserve 24 essence');
        simulationTestHooks.workTicks(30);
        const after = fang();
        const player = snapshot().expansion.actors.player;
        requireThat(after.essence === 12 && player.completed[`${wall}.${holdId}`] === 1 && player.facts[`${wall}.wall`] === 'essence_below_half_after_first_exchange',
            'The wall exchange did not settle once at the quoted cost');
        await act(selector('recover_off_the_ladder'));
        (await control('#save_button')).click();
        return {route: 'played the wall lead-in and settled the four-activation Gu exchange', quote,
            reserve: {before: before.essence, pending: pending.essence, after: after.essence},
            commandRevision: job.revision, elapsedMinutes: after.minute - pending.minute};
    }
    async function playHarrySchool() {
        await panel('hp');
        const school = await control('#hp_panel');
        const withinSchool = '#hp_panel button';
        const charms = /Attend (?:your first )?Charms/;
        const first = await wait(() => button(/Open your school timetable|Attend (?:your first )?Charms/, withinSchool), 'school timetable or Charms');
        if (/Open your school timetable/.test(text(first))) first.click();
        const classControl = await wait(() => button(charms, withinSchool), 'Charms');
        const classRow = text(classControl.parentElement);
        const before = snapshot().expansion.clock;
        classControl.click();
        simulationTestHooks.workTicks(120);
        const after = snapshot();
        requireThat(after.expansion.clock > before, 'Charms did not advance school time');
        const feather = button(/Cast.*feather/i, withinSchool) || await readyButton(/Cast.*feather/i);
        const featherRow = text(feather.parentElement);
        requireThat(!feather.disabled, 'Attending Charms did not unlock the feather practice');
        requireThat(/School day/.test(text(school)), 'The school day is absent');
        (await control('#save_button')).click();
        return {route: 'attended Charms through the school timetable and opened feather practice', classRow, featherRow,
            elapsedMinutes: after.expansion.clock - before};
    }
    const fangDay = 'book.ri.lead.day';
    async function openFangDay() {
        await panel('beginning');
        (await act(`[data-structured-extension="${fangDay}"]`)).click();
        (await control('#save_button')).click();
        return {route: 'opened Fang’s ordinary day continuation and saved at the academy'};
    }
    async function playFangKitchen() {
        const actions = button(/^Actions$/, '#workspace_pane_navigation button, #workspace_navigation button');
        if (actions) actions.click();
        const kitchen = await control('.daily-powers__kitchen');
        const hand = await act('[data-day-action="hand"] button');
        const quote = text(hand.parentElement);
        requireThat(/6 jin for 1 stone.*15 min/.test(quote), `Wrong hand-cutting price: ${quote}`);
        const before = fang();
        hand.click();
        await act('[data-day-action="hand"] button');
        const active = text(kitchen);
        requireThat(/Stop cutting.*15 min left/.test(active), 'The kitchen card did not show running hand work');
        simulationTestHooks.workTicks(15);
        const after = fang();
        const resolved = snapshot().expansion;
        requireThat(after.stones === before.stones + 1 && after.essence === before.essence &&
            resolved.actors.player.completed[`${fangDay}.sell_meat`] === 1, 'The hand sale did not settle with no essence spent');
        const result = resolved.simulation.knowledge.player[`${fangDay}.sold`]?.value;
        requireThat(/paid a primeval stone for 6 jin/.test(result), 'The day did not keep the settled sale record');
        (await control('#save_button')).click();
        return {route: 'opened Village kitchens, read the ready and running terms, and settled a six-jin sale', quote, active, result,
            elapsedMinutes: after.minute - before.minute, stonesEarned: after.stones - before.stones};
    }
    const kleinLesson = 'lotm.be.lesson.chart';
    async function openKleinOffice() {
        await panel('lotm');
        (await act('#lotm_panel [data-tab="work"]')).click();
        return control('[data-lotm-office-day]');
    }
    async function startKleinLesson() {
        await openKleinOffice();
        const link = await act(`[data-lotm-office-practice-link="${kleinLesson}"]`);
        const quote = text(link.parentElement);
        requireThat(/Learn chart divination from Old Neil.*45 min/.test(quote), `Wrong lesson terms: ${quote}`);
        link.click();
        (await act(`[data-lotm="${kleinLesson}"]`)).click();
        return quote;
    }
    async function playKleinOffice() {
        const quote = await startKleinLesson();
        const before = snapshot().expansion.clock;
        simulationTestHooks.workTicks(45);
        const after = snapshot().expansion;
        requireThat(after.clock - before === 45 && after.simulation.knowledge.player[`divination.${kleinLesson}`], 'The lesson did not settle in 45 minutes');
        (await act('#lotm_panel [data-tab="work"]')).click();
        const recap = text(await control('[data-lotm-office-day]'));
        requireThat(/Pay and rent/.test(recap) && /chart/.test(recap), 'The office lost its pay and rent or lesson recap');
        (await control('#save_button')).click();
        return {route: 'opened Work & merit, studied chart divination with Old Neil and read the office recap', quote,
            elapsedMinutes: after.clock - before};
    }
    function klein() {
        const save = snapshot(), state = save.expansion;
        const player = state.actors.player, notes = state.simulation.knowledge.player;
        return {minute: state.clock, bank: bank().bankedMinutes, purse: save.character.money,
            lessonDue: state.simulation.jobs.find(job => job.commandId === kleinLesson)?.due ?? null,
            lessonAt: notes[`divination.${kleinLesson}`]?.at ?? null,
            chart: notes['book.lotm.div.method.chart']?.stage ?? null,
            rentClosed: save.duties.closed['lotm.rent'], rent: notes['book.lotm.rent.last_payment']?.value ?? null,
            wagePaid: player.facts['book.lotm.wage.paid'] ?? 0, payReceipt: notes['book.lotm.wage.week1']?.value ?? null};
    }
    async function playKleinReturn() {
        const before = klein();
        requireThat(before.bank === 480 && before.lessonDue - before.minute === 45 && before.wagePaid === 0,
            `Wrong Klein return checkpoint: ${JSON.stringify(before)}`);
        await spendEightHours();
        const digest = text(await control('#return_digest'));
        const worked = klein();
        requireThat(worked.minute - before.minute === 480 && worked.lessonAt - before.minute === 45 && worked.chart === 'understood' &&
            worked.rentClosed === before.rentClosed + 1 && before.purse - worked.purse === 147,
        'The eight banked hours did not settle the chart lesson and 147-pence rent');
        requireThat(/Old Neil taught you event charts/.test(digest) && /12 soli 3 pence/.test(digest) && /1 pound 10 soli ready for you/.test(digest),
            `Reports omitted the lesson, rent, or pay: ${digest}`);
        const collect = await readyButton(/^Draw the weekly pay/);
        const payQuote = text(collect);
        collect.click();
        const facts = klein();
        requireThat(facts.purse - worked.purse === 360 && facts.wagePaid === 1 && /1 pound 10 soli/.test(facts.payReceipt), 'The week’s pay did not settle once');
        (await control('#save_button')).click();
        return {route: 'played eight Reports hours, settled the lesson and rent, then collected the week’s pay', digest, worked, facts, payQuote,
            exportFile: await exportFile()};
    }
    const hp = 'book.hp.lead';
    const hpTrain = `${hp}.arrive_school`;
    const hpSorting = `${hp}.sorting`;
    const hpRoutine = `${hp}.summer_routine.keep_household`;
    const hpView = () => simulationTestHooks.project('hp');
    const hpAction = id => `[data-hp="${id}"]`;
    function harry() {
        const saved = snapshot(), state = saved.expansion, player = state.actors.player;
        return {minute: state.clock, bank: bank().bankedMinutes, place: state.simulation.people.player.location,
            patience: saved.levels.person.main_character.skill_xp.Patience,
            routineDue: state.simulation.jobs.find(job => job.commandId === hpRoutine)?.due ?? null,
            routineCompleted: player.completed[hpRoutine] ?? 0, trainCompleted: player.completed[hpTrain] ?? 0,
            sortingCompleted: player.completed[hpSorting] ?? 0, house: player.facts['hp.lead.house'] ?? null};
    }
    async function playHarryAction(id) {
        const current = query(hpAction(id));
        if (shown(current) && !current.disabled) current.click();
        else {
            const step = hpView().arc.next;
            requireThat(step?.id === id, 'Harry’s action is absent from his current story');
            const label = step.label.split(' · ')[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            (await readyButton(new RegExp(`^${label}`))).click();
        }
        const state = snapshot().expansion;
        const job = state.simulation.jobs.find(row => row.commandId === id);
        if (job) {
            simulationTestHooks.workTicks(job.due - state.clock);
            requireThat(simulationTestHooks.clock() === job.due, 'Harry’s action did not complete at its due minute');
        }
    }
    async function startHarryHousehold() {
        if (shown(query('#hero_creation_panel_confirmation'))) query('#hero_creation_panel_confirmation').click();
        requireThat(snapshot()['current location'] === 'Village', 'Harry’s start must begin from an empty game');
        await panel('beginning');
        const lives = await control('select[data-structured-choice="life"]');
        lives.value = hp;
        lives.dispatchEvent(new Event('change', {bubbles: true}));
        (await act('[data-structured-begin="begin"]')).click();
        await panel('hp');
        let stages = 0;
        while (hpView().arc.next?.id !== hpTrain) {
            requireThat(stages < 60 && hpView().arc.next?.id, 'Harry’s household story did not reach the train');
            await playHarryAction(hpView().arc.next.id);
            stages++;
        }
        requireThat(stages === 56 && query(hpAction(hpTrain)).disabled, 'The earned household story did not end with a locked train');
        (await act('[data-hp-summer-action="adopt"]')).click();
        const setup = hpView().summer.remaining - 480;
        requireThat(setup > 120, 'The school term boundary is missing');
        const align = setup % 120;
        if (align) globalThis.advanceTicks(align);
        (await act('[data-hp-summer-action="start"]')).click();
        simulationTestHooks.workTicks(Math.floor(setup / 120));
        const facts = harry();
        requireThat(facts.routineDue - facts.minute === 480 && facts.routineCompleted === 0 && facts.bank === 0, 'The earned household routine is not eight hours from the first term');
        (await control('#save_button')).click();
        return {route: 'earned the Harry household checkpoint through all 56 actions and saved with eight hours left', facts, stages};
    }
    async function playHarryReturn() {
        const before = harry();
        requireThat(before.bank === 480 && before.routineDue - before.minute === 480, 'The household routine or bank did not survive the absence');
        await panel('hp');
        let locked;
        await spendEightHours(async hoursLeft => {
            if (hoursLeft !== 1) return;
            await panel('hp');
            const train = query(hpAction(hpTrain));
            const partial = harry(), remaining = hpView().summer?.remaining;
            requireThat(partial.routineDue - partial.minute === 60 && remaining === 60 && (!shown(train) || train.disabled),
                `The last hour did not retain the term lock: ${JSON.stringify({partial, remaining, trainShown: !!shown(train), disabled: train?.disabled})}`);
            locked = {minutesToTerm: remaining, trainOffered: false};
        });
        const readyForSchool = harry();
        const patienceXp = Math.round(readyForSchool.patience - before.patience);
        requireThat(readyForSchool.minute - before.minute === 480 && readyForSchool.routineCompleted === 1 && patienceXp === 48,
            'The routine did not award 48 Patience XP over eight hours');
        await panel('hp');
        const train = query(hpAction(hpTrain));
        const trainChoice = shown(train) && !train.disabled ? train : await readyButton(/^Take the train to Hogwarts/);
        const trainQuote = text(trainChoice);
        requireThat(/Take the train to Hogwarts.*8 h/.test(trainQuote), `Wrong train terms: ${trainQuote}`);
        await playHarryAction(hpTrain);
        let sortingSteps = 0;
        while (!hpView().school.house) {
            requireThat(sortingSteps < 8 && hpView().arc.next?.id, 'Harry did not reach Sorting');
            await playHarryAction(hpView().arc.next.id);
            sortingSteps++;
        }
        const facts = harry();
        requireThat(facts.house === 'gryffindor' && facts.trainCompleted === 1 && facts.sortingCompleted === 1, 'The train and Sorting did not each settle once');
        (await control('#save_button')).click();
        return {route: 'played eight household Reports hours, unlocked the term, took the train and completed Sorting',
            facts, patienceXp, locked, trainQuote, sortingSteps, exportFile: await exportFile()};
    }
    const itemCount = (save, id) => save.inventories.person.main_character[JSON.stringify({id})]?.count ?? 0;
    function openingFacts(save) {
        const tingen = cfg.phase.startsWith('tingen-clerk');
        return {
            minute: save.expansion.clock,
            money: save.character.money,
            staleBread: itemCount(save, 'Stale bread'),
            ...(tingen ? {name: save.character.name, entry: save.expansion.lotm.entry.method,
                lives: Object.keys(save.continuation.lives).length,
                merit: save.expansion.actors.player.resources['book.lotm.merit.nighthawks.earned'] ?? 0,
                caseFiles: save.expansion.actors.player.completed['book.lotm.merit_case_file_copy'] ?? 0}
                : {start: save.content_packs.structured.startId, stones: itemCount(save, 'book.ri.keeper.stone'),
                    chores: Boolean(save.expansion.simulation.knowledge.player['book.ri.keeper.chore'])}),
        };
    }
    async function playOpening() {
        const tingen = cfg.phase === 'tingen-clerk';
        (await control('#launch_life_choice summary')).click();
        const selector = await control('#launch_life_choice select');
        selector.value = tingen ? 'tingen' : 'book.ri.keeper';
        selector.dispatchEvent(new Event('change', {bubbles: true}));
        const terms = text(query('#launch_life_choice'));
        (await control('#loading_screen_play_button')).click();
        await wait(() => !query('#launch_life_choice'), 'starting choice to finish');
        const before = openingFacts(snapshot());
        requireThat(before.staleBread === 0 && (tingen ? before.name === 'Alfred Miller' && before.money === 480 && before.lives === 1
            : before.start === 'book.ri.keeper.start' && before.money === 0 && before.stones === 3), 'The new game did not start with that life’s belongings');
        let workOffer;
        if (tingen) {
            (await act('[data-nearby-verb="lotm-workroom"]')).click();
            (await act('[data-lotm="book.lotm.report_in"]')).click();
            (await act('#lotm_panel [data-tab="work"]')).click();
            workOffer = await act('[data-lotm="book.lotm.merit_case_file_copy"]');
        } else {
            await panel('beginning');
            workOffer = await act('[data-structured-action="book.ri.keeper.chores"]');
        }
        const workQuote = text(workOffer.parentElement);
        workOffer.click();
        const minutes = tingen ? 30 : 120;
        const queuedAt = snapshot().expansion.clock;
        globalThis.advanceTicks(minutes, {render: true});
        const facts = openingFacts(snapshot());
        requireThat(facts.minute - queuedAt === minutes && (tingen ? facts.caseFiles === 1 && facts.merit - before.merit === 1 : facts.stones === 4 && facts.chores),
            `The first job did not pay according to the local rule: ${JSON.stringify(facts)}`);
        (await control('#save_button')).click();
        return {route: tingen ? 'inherited the Tingen clerk and copied a case file for one merit' : 'began as a Gu keeper and finished house chores for one stone',
            before, facts, minutes, terms, workQuote};
    }
    async function check() {
        await send({type: 'started', phase: cfg.phase, origin: location.origin, imported: sessionStorage.getItem('milestone-imported') === cfg.phase});
        await ready();
        const build = await fetch('/__host/build-state').then(response => response.json());
        const host = globalThis.yairpgHost;
        requireThat(host?.shell === 'tauri' && host.background && host.build === cfg.build && build.frozen && build.serving === cfg.build, 'The installed host is not running the pinned snapshot in the background');
        const script = [...document.scripts].find(el => el.src.includes('/dist/bundle.js?version='));
        requireThat(script?.src.endsWith(cfg.bundleSha256.slice(0, 12)), 'Loaded HTML points to a different game bundle');
        const launched = {build, userAgent: navigator.userAgent, viewport: [innerWidth, innerHeight]};
        if (cfg.file && sessionStorage.getItem('milestone-imported') !== cfg.phase) {
            await send({type: 'file-input', phase: cfg.phase});
            sessionStorage.setItem('milestone-imported', cfg.phase);
            importFile(cfg.file);
            return;
        }
        let outcome;
        if (cfg.phase === 'fang-sleep') {
            const bed = /Sleep in your bed/;
            const sleep = button(bed, 'button, #start_sleeping_div') || await readyButton(bed);
            sleep.click();
            const facts = fang();
            requireThat(facts.essence === 14 && facts.stones === 6 && facts.sleeping && facts.bank === 0, `Wrong sleeping checkpoint: ${JSON.stringify(facts)}`);
            (await control('#save_button')).click();
            outcome = {route: 'started from the earned house save, slept in bed, clicked Save', facts};
        } else if (cfg.phase === 'fang-return') {
            outcome = await playFangReturn();
        } else if (cfg.phase === 'gu-wall') {
            outcome = await playGuWall();
        } else if (cfg.phase === 'harry-school') {
            outcome = await playHarrySchool();
        } else if (cfg.phase === 'fang-kitchen-setup') {
            outcome = await openFangDay();
        } else if (cfg.phase === 'fang-kitchen') {
            outcome = await playFangKitchen();
        } else if (cfg.phase === 'klein-office') {
            outcome = await playKleinOffice();
        } else if (cfg.phase === 'klein-lesson') {
            const quote = await startKleinLesson();
            const facts = klein();
            requireThat(facts.lessonDue - facts.minute === 45 && !facts.chart, 'The chart lesson did not start');
            (await control('#save_button')).click();
            outcome = {route: 'started Old Neil’s chart lesson and saved mid-job', quote, facts};
        } else if (cfg.phase === 'klein-return') {
            outcome = await playKleinReturn();
        } else if (cfg.phase === 'klein-relaunch' || cfg.phase === 'klein-transfer') {
            const facts = klein();
            requireThat(JSON.stringify(facts) === JSON.stringify(cfg.expected), 'The restored lesson, rent, or pay changed');
            await openKleinOffice();
            requireThat(!button(/^Collect your pay|^Draw the weekly pay/), 'The paid week reopened');
            outcome = {route: 'kept the chart lesson, rent and one-time pay', facts};
        } else if (cfg.phase === 'harry-household') {
            if (cfg.file) {
                const facts = harry();
                requireThat(facts.routineDue - facts.minute === 480 && facts.routineCompleted === 0 && facts.bank === 0,
                    'The imported household routine is not eight hours from the first term');
                (await control('#save_button')).click();
                outcome = {route: 'imported the earned household checkpoint and saved with eight hours left', facts};
            } else outcome = await startHarryHousehold();
        } else if (cfg.phase === 'harry-return') {
            outcome = await playHarryReturn();
        } else if (cfg.phase === 'harry-relaunch' || cfg.phase === 'harry-transfer') {
            const facts = harry();
            requireThat(JSON.stringify(facts) === JSON.stringify(cfg.expected), 'The restored household, train or Sorting changed');
            await panel('hp');
            await control('#hp_panel');
            requireThat(!query(hpAction(hpTrain)) && !query(hpAction(hpSorting)), 'The completed train or Sorting reopened');
            outcome = {route: 'kept zero bank, the household routine, the train and Gryffindor placement', facts};
        } else if (fresh) {
            outcome = await playOpening();
        } else if (cfg.phase === 'tingen-clerk-relaunch' || cfg.phase === 'gu-keeper-relaunch') {
            const facts = openingFacts(snapshot());
            requireThat(!query('#launch_life_choice') && JSON.stringify(facts) === JSON.stringify(cfg.expected), 'The saved life did not resume with its paid result');
            outcome = {route: 'resumed the saved life with its first job settled', facts};
        } else {
            const facts = fang();
            requireThat(JSON.stringify(facts) === JSON.stringify(cfg.expected), `Saved consequence changed: ${JSON.stringify(facts)}`);
            await readyButton(/^Set the wine out in the bamboo grove/);
            requireThat(!button(/^(Take a room at the inn|Buy green bamboo wine)/, '#pinned_band_ready_list button'), 'A settled payment reopened');
            query('#pinned_band_ready_list').dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape', bubbles: true}));
            const clock = await wait(() => [...document.querySelectorAll('#reports_dock [data-dock-row="clock"], .scene-calendar')]
                .find(el => shown(el) && /\b23:04\b/.test(text(el))), 'Fang’s 23:04 local time');
            outcome = {route: 'kept time, reserve, bank, stock and one-time costs', facts, clock: text(clock),
                clockSurface: clock.closest('#reports_dock') ? 'Reports' : 'place header',
                fileImported: sessionStorage.getItem('milestone-imported') === cfg.phase};
        }
        await send({type: 'check', ...launched, ...outcome, fileImported: sessionStorage.getItem('milestone-imported') === cfg.phase, errors});
        await fetch('/__harness/exit', {method: 'POST'});
    }
    addEventListener('DOMContentLoaded', () => check().catch(async error => {
        const locationText = query('#location_name')?.innerText;
        const critical = [...document.querySelectorAll('.message_critical')].slice(-3).map(text);
        const readyNow = query('#pinned_band_ready_list')?.textContent.trim().slice(0, 500);
        const kitchen = cfg.phase === 'fang-kitchen' ? ['#basic_character_info_div', '.daily-powers', '.daily-powers__kitchen']
            .map(selector => ({selector, inDocument: !!query(selector), visible: !!shown(query(selector))})) : undefined;
        await send({type: 'failed', error: String(error), stack: error.stack, locationText, critical, readyNow, kitchen, errors});
        await fetch('/__harness/exit', {method: 'POST'});
    }));
})();
