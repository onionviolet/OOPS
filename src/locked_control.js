// UIV1 / UR62: a control that cannot act right now stays where it is, stays reachable, and says why
// in words when it is clicked or focused. A tooltip may repeat the reason, never hold it alone.
// A native `disabled` button cannot be focused or clicked, so it can answer nothing; a locked control
// uses aria-disabled instead and its owner returns early from its own handler after calling `say`.
// The reason is shown in one polite status line under the control (beside the bar for a tab). It is position:fixed, so
// showing it never moves a neighbour (UR52), and it clears itself.
let line = null, timer = 0, anchorNow = null;

function status() {
    if (line?.isConnected) return line;
    line = document.createElement('small');
    line.id = 'ui_locked_reason'; line.className = 'ui-disabled-reason ui-locked-reason';
    line.setAttribute('role', 'status'); line.setAttribute('aria-live', 'polite'); line.hidden = true;
    document.body.append(line);
    return line;
}

// A tab's reason sits beside its tab bar, on the bar's own row, so it never covers the panel the tab
// opened; anything else sits under its control. Either way it stays inside the viewport.
// A route can be asked through a button that is not drawn (a shortcut, or a tab that forwards to the
// named route): the line goes to the drawn button for the same route instead of the window corner.
function drawn(anchor) {
    if (!anchor?.getClientRects || anchor.getClientRects().length) return anchor;
    const path = anchor.dataset?.panelPath;
    return path ? [...document.querySelectorAll(`[data-panel-path="${path}"]`)].find(e => e.getClientRects().length) ?? null : null;
}

function place(node, target) {
    const anchor = drawn(target);
    const box = anchor?.getBoundingClientRect?.();
    if (!box) { // nothing drawn to sit beside: low and centred, over no control's own place
        node.style.left = '0px';
        node.style.left = `${Math.max(4, Math.round((window.innerWidth - node.offsetWidth) / 2))}px`;
        node.style.top = `${Math.round(window.innerHeight - node.offsetHeight - 64)}px`; return;
    }
    node.style.left = '0px'; // measure the line at full width, not shrink-wrapped against its last place
    const width = node.offsetWidth, room = window.innerWidth - 4 - width;
    const bar = anchor.closest?.('[role="tablist"]');
    if (bar) {
        // Only the anchor's own row, and only inside the bar, so the line never spills into the next column.
        const row = [...bar.children].filter(b => b.getClientRects().length && Math.abs(b.getBoundingClientRect().top - box.top) < 2);
        const end = row.length ? Math.max(...row.map(b => b.getBoundingClientRect().right)) : 0;
        const limit = Math.min(window.innerWidth - 4, bar.getBoundingClientRect().right);
        if (end && end + 8 + width <= limit) { node.style.left = `${Math.round(end + 8)}px`; node.style.top = `${Math.round(box.top)}px`; return; }
    }
    // Under its control, or above it when the control sits on the bottom edge.
    const below = box.bottom + 4, top = below + node.offsetHeight <= window.innerHeight - 4 ? below : Math.max(4, box.top - node.offsetHeight - 4);
    node.style.left = `${Math.round(Math.min(Math.max(4, box.left), Math.max(4, room)))}px`; node.style.top = `${Math.round(top)}px`;
}

/** Show `text` under `anchor` (beside it for a tab) for a few seconds. */
export function sayReason(anchor, text) {
    const node = status(), words = String(text || '').trim();
    if (!words) return;
    if (node.textContent !== words) node.textContent = words;
    node.hidden = false; anchorNow = anchor || null;
    place(node, anchor);
    clearTimeout(timer); timer = setTimeout(() => { node.hidden = true; }, 6000);
}

/** Hide the line when focus leaves a locked control. */
export function clearReason() { clearTimeout(timer); if (line) line.hidden = true; anchorNow = null; }

// A replaced control cannot anchor a fixed confirmation over its successor.
export function clearReasonWithin(host) {
    if (anchorNow && host.contains(anchorNow)) clearReason();
}

/** Lock or unlock a button. A truthy `reason` locks it. Writes only a change. */
export function setLocked(button, reason) {
    const why = reason ? String(reason) : '';
    if (why) {
        if (button.getAttribute('aria-disabled') !== 'true') button.setAttribute('aria-disabled', 'true');
        if (button.dataset.disabledReason !== why) button.dataset.disabledReason = why;
        if (!button.dataset.lockedBound) {
            button.dataset.lockedBound = 'true';
            button.addEventListener('focus', () => { if (button.dataset.disabledReason) sayReason(button, button.dataset.disabledReason); });
            button.addEventListener('blur', clearReason);
        }
    } else {
        if (button.hasAttribute('aria-disabled')) button.removeAttribute('aria-disabled');
        if (button.dataset.disabledReason) delete button.dataset.disabledReason;
    }
}

export const lockReason = button => (button?.getAttribute('aria-disabled') === 'true' ? button.dataset.disabledReason || '' : '');

// One page-wide delegate (element audit UIC103, G9): any locked control that carries its reason in
// `data-disabled-reason` says it on focus or click, even when its owner did not call setLocked, and the
// line dismisses with Esc or a press elsewhere instead of waiting out its timer.
let delegated = false;
export function mountReasonDelegate(doc = document) {
    if (delegated) return; delegated = true;
    const lockedFrom = target => target?.closest?.('[aria-disabled="true"][data-disabled-reason]');
    const say = event => { const node = lockedFrom(event.target); if (node && !node.dataset.lockedBound) sayReason(node, node.dataset.disabledReason); };
    // A fact that used to live only in a hover title (`data-say`) also shows on keyboard focus.
    const sayFact = event => { const node = event.target?.closest?.('[data-say]'); if (node && !lockedFrom(event.target)) sayReason(node, node.dataset.say); };
    doc.addEventListener('focusin', say);
    doc.addEventListener('focusin', sayFact);
    doc.addEventListener('click', say, true);
    doc.addEventListener('keydown', event => { if (event.key === 'Escape' && line && !line.hidden) clearReason(); }, true);
    // The line is pinned to the viewport, so a scroll would leave it over whatever slid under it.
    // Only a scroll that moves the control counts: the Reports log scrolls itself as lines arrive.
    doc.addEventListener('scroll', event => {
        const t = event.target, moved = t === doc || t === doc.documentElement || !anchorNow || t?.contains?.(anchorNow);
        if (!moved || !line || line.hidden) return;
        // Focus can scroll a control into view right after it speaks; follow it while it stays on screen.
        const r = anchorNow?.isConnected ? anchorNow.getBoundingClientRect() : null;
        if (r && r.bottom > 0 && r.top < window.innerHeight) place(line, anchorNow); else clearReason();
    }, {capture: true, passive: true});
    doc.addEventListener('pointerdown', event => { if (line && !line.hidden && !lockedFrom(event.target) && !event.target?.closest?.('[data-say]')) clearReason(); }, true);
}

/** Why Talk and Open wait, and what doesn't have to: the pages under Journal stay open and stop nothing. */
export const busyReason = ({talking = false, working = false} = {}) => talking ? 'Finish the conversation first.'
    : working ? 'Finish your current work first. Looking through the Journal doesn’t stop it.' : 'Finish your current work or conversation first.';

/** Why Crafting is shut: nobody has taught you yet, your hands are busy, or there is no bench here (or you are mid-conversation). */
export const craftingLockWords = (learned, working = false) => learned && working ? 'Finish or stop your current work first.' : learned ? 'No crafting station is available here. Reach one, or finish the conversation first.'
    : 'You haven’t learned to craft yet. Wend will teach you once you clear the rats from the Infested field and tell Old Hesk. He also teaches people who help him: look for his jobs under Village folk.';
