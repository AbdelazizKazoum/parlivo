# Parlivo

Parlivo is a French learning web app with searchable lessons, audio and video practice, and progress tracking. The current course is Français Progressif 2.

The app runs from `index.html` with plain HTML, CSS and JavaScript. No build step is required.

## Source and private files

- `index.html` and `src/` contain the app and its interface artwork.
- `tools/pack.py` creates and verifies a ZIP using Python 3 and its standard library.
- `resources/` contains the private course catalog, PDF books, video and audio folders, and cropped pages. Git ignores this folder and ZIP and RAR archives.

## Restore or deploy

1. Copy `index.html` and `src/` to the destination, keeping them together.
2. Transfer your trusted `resources.zip` separately. Extract it into the directory containing `index.html`. The archive already includes the top-level `resources/` directory.
3. Check that `resources/course.js`, `resources/pages/`, `resources/Videos/` and `resources/Fichiers Audio/` exist. Preserve capitalization and spaces.
4. Open `index.html` locally or serve the directory with a static web server that supports byte ranges for video seeking.

Keep the ZIP outside the web root. For private hosting, restrict access to the entire site, including direct requests to `resources/`. Git ignore rules only affect Git. Do not publish the course without permission. Only use a trusted pack because the browser executes `course.js`.

## Update the archive

Move the existing ZIP to a private backup location and run `python tools/pack.py` from the project root. The script preserves the folder layout and refuses to overwrite an existing archive.

Study progress is stored in your browser separately. Use **Settings & backup** to export and restore your progress when changing browsers, moving the folder or switching to a hosted URL.
