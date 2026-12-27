# 12. Individual ranking

Testers want to compare themselves. The scoring must be right from the first day, as wrong points are difficult to
fix later. The page can come during the alpha.

## Decided

- Global ranking of players by total points, with position, name, race and alliance.
- Points by researches, units and battles.
- Pages, the position of the player and a deterministic order for ties.
- **Before the alpha:** scoring reviewed and API ready. **During the alpha:** the page.

## Today

- `Point` stores an entry each time a player scores: `playerId`, `points`, `type` (`Research`, `Unit`, `Battle`),
  `taskId`, `sourceName` and `second`. There is an index by `playerId` and `points`.
- A research and a build give their resource cost when they finish. A battle gives the value of the
  units destroyed. They are saved in the same transaction as the effect.
- Only the alliance roster reads them, adding all the entries of its members.
- The Ranking section of the menu is empty.

## Proposal

### Scoring review

Check, with a test for each one, that:

- a retried or repeated task never scores twice;
- a cancelled or rejected work scores nothing;
- a build scores the whole batch, and a research the level that it finished;
- each player of an alliance scores only their own kills. Neutral garrisons do not score;
- losing units or planets does not remove points;
- the sum of the three types is always the total.

If a rule looks wrong, ask before changing it. It is a balance decision.

### API

`GET /ranking?page=` returns, for each player, position, name, race, alliance, total and points by type. It also returns the
position of the player who asks and the number of pages. Players without points are included.

Calculate it with one aggregation, with a short cache (e.g. one minute) shared by every page. With tens of players it is
enough. If it is slow, the next step is a total per player updated in the transaction that scores, which needs
a migration. Do not start with it.

## Privacy

The ranking has only names, race, alliance and points. Never emails, internal ids, resources or planets. The points by
type tell how a player plays, and it is accepted as part of the ranking.

## Acceptance criteria

- [ ] The scoring review is done and has its tests.
- [ ] Two requests with the same data give the same order, also with ties and between pages.
- [ ] A player finds their position without going through the pages.
- [ ] Measured with 100 players and 100,000 entries, and the time is in the pull request.
- [ ] _(during the alpha)_ The page shows the ranking and highlights the player.

## Tests

Engine: the scoring review. API: order, ties, pages, player without points or alliance, own position, private fields,
invalid page and request without session. Frontend: list, own row, empty ranking and error.

## Open decisions

1. Who goes first in a tie? _Recommendation: the player who reached the score first, and then by name._
2. Do tied players share the position? _Recommendation: no. Each one has a different position._
3. Hide the empty Ranking section until its page exists? _Recommendation: yes, like the other empty sections._
