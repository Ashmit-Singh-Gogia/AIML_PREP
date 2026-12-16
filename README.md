# AIML_PREP · PrepLab

A static AI/ML revision quiz for Chitkara University, 24CSE0301, July–December 2026. Open **index.html** in a browser and select **Start priority round**. The file includes the whole app, styles and 250 questions. There is no installation, API, database or sign-in.

## Publish on GitHub Pages

1. Push the updated project to the repository’s `main` branch.
2. Open [Settings → Pages](https://github.com/Ashmit-Singh-Gogia/AIML_PREP/settings/pages).
3. Under **Build and deployment**, select **Deploy from a branch**, choose **main** and **/docs**, then save. If the site already uses that source, just push the changes.
4. Once the deployment succeeds, use **Visit site**. The expected project URL is [ashmit-singh-gogia.github.io/AIML_PREP/](https://ashmit-singh-gogia.github.io/AIML_PREP/).

The `/docs` folder publishes only the quiz. The repository root also has a working `index.html` for sites already set to **/(root)**. Both folders include a `.nojekyll` file. For a different static host, uploading `index.html` alone is enough. The existing `Practice.html` download still works.

See [GitHub’s publishing source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) for repository eligibility and visibility.

## Practise

- Start with two sets of 25 priority questions, then try any of the 10 topic quizzes or a 30-question mixed mock. The 70/30 lecture blocks guide sampling. Timing, priorities, scoring and sizes are practice settings.
- Use 1–4 to select an option and Enter to check or continue. Open the question counter to revisit skips. The printable formula sheet stays closed during a mock.
- Progress, bookmarks, review queues and deadlines stay in browser storage on the same site. They do not sync across devices. If storage is blocked, the quiz works for the current tab. On a shared device, use **Guest → New guest session** to clear local progress.
- The app grades in the browser. The HTML contains the answer key. Use it for revision only.

## Edit and test the source

Only maintainers who change the app need Node.js 24.12 or newer and npm. From the project directory run

```sh
npm ci
npm test
```

The test command validates the bank, checks TypeScript, builds the three identical HTML files and runs the scoring and browser simulation tests. Commit the generated files alongside source edits. Use `npm run build` to regenerate them without running the test suite. The optional `npm run test:layout` checks rendering in local Chrome.

The ten UTF-8 files under `bank/` contain one pipe-separated question per row. Fields are ID, priority flag, concept, stem, four options, answer letter, explanation and difficulty. Keep question IDs and source option order stable. The importer creates option IDs before shuffling. Priority counts live in `shared/topics.ts`. The validator compares topics E and C with the original appendix in `AIML-Quiz-Prompt.md`.
