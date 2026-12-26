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
