# Deployment (cross-module)

Status: In design · Workbook ID: PLN-008
Modules: [The Emperor](TheEmperor/TheEmperor.md), [Librarium](Librarium/Librarium.md), [Imperial Light](ImperialLight/ImperialLight.md)

## Purpose and scope

Inquisitor runs in two places from one codebase. A rented server runs the scheduled collection (market candles, DeepSeek sentiment, DeepSeek news collection, company market sentiment data rows), holds the SQLite database, and serves a read-only API and the front end. The owner's PC runs development and the Python correlation analysis. A `.env` file decides which environment the code is in. There is no second copy of the project.

In scope: where each part runs, how the parts reach each other, who may call what, backups, and sizing. Out of scope: the design of the Python correlation module, user accounts, and write access from the internet.

Expected use: one owner, occasional guests (colleagues, demos), a read-only view on phone and laptop, and the repository shared through GitHub.

## Architecture

```
Internet ── Cloudflare Access (login) ── Caddy (HTTPS, on the server)
                                          ├─ /      static Imperial Light files
                                          └─ /api   MainApp, listening on 127.0.0.1 only
Server only:  cron → The Emperor scripts → Librarium (SQLite file)   [only writer]
Owner's PC:   Python + Jupyter ── calls /api with a service token     [read-only]
```

| Part | Where | Role |
| --- | --- | --- |
| Server | Rented Linux VPS | Proposed: Hetzner (CX23 class, about 2 vCPU, 4 GB RAM, 40 GB disk), OVHcloud as fallback. Specs and price to confirm at checkout. |
| Scheduler | Server, cron | Runs the existing The Emperor scripts. The internet cannot start them. |
| Database | Server, local disk | Librarium SQLite in WAL mode. Only the scripts write. MainApp only reads. |
| MainApp | Server | Stays read-only (GET). Listens on `127.0.0.1`, so only Caddy reaches it. |
| Imperial Light | Server, static files behind Caddy | Same origin as the API, so no CORS. Its API base URL comes from configuration. |
| Access control | In front of Caddy | Cloudflare Access: email one-time code for people, service token for the Python script. Fallback: Caddy basic auth plus an API key. |
| Correlation | Owner's PC | Python reads through the API. Results stay local. It never writes to the server database. |

## Environments

| | Dev (PC) | Prod (server) |
| --- | --- | --- |
| Code | Same repository | Same repository, updated with `git pull` |
| Database | Small test database | Real database |
| Config | Local `.env.local` | Server `.env.local` |
| Front end API base URL | `http://localhost:3000`, or the server URL to view real data | Same origin (`/api`) |
| Scheduler | Off. Scripts run by hand. | cron |

## Scheduling DeepSeek runs

Schedule every DeepSeek analysis run in DeepSeek's off-peak hours, where the price is half the peak price. A whole batch, including retries, must finish before the next peak window starts. Set the cron times in UTC.

| | UTC |
| --- | --- |
| Peak, Monday to Friday: do not run | 01:00–04:00 and 06:00–10:00 |
| Off-peak | All other hours, weekends and Chinese public holidays |

Source: [DeepSeek pricing](https://api-docs.deepseek.com/quick_start/pricing), checked 2026-12-14 and again 2026-12-24. Check the windows again when setting up cron. Runs that do not call DeepSeek, such as market candles, are not bound by this rule.

### Cron lines

Two runs a day, Monday to Saturday, and one backup a day, with the server clock set to UTC. The schedule script runs the steps of each run in order (see [Scripts](TheEmperor/Scripts.md#schedule-script)).

| Run | UTC | Steps |
| --- | --- | --- |
| Morning | 04:00, Monday to Saturday | candles, basic sentiment, news collection, news sentiment, market sentiment data. It ends before 06:00. |
| Midday | 12:30, Monday to Saturday | The same without basic sentiment. It starts one to two hours before the US market opens (14:30 UTC in winter, 13:30 in summer). |
| Backup | 23:30, every day | `npm run backup:librarium`, then the copies older than 14 days are deleted and the folder is copied off the server. |

```
0 4 * * 1-6    cd /opt/inquisitor && flock -n /var/lock/inquisitor.lock npm run run:schedule -- --name morning >> /var/log/inquisitor/morning.log 2>&1
30 12 * * 1-6  cd /opt/inquisitor && flock -n /var/lock/inquisitor.lock npm run run:schedule -- --name midday >> /var/log/inquisitor/midday.log 2>&1
30 23 * * *    cd /opt/inquisitor && flock -w 3600 /var/lock/inquisitor.lock npm run backup:librarium >> /var/log/inquisitor/backup.log 2>&1
```

- `flock -n` skips a run when the previous one still holds the lock, so two runs never overlap. The backup waits up to one hour instead.
- Cron has a minimal `PATH`. Add a `PATH=` line at the top of the crontab that includes the folder of `node` and `npm`.
- The schedule command exits with code 1 when any step fails, so a failure alert can be added to a line with `|| curl <ping-url>/fail`. The log files are rotated by the server (`logrotate`).
- Sunday has no run. Monday's news collection looks back over the last three days, so it covers Saturday and Sunday. The backup runs once a day because its file name holds the UTC date.

## Security rules

- The public API exposes only read-only routes. Paid DeepSeek runs and market fetches run only from cron.
- The firewall allows ports 80 and 443 only, and SSH by key only. Passwords for SSH are off.
- Secrets (`DEEPSEEK_API_KEY`, Cloudflare tokens) live only in `.env.local` files and are never committed. The GitHub repository holds code and an example file only.
- Guests are added to the Access email list and removed when no longer needed.

## Data volume and limits

Estimate (to measure on the current database): a few million rows, about 1 to 3 GB with indexes. The proposed disk and memory leave a large margin.

SQLite stays valid while there is one writer, the file is on the server's local disk, and writes are short transactions. Reconsider the database past roughly 20 to 50 GB, with several concurrent writers, or with many simultaneous users. Imperial Light and Python depend only on the API, so a database change would not touch them.

## Backups

A nightly copy of the SQLite file to a second location, plus the provider's server snapshots. Restoring is verified once by opening a restored copy.

## Verification

- A guest email receives a code and sees the front end. An email not on the list is refused.
- A request to `/api` without login or token is refused. With the service token it returns data.
- No script can be started from the internet. Port 3000 is not reachable from outside.
- cron runs each job on schedule and a failed job leaves a readable log.
- A restored backup opens and returns the same row counts.
- Python on the PC loads a date range of company market sentiment data rows through `/api/company-market-sentiment-data-rows`.

## Open decisions

1. Cloudflare Access: email one-time codes, service tokens, and the requirement that the domain's DNS is managed by Cloudflare are not yet confirmed on the official documentation. Whether the firewall should accept only Cloudflare addresses on 443.
2. Bulk data for Python: MainApp caps `limit` at 5000 rows on `/api/sentiment-results` and 50000 on `/api/company-market-sentiment-data-rows`. Either Python pages through the existing routes, or a new read-only export route returns a compressed file (Parquet or CSV). Not decided.
3. Hosting provider, domain name, and exact plan.
4. How a failed run is signalled (an optional ping URL in the cron line) and how long the log files are kept.
5. Exact server price and specs, and the measured row size and volume.
