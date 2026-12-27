# 11. Engine diagnostics and server status

If the engine stops or falls behind, the whole game stops. The owner needs to see it, and to find out why, without
reading the logs of the container.

## Decided

- Reuse the metrics and logs that exist. No administration panel.
- A public diagnostics page inside the game is enough: **Server status**.
- It shows the state now, the performance of the simulation seconds and a history that survives restarts.
- **Processing duration** and **accumulated lag** are different values and are never mixed.
- It does not change the processing rules, the transactions or the order of the tasks.
- It does not store a document for each second forever.

## Today

- `engineMetrics.ts` counts in memory processed, rejected, failed and skipped tasks, cycles, attempts and maximum
  lag. It writes them to the log every minute and sets them to zero.
- `EngineState` stores `lastProcessedTime` and the lock. Seconds without tasks are not processed one
  by one: the engine jumps to the next second with work.
- A rejected task ends in `ERROR`, which is normal in the game. An **unexpected** exception leaves it `PENDING`,
  aborts the cycle and is retried forever. It delays all the later tasks and is only in the logs. See
  [tech debt](../tech-debt.md#high-priority-correctness-and-robustness).

## Two values, two problems

| Value               | Definition                                                    | If it is high                                       |
| ------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| Processing duration | Real time spent on the tasks of one simulation second         | That second has too much work. Look at its tasks    |
| Accumulated lag     | Real time minus the simulation second that is being processed | The engine was stopped, blocked or slow for a while |

Example: second 10,010 starts at 10,010 and ends at 10,014. Its duration is 4,000 ms. The lag is 0 when it starts
and 4,000 ms when it ends. Second 10,011 can take 20 ms and still have almost 4,000 ms of lag.

## Proposal

### State now

Read when the page asks for it, with a short cache in the API (e.g. 10 seconds):

- last simulation second processed and current lag;
- pending tasks, and overdue ones (planned before the last processed second);
- processed and rejected tasks, and unexpected exceptions, since the start of the game and in the last 24 hours;
- tasks that fail repeatedly: type, identifier, error code, attempts and first failure;
- fleets in flight without a valid pending arrival;
- researches and builds whose finish task is not pending or is overdue.

The lag must come from the oldest overdue task too: a stopped engine does not write anything.

### Performance

Each second **with tasks** measures: simulation second, real start and end, duration, lag at start and end,
number of tasks, tasks by type, battles, fleets, players, units, errors and retries.

| What is stored                                                   | Retention    | Size                       |
| ---------------------------------------------------------------- | ------------ | -------------------------- |
| Hourly summary: counters, maximums and a histogram of durations  | Whole alpha  | 24 small documents per day |
| Detail of the slowest seconds, and of every second over 1,000 ms | Last 30 days | Limited per hour           |

- The histogram has fixed ranges (e.g. 10, 25, 50, 100, 250, 500, 1,000, 2,500 and 5,000 ms). Mean and maximum are
  exact. p95 and p99 are approximate and the page says so.
- From them: longest second and when, maximum lag and when, slowest seconds, mean, p95, p99, most tasks in a second
  and how many seconds took more than one real second.
- The engine keeps the current values in memory and saves them every minute and when it stops, outside the game
  transactions. A crash loses at most the last minute.
- A failure while saving statistics is logged and never affects the game.
- The detail of a slow second has its simulation second, which leads to its tasks through `processedAt`.

### Page

One page with three blocks: state (green, yellow or red), performance and slowest seconds.

## Privacy

The page is public, so it only has totals. No names, player ids, planets, coordinates or payloads. A task that fails
shows its type, id and error code, never its data.

## Acceptance criteria

- [ ] With the engine stopped for a minute, the page shows the lag growing. After the start, it returns to zero.
- [ ] A second that is slow on purpose appears with its duration, tasks by type and time.
- [ ] A task that always throws appears as failing repeatedly, with its attempts.
- [ ] A fleet without arrival and a research without finish task are detected.
- [ ] The history is still there after restarting the engine.
- [ ] A day without players adds no details, only summaries of hours with work.
- [ ] The [engine benchmark](../development.md#engine-benchmark) shows no relevant difference with and without it.

## Tests

Engine: duration and lag with a controlled clock, catch-up of several seconds, histogram and percentiles, limit of
details, restart, failure while saving and retried tasks counted once. API: each abnormal state,
empty database and no private data. Frontend: three states, and server that does not answer.

## Open decisions

1. Can the page be seen without a session? _Recommendation: only with a session. When the API is down it would not
   work anyway._
2. Units and battles of a recent second can reveal that somebody is fighting. _Recommendation: show
   the details of a second only after one hour, and the totals at once._
3. When is it yellow and red? _Recommendation: yellow over 5 seconds of lag; red over 60, or with a task that fails
   repeatedly._
4. Seeing a blocked task does not unblock it. Is the recovery of blocked tasks needed before the alpha? See
   [the plan](../alpha.md#still-to-decide).
