# syntax=docker/dockerfile:1

# ---- dependencies ------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
# Manifests only, so the install layer is reused until dependencies change.
# The glob tolerates a missing lockfile; switch to `npm ci` once one is committed.
COPY package.json package-lock.json* ./
RUN npm install

# ---- dev: Vite dev server, source bind-mounted by compose --------------------
FROM deps AS dev
# Docker Desktop on macOS does not forward inotify events across bind mounts,
# so Vite has to poll to pick up edits.
ENV CHOKIDAR_USEPOLLING=true
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# ---- build: compile static assets -------------------------------------------
FROM deps AS build
COPY . .
RUN npm run build

# ---- prod: nginx serves dist/ and proxies /api to the server -----------------
FROM nginx:1.27-alpine AS prod
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
