"""Generate the EARLYWISE demo-tour audio with retries and safe resume.

From the frontend directory, run: npm run voiceover
Requires: python -m pip install edge-tts

Each file is named after its words (v-xxxxxxxx.mp3), so editing, adding or moving tour steps only records the lines
that are new or changed. Recordings nothing refers to any more are listed at the end; PRUNE=1 deletes them.
"""
import asyncio
import json
import os
from pathlib import Path

import edge_tts

VOICE = os.environ.get("VOICE", "en-IN-NeerjaNeural")
RATE = os.environ.get("RATE", "-4%")
PITCH = os.environ.get("PITCH", "+3Hz")
FORCE = os.environ.get("FORCE", "").lower() in ("1", "true", "yes")
PRUNE = os.environ.get("PRUNE", "").lower() in ("1", "true", "yes")
MAX_ATTEMPTS = 5

folder = Path("public/voiceover")
lines = json.loads((folder / "narration.json").read_text(encoding="utf-8"))


async def record(item: dict, number: int, total: int) -> bool:
    target = folder / item["file"]
    if target.exists() and target.stat().st_size > 0 and not FORCE:
        print(f"[{number}/{total}] already exists: {target.name}")
        return True

    # Keep incomplete downloads separate from completed MP3 files.
    temporary = target.with_name(target.name + ".part")
    for attempt in range(1, MAX_ATTEMPTS + 1):
        try:
            temporary.unlink(missing_ok=True)
            communicator = edge_tts.Communicate(
                item["text"],
                VOICE,
                rate=RATE,
                pitch=PITCH,
                connect_timeout=30,
                receive_timeout=90,
            )
            await communicator.save(str(temporary))
            if temporary.stat().st_size == 0:
                raise RuntimeError("The service returned an empty audio file")
            temporary.replace(target)
            print(f"[{number}/{total}] recorded {target.name}")
            return True
        except Exception as exc:
            temporary.unlink(missing_ok=True)
            print(f"[{number}/{total}] {target.name}: attempt {attempt}/{MAX_ATTEMPTS} failed: {exc}")
            if attempt < MAX_ATTEMPTS:
                delay = min(3 * 2 ** (attempt - 1), 24)
                print(f"Retrying after {delay} seconds...")
                await asyncio.sleep(delay)
    return False


def unused_recordings() -> list[Path]:
    wanted = {item["file"] for item in lines}
    return sorted(p for p in folder.glob("*.mp3") if p.name not in wanted)


async def main() -> None:
    failed = []
    for i, item in enumerate(lines, start=1):
        if not await record(item, i, len(lines)):
            failed.append(item["file"])
        await asyncio.sleep(0.6)

    old = unused_recordings()
    if old:
        if PRUNE:
            for p in old:
                p.unlink()
            print(f"\nDeleted {len(old)} recording(s) no step uses any more.")
        else:
            print(f"\n{len(old)} recording(s) no step uses any more (for example {old[0].name}). Run with PRUNE=1 to delete them.")

    if failed:
        print(f"\nFailed to record {len(failed)} file(s): {', '.join(failed)}")
        print("Run npm run voiceover again to retry only missing files.")
        raise SystemExit(1)
    print(f"\nDone: {len(lines)} narration entries processed.")


if __name__ == "__main__":
    asyncio.run(main())
