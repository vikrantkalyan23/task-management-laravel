# Docker deployment with Caddy

If Caddy already runs on the host, preserve it and use the provided override
instead of publishing ports 80/443 from Docker. This requires Compose 2.24.4+.
In every shell used for this deployment, run:

```sh
export COMPOSE_FILE=compose.yaml:compose.host-caddy.yaml
```

All Compose commands below then use the override automatically. Docker binds only
127.0.0.1:18081 (frontend) and 127.0.0.1:18082 (API). Verify these ports are free.
Append `docker/host-caddy-sites.conf` to the host `/etc/caddy/Caddyfile` once,
validate it using `sudo caddy validate --config /etc/caddy/Caddyfile`, and reload
using `sudo systemctl reload caddy`. Do not replace existing site definitions.
The internal container uses `docker/Caddyfile.internal`, without automatic TLS;
the existing host Caddy manages certificates. The API FastCGI configuration marks
requests as HTTPS because this endpoint is behind the host TLS proxy.
Use the same override for updates and teardown; omitting it can cause port conflicts.

Run server commands from the repository root. This deployment serves:

- https://task-management.vikrant.cloud
- https://api.task-management.vikrant.cloud/api/v1

## Prepare the VPS

Use an Ubuntu VPS with Docker Engine and the Compose plugin installed using
https://docs.docker.com/engine/install/ubuntu/ . Verify `docker compose version`.
The commands below assume your deployment user can run Docker (otherwise use sudo).
Point both domain A records at the VPS IP. Any AAAA records must also point at this
VPS and have working IPv6. Allow inbound TCP 80/443 and optionally UDP 443 in the
Hostinger firewall. Preserve SSH access. Only Caddy publishes ports.

Check `sudo ss -ltnp` before starting: ports 80 and 443 must be available. If an
existing Caddy instance already serves other sites, integrate these hosts into that
proxy instead of starting a second public proxy. Do not stop existing sites blindly.

Upload or clone the entire repository to `/srv/task-management`. From your computer:

```sh
ssh deploy@YOUR_VPS_IP 'sudo mkdir -p /srv/task-management && sudo chown deploy:deploy /srv/task-management'
rsync -av --exclude='.git' --exclude='.env' --exclude='.env.*' \
  --exclude='node_modules' --exclude='vendor' --exclude='.venv' \
  --exclude='__pycache__' --exclude='dist' \
  /Users/MY-PROJECTS/task-management-laravel/ \
  deploy@YOUR_VPS_IP:/srv/task-management/
```

## Configure secrets

On the VPS:

```sh
cd /srv/task-management
cp docker/.env.example docker/.env
chmod 600 docker/.env
nano docker/.env
```

Set a real ACME contact email. Generate three different passwords and a Django
secret using `openssl rand -hex 32` (run once per value). Generate APP_KEY using:

```sh
printf 'base64:'; openssl rand -base64 32
```

Paste the whole `base64:...` value as APP_KEY. Keep DB_DATABASE=task_management
and DB_USERNAME=app_user for the SQL commands below. Do not change APP_KEY on
future deployments. Never commit docker/.env. The repository root's local `.env`
is not used by the commands here or copied into images.

## Build and initialize

```sh
docker compose --env-file docker/.env --profile worker config --quiet
docker compose --env-file docker/.env --profile worker build
docker compose --env-file docker/.env up -d mysql api
docker compose --env-file docker/.env exec --user www-data api php artisan migrate --force
docker compose --env-file docker/.env exec --user www-data api php artisan app:create-admin
```

The admin command prompts for credentials; choose a password of at least 12
characters. Do not use local demo seed accounts on the public deployment.

Create the worker database user AFTER migrations create the tasks table:

```sh
docker compose --env-file docker/.env exec mysql mysql -uroot -p
```

Enter MYSQL_ROOT_PASSWORD at the prompt, then execute this SQL, substituting the
exact WORKER_DB_PASSWORD you generated (hex passwords need no special SQL escaping):

```sql
CREATE USER 'django_worker'@'%' IDENTIFIED BY 'YOUR_WORKER_DB_PASSWORD';
GRANT SELECT, UPDATE ON task_management.tasks TO 'django_worker'@'%';
EXIT;
```

The '%' account host allows Docker's changing internal container addresses;
MySQL has no published host port. Do not run Django migrations on Laravel tables.

Test the worker, then start the complete deployment:

```sh
docker compose --env-file docker/.env --profile worker run --rm worker python manage.py check
docker compose --env-file docker/.env --profile worker run --rm worker python manage.py mark_overdue_tasks
docker compose --env-file docker/.env --profile worker up -d
docker compose --env-file docker/.env --profile worker ps
docker compose --env-file docker/.env logs --tail=100 caddy
```

Caddy obtains and renews HTTPS certificates automatically once DNS and ports work.
No Certbot, Gunicorn, host cron, or Node.js installation is needed on the VPS.
The worker runs once immediately, then every 600 seconds after completion. A failed
command exits the container and Docker restarts it. Inspect worker logs for errors.

## Verify

```sh
curl -f https://api.task-management.vikrant.cloud/up
curl -i -H 'Accept: application/json' https://api.task-management.vikrant.cloud/api/v1/me
docker compose --env-file docker/.env logs --tail=100 worker
```

The health request should succeed; `/me` without a bearer token should return 401.
Open https://task-management.vikrant.cloud and sign in with the admin you created.
Create a user, project, and task; verify user restrictions and overdue transitions.

Laravel logs are stored in its persistent storage volume:

```sh
docker compose --env-file docker/.env exec api tail -n 100 storage/logs/laravel.log
```

## Updates and persistence

Back up MySQL before migrations. Upload the changed source or pull your Git commit,
then run:

```sh
docker compose --env-file docker/.env --profile worker build
docker compose --env-file docker/.env stop worker
docker compose --env-file docker/.env up -d api
docker compose --env-file docker/.env exec --user www-data api php artisan migrate --force
docker compose --env-file docker/.env --profile worker up -d
```

Schedule a maintenance window for incompatible schema changes. Frontend/API changes
require image rebuilds. The API entrypoint refreshes configuration and route caches.
Do not rerun initial admin/user creation during ordinary updates.

MySQL, Laravel storage, and Caddy certificates use named volumes. `docker compose
down` retains them; `docker compose down -v` deletes them. Do not use `-v` on a
deployment whose data you need. Docker volumes are not a backup: keep off-server
database and storage backups. MySQL initialization variables only apply to an empty
data directory; changing passwords in docker/.env does not rotate existing DB users.

## Known dependency limitation

The existing worker requirements pin Django 4.2. Upgrade to a supported Django
release and run the worker tests before long-lived production use. These Docker
files preserve the application's current dependency constraints. Base images use
version tags; pin tested image digests if you need fully repeatable releases.
