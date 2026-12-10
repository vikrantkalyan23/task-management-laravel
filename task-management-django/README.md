# Django Overdue Task Worker

Django management command that updates Laravel-owned task rows in the shared MySQL database. The task model is unmanaged; Django does not create or migrate the Laravel `tasks` table.

## Requirements

- Python 3.9+
- MySQL/MariaDB database used by the Laravel API

## Setup and run

```sh
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Configure DB_* to use the same database as Laravel.
python manage.py mark_overdue_tasks
```

The worker marks tasks past their due date as `OVERDUE`, excluding `DONE`, `CLOSED`, and already-overdue tasks. The command is transactional and idempotent.

Run every ten minutes with cron (replace both paths):

```cron
*/10 * * * * /srv/task-management/task-management-django/.venv/bin/python /srv/task-management/task-management-django/manage.py mark_overdue_tasks
```

Use a restricted database account with only the permissions required to read and update overdue task rows. Never commit `.env` or database credentials.

## Tests

```sh
DB_ENGINE=django.db.backends.sqlite3 DB_NAME=:memory: python manage.py test
python manage.py check
```
