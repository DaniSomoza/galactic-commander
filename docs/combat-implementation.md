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
