# 30-Day Workout Progress Tracker

A simple calendar-style app for tracking a 30-day workout challenge across any number of participants.

- One row per participant, one column per day; click a day to mark a workout done
- A free-text goal for each participant
- Per-participant totals and streaks, plus team completion and a leader card
- Phone layout with a one-tap "Today" button per person and a month-style calendar; mark which participant is you to keep your card on top
- Editable title and start date; future days stay locked until they arrive
- A small server stores the data, so everyone can log from their own device and see changes live

Built with React, TypeScript, Vite, Tailwind CSS and shadcn/ui, with an Express + SQLite server.

## Development

Requires Node 22.13 or newer.

```sh
npm install
npm run dev      # API on :3001 and the web app on :5173
npm run lint
```

## Running it for real

```sh
npm run build    # type-check and build the web app to dist/
npm start        # serve the app and the API on one port
```

- `PORT` sets the port (default 3001).
- `DATA_DIR` sets where the SQLite database lives (default `./data`). On a hosting
  platform, point it at a persistent disk or the data is lost on every redeploy.

One deployment holds one shared challenge. There are no accounts: anyone with the
link can add participants and tick days, so share it only with the group.

## Deploying with Coolify

The repository includes a `Dockerfile` and a `docker-compose.yml`.

1. In Coolify, add a new resource from this Git repository (branch `main`).
2. Set the build pack to **Docker Compose** (compose file: `docker-compose.yml`).
3. On the `app` service, set your domain with port 3000, e.g. `https://workouts.example.com:3000`.
4. Deploy.

The compose file declares the `data` volume for the database, so it survives
redeploys without any storage setup. No environment variables are needed. Keep it
to a single instance, since the data is one SQLite file.

If you prefer the **Dockerfile** build pack instead: set the exposed port to 3000 and
add a volume mount at `/data` under Persistent Storage.

To run the same setup on your own machine, at http://localhost:3000:

```sh
docker compose -f docker-compose.yml -f docker-compose.local.yml up --build
```

## iPhone widget

`widget/workout-widget.js` is a Home Screen widget for the free
[Scriptable](https://scriptable.app) app. It asks one participant "Did you do your
workout today?" with ✓ and ✕ buttons, above their totals: workouts, streak, share of
days so far and rank. Beside it, a list of the other participants shows whether
each has logged today and how they're doing overall; in bigger groups it shows how
many have logged today, the leader, and the people ranked right around you. The large size adds the 30-day grid and a leaderboard; the
small size has a single tap target, which answers ✓.

1. Install Scriptable, create a new script and paste the file in.
2. Set `BASE_URL` at the top to your tracker's address.
3. Run it once in the app and pick your name.
4. Add a Scriptable widget to the Home Screen, edit it, and select the script.

iOS only lets a Scriptable widget open something when tapped, so answering briefly
opens Scriptable, saves the answer and returns to the Home Screen. ✓ ticks today in
the tracker; ✕ unticks it and is remembered on that phone only.

iOS refreshes the widget on its own schedule (roughly every 15 minutes or more).

## API

| Method | Path | Body |
| --- | --- | --- |
| GET | `/api/challenge` | |
| PATCH | `/api/challenge` | `{ title?, startDate? }` |
| POST | `/api/participants` | `{ name }` |
| PATCH | `/api/participants/:id` | `{ name?, goal? }` |
| DELETE | `/api/participants/:id` | |
| PUT | `/api/participants/:id/days/:day` | `{ done }` |
| POST | `/api/reset` | |
| GET | `/api/events` | server-sent events; a message means "refetch" |

Add more shadcn/ui components with `npx shadcn@latest add <component>`.
