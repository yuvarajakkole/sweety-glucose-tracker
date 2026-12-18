# Sweety - blood glucose tracker

Sweety is a small web app where a person records up to four blood glucose readings a day and
looks at daily, month-to-date and monthly reports.

- **API:** Node.js + Express, PostgreSQL, `pg` for queries
- **Auth:** bcrypt password hashing, JWT for the session
- **Client:** React (Vite), plain CSS, no UI framework

```
server/                 Express API
  db/schema.sql         tables, constraints, indexes
  scripts/migrate.js    applies the schema
  scripts/seed.js       demo user with sample readings
  src/domain/           slots, validation rules, report date ranges (pure functions)
  src/services/         database work
  src/routes/           HTTP layer
  tests/                Jest + Supertest
client/                 React app
```

## Demo and verification

On 18 December 2026, **35 of 35 server tests passed** across four suites and the
Vite production build succeeded. [View the full Jest output](docs/tests.txt).

### From readings to a daily report

The screenshots show the local demo account with synthetic readings. After
[logging in](docs/login.png), you can add a reading or edit an existing entry.

![Dashboard with the reading form and four entries for 18 December](docs/dashboard.png)

For 18 December, the dashboard shows **100** fasting, **184** after breakfast,
**155** after lunch and **180** after dinner, all in mg/dl. The daily report
and `GET /api/reports/daily?date=2026-12-18` agreed on all four results.

| Readings | Lowest | Highest | Average |
| ---: | ---: | ---: | ---: |
| 4 | 100 mg/dl | 184 mg/dl | 154.8 mg/dl |

You can check the rounding by hand. The four values total 619, so the mean is
619 ÷ 4 = 154.75 mg/dl, displayed as **154.8 mg/dl**.

<img src="docs/daily.png" width="800" alt="Daily report showing the four readings and their summary">

To repeat this check with a fresh seed, select a populated date under **Reports**
and choose **Daily**. Compare the summary with that day's rows. The seed dates
and values can differ from this example.

### What the tests checked

| Suite | Passed | Examples |
| --- | ---: | --- |
| [Authentication](server/tests/auth.test.js) | 7/7 | Password hashing, invalid credentials, requests without a token |
| [Readings](server/tests/readings.test.js) | 8/8 | Editing, deletion, pagination, blocking access to another user's readings |
| [Reports](server/tests/reports.test.js) | 10/10 | Average rounding, empty reports, month boundaries across years |
| [Validation](server/tests/validation.test.js) | 10/10 | Values at 40 and 600 mg/dl, duplicate slots, four readings per day |

After setup, confirm that `TEST_DATABASE_URL` points to a separate test database.
The suite clears its tables between tests. Run these commands from the project root
to see individual results and rebuild the client.

```bash
npm test --workspace server -- --verbose --detectOpenHandles
npm run build
```

## Requirements

- Node.js 18 or newer (built and tested on Node 22)
- PostgreSQL 13 or newer, running locally

## Setup

### 1. Install dependencies

Run this once in the project root. It installs both the API and the client, because they are
npm workspaces.

```bash
npm install
```

### 2. Create the databases

The app needs one database and the tests need a second, separate one.

```bash
createdb sweety
createdb sweety_test
```

With `psql` instead:

```sql
CREATE DATABASE sweety;
CREATE DATABASE sweety_test;
```

### 3. Create the env file

```bash
cp .env.example .env
```

Then edit `.env`. The two values you will almost certainly need to change are
`DATABASE_URL` (and `TEST_DATABASE_URL`) and `JWT_SECRET`. Every variable is described in
`.env.example`.

### 4. Create the tables

```bash
npm run migrate
```

This runs `server/db/schema.sql`. It is safe to run more than once.

### 5. Seed a demo account (optional but recommended)

```bash
npm run seed
```

It creates `demo@sweety.app` / `Demo@1234` with about two months of sample readings, so the
reports have something to show straight away. Running it again resets that user's readings.

### 6. Run it

```bash
npm run dev
```

That starts both processes:

- API on http://localhost:4000
- Client on http://localhost:5173

Open http://localhost:5173. Vite proxies `/api` to the API, so there is no CORS setup needed
in development. You can also run them separately with `npm run dev:server` and
`npm run dev:client`.

For a production-style run, `npm run build` builds the client into `client/dist`, and the API
serves that folder when it exists, so everything runs on port 4000 as one process.

### 7. Run the tests

```bash
npm test
```

The tests use `TEST_DATABASE_URL` and truncate that database between test cases, so point it at
a throwaway database and not at your app database.

## All scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | API and client together |
| `npm run dev:server` | API only, with `node --watch` |
| `npm run dev:client` | Vite dev server only |
| `npm run migrate` | Applies `server/db/schema.sql` |
| `npm run seed` | Creates or resets the demo account |
| `npm test` | API tests (Jest + Supertest) |
| `npm run build` | Builds the client into `client/dist` |

## API

All reading and report routes need `Authorization: Bearer <token>`.

| Method | Route | Purpose |
| --- | --- | --- |
| `POST` | `/api/auth/register` | `{ name, email, password }` -> `{ token, user }` |
| `POST` | `/api/auth/login` | `{ email, password }` -> `{ token, user }` |
| `GET` | `/api/auth/me` | The logged-in user |
| `GET` | `/api/readings?page=1&limit=20` | Paged list, newest day first |
| `POST` | `/api/readings` | `{ date, slot, value }` |
| `PUT` | `/api/readings/:id` | `{ date, slot, value }` |
| `DELETE` | `/api/readings/:id` | Deletes one reading |
| `GET` | `/api/reports/daily?date=YYYY-MM-DD` | Selected day, with each reading and slot |
| `GET` | `/api/reports/month-to-date?date=YYYY-MM-DD` | 1st of the month to the selected date |
| `GET` | `/api/reports/monthly?date=YYYY-MM-DD` | The whole previous calendar month |
| `GET` | `/api/meta` | Slot list and value limits, used by the client |

Slots are `morning` (Morning (fasting)), `after_breakfast`, `after_lunch` and `after_dinner`.

A failed validation returns `400` with `{ errors: [{ field, message }] }`. A rule that depends on
readings already stored (a slot already taken, or four readings already logged) returns `409`
with `{ message }`, because it is a clash with existing data rather than a malformed field.

## Validation rules

| Rule | Message |
| --- | --- |
| Value is required | Please enter a glucose value. |
| Whole number, 40 to 600 mg/dl | Value must be between 40 and 600 mg/dl. |
| One reading per slot per day | You already have an After lunch reading for this date. |
| At most 4 readings a day | You can add only 4 readings per day. |
| No future dates | Date cannot be in the future. |

The rules live in `server/src/domain/readings.js` as pure functions, so they are unit tested
without a database. The same module feeds the client's slot list through `/api/meta`, so the two
cannot drift apart.

## Reports

| Report | Range | Example (selected 15 Oct 2026) |
| --- | --- | --- |
| Daily | The selected date | 15 Oct 2026 |
| Month to date | 1st of the month to the selected date | 1 Oct - 15 Oct 2026 |
| Monthly | The whole previous month | 1 Sep - 30 Sep 2026 |

Each report returns `count`, `highest`, `lowest` and `average` (rounded to one decimal), plus the
list of readings for the daily report. With no readings in range, `count` is `0` and the three
figures are `null`; the UI shows an empty state instead of zeros.

## Notes

Assumptions I made where the brief left room:

- **Dates are calendar days, not timestamps.** A reading belongs to a date and a slot, so
  everything is handled as `YYYY-MM-DD`. Postgres `DATE` values are cast to text on the way out,
  so a reading saved on the 17th never shows up as the 16th because of a timezone.
- **"Today" is the server's local day.** It is the clock that decides whether a date is in the
  future. A per-user timezone would be the next step if this were multi-region.
- **The 4-a-day cap is checked before the slot clash.** Once all four slots are used, "you can
  add only 4 readings per day" is the more useful message. The slot rule is what a user hits on
  a partly filled day.
- **Sessions are JWTs kept in `localStorage`.** Simple and stateless, which suits a small app.
  HttpOnly cookies with refresh tokens would be the safer choice for a real product.
- **Reading ownership is enforced in SQL**, not in JavaScript: every query filters on the logged
  in `user_id`, so one account can never read or change another's readings.
- **The unique index is the real guarantee** behind one-reading-per-slot. The API checks first to
  give a friendly message, and translates the constraint error if two requests race.
- **Deleting a reading frees its slot** for that day, so a mistake is easy to correct.
- **No Docker file.** I would rather not ship a compose file I have not run here.

What I would do with more time:

- Frontend tests with React Testing Library around the reading form and the report panels.
- A line chart of the month, since a table of numbers hides trends.
- A doctor role that can view the reports of patients assigned to it.
- Redis caching for report summaries, cleared whenever a reading changes.
- Refresh tokens and HttpOnly cookies instead of a long-lived JWT in `localStorage`.
- Soft deletes and an audit trail, which matter for anything health related.
