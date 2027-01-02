# Performance

Results of `pnpm benchmark`, which measures requirement Q4: each catalog query under 300 ms at the 95th percentile, on the full dataset.

- **Dataset:** 129,320 orders in three stores. The queries read one store over two years, the longest period available.
- **Runs:** 200 per query, one at a time, after 20 to warm up.
- **Hardware:** desktop with an AMD Ryzen 5 5600GT. Node runs on Windows, and PostgreSQL 18 in a container on WSL.
- **Commit:** `a9fa8d5`, on January 2, 2027.

| Metric | Grouped by | p50 (ms) | p95 (ms) |
|---|---|---|---|
| Gross revenue | - | 16.2 | 17.4 |
| Gross revenue | Product category | 20.7 | 23.4 |
| Gross revenue | Month | 20.1 | 21.0 |
| Refunds | - | 8.8 | 11.1 |
| Refunds | Product category | 9.4 | 10.1 |
| Refunds | Month | 9.5 | 9.9 |
| Net revenue | - | 19.7 | 20.9 |
| Net revenue | Product category | 26.0 | 28.1 |
| Net revenue | Month | 22.2 | 24.1 |
| Approval rate | - | 15.5 | 16.7 |
| Approval rate | Product category | 20.8 | 21.9 |
| Approval rate | Month | 20.6 | 21.6 |
| Average order value | - | 15.9 | 16.8 |
| Average order value | Product category | 20.7 | 21.7 |
| Average order value | Month | 20.3 | 21.5 |

The worst 95th percentile is 28.1 ms, about a tenth of the target.

The other two dimensions run the same query with a different column, so they are not listed. A comparison runs two of these queries, one after the other.

These numbers say how long one visitor waits for one query. They do not say how many visitors the system supports, and the time of a full answer depends mostly on the model.
