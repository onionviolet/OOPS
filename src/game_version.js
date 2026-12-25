"use strict";

const game_version = "v0.6";

function get_game_version() {
    return game_version;
}

// OOPS counts its own releases. game_version above is written into saves and decides how old ones load, so it stays apart.
const OOPS_RELEASE = Object.freeze({number: 4, date: "in progress"});

// A build says which release it is only when it is made as that release: OOPS_RELEASE=its number, then npm run build. Any other build is a test version.
function buildName(asked, day) {
    return Number(asked) === OOPS_RELEASE.number ? releaseName()
        : `Test version · ${new Date(day).toLocaleDateString('en-US', {year: 'numeric', month: 'long', day: 'numeric'})}`;
}

/** What this copy of the game calls itself. build.js writes the name in; from source it is a test version of today. */
function versionName() {
    return typeof __OOPS_BUILD_NAME__ === 'string' ? __OOPS_BUILD_NAME__ : buildName(null, Date.now());
}

function releaseName() {
    return `OOPS Release ${OOPS_RELEASE.number} · ${OOPS_RELEASE.date}`;
}

/** The one line under the release on the title page. `older`: the save comes from an earlier version. */
function versionLine(saved, current, older = false) {
    if (!saved || saved === current) return `Version ${current}`;
    return older ? `Updated from ${saved} to ${current} since you last played.`
        : `Your save is from a newer version, ${saved}. Playing it in ${current} is likely to break it.`;
}

export { game_version, get_game_version, OOPS_RELEASE, releaseName, buildName, versionName, versionLine }