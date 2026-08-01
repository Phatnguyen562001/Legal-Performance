# Legal Performance Tracker

A modern (Notion/Jira/Linear-style) performance tracker for a Legal & Compliance
Officer — tasks, subtasks, business-hours time tracking, per-task-type
analytics, and dashboards. Built with React + Vite + Tailwind CSS. Data is
stored in Netlify Database and restored automatically when the app starts.

## Project structure

```
├── index.html                 Vite HTML entry
├── package.json
├── vite.config.js
├── tailwind.config.js
├── postcss.config.js
├── drizzle.config.ts           Database migration configuration
├── db/
│   ├── schema.ts               Drizzle schema for application data
│   └── index.ts                Netlify Database client
├── netlify/
│   ├── database/migrations/    Deploy-time database migrations
│   └── functions/storage.ts    Storage API used by the React app
├── netlify.toml                Netlify build + SPA redirect config
└── src/
    ├── main.jsx                 React entry point
    ├── App.jsx                  Root component: routing between views, task CRUD
    ├── index.css                Tailwind directives, fonts, print styles
    ├── lib/
    │   ├── constants.js          Priorities, statuses, colors, storage keys
    │   ├── timeUtils.js          Date/business-hours engine, period & per-type stats
    │   └── storage.js            Database-backed persistence hook
    ├── data/
    │   └── seedData.js           Demo categories + tasks shown on first load
    └── components/
        ├── ui.jsx                 Badge, ProgressBar, StatCard, EmptyState, Field...
        ├── Layout.jsx              Sidebar + TopBar
        ├── TaskModal.jsx           Create/edit task (details, subtasks, time log)
        ├── FilterBar.jsx           Task list filters
        ├── TasksViews.jsx          Table / Kanban / Calendar views
        ├── DashboardView.jsx       Overview KPIs
        ├── AnalyticsView.jsx       Charts, Monthly/Quarterly period switch
        ├── TaskTypesView.jsx       Per-subcategory performance breakdown
        ├── SettingsView.jsx        Holidays + Category/Subcategory manager
        └── PrintReport.jsx         Printable table used for "Export PDF"
```

## Requirements

- Node.js 18+ and npm

## Local development

```bash
npm install
netlify dev --port 8889
```

Opens the app at `http://localhost:8889` with the storage function and
Netlify Database available locally.

## Production build

```bash
npm install
npm run build
```

This produces a fully static, deployable bundle in `dist/`. Preview it
locally with:

```bash
npm run preview
```

## Deploying to Netlify

`netlify.toml` is already configured with `command = "npm run build"` and
`publish = "dist"`, plus a catch-all redirect so client-side routing
(if you add any) doesn't 404 on refresh. Three ways to deploy:

### Option A — Connect a Git repository (recommended)

1. Push this project to a GitHub/GitLab/Bitbucket repo.
2. In Netlify: **Add new site → Import an existing project** → pick the repo.
3. Netlify reads `netlify.toml` automatically (build command `npm run build`,
   publish directory `dist`). Click **Deploy**.
4. Netlify's build servers have internet access and will run `npm install`
   and `npm run build` for you — no local build needed.

### Option B — Netlify CLI

```bash
npm install
npm install -g netlify-cli
netlify deploy --build --prod
```

## Data & persistence

Tasks, subtasks, categories, task types, holidays, theme preference and
analytics configuration are stored in Netlify Database. The browser restores
them through the `/api/storage` function on startup, and each application
mutation is persisted automatically. To reset to the sample dataset, use
**Settings → Reset to demo data** inside the app.
