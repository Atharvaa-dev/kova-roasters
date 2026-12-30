# Redis and menu performance

MySQL decides which products match a request, their order, and their current versions. Redis stores only the public product details that are more expensive to load, including dietary tags. Menu pages, featured products and suggested pairings share those entries. The same product can appear in many searches without creating a separate key for each search.

## How a read works

1. A read-only transaction gets the matching IDs, versions, update times and category fields from the database. A page may also need a count query.
2. One Redis `MGET` reads the matching keys. An entry is usable only when its ID and metadata match the current result. Category names and slugs are checked because a category rename can leave an item's version unchanged.
3. One SQL query fetches any missing or changed products with their category and tags. Redis writes are pipelined and expire after five minutes. Results follow the database's original sort order.

The database snapshot keeps both SQL reads consistent. An older request that finishes late can replace a newer cache entry, but the next read rejects the mismatched version. The expiry limits storage. Changes made through the application's versioned entities take effect on the next request. Direct SQL edits that bypass versioning should also update the version or use a fresh cache namespace.

Every page still needs a database query. The cache skips loading full entities on a hit. A Redis connection failure triggers a ten-second pause before the next retry. Missing or malformed JSON is rebuilt from the database. Checkout, quotes, carts, reservations, authentication and private account data bypass the cache.

## Local setup

The standalone Java app defaults to Redis off. For Windows, the optional [setup script](../scripts/kova-redis.ps1) downloads a checksum-pinned community Windows build into the current user's local Kova directory. It runs on loopback with a 64 MB limit, no disk persistence and no system service. Use this unauthenticated instance only on a trusted development machine.

After [building the bundled site](mysql.md#windows-quick-start), run the following in PowerShell.

```powershell
.\scripts\kova-redis.ps1 Setup
.\scripts\kova-mysql.ps1 Restart
.\scripts\kova-redis.ps1 Status
.\scripts\measure-menu.ps1
```

The Windows launcher detects the installed cache on port 6385. Set `$env:REDIS_ENABLED='false'` before restarting to skip Redis. To use an existing server, set `REDIS_ENABLED=true`, `REDIS_HOST`, `REDIS_PORT`, an optional `REDIS_PASSWORD` and a distinct `REDIS_NAMESPACE` for each database. Use a trusted private network. Docker Compose provides a Redis service on its internal network and publishes no Redis port.

## Verification

The normal Java suite checks filtering, query counts, pagination and fallback. The optional Redis tests use an isolated H2 database and randomly named Redis keys that expire automatically. The separate MySQL suite checks the public stock count before checkout, after checkout and after cancellation in a disposable database.

```powershell
$env:REDIS_PORT='6385'
.\mvnw.cmd '-Dtest=RedisMenuIT' test
$env:REDIS_ENABLED='true'
.\scripts\test-mysql-concurrency.ps1
Remove-Item Env:REDIS_ENABLED, Env:REDIS_PORT
```

## Local measurements

[measure-menu.ps1](../scripts/measure-menu.ps1) uses one HTTP client on localhost, discards four warm-up requests per endpoint and takes the median of the next ten. It then requests gzip separately to compare response body sizes. These runs used the same Windows machine and 42-item MySQL catalogue on port 8085.

| Endpoint under `/api/v1` | Before | After | Original bytes | Gzip bytes |
| --- | ---: | ---: | ---: | ---: |
| `menu?size=30` | 38.09 ms | 26.47 ms | 18,414 | 4,007 |
| `menu/sea-salt-mocha` | 39.59 ms | 17.84 ms | 2,371 | 802 |
| `categories` | 13.64 ms | 8.11 ms | 1,307 | 594 |
| `menu/featured` | 21.51 ms | 11.42 ms | 9,945 | 2,517 |

These samples measure the combined SQL and caching changes under light local use. They do not isolate Redis's contribution or predict production throughput.
