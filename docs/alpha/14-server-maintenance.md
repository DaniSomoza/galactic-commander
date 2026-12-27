# 14. Stop and start the server

For the version after 0.0.1. **Draft to refine with the owner before implementing it.**

The owner needs to stop the game by hand, for example to deploy a new version, or when an error appears and it has to be
investigated without the game changing at the same time.

## Decided

- The owner can stop and start the server manually.
- It is not part of 0.0.1. Until then, a task that fails without end is solved by hand (see below).

## Today

- `docker compose stop game-engine` stops the engine cleanly. The tasks wait in the database, and the engine processes them
  in order when it returns.
- Only the engine stops. The APIs still accept orders, and the players do not know that the game is stopped.
- An unexpected error in a task aborts the cycle, and the same task is tried again forever. Later tasks wait. See
  [tech debt](../tech-debt.md#high-priority-correctness-and-robustness).

Stopping the server does not repair a failing task. It gives time to investigate it safely.

### By hand, during 0.0.1

1. Stop the engine and make a [backup](13-deployment-and-backups.md#backups).
2. Look for the `task_failed` events in the engine logs. They have the identifier of the task.
3. Restore the backup in local, find the cause and fix it in the code. Never mark a task as processed by hand.
4. Deploy the fix and start the engine. The pending tasks continue in order.

## Proposal

- Store the state in the database, with the reason and the time: **running** or **stopped**. It survives restarts and
  deploys.
- When it stops, the engine finishes the current second and processes no more. It keeps running, so the
  [server status](11-engine-status.md) can show that the stop is intentional.
- While it is stopped, the API rejects new orders with its own error code. Reading the game is still possible.
- The players see a notice with the reason in the whole game.
- One command for the owner to stop, start and ask for the state. No administration page.

## Acceptance criteria

- [ ] After stopping, no task is processed and no order is accepted, also after restarting the containers.
- [ ] No second is left half processed.
- [ ] After starting, the pending tasks run once and in order.
- [ ] The players see the notice, and it disappears without reloading the page.
- [ ] Nobody but the owner can stop or start the server.

## Tests

Engine: stop between seconds, restart while stopped, start with pending tasks. API: each order is rejected and reads
work. Frontend: notice, and its end.

## Open decisions

1. **What happens with the time of the stop?** If the game catches up, all the fleets of those hours arrive at once and
   nobody can react to an attack. If the clock freezes, every pending date must move by the duration of the stop.
   _Recommendation: catch up for short stops, such as a deploy. Study the frozen clock for the long ones._
2. Should it stop by itself when the same task fails several times? _Recommendation: yes, and tell the owner._
3. How is it operated: a command in the server, or a protected endpoint? _Recommendation: a command. It adds no
   public entry._
4. Can players still use the inbox, the simulator and other actions that are not orders? _Recommendation: yes._
