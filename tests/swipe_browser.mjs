// node tests/swipe_browser.mjs [PICTURES_DIR]
// Can a finger scroll the page? Real swipes on an emulated phone, on the page as it is served (which a phone draws 980 wide
// and shrinks) and on the same page with a viewport line. Also what must not change: a swipe that starts on a button never
// presses it, a slider still slides, a long press still opens the row's menu, a panel heading still drags while the layout is edited.
// Runs this folder's source in memory: no build, no port, and a throwaway browser profile. ROOT=FOLDER checks another copy.
import {existsSync, mkdirSync, readFileSync, statSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import esbuild from 'esbuild';

const {launchChrome} = createRequire(import.meta.url)('../scripts/ui_helpers.cjs');
const root = path.resolve(process.env.ROOT || path.resolve(import.meta.dirname, '..')), pictures = process.argv[2];
if (pictures) mkdirSync(pictures, {recursive: true});
const life = JSON.parse(readFileSync(process.env.SAVE || path.join(root, 'tests/fixtures/village-watchcraft-ready.json'), 'utf8'));
for (const [id, count] of [['Fresh bread', 1], ['Rough wood log', 3], ['Old pickaxe', 1], ['Old shovel', 1], ['Rat pelt', 12], ['Wool', 1], ['Glass bottle', 2], ['Tree sap', 1], ['Iron ore', 6], ['Coal', 4]])
    life.inventories.person.main_character[JSON.stringify({id})] ??= {count};
life.availabilities.trader.villageTrader = 1; // the elder has already pointed you to Dunstan's shop
const save = JSON.stringify(life);
const built = await esbuild.build({absWorkingDir: root, stdin: {contents: 'import "./src/main.js"; import "./src/ui/upstream_data_viewer.js";', resolveDir: root, sourcefile: 'browser-entry.js'},
    bundle: true, minify: true, platform: 'browser', target: 'es2022', format: 'esm', write: false, outfile: path.join(root, 'dist/bundle.js'), logLevel: 'error'});
const bundle = Buffer.from(built.outputFiles.find(f => f.path.endsWith('.js')).contents);
const types = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webp': 'image/webp'};

const browser = await launchChrome(), failures = [];
try {
    const sizes = [[393, 852, false], [393, 852, true], [360, 780, true]].filter((_, i) => !process.env.ONLY || process.env.ONLY === String(i));
    for (const [width, height, line] of sizes) {
        const size = `${width}x${height}${line ? '-full-size' : ''}`, errors = [];
        const context = await browser.newContext({viewport: {width, height}, screen: {width, height}, hasTouch: true, isMobile: true, deviceScaleFactor: 3, serviceWorkers: 'block'});
        await context.route('**/*', route => {
            const url = new URL(route.request().url()), name = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname), file = path.join(root, name);
            if (url.hostname !== '127.0.0.1') return route.abort();
            if (name === '/dist/bundle.js') return route.fulfill({contentType: 'text/javascript', body: bundle});
            if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) return route.fulfill({status: 404, body: ''});
            if (line && name === '/index.html') return route.fulfill({contentType: 'text/html', body: readFileSync(file, 'utf8').replace(/<head[^>]*>/, '$&<meta name="viewport" content="width=device-width, initial-scale=1">')});
            return route.fulfill({contentType: types[path.extname(file)] || 'application/octet-stream', body: readFileSync(file)});
        });
        await context.addInitScript(raw => { if (!localStorage.getItem('save data')) localStorage.setItem('save data', raw); }, save);
        const page = await context.newPage(); page.on('pageerror', e => errors.push(e.message)); page.setDefaultTimeout(20000);
        const cdp = await context.newCDPSession(page), wait = ms => page.waitForTimeout(ms);
        const check = (ok, what) => { console.log(ok ? 'ok  ' : 'FAIL', size, what); if (!ok) failures.push(`${size}: ${what}`); };
        const picture = async name => { if (pictures) await page.screenshot({path: path.join(pictures, `${name}-${size}.png`)}); };
        await page.goto('http://127.0.0.1:8799/?test_hooks=1');
        const play = page.locator('#loading_screen_play_button'); await play.waitFor({state: 'visible', timeout: 120000});
        await page.evaluate(() => window.simulationTestHooks?.pause()); await play.tap({timeout: 60000}); await wait(2000);
        const {W, H} = await page.evaluate(() => ({W: innerWidth, H: innerHeight})), scale = W / width;
        const finger = (type, x, y) => cdp.send('Input.dispatchTouchEvent', {type, touchPoints: type === 'touchEnd' ? [] : [{x, y}]});
        // A finger that goes from here to there and rests a moment before it lifts, so nothing glides on.
        const drag = async (x, y, dx, dy, held = 0) => {
            await finger('touchStart', x, y); if (held) await wait(held);
            for (let i = 1; i <= 8; i++) { await finger('touchMove', x + dx * i / 8, y + dy * i / 8); await wait(12); }
            await wait(60); const scrolled = await page.evaluate(() => !!window.__moved?.has('the page')); await finger('touchEnd'); await wait(160); return scrolled;
        };
        const up = 128 * scale;
        const rest = at => page.evaluate(async at => {
            for (const e of document.querySelectorAll('*')) if (e.scrollTop) e.scrollTop = 0;
            scrollTo({top: at * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant'});
            await new Promise(ok => requestAnimationFrame(() => requestAnimationFrame(ok)));
            window.__moved = new Set(); window.__clicks = [];
            if (!window.__watching) { window.__watching = true;
                document.addEventListener('scroll', e => window.__moved.add(e.target === document ? 'the page' : e.target.closest('[data-module]')?.dataset.module || e.target.id || e.target.className), true);
                document.addEventListener('click', e => window.__clicks.push(e.target.textContent.trim().slice(0, 30)), true); }
        }, at);
        const where = (x, y) => page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y), m = e?.closest('[data-module],#return_panel'); return `${m?.dataset.module || m?.id || ''}:${(e?.id || e?.className || e?.tagName || '').toString().slice(0, 24)}`; }, [x, y]);

        // 45 spots. Each must move something: a list that has more to show, or else the page.
        const spots = async name => {
            let page_ = 0, list = 0; const dead = [], room = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
            for (const at of [0, .3, .6]) for (const fy of [.25, .4, .55, .7, .85]) for (const fx of [.1, .5, .9]) {
                await rest(at); const x = fx * W, y = fy * H, on = await where(x, y); await drag(x, y, 0, -up);
                const moved = await page.evaluate(() => [...window.__moved]);
                if (moved.includes('the page')) page_++; else if (moved.length) list++; else dead.push(on);
            }
            // A page that all fits on the screen has nowhere to go.
            check(!dead.length || room < 20, `${name}: ${Math.round(room)} px to scroll, 45 spots swiped, ${page_} moved the page, ${list} moved a list with more to show, ${dead.length} moved nothing${dead.length ? ' (' + [...new Set(dead)].slice(0, 6).join(', ') + ')' : ''}`);
        };
        await picture('page'); await spots('the village');

        // Only swiping up and down the middle: does it get to the foot of the page and back to the top?
        const travel = async (name, dir) => {
            let swipes = 0, still = 0; const at = () => page.evaluate(() => [scrollY, document.documentElement.scrollHeight - innerHeight, window.__moved.size]);
            for (; swipes < 80 && still < 4; swipes++) { const [y0, max] = await at(); if (dir > 0 ? y0 >= max - 2 : y0 <= 2) break; await page.evaluate(() => window.__moved.clear()); await drag(W / 2, H * (dir > 0 ? .8 : .35), 0, -dir * H * .4); still = (await at())[2] ? 0 : still + 1; }
            const [y, max] = await at(); check(dir > 0 ? y >= max - 2 : y <= 2, `${name}: ${swipes} swipes, page at ${Math.round(y)} of ${Math.round(max)}`);
        };
        await rest(0); await travel('to the foot of the page', 1); await picture('foot'); await travel('back to the top', -1);
        await page.evaluate(() => { window.__same = true; }); await rest(0); await drag(W / 2, H * .3, 0, H * .5); await wait(1200);
        check(await page.evaluate(() => window.__same === true && ['contain', 'none'].includes(getComputedStyle(document.documentElement).overscrollBehaviorY)), 'pulling down at the top doesn’t reload the game');

        // A swipe that starts on something you can press scrolls, and presses nothing.
        const middle = (selector, words = '') => page.evaluate(([selector, words]) => {
            const e = [...document.querySelectorAll(selector)].find(e => e.checkVisibility({visibilityProperty: true}) && new RegExp(words).test(e.textContent)); if (!e) return null;
            e.scrollIntoView({block: 'center'}); return new Promise(ok => setTimeout(() => { const b = e.getBoundingClientRect(); ok({x: b.left + b.width / 2, y: b.top + b.height / 2, hit: e.contains(document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2))}); }, 120));
        }, [selector, words]);
        const state = () => page.evaluate(() => JSON.stringify([document.getElementById('main_content').dataset.centerTask, document.getElementById('main_content').dataset.placeTab, document.querySelectorAll('details[open]').length, document.querySelector('#row_context_menu')?.hidden]));
        for (const [what, selector, words] of [['a person', '.workspace-module button', '^\\W*Dunstan'], ['a panel’s Expand', '.workspace-module-header button', 'Expand'], ['a row in your bag', '.inventory_item_control', ''], ['a fold', '.workspace-module summary', '']]) {
            await rest(0); const spot = await middle(selector, words); if (!spot?.hit) { check(false, `found ${what}`); continue; }
            const before = await state(); await page.evaluate(() => { window.__moved.clear(); window.__clicks = []; });
            await drag(spot.x, spot.y, 0, await page.evaluate(() => scrollY < document.documentElement.scrollHeight - innerHeight - 200) ? -up : up); let r = await page.evaluate(() => [[...window.__moved], window.__clicks]);
            check(r[0].length > 0 && !r[1].length && await state() === before, `a swipe that starts on ${what} scrolls and presses nothing (moved ${r[0].join(', ') || 'nothing'}; pressed ${r[1].join(', ') || 'nothing'})`);
        }

        // A long press still opens the row's own menu.
        await rest(0); const row = await middle('.inventory_item_control'); await cdp.send('Input.synthesizeTapGesture', {x: row.x, y: row.y, duration: 1000, gestureSourceType: 'touch'}); await wait(300);
        check(await page.evaluate(() => document.querySelector('#row_context_menu')?.hidden === false), 'a long press on a row opens its menu'); await page.keyboard.press('Escape');

        // While the layout is edited, a heading still drags its panel, and the page scrolls beside it.
        await page.evaluate(() => document.querySelector('[data-workspace-action="edit-layout"]').click()); await wait(600);
        const order = () => page.evaluate(() => [...document.querySelectorAll('.workspace-module')].filter(e => e.checkVisibility()).map(e => e.dataset.module));
        for (const what of ['heading', '↕ handle']) {
            await rest(0); const was = await order(), from = await page.evaluate(async what => {
                const settle = () => new Promise(ok => setTimeout(ok, 200)), shells = [...document.querySelectorAll('.workspace-module')].filter(e => e.checkVisibility() && getComputedStyle(e).position !== 'sticky');
                for (const shell of shells) {
                    const header = shell.querySelector('.workspace-module-header'); header.scrollIntoView({block: 'center'}); await settle();
                    const b = header.getBoundingClientRect(), handle = header.querySelector('.workspace-drag-handle').getBoundingClientRect(), y = b.top + b.height / 2;
                    // somewhere on the heading that is no button
                    const x = what === 'heading' ? Array.from({length: 40}, (_, i) => b.left + b.width * (i + .5) / 40).find(x => { const e = document.elementFromPoint(x, y); return header.contains(e) && !e.closest('button,input,select,summary,details,a'); }) : handle.left + handle.width / 2;
                    const drop = [.88, .86, .83, .8, .76, .72, .68, .64, .6, .28, .32, .36, .4, .44].map(f => f * innerHeight).find(to => { const m = document.elementFromPoint(x, to)?.closest('.workspace-module'), r = m?.getBoundingClientRect(); return m && m !== shell && shells.includes(m) && (to > y ? to > r.top + r.height * .6 : to < r.top + r.height * .4); }); // past the middle, or it drops back where it was
                    if (x && drop) return {x, y, drop, id: shell.dataset.module};
                }
                return null;
            }, what);
            if (!from) { check(false, `editing the layout, found a ${what} to drag`); continue; }
            await page.evaluate(() => window.__moved.clear()); const scrolled = await drag(from.x, from.y, 0, from.drop - from.y); await wait(300); const now = await order();
            check(now.indexOf(from.id) !== was.indexOf(from.id) && !scrolled, `editing the layout, dragging a panel by its ${what} moves the panel and not the page (${from.id}: place ${was.indexOf(from.id) + 1} to ${now.indexOf(from.id) + 1})`);
        }
        await picture('editing'); await page.evaluate(() => document.querySelector('[data-workspace-action="edit-layout"]').click()); await wait(400);

        // A slider slides.
        await page.locator('#options_button').tap(); await wait(800);
        const slider = await page.evaluate(() => { const e = [...document.querySelectorAll('input[type=range]')].find(e => e.checkVisibility({visibilityProperty: true}) && !e.disabled); if (!e) return null; e.dataset.tried = '1'; for (const block of ['center', 'end', 'start', 'nearest']) { e.scrollIntoView({block}); const b = e.getBoundingClientRect(); if (document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === e) break; } return new Promise(ok => setTimeout(() => { const b = e.getBoundingClientRect(), f = (e.value - e.min) / (e.max - e.min); ok({x: b.left + 8 + f * (b.width - 16), y: b.top + b.height / 2, w: b.width, f, value: e.value, id: e.id}); }, 200)); });
        if (!slider) check(false, 'found a slider');
        else { await drag(slider.x, slider.y, (slider.f > .5 ? -.4 : .4) * slider.w, 0); const now = await page.evaluate(() => document.querySelector('[data-tried]').value); check(now !== slider.value, `a finger moves a slider (${slider.id}: ${slider.value} to ${now})`); }
        await page.locator('#options_button').tap(); await wait(400);

        // The other places a finger spends its time.
        const press = (selector, words) => page.evaluate(([selector, words]) => { const e = [...document.querySelectorAll(selector)].find(e => e.checkVisibility() && new RegExp(words).test((e.ariaLabel || '') + ' ' + e.textContent)); e?.click(); return !!e; }, [selector, words]);
        const steps = async (name, list, arrived) => { for (const [selector, words] of list) { if (!await press(selector, words)) return check(false, `${name}: found ${words}`); await wait(700); } check(await page.evaluate(arrived), `${name} is open`); await picture(name.replace(/ /g, '-')); await spots(name); };
        await steps('a shop', [['button', '^\\W*Dunstan'], ['button', 'Talk with Dunstan'], ['.dialogue_trade', '']], () => document.getElementById('main_content').dataset.centerTask === 'trade');
        await page.evaluate(() => { change_location({location_id: 'Village'}); change_location({location_id: 'Infested field'}); }); await wait(900);
        await steps('a fight', [], () => document.getElementById('main_content').dataset.layoutContext === 'combat' || /Combat in progress|Withdraw/.test(document.getElementById('main_content').textContent));
        check(!errors.length, `no page errors ${errors.slice(0, 2).join('; ')}`);
        await context.close();
    }
} finally { await browser.close(); }
console.log(failures.length ? `\n${failures.length} failed` : '\nA finger can scroll the page.');
process.exit(failures.length ? 1 : 0);
