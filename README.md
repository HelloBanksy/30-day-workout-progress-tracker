# 30-Day Workout Progress Tracker

A simple calendar-style app for tracking a 30-day workout challenge across any number of participants.

- One row per participant, one column per day; click a day to mark a workout done
- Per-participant totals and streaks, plus team completion and a leader card
- Editable title and start date; future days stay locked until they arrive
- Data is saved in the browser (localStorage) — no backend

Built with React, TypeScript, Vite, Tailwind CSS and shadcn/ui.

## Development

```sh
npm install
npm run dev      # start the dev server
npm run build    # type-check and build to dist/
npm run lint
```

Add more shadcn/ui components with `npx shadcn@latest add <component>`.
