"""Writes the latest.json an installed copy of Sinai reads to find an update.

    python3 latest_json.py <folder of installers and .sig files> <tag> <download address>

Each system gets the installer the updater installs, with that file's signature. The Mac build
is universal, so one file serves both kinds of Mac.
"""

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

# The end of an installer's name, and the systems it updates. The first key of a system is the
# one the updater uses by default; the second names the kind of installer.
PLATFORMS = [
    ("-setup.exe", ["windows-x86_64", "windows-x86_64-nsis"]),
    (".msi", ["windows-x86_64-msi"]),
    (".app.tar.gz", ["darwin-aarch64", "darwin-x86_64", "darwin-aarch64-app", "darwin-x86_64-app"]),
    (".AppImage", ["linux-x86_64", "linux-x86_64-appimage"]),
]


def manifest(folder: Path, tag: str, base: str, now: datetime) -> dict:
    platforms = {}
    for ending, keys in PLATFORMS:
        for signature in sorted(folder.glob(f"*{ending}.sig")):
            installer = signature.name.removesuffix(".sig")
            entry = {"signature": signature.read_text().strip(), "url": f"{base}/{installer}"}
            for key in keys:
                platforms[key] = entry
    if not platforms:
        raise SystemExit(f"No signed installers in {folder}")
    return {
        "version": tag.removeprefix("v"),
        "notes": f"Sinai {tag.removeprefix('v')}",
        "pub_date": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "platforms": platforms,
    }


def check() -> None:
    import tempfile

    with tempfile.TemporaryDirectory() as name:
        folder = Path(name)
        for file in ["Sinai_0.2.0_x64-setup.exe", "Sinai_0.2.0_x64_en-US.msi", "Sinai.app.tar.gz"]:
            (folder / file).write_text("installer")
            (folder / f"{file}.sig").write_text(f"sig of {file}\n")
        (folder / "Sinai_0.2.0_android.apk").write_text("not updated this way")
        out = manifest(folder, "v0.2.0", "https://x/v0.2.0", datetime(2027, 1, 2, tzinfo=timezone.utc))
        assert out["version"] == "0.2.0"
        assert out["pub_date"] == "2027-01-02T00:00:00Z"
        windows = out["platforms"]["windows-x86_64"]
        assert windows == {"signature": "sig of Sinai_0.2.0_x64-setup.exe", "url": "https://x/v0.2.0/Sinai_0.2.0_x64-setup.exe"}
        assert out["platforms"]["windows-x86_64-msi"]["url"].endswith(".msi")
        assert out["platforms"]["darwin-x86_64"] == out["platforms"]["darwin-aarch64"]
        assert "linux-x86_64" not in out["platforms"]
    print("latest_json: ok")


if __name__ == "__main__":
    if sys.argv[1:] == ["--check"]:
        check()
    else:
        folder, tag, base = sys.argv[1:4]
        print(json.dumps(manifest(Path(folder), tag, base, datetime.now(timezone.utc)), indent=2))
