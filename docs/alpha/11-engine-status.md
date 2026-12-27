# 11. Engine diagnostics and server status

If the engine stops or falls behind, the whole game stops. The owner needs to see it, and to find out why, without
reading the logs of the container.

Implemented together with this document.

## Decided

- Reuse the metrics and logs that exist. No administration panel.
- A diagnostics page inside the game is enough: **Server status**. Any player with a session can see it.
- It shows the state now, the performance of the simulation seconds and a history that survives restarts.
- **Processing duration** and **accumulated lag** are different values and are never mixed.
- The details of a second are shown at once, also its battles and units. A player can notice that somebody is
  fighting, but not who or where.
- Yellow over 2 seconds of lag. Red over 30, or with a task that fails repeatedly (3 attempts).
- It does not change the processing rules, the transactions or the order of the tasks.
- It does not store a document for each second forever.

## Two values, two problems

| Value               | Definition                                                    | If it is high                                       |
| ------------------- | ------------------------------------------------------------- | --------------------------------------------------- |
| Processing duration | Real time spent on the tasks of one simulation second         | That second has too much work. Look at its tasks    |
| Accumulated lag     | Real time minus the simulation second that is being processed | The engine was stopped, blocked or slow for a while |

Example: second 10,010 starts at 10,010 and ends at 10,014. Its duration is 4,000 ms. The lag is 0 when it starts
and 4,000 ms when it ends. Second 10,011 can take 20 ms and still have almost 4,000 ms of lag.

## How it works

### State now

`GET /server-status` reads it when the page asks for it. All the pages share the same answer for 5 seconds.

- **Lag**: the current second minus the last second that the engine completed. An engine without work advances its
  clock every second, so an old clock means that it is stopped, blocked or slow. A stopped engine does not need to
  write anything.
- **Pending and overdue tasks**: a task is overdue when it should have run more than 2 seconds ago.
- **Tasks that fail repeatedly**: pending tasks with 3 or more unexpected exceptions. A task that recovers leaves
  the list.
- **Work that did not finish on time**: fleets in flight, researches and builds that had to end before the last
  completed second. Nothing will finish them. They appear when their time passes, not before. A stopped engine does not
  count here, because it will finish them when it returns. They do not change the color.

### Performance

`processTasks.ts` measures each second with tasks. `engineStats.ts` keeps the values in memory and saves them every
minute, when the engine stops and after a cycle with an error. It is outside the transactions of the game: a crash
loses at most the last minute, and a failure while saving is only logged.

| Collection        | What it stores                                                                           | Retention                  |
| ----------------- | ---------------------------------------------------------------------------------------- | -------------------------- |
| `engine_hours`    | One document for each real hour with work: counters, maximums and histogram of durations | Whole game                 |
| `engine_hours`    | Inside it, the details of the 20 slowest seconds of the hour                             | 30 days                    |
| `engine_failures` | One document for each task with an unexpected exception: class of the error and attempts | Whole game, it is very few |

- The histogram has fixed ranges: 10, 25, 50, 100, 250, 500, 1,000, 2,500 and 5,000 ms. The mean and the maximums
  are exact. p95 and p99 are the upper limit of their range, and the page says that they are approximate.
- The second of a detail leads to its tasks: it is their `processedAt`.
- A task with several exceptions is counted once, with its attempts.

### Page

The state with its color, and the performance and the 10 slowest seconds of the last 24 hours or of the whole game. It
is refreshed every 10 seconds. If the API does not answer, the page says so and hides the old values.

## Privacy

Every player can see the page, so it only has totals. No names, player ids, planets, coordinates or payloads. A task that fails
shows its type, id and the class of the exception, never its message or its data.

## Acceptance criteria

- [x] With the engine stopped for a minute, the page shows the lag growing. After the start, it returns to zero.
- [x] A second that is slow on purpose appears with its duration, tasks by type and time.
- [x] A task that always throws appears as failing repeatedly, with its attempts.
- [x] A fleet without arrival and a research without finish task are detected.
- [x] The history is still there after restarting the engine.
- [x] A day without players adds no details, only summaries of hours with work.
- [x] The [engine benchmark](../development.md#engine-benchmark) shows no relevant difference with and without it.

## Tests

Engine: duration and lag with a controlled clock, catch-up of several seconds, histogram and percentiles, limit of
details, restart, failure while saving and retried tasks counted once. API: each abnormal state,
empty database and no private data. Frontend: three states, and server that does not answer.

Seeing a blocked task does not unblock it. In 0.0.1 it is [solved by hand](14-server-maintenance.md#by-hand-during-001).
