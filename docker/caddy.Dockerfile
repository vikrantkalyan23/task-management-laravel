FROM node:22-alpine AS frontend
WORKDIR /build
COPY task-management-react/package*.json ./
RUN npm ci
COPY task-management-react/ ./
ARG VITE_API_URL=https://api.task-management.vikrant.cloud/api/v1
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build

FROM caddy:2-alpine
COPY --from=frontend /build/dist /srv/frontend
COPY laravel/public/ /var/www/html/public/
COPY docker/Caddyfile /etc/caddy/Caddyfile
