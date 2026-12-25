# Global

Shared scripts used across every MeshCore backend project - added as a git submodule at `global/` in each consuming repo's root (that exact path matters, see [Usage](#usage) below).

## Contents

- [`services/redis.js`](services/redis.js) - shared Redis client (database 8), connected once on import.
- [`services/axios.js`](services/axios.js) - shared axios instance with a custom `User-Agent` built from the consuming repo's own `package.json`, and a default timeout.
- [`services/nodeCache.js`](services/nodeCache.js) - reads the MeshCore node buffers cached in Redis (`meshcore:nodes:all`/`meshcore:nodes:pl`/`meshcore:nodes:updatedAt`, written by `meshcore-profiles/cronjobs`) and exposes `getCachedNodes`, `getLastRefreshedAt`, `getStats` (memoized per region via `utils/nodeStats.js`) and `formatWarsawDate`.
- [`utils/redisKeys.js`](utils/redisKeys.js) - `MESHCORE_KEYS`, the names of the Redis keys shared between projects.
- [`utils/nodeStats.js`](utils/nodeStats.js) - `REDIS_KEYS` plus pure node-stats computation (`getNodeStatus`, `computeStats`) shared by `services/nodeCache.js` and the cronjobs worker.
- [`middleware/morgan.js`](middleware/morgan.js) - shared request logger (requires `morgan` from the consuming repo's own dependencies).
- [`database/mongoose.js`](database/mongoose.js) - single Mongoose connection, connected on import.
- [`database/models/flasherTesterSignup.model.js`](database/models/flasherTesterSignup.model.js) - signups for the closed tests of the MeshCore Flasher app, collected by signup forms that are gone now, read by the flasher's `tools/notify-testers.js`.
- [`database/syncIndexes.js`](database/syncIndexes.js) - standalone script that syncs Mongoose indexes for every model in the consuming repo's own `database/models` against the actual state in MongoDB.
- [`middleware/timeout.js`](middleware/timeout.js) - factory `({ ms, onTimeout: (req, res) => ... })` for a request timeout (`ms` without traffic on the socket before the response headers are sent). Used again on a route it overrides the global limit. Exposes `req.signal`, aborted on timeout or client disconnect.
- [`middleware/rateLimit.js`](middleware/rateLimit.js) - factory over `express-rate-limit` with a Redis store (`prefix` is required). While Redis is down, [`services/rateLimitStore.js`](services/rateLimitStore.js) counts in the memory of each process and returns to Redis once it is back, so the limits (sign-in too) stay on and no request waits for Redis. Requires `express-rate-limit` and `rate-limit-redis` from the consuming repo.
- [`middleware/noindex.js`](middleware/noindex.js) - sets `X-Robots-Tag: noindex`, mounted on `/api`.
- [`utils/seo.js`](utils/seo.js) - `createSeo` (meta data and JSON-LD) and `ORGANIZATIONS`, the only place for organization data.
- [`views/seo-head.ejs`](views/seo-head.ejs) - the `<head>` tags rendered from the `createSeo` result.
- [`utils/sitemap.js`](utils/sitemap.js) - `createSitemap` route handler (cached with a TTL in production) and `escapeXml`.
- [`utils/robots.js`](utils/robots.js) - `createRobots({ allow, disallow })` handler for `/robots.txt`.
- [`tools/vendor.js`](tools/vendor.js) - `createVendor` (copies and license files from installed packages) and `readmeVersion` for the `npm run vendor` scripts of the flasher and the map and their tests.
- [`tools/play-release-notes.js`](tools/play-release-notes.js) - run from a repo root: writes the Google Play release notes of an app version (default: `apps/mobile/app.json`) from every `locales/<lang>/mobile/appChangelog.json` to `locales/changelogs/<version>.txt`. Over Play's 500 characters it keeps the same first changes in every language and ends with a pointer to the full list in the app.
- [`mobile/`](mobile) - components and Expo config plugins shared by the mobile apps, see [Mobile apps](#mobile-apps).

## Mobile apps

`mobile/` is used by the map and the flasher apps only; the backends never import it. Its rules:

- Files with JSX end with `.jsx` and the config plugins with `.mjs`: the ESLint of the backend repos does not parse JSX, and `global` has no `package.json` that would make a plain `.js` plugin an ES module.
- An app imports a shared file as `@mobile/ui/<name>`, a shared file reaches into the app as `@app/<path>` (its `src`). Both are `paths` in the app's `jsconfig.json`; the app's `metro.config.mjs` has to watch this folder.
- What an app has to provide:
  - `@app/theme`: `colors` (`text`, `textMuted`, `onAccent`, `crashBg`), `spacing`, `radius`, `MIN_TOUCH`, `typography` (`label`, `body`, `secondary`), `surface` and `buttonVariants` (`secondary` and any other the app uses).
  - `@app/state/ThemeContext`: `useTheme()` with `accent`, the fill under white text.
  - `@app/ui/Overlay`: `OverlayModal` and `Backdrop`.
  - `@app/ui/iconData`: `ICONS`, generated from the sprite of its website.
- `ui/motion.js` only holds the animation scale. Each app sets it from its own source with `setMotionScale`.

## Redis keys

All projects share database 8, so every key says who owns it:

- `meshcore:<topic>:<field>` - data shared between projects. Written only by `meshcore-profiles/cronjobs`, named only in `utils/redisKeys.js`, read by anyone.
- `<project>:<type>:...` - state of one project (`mcprof-www:`, `mcprof-map:`, `mcprof-flasher:`, `mcpl:`, `mcpl-docs:`), which nothing else reads or writes.
- A shared key gets a TTL only when every reader can get the data elsewhere. Otherwise it stays until the next refresh overwrites it.
- Renaming or dropping a key includes deleting the old one from Redis: nothing expires it.

## Used by

- [meshcore-profiles/map](https://github.com/meshcore-profiles/map) (mapa.meshcorepolska.org / map.meshcoreprofiles.com)
- [meshcore-profiles/website](https://github.com/meshcore-profiles/website) (meshcoreprofiles.com)
- [meshcore-profiles/cronjobs](https://github.com/meshcore-profiles/cronjobs)
- [meshcore-pl/strona-www](https://github.com/meshcore-pl/strona-www) (meshcorepolska.org)
- [meshcore-pl/dokumentacja](https://github.com/meshcore-pl/dokumentacja) (docs.meshcorepolska.org)
- [meshcore-pl/flasher](https://github.com/meshcore-pl/flasher)

## Usage

```
git submodule add https://github.com/meshcore-profiles/global.git global
```

Clone a consuming repo with `git clone --recurse-submodules`, or run `git submodule update --init` after a plain clone.

`services/axios.js` and `database/syncIndexes.js` locate the consuming repo's own `package.json` / `database/models` via a fixed relative path from their own location inside this submodule - this only works when the submodule sits at exactly `<repo-root>/global/`.

## Editing

Never edit these files from inside a consuming repo. Change them here, commit, push, then bump the submodule pointer in each consuming repo (`cd global && git pull && cd .. && git add global && git commit`).
