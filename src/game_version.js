"use strict";

const game_version = "v0.6";

function get_game_version() {
    return game_version;
}

// OOPS counts its own releases. game_version above is written into saves and decides how old ones load, so it stays apart.
const OOPS_RELEASE = Object.freeze({number: 1, date: "December 24, 2026"});

function releaseName() {
    return `OOPS Release ${OOPS_RELEASE.number} · ${OOPS_RELEASE.date}`;
}

export { game_version, get_game_version, OOPS_RELEASE, releaseName }