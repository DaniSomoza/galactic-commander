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
  can be terminated. The UI limits each run to 12 players and 1,000,000 units. The race
  catalog excludes special units on the server. Custom names never trigger lookups.
- The server constructs live inputs from persisted fleets, garrisons and perks.
  Finish events must still match the active leg. A stable seed comes from the universe,
  planet, second and first trigger. Fight members and observers get separate private
  inbox copies of the same snapshot with public names and effective stats.
- Pending finishes at potential battle destinations share the existing guarded MongoDB
  transaction for that second. All fights are calculated before settlement. Stable planet
  and task order breaks ties for colony slots. The planet's last battle time also makes
  post-combat loading work after a restart. Ordinary flights keep strict validation.
- Fully destroyed fleets unload their cargo into the battle planet’s stock. Survivors unable to fly stay on the destination
  with excess cargo. Validate return timing before unloading. If no return can be
  scheduled, land the surviving manifest once and notify its owner. Database errors
  still roll back the entire settlement. Surviving units return to full health for the next encounter.
  Every destroyed enemy unit grants its resource cost to the player landing the final hit. Each participant currently represents one side
  in live play. Orbital and ground defenses are supported. The existing laser cannon
  is orbital and the catalog has no ground unit yet.
- Apply the normal game-engine migrations before rollout. Monitor battle_settled
  duration, player count and rounds. Extremely large simultaneous encounters can hit
  transaction time or MongoDB document limits. A persistent phase split is deferred
  until measurements justify it. See [recovery design](battles.md#persistence-and-recovery).

## Shot details in reports

The inbox returns public names, observers, bonuses, effective unit stats, claims,
awards and round totals. The seed and fleet or garrison manifests stay on the
server. The authenticated endpoint `GET /messages/volleys` takes `universeName`,
`messageId`, `turn` and a one-based `page`. It selects the recipient's own battle
message and validates the requested page against the recorded impact count.
Each response contains at most 25 impacts. Attacker and victim indices refer
only to groups in this report.

The simulator runs the same replay locally in a worker. Late pages replay earlier
draws on demand to keep report size bounded. Replay never writes to the game.
Only grouped combat is supported. Discard pre-release test reports and simulation
history when changing incompatible rules.

Each page displays one card per firing group. Primary targets show
assigned quantities, shares, damage to shields and health, losses and survivors.
A jump shows the pooled excess and its 20% penalty. The visible attack count is
frozen at the start of the round. The damaged survivor carries its shield and health
into the next salvo. See [grouped combat](combat-rounds.md#one-round).
