import {registerDomain} from './domain_registry.js';
import {readPort} from './ui_ports.js';
import {serializeEngineWorld} from './engine_world.js';
import {withLandingEntry} from './effect_host.js';
import {createCapabilityRunsPanel} from './ui/capability_runs.js';
import {CAPABILITY_RUNS} from './capability_runs/index.js';

// Runs register themselves: one src/capability_runs/<id>.js each (scripts/gen_capability_runs.mjs writes the barrel).
const sorted = [...CAPABILITY_RUNS].sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
const runs = Object.fromEntries(sorted.map(d => [d.id, d.run]));
// G6: the home hero sees every run. A lead sees only runs registered for their world.
export const RUN_WORLDS = Object.freeze(Object.fromEntries(sorted.filter(d => d.world).map(d => [d.id, [d.world].flat()])));
export const runShows = (id, world) => !world || world === 'base.frontier' || (RUN_WORLDS[id]?.some(prefix => world.startsWith(prefix)) ?? false);
const empty = () => ({version: 1, runs: {}});
let saved = empty(), ports, panel;

export function configureCapabilityRuns(operations) {
    ports = operations;
}

function validate(slice) {
    if (slice === undefined) return;
    if (!slice || slice.version !== 1 || !slice.runs || typeof slice.runs !== 'object' || Array.isArray(slice.runs)) {
        throw Error('This save has an unsupported capability run record.');
    }
    for (const [id, record] of Object.entries(slice.runs)) {
        if (!Object.hasOwn(runs, id)) throw Error('This save has an unknown capability run.');
        const run = runs[id];
        run.view(run.restore(record));
    }
}

function view(id) {
    const run = runs[id];
    const record = saved.runs[id];
    const active = record !== undefined;
    return {title: run.title, introduction: run.introduction, active, writable: ports?.writable() === true,
        ...(active ? run.view(run.restore(record)) : {})};
}

function commit(id, action) {
    if (!ports?.writable()) throw Error('Continue in the writable game tab.');
    const run = runs[id];
    if (!run) throw Error('Choose a capability run.');
    const current = saved.runs[id];
    const engine = withLandingEntry({entry: 'capability-run'}, () => action === 'begin' && !current ? run.create() : current && action !== 'begin' ? run.act(run.restore(current), action) : null);
    if (!engine) throw Error('That action is unavailable.');
    const previous = saved;
    saved = {...saved, runs: {...saved.runs, [id]: serializeEngineWorld(engine)}};
    let durable = false;
    try { ports.persist(() => { durable = true; }); }
    catch (error) {
        if (!durable) saved = previous;
        throw error;
    }
    // Later-book visits keep their discoveries in the visit, outside the
    // active life's own reports. Other runs still add their usual line.
    if (run.reportResults === false) return;
    const line = run.view(run.restore(saved.runs[id])).result;
    if (line && line !== (current ? run.view(run.restore(current)).result : undefined)) ports.logMessage?.(line, 'notification');
}

registerDomain({id: 'capabilityRuns', initialState: empty,
    save: () => Object.keys(saved.runs).length ? saved : undefined,
    validate, load: slice => {saved = slice ?? empty(); panel?.render();},
    panels: [() => {panel = createCapabilityRunsPanel({runs, read: view, commit, shows: id => runShows(id, readPort('expansion')?.actors?.player?.worldId)});}],
});
