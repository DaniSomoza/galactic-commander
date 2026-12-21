# Combat implementation plan

1. Build a deterministic, database-free resolver inside game-engine. Test targeting,
   round boundaries, shields, damage transfer, kill attribution, recovery and replay.
2. Run the resolver in a browser worker on the existing calculator route. Use public
   race templates, manual bonuses and user-entered custom stats. Keep scenarios and
   results in a bounded local history per player. Never query hidden units by name.
3. Group arrivals before departures. Validate existing legs, snapshot participants
   before losses, settle casualties, perks, claims, cargo, points and reports atomically.
   Exercise stale tasks, retries, simultaneous arrivals and observer isolation.
4. Render the same report in the inbox and calculator. Check type builds, lint,
   regression suites and large scenarios before merging.

Scope follows [combat rounds](combat-rounds.md) and [planetary battles](battles.md).
Live missions are the current exploration, deployment, return and colonization legs.
Collection, conquest, alliances and activated specials require their own mission or
membership systems. The calculator can group players and enter special effects manually.

## Delivered design

- The engine and the Vite worker import the same pure TypeScript resolver. No new
  service or simulation endpoint is needed. The worker takes only scenario data and
  can be terminated. The UI limits each run to 12 players and 100,000 units. The race
  catalog excludes special units on the server. Custom names never trigger lookups.
- The server constructs live inputs from persisted fleets, garrisons and perks.
  Finish events must still match the active leg. A stable seed comes from the universe,
  planet, second and first trigger. Fight members and observers get separate private
  inbox copies of the same snapshot with public names and effective stats.
- Pending finishes at potential battle destinations share the existing guarded MongoDB
  transaction for that second. All fights are calculated before settlement. Stable planet
  and task order breaks ties for colony slots. The planet's last battle time also makes
  post-combat loading work after a restart. Ordinary flights keep strict validation.
- Fully destroyed fleets lose cargo. Survivors unable to fly stay on the destination
  with excess cargo. Surviving units return to full health for the next encounter.
  Every destroyed enemy unit grants its resource cost to the player landing the final hit. Each participant currently represents one side
  in live play. Orbital and ground defenses are supported. The existing laser cannon
  is orbital and the catalog has no ground unit yet.
- Apply the normal game-engine migrations before rollout. Monitor battle_settled
  duration, player count and rounds. Extremely large simultaneous encounters can hit
  transaction time or MongoDB document limits. A persistent phase split is deferred
  until measurements justify it. See [recovery design](battles.md#persistence-and-recovery).

## Shot details in reports

Version 1 saves the starting seed, ordered stacks with their effective stats and
initial quantities, and the impact count for each turn. The inbox and simulator
replay the same resolver in a browser worker when a reader opens a turn. Each page
returns up to 25 impacts. Late pages replay earlier draws, trading CPU time on
demand for bounded report size. No per-shot log is written to MongoDB or local
storage. Replay cannot grant points or change the game.

A shot number groups a primary hit and any jumps in that turn. Each hit shows its
incoming attack, shield absorption, health damage, remaining health and shield,
survivors and kill credit. Only excess damage continues, rounded down after the
20% penalty. The available remainder may go unused if no legal target remains.
Unit numbers are local to a stack. Replays track targets through slot swaps and
freeze the firing roster before each turn, so a destroyed unit may still fire.

Preserve the version 1 rules and draw order when adding another replay version.
Reports without a supported version retain their original totals and turn summaries.
