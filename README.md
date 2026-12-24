# 30-Day Workout Progress Tracker

A simple calendar-style app for tracking a 30-day workout challenge across any number of participants.

- One row per participant, one column per day; click a day to mark a workout done
- Per-participant totals and streaks, plus team completion and a leader card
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

The repository includes a `Dockerfile`, so Coolify can build and run it directly.

1. In Coolify, add a new resource from this Git repository (branch `main`).
2. Set the build pack to **Dockerfile**.
3. Set the exposed port to **3000**.
4. Under **Persistent Storage**, add a volume mount with destination path `/data`.
   Without it the database is wiped on every redeploy.
5. Set a domain and deploy.

No environment variables are needed: the image already sets `PORT=3000` and
`DATA_DIR=/data`. The image has a built-in health check on `/api/health`. Keep it to a
single instance, since the data is one SQLite file.

To try the image locally:

```sh
docker build -t workout-tracker .
docker run -p 3000:3000 -v workout-data:/data workout-tracker
```

## API

| Method | Path | Body |
| --- | --- | --- |
| GET | `/api/challenge` | |
| PATCH | `/api/challenge` | `{ title?, startDate? }` |
| POST | `/api/participants` | `{ name }` |
| DELETE | `/api/participants/:id` | |
| PUT | `/api/participants/:id/days/:day` | `{ done }` |
| POST | `/api/reset` | |
| GET | `/api/events` | server-sent events; a message means "refetch" |

Add more shadcn/ui components with `npx shadcn@latest add <component>`.
