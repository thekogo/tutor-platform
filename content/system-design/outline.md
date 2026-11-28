# System Design course: outline and study plan

The graph source is [graph.yaml](graph.yaml) (18 Topics, 66 Concepts). The rendered map is [graph.md](graph.md). The rules for writing
Lessons and Questions are in [authoring-brief.md](authoring-brief.md).

## Goal and format

There is no certifying exam. The Course prepares Learners to:
1. design real backend systems from first principles, and
2. pass a system design interview: 45-60 minutes, open-ended ("design X"), graded on requirements, estimates, API and data model,
   high-level design, deep dives and trade-offs.

The platform marks multiple choice only, so Questions train judgement through five formats: concept-check, tradeoff-choice, estimation,
failure-scenario and design-step. Every Lesson ends with an "In an interview" section on how to use the idea out loud.

## Source

The structure follows the 18 modules of Fanout's
[System Design Course](https://fanout.sh/system/overview) (about 200 lessons, mostly paid). Only module and lesson **titles** were used
to shape the Topics. All Lessons and Questions are original. Case studies use the companies' own public write-ups (listed in the
graph header).

## Topics (in suggested order, ~10 weeks at ~6 h/week)

| # | Topic | Concepts | Weight |
|---|---|---|---|
| 1 | Foundations | requirements, NFRs, capacity estimation, scaling and architecture style | 1.5 |
| 2 | APIs, services and protocols | API design + TCP/UDP, load balancers/gateways, retries + idempotency, overload control | 1.25 |
| 3 | Data modeling and SQL | relational modeling, indexes/B-trees, transactions/isolation, relational scaling | 1.25 |
| 4 | NoSQL, partitioning and IDs | NoSQL choice, sharding, consistent hashing, distributed IDs, Bloom filters | 1.25 |
| 5 | Caching and fast reads | caching layers, eviction/TTL, distributed cache | 1.25 |
| 6 | Distributed coordination | replication, consistency/CAP, clocks, consensus/gossip, locks/fencing | 1.5 |
| 7 | Storage engines | B-tree vs. LSM + WAL, Bitcask/LSM, object storage architecture | 0.75 |
| 8 | Async work and streams | queues vs. streams, schedulers/DAGs, fan-out + outbox, flash-sale contention | 1.25 |
| 9 | Search and retrieval | inverted index, relevance ranking, autocomplete | 0.75 |
| 10 | Analytics and sketches | counting at scale, HyperLogLog, heavy hitters/quantiles/sampling | 0.75 |
| 11 | Realtime, social and feeds | realtime transport, social graph, feed generation | 1.0 |
| 12 | Geo, matching and recommendations | geospatial indexing, geofencing, matching/recommendation pipelines | 0.75 |
| 13 | Media, files and CDN | uploads + CDN, video pipeline, file sync | 0.75 |
| 14 | Reliability and operations | observability/SLOs, safe deploys/migrations, backups/DR, rate limiting/multi-tenancy | 1.25 |
| 15 | Service and data designs | URL shortener, object store, partitioned log, collaborative editor | 1.5 |
| 16 | Product designs | notifications, chat, news feed, booking + payments | 1.5 |
| 17 | Media and operations designs | ride matching, video platform, photo sharing | 1.0 |
| 18 | Engineering case studies | Dynamo, Stripe idempotency keys, Discord messages, GitLab 2017 incident | 0.5 |

Suggested pacing: Topics 1-2 (week 1), 3-4 (weeks 2-3), 5-6 (weeks 4-5), 7-8 (week 6), 9-13 (weeks 7-8, skim the specialised ones
if the goal is interviews), 14 (week 9), 15-18 (week 10, practising each design out loud against a 45-minute timer).

## Interview method (used by every design Lesson)

1. Requirements and scope (~5 min): actors, core operations, invariants, out of scope.
2. Estimates (~5 min): QPS, storage, bandwidth, and a conclusion drawn from each.
3. API and data model (~5-10 min).
4. High-level design (~10 min): the simplest design that meets the numbers.
5. Deep dives (~15 min): the 2-3 places where scale or correctness forces real trade-offs.
6. Wrap-up: bottlenecks, failure modes, what you would build next.
