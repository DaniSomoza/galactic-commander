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
- **Blocked second**: the second that the engine cannot complete because a task throws. It shows its failed attempts,
  the time spent in all of them, its lag and the tasks that are already completed.
- **Tasks that fail repeatedly**: pending tasks with 3 or more unexpected exceptions. A task that recovers leaves
  the list.
- **Work that did not finish on time**: fleets in flight, researches and builds that had to end before the last
  completed second. Nothing will finish them. They appear when their time passes, not before. A stopped engine does not
  count here, because it will finish them when it returns. They do not change the color.

### Performance

The unit is the **simulation second**, with all its batches and attempts. The engine can need several: an order without
date runs in the last processed second, a cycle has a limit of batches, and an exception repeats the tasks that were not
confirmed.

`engineStats.ts` keeps one **open second** in memory and adds to it:

- the time spent working, also in the attempts that fail. The waits between cycles do not count;
- the tasks and battles, only after their commit. What was rolled back is not there, so nothing is counted twice;
- the lag when its first work started and when the last one ended;
- **repeated transactions**: times that MongoDB repeated a transaction. One transaction with 500 arrivals that is
  repeated once is 1, not 500. The production of resources counts too;
- **failed attempts**: times that an unexpected exception stopped the second. The next cycle tries it again;
- the **version of the game**, from `GAME_VERSION`. If an update restarts the engine in the middle of a second, it is the
  version that did its last work. The seconds from before the v0.0.2 do not have it, and neither does the local environment.

The second is closed when the clock of the engine passes it, at the end of a cycle, as it cannot have more tasks. Only then it is
one sample of the histogram, the maximums and the slowest seconds, in the real hour when its last work ended.

The values are saved every minute, when the engine stops and after a cycle with an error, never for each task or
second. It is outside the transactions of the game, and the engine does not wait for the save of a failed cycle.

Each save is one small transaction of its own with the hours, the exceptions and the open second. A completed second
leaves `engine_open_second` in the same transaction that adds it to its hour, so:

- a crash loses at most the work that was not saved yet. What was already saved stays, also after several restarts
  without a save in the middle, because the start reads the open second and does not delete it;
- a completed second is never in both places, so a restart does not count it twice;
- a save that fails changes nothing and is only logged. Its values stay in memory and the next save tries them again. If
  60 saves fail in a row, the oldest values are discarded.

| Collection           | What it stores                                                                           | Retention                  |
| -------------------- | ---------------------------------------------------------------------------------------- | -------------------------- |
| `engine_hours`       | One document for each real hour with work: counters, maximums and histogram of durations | Whole game                 |
| `engine_hours`       | Inside it, the details of the 20 slowest seconds of the hour                             | 30 days                    |
| `engine_open_second` | One document with the open second, to show a blocked one and to continue after a restart | Until the second is closed |
| `engine_failures`    | One document for each task with an unexpected exception: class of the error and attempts | Whole game, it is very few |

- The histogram has fixed ranges: 10, 25, 50, 100, 250, 500, 1,000, 2,500 and 5,000 ms. The mean and the maximums
  are exact. p95 and p99 are the upper limit of their range, and the page says that they are approximate.
- The second of a detail leads to its tasks: it is their `processedAt`.
- A task with several exceptions is counted once, with its attempts.
- **Last 24 hours**: the totals have whole hours, so they start at the beginning of the first one and can have almost
  25 hours. The page shows the exact start. The slowest seconds are filtered one by one by the real time when their
  work ended, not by the simulation second, as an engine that recovers works today on old seconds.
- **Whole game**: the totals and maximums are kept for the whole game, but there are only details of the last 30 days.

Known limits, accepted for the alpha:

- Only the 20 slowest seconds of each hour are kept. In the first hour of the last 24, slower seconds from before the
  limit can take the place of one that is inside, and it is not shown. The totals and the maximums do have it.
- Each engine has its own open second. The deployment has one engine. With several, a second can be counted more than
  once. See the [technical debt](../tech-debt.md).
- If MongoDB confirms a task but its answer is lost, the engine finds the task already processed and does not count it.
- If the connection is lost exactly while a save is confirmed and does not return for two minutes, the save is repeated
  and its values can be counted twice.
- If the open second cannot be read when the engine starts, it starts a new one.

### Page

The state with its color, and the performance and the 10 slowest seconds of the last 24 hours or of the whole game. It
is refreshed every 10 seconds. If the API does not answer, the page says so and hides the old values.

## Privacy

Every player can see the page, so it only has totals. No names, player ids, planets, coordinates or payloads. A task that fails
shows its type, id and the class of the exception, never its message or its data.

## Acceptance criteria

- [x] With the engine stopped for a minute, the page shows the lag growing. After the start, it returns to zero.
- [x] A second that is slow on purpose appears with its duration, tasks by type and time.
- [x] A task that always throws appears as failing repeatedly, with its attempts, and with the second that it blocks.
- [x] A second with several batches, attempts or restarts is only one second, with all its time and tasks.
- [x] A fleet without arrival and a research without finish task are detected.
- [x] The history is still there after restarting the engine.
- [x] A day without players adds no details, only summaries of hours with work.
- [x] The [engine benchmark](../development.md#engine-benchmark) shows no relevant difference with and without it.

## Tests

Engine: duration and lag with a controlled clock, catch-up of several seconds, histogram and percentiles, limit of
details, restart, failure while saving, seconds with several batches, exceptions before and after confirmed tasks, and
repeated transactions, several restarts, and a crash or an error in the middle of a save. API: each abnormal state, the limits of the last 24 hours,
empty database and no private data. Frontend: three states, and server that does not answer.

Seeing a blocked task does not unblock it. In 0.0.1 it is [solved by hand](14-server-maintenance.md#by-hand-during-001).
