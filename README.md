# Parlivo

Parlivo is a French learning web app with searchable lessons, audio and video practice, and progress tracking. The current course is Français Progressif 2.

The app runs from `index.html` with plain HTML, CSS and JavaScript. No build step is required.

## Study tools

- **Dashboard** resumes the last lesson and shows your last seven days. A streak counts consecutive days with at least one activity. Edit the daily goal to change the default of five. Each distinct quiz question, rated workbook exercise or reviewed card counts once per local calendar day.
- **Quick quiz** offers two extra questions per numbered lesson, mixed sets of five and a retry list. Scores reflect the latest answer to each question. The original workbook uses self-assessment and its own review schedule.
- **Flashcards** accepts your own word pairs or questions saved from quizzes. Review due cards from the dashboard. “Again” makes the card available in the next session. “Got it” schedules it in 1, 3, 7 or 14 days.
- **Lesson notes** can include clickable timestamps when opened from a video. Use the accent buttons to type French characters. Use `/` or `Ctrl + K` to search for a lesson.
- Existing progress opens in the last lesson. Choose **Dashboard** from the sidebar to see the new overview. Activity tracking starts with the upgrade.

## Workbook and feedback

- Under **Exercises**, fill in each numbered field and select **Check answers**. Answer order and examples are explained above each sheet. Accents matter. Capitalization, spacing around apostrophes and most punctuation are ignored. The accent toolbar inserts characters in the last selected field.
- The current pack has 228 automatically scored activities, 63 model comparisons and 74 self-reviewed activities. Model comparisons check wording against reference sentences. They cannot decide whether every different sentence is correct French. Check the original answer book and use **Accept my alternative** if appropriate.
- **Show original correction** also works when studying on paper. Existing answers remain in **Free writing & saved drafts**. Rate the activity under the correction to schedule its next review and count it toward lesson completion.
- **Mistakes** keeps previous misses and lets you retry missed fields. **Analytics** compares first and latest answers per graded field, excluding model comparisons and self-accepted alternatives. Quiz results and workbook ratings are tracked separately. Old quiz scores provide a starting point when earlier attempts are unavailable.
- Export a fresh backup after upgrading to include new drafts, attempts and accepted alternatives.

## Source and private files

- `index.html` and `src/` contain the app and its interface artwork.
- `tools/pack.py` creates and verifies a ZIP using Python 3 and its standard library.
- `resources/` contains the private course catalog, PDF books, video and audio folders, cropped pages, extra quiz bank (`quick.js`) and workbook answer sheets (`workbook.js`). Git ignores this folder and ZIP and RAR archives.

## Restore or deploy

1. Copy `index.html` and `src/` to the destination, keeping them together.
2. Transfer your trusted `resources.zip` separately. Extract it into the directory containing `index.html`. The archive already includes the top-level `resources/` directory.
3. Check that `resources/course.js`, `resources/quick.js`, `resources/workbook.js`, `resources/pages/`, `resources/Videos/` and `resources/Fichiers Audio/` exist. Preserve capitalization and spaces. An older pack without the workbook keys supports free writing only.
4. Open `index.html` locally or serve the directory with a static web server that supports byte ranges for video seeking.

Keep the ZIP outside the web root. For private hosting, restrict access to the entire site, including direct requests to `resources/`. Git ignore rules only affect Git. Do not publish the course without permission. Only use a trusted pack because the browser executes `course.js`.

## Update the archive

Move the existing ZIP to a private backup location and run `python tools/pack.py` from the project root. The script preserves the folder layout and refuses to overwrite an existing archive.

Study progress is stored in your browser separately. Use **Settings & backup** to export and restore your progress when changing browsers, moving the folder or switching to a hosted URL.

Run `node --test tests/workbook.test.cjs` for grading and retry tests. The catalog check also runs when the private workbook keys are installed.
