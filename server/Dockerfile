# syntax=docker/dockerfile:1

# ---- dependencies ------------------------------------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
# The glob tolerates a missing lockfile; switch to `npm ci` once one is committed.
COPY package.json package-lock.json* ./
RUN npm install

# ---- dev: nodemon, source bind-mounted by compose ---------------------------
FROM deps AS dev
ENV NODE_ENV=development
EXPOSE 4000
CMD ["npm", "run", "dev"]

# ---- prod --------------------------------------------------------------------
FROM deps AS prod-deps
RUN npm prune --omit=dev

FROM node:20-alpine AS prod
WORKDIR /app
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --chown=node:node . .
USER node
EXPOSE 4000
CMD ["node", "src/index.js"]
