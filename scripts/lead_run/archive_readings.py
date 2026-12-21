"""Local, incremental archive of private Atlas readings. Run from the project root."""
import argparse
import hashlib
import json
import os
from datetime import datetime, timezone
from pathlib import Path
import tempfile
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[2]
WAVE = ROOT / ".local/atlas-wave-1212"
LIBRARY = ROOT / "docs/research/novels"
STORE = ROOT / "docs/research/reader-audit-2026-12-11/private/reading-archive"
STAGES = ("layers", "depth", "arc", "books", "checks", "echo", "anchor", "lunaWatch",
          "terraWatch", "cueWatch", "extension", "links", "trials", "middle", "witness", "gaps")


def digest(data):
    return hashlib.sha256(data).hexdigest()


def paths():
    """Keep private data and reader receipts separate from game profiles and browser sessions."""
    folders, sources = set(), {}
    for stage in STAGES:
        folder = WAVE / stage
        plan = folder / "plans.json"
        if not plan.exists():
            continue
        for item in folder.iterdir():
            if item.suffix in (".json", ".mjs", ".zsh", ".jsonl") and item.is_file():
                yield item, None
        for item in (folder / "out").glob("*.jsonl"):
            yield item, None
        for job in json.loads(plan.read_bytes())["jobs"]:
            for shard in job.get("shards", []):
                source = Path(shard["shard"]).resolve()
                if not source.is_relative_to(LIBRARY) or "private" not in source.parts:
                    raise ValueError("Unexpected source location")
                sources[source] = shard["hash"]
                folders.add(source.parent)
    yield from sources.items()
    for folder in sorted(folders):
        for item in folder.iterdir():
            if item.is_file() and ("v18_" in item.name or "aw1212" in item.name) and item.suffix in (".jsonl", ".json"):
                yield item, None
    for file in ("scripts/lead_run/archive_readings.py", "scripts/lead_run/reading_trials.mjs",
                 "scripts/lead_run/reading_layers.mjs", "scripts/lead_run/genre_profiles.mjs",
                 "scripts/lead_run/openai_batch.mjs", "scripts/lead_run/batch_lib.mjs",
                 "prototypes/world-atlas/canvas-board.mjs", "prototypes/world-atlas/canvas-readings.mjs",
                 "prototypes/world-atlas/creator-canvas.mjs", "src/lotm_bakery_customer.js",
                 "src/hp_library_work.js", "src/book_world_hp_lead_domain.js", "src/ui/hp_library_work.js",
                 "src/gu_keeper_cooperation.js", "src/world_packs/book_gu_keeper_insight_moth.js",
                 "prototypes/world-atlas/atlas-preview.mjs", "prototypes/world-atlas/reader-dossier-view.mjs",
                 "tests/atlas_reading_uses.test.js", "tests/hp_library_work.test.js", "tests/hp_library_work_browser.cjs",
                 "docs/representations/evidence/atlas-reading-uses-2026-12-13.json",
                 "docs/representations/evidence/gu-keeper-moth-2026-12-13.json",
                 "docs/representations/evidence/harry-library-practice-2026-12-13.json",
                 "docs/representations/evidence/tingen-edwin-last-minute-2026-12-13.json",
                 "docs/audits/ATLAS_TO_PLAY_2026-12-12.md", "docs/audits/WORLD_ATLAS_ROADMAP_2026-12-10.md",
                 "docs/gm/USER_VISION_LOG_2026-12.md",
                 "src/lotm_tent_incident.js", "tests/lotm_bakery_customer.test.js",
                 "tests/atlas_reading_layers.test.js", "tests/lotm_edwin_errand_browser.mjs",
                 "docs/research/reader-audit-2026-12-11/GRANT_CONTINUATION_2026-12-13.md",
                 "docs/research/reader-audit-2026-12-11/FIVE_LAYERS_2026-12-13.md"):
        yield ROOT / file, None
    for name in ("campaign/ledger.json", "campaign/queue.json", "run.json", "review.json",
                 "coverage.md", "close-receipts.json", "channel-cards.json", "brief/amended.json",
                 "brief/recovered-boundaries.json", "account.mjs", "review.mjs", "close-receipts.mjs",
                 "use/entry.log", "use/tests.log", "use/final-browser.log", "use/replay/result.json",
                 "use/current-contrast.log", "use/entry.mjs", "use/current-contrast.cjs", "use/browser.mjs",
                 "links/last-minute2/result.json", "links/browser2.log", "links/browser3.log", "follow-coverage.mjs", "links/edwin.log", "links/tests.log", "trials/tests.log", "trials/browser.log"):
        if (WAVE / name).is_file():
            yield WAVE / name, None


def read_index(path):
    index = json.loads(path.read_bytes())
    if index["format"] != "atlas-private-readings/1":
        raise ValueError("Unknown archive")
    return index


def verify(index, destination=None):
    packs = {}
    for name, row in index["files"].items():
        if Path(row["pack"]).name != row["pack"] or Path(name).is_absolute() or ".." in Path(name).parts:
            raise ValueError("Invalid archive path")
        packs.setdefault(row["pack"], []).append((name, row["sha256"]))
    if destination:
        destination.mkdir(mode=0o700, parents=True, exist_ok=False)
    for pack, rows in packs.items():
        with ZipFile(STORE / pack) as z:
            for name, expected in rows:
                data = z.read(name)
                if digest(data) != expected:
                    raise ValueError("Changed archive member " + name)
                if destination:
                    target = destination / name
                    target.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
                    with target.open("xb") as out:
                        out.write(data)
    print("Verified", len(index["files"]), "files in", len(packs), "packs")


def create():
    stamp = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%S.%fZ")
    indexes = sorted(STORE.glob("*.manifest.json"))
    previous = read_index(indexes[-1])["files"] if indexes else {}
    entries = {}
    pack = stamp + ".zip"
    with tempfile.TemporaryDirectory(dir=STORE) as scratch:
        temp = Path(scratch)
        with ZipFile(temp / pack, "x", compression=ZIP_DEFLATED, compresslevel=1) as z:
            for path, expected in paths():
                name = path.relative_to(ROOT).as_posix()
                if path.is_symlink() or not path.resolve().is_relative_to(ROOT):
                    raise ValueError("Unexpected link " + name)
                data = path.read_bytes()
                sha = digest(data)
                if expected and sha != expected:
                    raise ValueError("Source changed " + name)
                if previous.get(name, {}).get("sha256") == sha:
                    entries[name] = previous[name]
                else:
                    z.writestr(name, data)
                    entries[name] = {"sha256": sha, "pack": pack}
        if any(row["pack"] == pack for row in entries.values()):
            os.rename(temp / pack, STORE / pack)
        index = {"format": "atlas-private-readings/1", "startedUTC": stamp, "files": entries}
        verify(index)
        name = stamp + ".manifest.json"
        (temp / name).write_text(json.dumps(index, sort_keys=True))
        os.rename(temp / name, STORE / name)
        print(name)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("mode", choices=["save", "verify", "restore"])
    args = cli.parse_args()
    os.umask(0o077)
    STORE.mkdir(parents=True, exist_ok=True)
    if args.mode == "save":
        create()
    else:
        index = read_index(sorted(STORE.glob("*.manifest.json"))[-1])
        verify(index, STORE / ("restored-" + index["startedUTC"]) if args.mode == "restore" else None)
