"""Build a Spec Kit release archive with an explicit, portable file layout."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parents[2]
preset = root / "speckit"
version = json.loads((root / "package.json").read_text())["version"]
name = "agent-verification-harness.zip"
url = f"https://github.com/evan-hyer/agent-verification-harness/releases/download/v{version}/{name}"
if f"specify preset add --from {url}" not in (preset / "README.md").read_text(encoding="utf-8"):
    raise SystemExit("Preset README needs the current release URL")
if f'version: "{version}"' not in (preset / "preset.yml").read_text(encoding="utf-8"):
    raise SystemExit("Preset version mismatch")
commands = sorted((preset / "commands").glob("speckit.*.md"))
if len(commands) != 7:
    raise SystemExit("Expected seven command additions")
with ZipFile(name, "w", compression=ZIP_DEFLATED) as archive:
    archive.write(root / "LICENSE", "LICENSE")
    for path in [preset / "preset.yml", preset / "README.md", *commands]:
        archive.write(path, path.relative_to(preset))
with ZipFile(name) as archive:
    if archive.testzip() is not None:
        raise SystemExit("Invalid preset ZIP")
