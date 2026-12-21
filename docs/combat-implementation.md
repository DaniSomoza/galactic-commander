# Combat implementation plan

1. Build a deterministic, database-free resolver inside game-engine. Test targeting,
   round boundaries, shields, damage transfer, kill attribution, recovery and recording.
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
  planet, second and first trigger. Combatants and observers receive private
  inbox references to a single immutable report.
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

The resolver records the attacks it actually applies. No report needs a replay.
The engine writes one shared snapshot to `battlereports` and indexed blocks of up
to 500 gzip-compressed impacts per turn to `battlerounds`. Settlement, points,
the archive and all recipient messages commit together. The snapshot includes
planet coordinates, battle time, effective stats, bonuses, claims, awards, losses
and regeneration per group. Attacker and victim indices refer to this snapshot.
The seed, private cargo and fleet manifests stay out of public data.

`GET /messages` returns the planet name and report reference for each battle.
Opening one calls `GET /battle-reports/:id?universeName=...`. The API authenticates
the session and checks for a matching message owned by that player. It streams one
JSON document with every round and impact in order, supporting gzip. Deleting a
message revokes access and decrements the reader count in the same transaction.
Deleting the last copy also removes the report and its blocks.

The UI renders 25 impacts at a time from the downloaded report. Changing turns
or pages is local. The simulator retains all impacts in its worker result and saves
the last ten simulations in IndexedDB per account and universe. The history list
reads only timestamps and winners until a simulation is selected.

Full downloads trade first-open latency and client memory for local navigation.
A local test with one million Pirate ships in ten groups produced 604 impacts and
about 28 KB over gzip. A synthetic 180-group, 100-turn test produced 1,353,320
impacts and 11.8 MB compressed, expanding to 287 MB of JSON before parsing.
Monitor settlement time, response size and browser memory on large encounters.
Pre-release inbox copies and local histories are incompatible with this format.

Each page displays one card per firing group. Primary targets show
assigned quantities, shares, damage to shields and health, losses and survivors.
A jump shows the pooled excess and its 20% penalty. The visible attack count is
frozen at the start of the round. The damaged survivor carries its shield and health
into the next salvo. See [grouped combat](combat-rounds.md#one-round).
