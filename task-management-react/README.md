# Task & Project Management Client

React 18 dashboard built with Vite. It includes login, project list/details, task dashboard, status updates, Admin project/task and user-management controls, and per-user Light, Dark, and System appearance settings. Appearance choices are saved per account in the current browser.

## Requirements

- Node.js 20+
- npm
- Running Laravel API

## Setup

```sh
npm install
cp .env.example .env
npm run dev
```

Set `VITE_API_URL` in `.env` to the Laravel API base URL (default `http://127.0.0.1:8000/api/v1`). Configure Laravel `FRONTEND_URL` to the Vite origin (default `http://localhost:5173`).

The app uses Sanctum bearer tokens for protected API requests. The server remains responsible for authorization; Admin-only controls in the UI are not a security boundary.

## Build

```sh
npm run build
npm run preview
```
