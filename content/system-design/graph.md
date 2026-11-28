# System Design — Fundamentals to Real Systems — knowledge graph

Generated from `content/system-design/graph.yaml` by `scripts/graph_check.py`. Do not edit by hand.

```mermaid
flowchart LR
  subgraph foundations["Foundations"]
    requirements-clarification["Requirements clarification and invariants"]
    non-functional-requirements["Non-functional requirements: availability, durability, consistency, cost"]
    capacity-estimation["Back-of-the-envelope capacity estimation"]
    scaling-architecture["Scaling and architecture style: vertical vs. horizontal, monolith vs. microservices"]
  end
  subgraph apis-protocols["APIs, services and protocols"]
    api-design["API design: REST, gRPC and the transport underneath (TCP vs. UDP)"]
    load-balancing["Load balancers and API gateways"]
    retries-idempotency["Timeouts, retries, idempotency and circuit breakers"]
    overload-control["Tail latency, batching, backpressure and load shedding"]
  end
  subgraph data-modeling-sql["Data modeling and SQL"]
    relational-modeling["Relational data modeling, schema evolution and soft delete"]
    indexing-btree["Indexes, B-trees, query planning and keyset pagination"]
    transactions-isolation["Transactions, isolation levels, locking and MVCC"]
    relational-scaling["Scaling a relational database: replicas, ticket servers and online changes"]
  end
  subgraph nosql-partitioning["NoSQL, partitioning and IDs"]
    nosql-choice["NoSQL decision boundaries: key-value, document, wide-column, columnar, graph"]
    sharding["Sharding, partition keys and hot partitions"]
    consistent-hashing["Consistent hashing and virtual nodes"]
    distributed-ids["Distributed ID generation: UUID, Snowflake and clock skew"]
    bloom-filters["Bloom filters"]
  end
  subgraph caching["Caching and fast reads"]
    caching-layers["Caching layers and patterns (cache-aside, write-through, write-back)"]
    cache-eviction-ttl["Eviction policies and TTL expiration"]
    distributed-cache["Distributed cache design: stampedes, hot keys and database fallback"]
  end
  subgraph distributed-coordination["Distributed coordination"]
    replication["Replication: leader-follower, multi-leader, leaderless and quorums"]
    consistency-cap["Consistency models, CAP and PACELC"]
    clocks-ordering["Clocks and ordering: Lamport and vector clocks"]
    consensus-leader-election["Consensus, leader election and gossip membership"]
    locks-leases-fencing["Distributed locks, leases and fencing tokens"]
  end
  subgraph storage-engines["Storage engines"]
    storage-engine-tradeoffs["Storage engine tradeoffs: B-tree vs. log-structured, WAL and recovery"]
    lsm-tree["Log-structured storage: Bitcask and LSM trees"]
    object-storage-architecture["Object storage architecture: metadata, placement, durability and checksums"]
  end
  subgraph async-streams["Async work and streams"]
    queues-vs-streams["Task queues vs. event streams, delivery semantics and lag"]
    task-scheduling-workflows["Work queues, distributed schedulers and DAG workflows"]
    fanout-patterns["Fan-out patterns, pub/sub and the transactional outbox"]
    inventory-contention["Flash sales and inventory contention"]
  end
  subgraph search-retrieval["Search and retrieval"]
    inverted-index["Inverted indexes, index sharding and synchronization"]
    relevance-ranking["Relevance ranking: TF-IDF, BM25, evaluation and hybrid search"]
    autocomplete["Autocomplete and query suggestions"]
  end
  subgraph analytics-sketches["Analytics and sketches"]
    counting-at-scale["Counting at scale: sharded counters and time-bucketed aggregation"]
    cardinality-hll["Cardinality estimation with HyperLogLog and mergeable sketches"]
    heavy-hitters-quantiles["Heavy hitters, quantiles and sampling (count-min, top-k, t-digest, reservoir)"]
  end
  subgraph realtime-feeds["Realtime, social and feeds"]
    realtime-transport["Realtime delivery: WebSockets, SSE, long polling and connection scaling"]
    social-graph-modeling["Social graph modeling: follows, reactions and hashtags"]
    feed-generation["Feed generation: push, pull and hybrid"]
  end
  subgraph geo-matching["Geo, matching and recommendations"]
    geospatial-indexing["Geospatial indexing and nearby search: geohash, quadtree, H3/S2"]
    geofencing["Geofencing: point-in-polygon and ray casting"]
    matching-recommendations["Seen filtering, matching and recommendation pipelines"]
  end
  subgraph media-cdn["Media, files and CDN"]
    media-upload-cdn["Direct-to-storage uploads, signed URLs and CDN image delivery"]
    video-pipeline["Video transcoding, adaptive bitrate streaming and live video"]
    file-sync-chunking["File sync: chunking, content addressing and versioned metadata"]
  end
  subgraph reliability-ops["Reliability and operations"]
    observability-slos["Observability, SLOs and error budgets"]
    safe-deploys-migrations["Safe deployments and database migrations"]
    backups-dr["Backups, disaster recovery and data retention"]
    rate-limiting["Rate limiting, abuse prevention and multi-tenancy"]
  end
  subgraph service-designs["Service and data designs"]
    design-url-shortener["Design a URL shortener"]
    design-object-store["Design an object store (S3-like)"]
    design-distributed-log["Design a partitioned log (Kafka-like)"]
    design-collaborative-editor["Design a collaborative editor"]
  end
  subgraph product-designs["Product designs"]
    design-notification-system["Design a notification system"]
    design-chat["Design a chat and messaging system"]
    design-news-feed["Design a social news feed"]
    design-booking-payments["Design a ticket booking and payment system"]
  end
  subgraph media-ops-designs["Media and operations designs"]
    design-ride-matching["Design a ride-matching service"]
    design-video-platform["Design a video platform"]
    design-photo-sharing["Design a photo-sharing app"]
  end
  subgraph case-studies["Engineering case studies"]
    case-dynamo["Case study: Amazon Dynamo"]
    case-stripe-idempotency["Case study: Stripe's idempotency keys"]
    case-discord-messages["Case study: how Discord stores trillions of messages"]
    case-gitlab-incident["Case study: GitLab's 2017 database incident"]
  end
  requirements-clarification --> non-functional-requirements
  requirements-clarification --> capacity-estimation
  capacity-estimation --> scaling-architecture
  non-functional-requirements --> scaling-architecture
  requirements-clarification --> api-design
  api-design --> load-balancing
  scaling-architecture --> load-balancing
  api-design --> retries-idempotency
  load-balancing --> overload-control
  retries-idempotency --> overload-control
  requirements-clarification --> relational-modeling
  relational-modeling --> indexing-btree
  relational-modeling --> transactions-isolation
  indexing-btree --> relational-scaling
  transactions-isolation --> relational-scaling
  scaling-architecture --> relational-scaling
  relational-modeling --> nosql-choice
  nosql-choice --> sharding
  relational-scaling --> sharding
  sharding --> consistent-hashing
  sharding --> distributed-ids
  capacity-estimation --> bloom-filters
  non-functional-requirements --> caching-layers
  caching-layers --> cache-eviction-ttl
  cache-eviction-ttl --> distributed-cache
  consistent-hashing --> distributed-cache
  overload-control --> distributed-cache
  relational-scaling --> replication
  replication --> consistency-cap
  consistency-cap --> clocks-ordering
  replication --> consensus-leader-election
  clocks-ordering --> consensus-leader-election
  consensus-leader-election --> locks-leases-fencing
  indexing-btree --> storage-engine-tradeoffs
  transactions-isolation --> storage-engine-tradeoffs
  storage-engine-tradeoffs --> lsm-tree
  bloom-filters --> lsm-tree
  storage-engine-tradeoffs --> object-storage-architecture
  sharding --> object-storage-architecture
  replication --> object-storage-architecture
  retries-idempotency --> queues-vs-streams
  queues-vs-streams --> task-scheduling-workflows
  transactions-isolation --> task-scheduling-workflows
  queues-vs-streams --> fanout-patterns
  transactions-isolation --> inventory-contention
  overload-control --> inventory-contention
  indexing-btree --> inverted-index
  sharding --> inverted-index
  queues-vs-streams --> inverted-index
  inverted-index --> relevance-ranking
  inverted-index --> autocomplete
  caching-layers --> autocomplete
  sharding --> counting-at-scale
  queues-vs-streams --> counting-at-scale
  counting-at-scale --> cardinality-hll
  bloom-filters --> cardinality-hll
  cardinality-hll --> heavy-hitters-quantiles
  load-balancing --> realtime-transport
  fanout-patterns --> realtime-transport
  sharding --> social-graph-modeling
  nosql-choice --> social-graph-modeling
  social-graph-modeling --> feed-generation
  fanout-patterns --> feed-generation
  caching-layers --> feed-generation
  indexing-btree --> geospatial-indexing
  caching-layers --> geospatial-indexing
  geospatial-indexing --> geofencing
  bloom-filters --> matching-recommendations
  geospatial-indexing --> matching-recommendations
  api-design --> media-upload-cdn
  caching-layers --> media-upload-cdn
  object-storage-architecture --> media-upload-cdn
  media-upload-cdn --> video-pipeline
  queues-vs-streams --> video-pipeline
  media-upload-cdn --> file-sync-chunking
  non-functional-requirements --> observability-slos
  relational-scaling --> safe-deploys-migrations
  observability-slos --> safe-deploys-migrations
  replication --> backups-dr
  non-functional-requirements --> backups-dr
  load-balancing --> rate-limiting
  distributed-cache --> rate-limiting
  capacity-estimation --> design-url-shortener
  distributed-ids --> design-url-shortener
  caching-layers --> design-url-shortener
  queues-vs-streams --> design-url-shortener
  object-storage-architecture --> design-object-store
  media-upload-cdn --> design-object-store
  queues-vs-streams --> design-distributed-log
  replication --> design-distributed-log
  lsm-tree --> design-distributed-log
  realtime-transport --> design-collaborative-editor
  clocks-ordering --> design-collaborative-editor
  fanout-patterns --> design-notification-system
  retries-idempotency --> design-notification-system
  rate-limiting --> design-notification-system
  realtime-transport --> design-chat
  distributed-ids --> design-chat
  sharding --> design-chat
  feed-generation --> design-news-feed
  caching-layers --> design-news-feed
  inventory-contention --> design-booking-payments
  retries-idempotency --> design-booking-payments
  transactions-isolation --> design-booking-payments
  geospatial-indexing --> design-ride-matching
  realtime-transport --> design-ride-matching
  locks-leases-fencing --> design-ride-matching
  video-pipeline --> design-video-platform
  counting-at-scale --> design-video-platform
  media-upload-cdn --> design-photo-sharing
  feed-generation --> design-photo-sharing
  distributed-ids --> design-photo-sharing
  consistent-hashing --> case-dynamo
  consensus-leader-election --> case-dynamo
  clocks-ordering --> case-dynamo
  retries-idempotency --> case-stripe-idempotency
  transactions-isolation --> case-stripe-idempotency
  sharding --> case-discord-messages
  lsm-tree --> case-discord-messages
  consistent-hashing --> case-discord-messages
  backups-dr --> case-gitlab-incident
  replication --> case-gitlab-incident
```
