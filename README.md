# PrepLab · AI/ML exam prep

For Chitkara University 24CSE0301, July–December 2026. These are original practice questions. The 70/30 lecture blocks guide sampling. Timing, priorities, mock size and scoring are practice settings. The course handout specifies a 30-mark MCQ component covering CLO 1–5.

## Practise immediately

Open **Practice.html** in a modern browser and select **Start priority round**. This standalone guest edition needs no installation or network. It contains all 250 questions. Progress stays in this browser. File storage varies by browser, so keep the same file path and browser or use the local server below for more reliable storage.

Complete the two 25-question sets, practise the recommended topics, then try a mixed mock. The 30-question mock is available at any time. Use 1–4 and Enter, or tap the options. Open the question counter to revisit skips. The formula sheet is printable outside an active mock. Use the guest menu to clear local progress on a shared device.

## Full app with accounts

Use Node.js 24.12 or newer with npm. From this project directory run

```sh
npm ci
npm run migrate
npm run seed
npm run build
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173). SQLite defaults to `.local/practice.db`. No credentials are needed. First launch can create and populate an empty database automatically. To develop, run `npm run dev` instead of starting the production server. It watches the frontend build. Refresh the page after changes and restart for server changes.

- **Sign in → Create an account** uses a username and a password of at least 10 characters. Guest progress stays separate and returns after sign-out. Sign out before leaving a shared computer.
- Each account has private attempts and bookmarks. A shared topic URL such as [classification](http://127.0.0.1:4173/#topic/C) opens the recipient’s own quiz. Share the hosted domain for access from other devices.
- Unique coverage counts distinct questions with graded choices. Blank items stay in review. Priority progress counts checked or submitted items in those sets. An attempt’s elapsed time includes time away. A mock’s deadline survives reloads and expiry is applied on the next access if the app is closed.
- Argon2id hashes passwords. The jsonwebtoken library signs and verifies expiring, revocable sessions in HttpOnly SameSite cookies. The database stores a digest of the cookie. The server derives the account from the session, checks a progress version before saving and grades signed-in mocks. Guest grading runs locally. This is a revision tool with a shared bank, unsuitable for proctored exams.

## Database and deployment

For PostgreSQL with a local server and an existing role that can create databases, run

```sh
createdb aiml_practice
cp .env.example .env
```

Set `DATABASE_URL=postgresql://localhost:5432/aiml_practice` in `.env`, adding your local role and password if required. For an existing database use its connection string and skip creation. Run `npm run migrate` and `npm run seed`, then restart. The schema and upserts are repeatable. Changing the database selects a separate set of accounts.

To host the full app, provision a Node host with PostgreSQL and HTTPS. Set `HOST=0.0.0.0`, the provider’s `PORT`, `DATABASE_URL`, `APP_ORIGIN` to the exact public HTTPS origin without a trailing slash, `SECURE_COOKIES=true` and a persistent random `SESSION_SECRET` generated with `openssl rand -hex 32`. Without the variable, local runs generate `.local/session.key`. Keep the signing key private. Run the full installation commands above and forward requests to Express. Serve only through Express. Keep the project root, database, environment files and guest HTML outside the public static directory. Static hosts can serve the guest copy alone.

## Checks and content

- `npm run validate` checks the 10 topic files, appendix fidelity, both priority sets (18/7 and 17/8) and 100 mock draws (21/9).
- `npm run typecheck` checks TypeScript. `npm run build` validates, type-checks, builds the React app into `dist/` and regenerates `Practice.html`.
- `npm test` builds first, then runs scoring, arithmetic, HTTP, session isolation and simulated DOM flows. These use temporary in-memory SQLite databases.
- `npm run test:layout` runs an additional rendering and overflow check in local Chrome at 360 and 1440 pixels. For a nonstandard path set `CHROME_BIN` to the executable.

The ten UTF-8 files in `bank/` have one pipe-separated row per question, ordered as ID, priority flag, concept, stem, four options, answer letter, explanation and difficulty. The importer assigns stable option IDs before shuffling. Keep source option order stable. The first flagged picks per topic fill set 1 according to `shared/topics.ts`. After editing, run `npm test`, reseed and restart the server. The E and C rows are checked against the original appendix.
# AIML_PREP
