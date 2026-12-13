package com.incidentiq.service;

import com.incidentiq.dto.CreateRunbookRequest;
import com.incidentiq.repository.RunbookRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@ConditionalOnProperty(name = "app.seed.runbooks", havingValue = "true")
public class RunbookDataSeeder implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(RunbookDataSeeder.class);

    private final RunbookRepository runbookRepository;
    private final RunbookService runbookService;

    public RunbookDataSeeder(RunbookRepository runbookRepository, RunbookService runbookService) {
        this.runbookRepository = runbookRepository;
        this.runbookService = runbookService;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (runbookRepository.count() > 0) {
            log.info("Runbooks already exist; skipping seed.");
            return;
        }

        List<CreateRunbookRequest> defaultRunbooks = List.of(
                new CreateRunbookRequest(
                        "HikariCP Connection Pool Exhaustion",
                        "payment-service",
                        "Database",
                        """
                        SYMPTOMS:
                        - Logs contain `HikariPool-1 - Connection is not available, request timed out after 30000ms` or `SQLTransientConnectionException`.
                        - HTTP 504/500 spikes on checkout and authorization endpoints while CPU remains low.
                        - Active HikariCP connections stay pinned at `maximum-pool-size` with growing pending threads.

                        DIAGNOSIS:
                        1. Check `/actuator/metrics/hikaricp.connections.active`, `hikaricp.connections.pending`, and `hikaricp.connections.timeout`.
                        2. Query `pg_stat_activity` on the payment database for `idle in transaction` sessions or long-running locks held > 5s.
                        3. Verify recent deployments did not introduce an external HTTP call inside a `@Transactional` boundary or forget to close a manual JDBC `Connection`/`ResultSet`.
                        4. Enable `spring.datasource.hikari.leak-detection-threshold: 10000` in staging/canary to capture stack traces of leaked connections.

                        REMEDIATION:
                        1. Terminate stuck `idle in transaction` queries via `SELECT pg_terminate_backend(pid)` only after confirming they belong to wedged workers.
                        2. Roll back any recent release holding transactions open across payment gateway calls, moving remote calls outside `@Transactional`.
                        3. Right-size `maximum-pool-size` (`(core_count * 2) + effective_spindle_count`, typically 20-30 per pod) and ensure PostgreSQL `max_connections` has 20% headroom across all replicas.
                        4. Confirm `hikaricp.connections.pending` returns to 0 and p99 checkout latency stabilizes below 250ms.
                        """
                ),
                new CreateRunbookRequest(
                        "PostgreSQL Deadlock & Lock Contention",
                        "order-service",
                        "Database",
                        """
                        SYMPTOMS:
                        - Application logs report `PSQLException: ERROR: deadlock detected` (`SQLState 40P01`) or `could not obtain lock on row in relation "orders"`.
                        - Burst retries during flash sales or concurrent inventory reservation updates.

                        DIAGNOSIS:
                        1. Inspect PostgreSQL logs for `DETAIL: Process X waits for ShareLock on transaction Y` to identify the two conflicting SQL statements and table lock acquisition order.
                        2. Query `pg_locks` joined with `pg_stat_activity` to detect unindexed foreign keys or concurrent `SELECT ... FOR UPDATE` acquiring row locks in inconsistent orders.
                        3. Check Flyway migrations for missing indexes on `orders(customer_id)` or `order_items(order_id)` causing full-table scans under `READ COMMITTED` / `REPEATABLE READ`.

                        REMEDIATION:
                        1. Enforce deterministic lock ordering across all batch updates (always sort `order_id` or `sku_id` ascending before executing `SELECT ... FOR UPDATE`).
                        2. Shorten transaction scope by pre-computing totals and validating inventory read-only before opening the write transaction.
                        3. Add `@Retryable` with jittered exponential backoff specifically on `CannotAcquireLockException` / `DeadlockLoserDataAccessException` (max 3 attempts).
                        4. Create missing foreign-key indexes `CONCURRENTLY` to eliminate unintended table-level lock escalation.
                        """
                ),
                new CreateRunbookRequest(
                        "Redis Connection Timeout & Pool Starvation",
                        "session-service",
                        "Caching",
                        """
                        SYMPTOMS:
                        - Stack traces show `RedisCommandTimeoutException: Command timed out after 2000 millisecond(s)` or `PoolExhaustedException: Could not get a resource from the pool`.
                        - Sudden spike in user logouts, session lookup failures, and fallback database read load.

                        DIAGNOSIS:
                        1. Inspect Redis `INFO commandstats` and `SLOWLOG GET 20` for blocking `KEYS *`, large `HGETALL`, or multi-megabyte `DEL` commands blocking the single-threaded event loop.
                        2. Check Lettuce/Jedis pool metrics and verify TCP ephemeral port exhaustion or NAT connection tracking drops between AKS/EKS nodes and Redis.
                        3. Check Redis memory fragmentation and eviction rate (`evicted_keys`, `used_memory_rss`).

                        REMEDIATION:
                        1. Replace any `KEYS` or synchronous large-key `DEL` calls with cursor-based `SCAN` and asynchronous `UNLINK`.
                        2. Enable Lettuce TCP keepalive and `commandTimeout` (1500ms) with circuit breaking so session cache degradation fails open or falls back cleanly without exhausting servlet threads.
                        3. Scale read replicas or shard hot session prefixes if single-shard CPU exceeds 75%.
                        4. Verify `session-service` p95 latency and Redis `instantaneous_ops_per_sec` normalize.
                        """
                ),
                new CreateRunbookRequest(
                        "Kafka Consumer Lag & Rebalance Storm",
                        "notification-service",
                        "Messaging",
                        """
                        SYMPTOMS:
                        - Consumer lag alerts fire on `notification.dispatch` topic while pods emit `MemberIdRequiredException` or `CommitFailedException: Offset commit cannot be completed since the member is already part of an existing group`.
                        - Repeated `Revoking previously assigned partitions` log cycles every few minutes.

                        DIAGNOSIS:
                        1. Compare processing time per batch (`max.poll.records`) against `max.poll.interval.ms` (default 300s). Slow downstream SMTP/push providers frequently exceed `max.poll.interval.ms` and trigger group eviction.
                        2. Check pod OOMKills or rolling restarts causing frequent membership churn in the consumer group.
                        3. Inspect partition skew: verify partition key distribution (e.g., `tenantId`) is not routing >50% of traffic to a single partition.

                        REMEDIATION:
                        1. Reduce `max.poll.records` (e.g., from 500 to 50) or increase `max.poll.interval.ms` to 600000ms so batches finish well within the poll window.
                        2. Configure `CooperativeStickyAssignor` and static group membership (`group.instance.id`) to prevent stop-the-world rebalances during brief restarts.
                        3. Route slow or failing external webhook deliveries to a dedicated retry/DLQ topic (`notification.dispatch.retry`) instead of blocking the primary consumer thread.
                        4. Confirm `kafka_consumergroup_lag` trends steadily downward across all partitions.
                        """
                ),
                new CreateRunbookRequest(
                        "JWT Signature & Key Rotation Failure",
                        "auth-service",
                        "Security",
                        """
                        SYMPTOMS:
                        - Sudden surge in HTTP `401 Unauthorized` responses across all microservices with `SignatureException: JWT signature does not match locally computed signature` or `ExpiredJwtException`.
                        - Users logged in immediately before a deployment are rejected on subsequent API calls.

                        DIAGNOSIS:
                        1. Check if `JWT_SECRET` or JWKS public key URI differs across replicas or reverted to a fallback dev key after a secret-manager sync failure.
                        2. Verify NTP clock skew across nodes (`chronyc tracking`); drift > 30 seconds causes premature `nbf`/`exp` validation failures.
                        3. Confirm whether an uncoordinated symmetric key rotation overwrote the active signing key without preserving the prior key ID (`kid`) during the overlap window.

                        REMEDIATION:
                        1. Restore or synchronize the authoritative `JWT_SECRET` / JWKS keystore across `auth-service` and all verifying resource servers, then trigger a rolling restart.
                        2. For planned key rotations, publish both the previous and new `kid` verification keys for at least `app.jwt.expiration-ms` (24 hours) before retiring the old key.
                        3. Add startup health/config assertions validating `JWT_SECRET` length (>= 256 bits) and non-placeholder entropy in production environments.
                        4. Monitor `401` response rate on `/api/**` and verify newly issued tokens validate cleanly across services.
                        """
                )
        );

        for (CreateRunbookRequest runbook : defaultRunbooks) {
            runbookService.createSystemRunbook(runbook);
        }
        log.info("Seeded {} default production runbooks and indexed them into VectorStore.", defaultRunbooks.size());
    }
}
