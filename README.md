# Task & Project Management API

Laravel 13 REST API using Sanctum bearer tokens and MySQL. The API owns users, projects, tasks, authorization, and task status transitions.

## Requirements

- PHP 8.3+
- Composer
- MySQL 8+ or compatible MariaDB

## Setup

```sh
composer install
cp .env.example .env
php artisan key:generate
# Configure DB_* in .env for your MySQL database.
php artisan migrate --seed
php artisan serve
```

The API base URL is `http://127.0.0.1:8000/api/v1`. Configure `FRONTEND_URL` in `.env` to the React app origin.

Local-only seed accounts:

- Admin: `admin@example.test` / `Password123!`
- User: `user@example.test` / `Password123!`

Demo accounts are seeded only when `APP_ENV=local`; do not use their credentials in production. Public self-registration is disabled; Admins create and edit regular user accounts.

## API

All protected routes use the `Authorization: Bearer <token>` header.

| Method | Endpoint | Access |
|---|---|---|
| POST | `/auth/login` | Public |
| POST | `/auth/logout` | Authenticated |
| GET | `/me`, `/projects`, `/tasks` | Authenticated; users only see permitted data |
| GET/POST | `/users` | Admin; list assignable users or create a regular user |
| PATCH | `/users/{id}` | Admin; edit a regular user or reset their password |
| POST/PUT/DELETE | `/projects` and `/projects/{id}` | Admin |
| GET | `/projects/{id}` | Admin or user assigned a task in the project |
| POST | `/tasks` | Admin |
| GET/PUT | `/tasks/{id}` | Admin; assigned user may view |
| PATCH | `/tasks/{id}/status` | Admin or assigned user |
| POST | `/tasks/{id}/close` | Admin; task must be `OVERDUE` |

Task statuses are `PENDING`, `IN_PROGRESS`, `DONE`, `OVERDUE`, and `CLOSED`. Only the Django worker can mark a task overdue. Overdue tasks cannot return to `IN_PROGRESS`; only an Admin can close one.

Import [`postman_collection.json`](./postman_collection.json) into Postman to exercise the API.

## Tests

```sh
php vendor/bin/phpunit
composer audit
```

Use the isolated SQLite test database configured in `phpunit.xml`. Never commit `.env` files or production credentials.
