# Performance

Results of `pnpm benchmark`, which measures requirement Q4: each catalog query under 300 ms at the 95th percentile, on the full dataset.

- **Dataset:** 129,320 orders in three stores. The queries read one store over two years, the longest period available.
- **Runs:** 200 per query, one at a time, after 20 to warm up.
- **Hardware:** desktop with an AMD Ryzen 5 5600GT. Node runs on Windows, and PostgreSQL 18 in a container on WSL.
- **Commit:** `dd3099c`, on January 2, 2027.

| Metric | Grouped by | p50 (ms) | p95 (ms) |
|---|---|---|---|
| Gross revenue | - | 15.4 | 16.6 |
| Gross revenue | Product category | 20.3 | 21.8 |
| Gross revenue | Week | 20.7 | 21.9 |
| Gross revenue | Month | 19.9 | 21.0 |
| Refunds | - | 8.7 | 9.6 |
| Refunds | Product category | 9.3 | 9.9 |
| Refunds | Week | 9.7 | 10.5 |
| Refunds | Month | 9.6 | 10.4 |
| Net revenue | - | 19.4 | 20.7 |
| Net revenue | Product category | 26.0 | 28.5 |
| Net revenue | Week | 22.5 | 23.8 |
| Net revenue | Month | 22.0 | 23.5 |
| Approval rate | - | 15.3 | 16.0 |
| Approval rate | Product category | 20.5 | 21.6 |
| Approval rate | Week | 21.5 | 22.5 |
| Approval rate | Month | 20.6 | 21.9 |
| Average order value | - | 15.4 | 16.2 |
| Average order value | Product category | 20.6 | 22.0 |
| Average order value | Week | 20.9 | 21.8 |
| Average order value | Month | 20.2 | 21.4 |

The worst 95th percentile is 28.5 ms, about a tenth of the target.

What is not in the table:

- The other two dimensions, which run the same query with a different column.
- Daily grouping, which accepts at most 92 days, and filtered queries. Both read fewer rows, but were not measured.
- Comparisons, which run two of these queries, one after the other.

These numbers say how long one visitor waits for one query. They do not say how many visitors the system supports, and the time of a full answer depends mostly on the model.
