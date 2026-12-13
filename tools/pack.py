"""Bundle the private course folder for extraction beside index.html."""

from pathlib import Path
from zipfile import ZIP_STORED, ZipFile


def main():
    root = Path(__file__).resolve().parents[1]
    resources = root / "resources"
    if not (resources / "course.js").is_file():
        raise SystemExit("Missing resources/course.js. Restore the course pack first.")

    archive = root / "resources.zip"
    if archive.exists():
        raise SystemExit("Move or rename the existing resources.zip before repacking.")

    # Audio, video and WebP files are already compressed.
    with ZipFile(archive, "x", compression=ZIP_STORED) as bundle:
        for path in sorted(resources.rglob("*")):
            if path.is_file() and not path.is_symlink():
                bundle.write(path, path.relative_to(root))

    with ZipFile(archive) as bundle:
        damaged = bundle.testzip()
        if damaged:
            raise SystemExit(f"Archive verification failed for {damaged}")
        print(f"Verified {len(bundle.namelist())} files in {archive.name}")


if __name__ == "__main__":
    main()
