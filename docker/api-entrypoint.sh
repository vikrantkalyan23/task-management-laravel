#!/bin/sh
set -eu
mkdir -p storage/app storage/logs storage/framework/cache/data storage/framework/sessions storage/framework/views
chown -R www-data:www-data storage bootstrap/cache
php artisan config:cache
php artisan route:cache
exec docker-php-entrypoint "$@"
