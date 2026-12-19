# API calls (Imperial Light)

Status: Reference · Used by: [CallData](CallData.md) (IML-02) and any local caller, such as a Python script
Module: [Imperial Light](ImperialLight.md)

## Purpose and scope

The caller's guide to the MainApp HTTP API: what to call, with which parameters, and how to handle errors and large results. [MainApp](../TheEmperor/MainApp.md) owns the contract and the validation rules. If the two differ, MainApp is right and this guide is out of date.

Base URL: `http://127.0.0.1:3000` locally (`HOST` and `PORT` change it). Every route is `GET` and returns JSON. Auth and TLS belong to the reverse proxy, not to the API.

## Routes

| Route | Returns | Parameters |
| --- | --- | --- |
| `/api/health` | `{ "status": "ok" }` | None. |
| `/api/companies` | `Company[]` | None. |
| `/api/sectors` | `Sector[]` | None. |
| `/api/sentiment-results` | `SentimentResult[]`, newest run first | See below. |
| `/api/company-market-sentiment-data-rows` | `CompanyMarketSentimentDataRow[]`, newest candle first | See below. |

Types are defined in Shared: [`SentimentResult` and filters](../Shared/GlobalType.md#analysis-result-types), [`CompanyMarketSentimentDataRow`](../Shared/GlobalType.md#company-market-sentiment-data-row-types).

### Parameters of `/api/sentiment-results`

| Parameter | Required | Meaning |
| --- | --- | --- |
| `from`, `to` | Yes, unless `latest=true` | UTC timestamps in `YYYY-MM-DDTHH:mm:ss.sssZ` format on the run time. `from` is inclusive, `to` is exclusive, and `from` must be earlier than `to`. |
| `latest` | No | `true` keeps only the newest row per company and window, after the other filters apply. |
| `sector` | No | A value from `/api/sectors`. |
| `companyId` | No | A `companyId` from `/api/companies`. |
| `promptId` | No | A prompt identifier, `<sector>.sentiment`. |
| `windowDays` | No | Positive whole number. Collection defaults to `1`, `3`, and `14`. |
| `limit` | No | Positive whole number. Default 1000, maximum 5000. |

### Parameters of `/api/company-market-sentiment-data-rows`

Same as above without `promptId` and `windowDays`, with `from` and `to` filtering the candle start (`startAt`), `latest=true` keeping the newest candle per company, and a `limit` maximum of 50,000. The response includes `sentimentBasic7d` and `sentimentNews1d` (always `null` until it is loaded). A missing score is `null`.

## Rules for every route

- Send each parameter once, and never blank. An unknown parameter is an error, not ignored.
- All supplied filters must match (AND). A valid request with no match returns `[]`.
- Build every list in the UI, such as company and sector pickers, from `/api/companies` and `/api/sectors`, never from copies.
- A browser may call the API only from `http://localhost` or `http://127.0.0.1`, on any port. Other origins are not allowed by CORS.

## Errors

The body is always `{ "error": "<message>" }`.

| Status | Cause |
| --- | --- |
| 400 | Unknown, repeated, blank, missing, or invalid parameter, including a `limit` above the maximum. |
| 404 | Unknown route. |
| 405 | Method other than `GET` or `OPTIONS`. |
| 500 | Database read failed. Nothing to fix in the request. |

## Results over the limit

The API cuts a result at `limit` rows, newest first, and gives no sign that rows are missing. A response with exactly `limit` rows may be incomplete. To get everything, split the range into non-overlapping `from` and `to` slices, request each, and join the results. Slices do not overlap because `from` is inclusive and `to` is exclusive. If a slice returns exactly `limit` rows, split it further.

For `/api/company-market-sentiment-data-rows`, a company has about 7 rows per trading day, about 1,800 a year, so one request of 50,000 covers decades of one company or about a year of 28.

## Examples

PowerShell:

```powershell
Invoke-RestMethod 'http://127.0.0.1:3000/api/sentiment-results?sector=nasdaq-ai&latest=true'
Invoke-RestMethod 'http://127.0.0.1:3000/api/company-market-sentiment-data-rows?companyId=nvidia&from=2026-01-01T00:00:00.000Z&to=2026-07-01T00:00:00.000Z&limit=50000'
```

Python, splitting a long range into monthly slices:

```python
import requests
from datetime import datetime, timezone

BASE = "http://127.0.0.1:3000"
LIMIT = 50_000

def iso(d):
    return d.strftime("%Y-%m-%dT%H:%M:%S.000Z")

def fetch(company_id, start, end):
    """Fetch rows in [start, end), splitting a slice in two when it comes back full."""
    params = {"companyId": company_id, "from": iso(start), "to": iso(end), "limit": LIMIT}
    rows = requests.get(f"{BASE}/api/company-market-sentiment-data-rows", params=params).json()
    if len(rows) < LIMIT:
        return rows
    middle = start + (end - start) / 2
    return fetch(company_id, middle, end) + fetch(company_id, start, middle)

rows = fetch("nvidia", datetime(2020, 1, 1, tzinfo=timezone.utc), datetime(2026, 12, 1, tzinfo=timezone.utc))
```

## Open decisions

- Whether the API should tell the caller that a result was cut, for example with a response header. Not built.
