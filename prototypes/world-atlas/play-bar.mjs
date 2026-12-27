// The strip above a throwaway game: which choice you came for, where it is, and the way back.
const text = value => String(value ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const script = value => JSON.stringify(value).replaceAll('<', '\\u003c');

// An idea can be played in two places and still have one prepared start: the first one listed.
export function playChoice(choices, idea, asked = '') {
    const rows = choices.filter(row => row.idea === idea), first = rows[0];
    if (!first) return null;
    const wanted = rows.find(row => row.place === asked && asked) || first, caller = !first.title && first.who;
    return {title: first.title || '', back: '/' + (wanted.place ? '?place=' + encodeURIComponent(wanted.place) : ''),
        press: caller ? 'See ' + first.who : '',
        where: caller ? 'Press See ' + first.who + ', under Ready now.' : 'It’s waiting in the middle of the screen.',
        instead: wanted !== first && wanted.title ? '“' + wanted.title + '” has no start of its own yet, so this opens the same idea here.' : ''};
}
// Runs beside the game: past the title screen, then to the row you came for. The line above says the same in words.
function lead(press) {
    const frame = document.querySelector('iframe'), until = Date.now() + 30000;
    // The title screen keeps its size after it is hidden, so size alone says nothing.
    const shown = node => !!node?.checkVisibility({visibilityProperty: true});
    let begun = false;
    const timer = setInterval(() => {
        const page = frame.contentDocument, play = page?.getElementById('loading_screen_play_button');
        if (Date.now() > until) return clearInterval(timer);
        if (shown(play)) { play.click(); begun = true; return; }
        if (!begun) return;
        const buttons = [...page.querySelectorAll('button')].filter(shown), row = press && buttons.find(b => b.textContent.trim().startsWith(press));
        if (press && !row) return buttons.find(b => /^Show \d+ more$/.test(b.textContent.trim()))?.click();
        clearInterval(timer);
        frame.focus();
        if (row) { row.scrollIntoView({block: 'center'}); row.focus({focusVisible: true}); }
    }, 250);
}
export function playPage({save, src, atlasOrigin, idea, choice}) {
    const title = choice?.title || idea?.name || 'A choice from a book';
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>' + text(title) + ' · Throwaway game</title><style>' +
        ':root{color-scheme:dark}*{box-sizing:border-box}body{margin:0;height:100dvh;display:grid;grid-template-rows:auto minmax(0,1fr);background:#151715;color:#e7ebdc;font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}' +
        'header{display:flex;flex-wrap:wrap;align-items:center;gap:2px 24px;padding:6px clamp(14px,2vw,36px);background:#1f221f;border-bottom:1px solid #464d41}' +
        'a{color:#cee7ae;text-underline-offset:4px;display:flex;align-items:center;min-height:44px}a:focus-visible{outline:2px solid #efe196;outline-offset:2px}' +
        'strong{font-weight:600}p{margin:0}.quiet{color:#b6beb0;font-size:14px;margin-left:auto}iframe{display:block;width:100%;height:100%;border:0}' +
        '@media(max-width:700px){header p{flex-basis:100%;font-size:14px}.quiet{margin:0;padding-bottom:4px}}' +
        '</style><body><header><a href="' + text(atlasOrigin + (choice?.back || '/')) + '">‹ Back to the Atlas</a>' +
        '<p><strong>' + text(title) + '.</strong> ' + text([choice?.instead, choice?.where].filter(Boolean).join(' ')) + '</p>' +
        '<p class="quiet">Throwaway game. Your own save isn’t touched.</p></header><script>' +
        (save ? 'if(!localStorage.getItem("save data"))localStorage.setItem("save data",' + script(save) + ');' : '') +
        '</script><iframe title="' + text(title) + ', in a throwaway game" src="' + text(src) + '"></iframe><script>(' + lead + ')(' + script(choice?.press || '') + ')</script></body></html>';
}

// Only the game sees its storage. Send the first decision and the game's own reply
// back to the open reading. No character state or book text crosses this boundary.
function watchDecision(idea, origin) {
    const tell = (type, detail = {}) => parent.postMessage({type, idea, ...detail}, origin);
    const game = document.querySelector('iframe');
    const timer = setTimeout(() => tell('missing'), 25000);
    game.addEventListener('load', () => {
        const doc = game.contentDocument;
        if (!doc) return;
        const check = () => {
            // Start on the game's own readiness signal. A first layout may have
            // a card behind the title screen with every control still inert.
            const play = doc.getElementById('loading_screen_play_button');
            if (doc.documentElement.dataset.startScreen === 'open') {
                if (play && !play.classList.contains('none_display')) play.click();
                return;
            }
            if (doc.documentElement.dataset.startScreen !== 'closed' || doc.getElementById('main_content')?.inert) return;
            const card = doc.querySelector('section[data-idea="' + idea + '"]');
            if (!card?.checkVisibility({visibilityProperty:true}) || !card.querySelector('button[data-return-action]')) return;
            clearTimeout(timer);
            observer.disconnect();
            const panel = card.parentElement;
            // Reports may give a 700px decision only 200px of scrolling room.
            // Lift the real controls into the top layer without moving or cloning
            // them. The game still handles every press and redraws its own reply.
            if (panel.showPopover) {
                const style = doc.createElement('style');
                style.textContent = [
                    '#return_digest .return-digest-waiting:popover-open {position:fixed;inset:0;margin:auto;box-sizing:border-box;',
                    'width:min(660px,96vw);max-height:94dvh;padding:clamp(12px,2.5vw,24px);overflow:auto;overscroll-behavior:contain;',
                    'background:var(--ui-navy,#1d211e);border:1px solid var(--ui-accent,#9db689);text-align:left;line-height:1.45}',
                    '.return-digest-waiting:popover-open::backdrop{background:rgb(6 10 7 / 68%)}',
                    '#return_digest .return-digest-waiting:popover-open button{min-height:44px;text-align:left;padding:7px 10px;line-height:1.35}',
                    '#return_digest .return-digest-waiting:popover-open .atlas-full{display:block;margin:10px 0 0 auto;text-align:center}'
                ].join('');
                doc.head.append(style);
                const full = doc.createElement('button');
                full.className = 'atlas-full';
                full.textContent = 'See the full game';
                full.onclick = () => panel.hidePopover();
                panel.popover = 'auto';
                panel.append(full);
                panel.showPopover();
                panel.addEventListener('toggle', () => {
                    if (!panel.matches(':popover-open')) {
                        full.remove();
                        panel.removeAttribute('popover');
                        card.scrollIntoView({block:'nearest'});
                    }
                });
                new MutationObserver((_, changes) => {
                    if (!panel.matches(':popover-open')) changes.disconnect();
                    else if (!full.isConnected) panel.append(full);
                }).observe(panel, {childList:true});
            } else card.querySelector('button[data-return-action]').scrollIntoView({block:'center'});
            tell('ready');
            doc.addEventListener('click', event => {
                const button = event.target.closest('button[data-return-action]');
                if (!button || button.disabled || button.closest('section')?.dataset.idea !== idea) return;
                const action = button.dataset.returnAction, label = button.innerText;
                // The command replaces the old actions and puts the response before the cards.
                setTimeout(() => {
                    const reply = panel.firstElementChild;
                    if (button.isConnected || reply?.tagName !== 'DIV' || !reply.innerText.trim()) return;
                    const next = panel.querySelector('section[data-idea="' + idea + '"]');
                    const buy = next?.querySelector('[data-return-action=buy]');
                    const cost = buy?.innerText.match(/Costs .+$/s)?.[0] || buy?.innerText;
                    const effect = buy ? (buy.disabled ? 'Out of reach. ' : 'You can buy it now. ') + cost :
                        next?.querySelector(':scope > div:not(.return-digest-options)')?.innerText || '';
                    tell('played', {action, label, reply:reply.innerText, effect});
                });
            }, true);
        };
        const observer = new MutationObserver(check);
        observer.observe(doc.documentElement, {childList:true, subtree:true, attributes:true, attributeFilter:['hidden','style','class','inert','data-start-screen']});
        check();
    });
}

export function readingPage({save, idea, origin}) {
    return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">' +
        '<title>Throwaway life</title><style>body{margin:0;background:#151715}iframe{display:block;width:100%;height:100dvh;border:0}</style>' +
        '<body><script>if(!localStorage.getItem("save data"))localStorage.setItem("save data",' + script(save) + ');</script>' +
        '<iframe title="Play the choice" src="/?ideas=0"></iframe><script>(' + watchDecision + ')(' + script(idea) + ',' +
        script(origin) + ');</script></body></html>';
}
