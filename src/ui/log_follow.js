// Whether the reader is at the newest line of a log, kept through changes to the box itself.
// A card above the log or a smaller window shrinks it without moving scrollTop or firing a
// scroll event, so geometry alone would read a follower as scrolled up and stop following.
const NEAR = 24;
export function createLogFollow(box, {ResizeObserver: Observer = globalThis.ResizeObserver} = {}) {
    let pinned = true, width = box.clientWidth, height = box.clientHeight;
    const near = () => box.scrollHeight - box.scrollTop - box.clientHeight < NEAR;
    const resized = () => box.clientWidth !== width || box.clientHeight !== height;
    function record() {
        pinned = near(); width = box.clientWidth; height = box.clientHeight;
    }
    box.addEventListener('scroll', () => {
        // A hidden box has no position to read. A scroll that arrives with a new size is the
        // browser re-snapping or clamping ahead of the observer, so it says nothing about the reader.
        if(box.clientHeight && !resized()) record();
    }, {passive: true});
    if(Observer) new Observer(() => {
        if(!box.clientHeight) return;
        // Fires on size changes only, including a hidden log being shown again.
        if(pinned) box.scrollTop = box.scrollHeight;
        record();
    }).observe(box);
    // Between a size change and the observer's callback, the last known answer stands.
    return {
        following: () => resized() && box.clientHeight && pinned ? true : near(),
        // The game's own jump. Its scroll event can land in the same frame as a size change and be ignored.
        toNewest() { pinned = true; box.scrollTop = box.scrollHeight; },
    };
}
