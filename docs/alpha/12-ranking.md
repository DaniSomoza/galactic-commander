# 12. Individual ranking

Testers want to compare themselves. The scoring must be right from the first day, as wrong points are difficult to
fix later.

Implemented together with this document.

## Decided

- Global ranking of players by total points, with position, name, race and alliance.
- Points by researches, units and battles.
- Pages of 20 players and the position of the player who asks.
- In a tie, the player who reached the score first goes first, and then by name. Each player has a different position.

## How it works

### Scoring

`Point` stores an entry each time a player scores: `playerId`, `points`, `type` (`Research`, `Unit`, `Battle`),
`taskId`, `sourceName` and `second`. It is saved in the same transaction as the effect.

- A research gives the cost of the level that it finished, and a build the cost of the whole batch.
- A battle gives the cost of the units that the player destroyed. Allies do not share them.
- A repeated, cancelled or rejected task gives nothing. A neutral garrison does not score.
- Losing units or planets does not remove points.

The review did not find anything to change.

### API

`GET /ranking?page=` returns, for each player, position, name, race, alliance, total and points by type. It also returns
the position and the page of the player who asks, and the number of pages. Players without points are included.

It is calculated with one aggregation of the points. Every page shares the result for a minute, so a new score, or a new
player, can take a minute to appear. With 100 players and 100,000 entries it takes about 0.1 seconds. If it is slow one day,
the next step is a total per player updated in the transaction that scores, which needs a migration.

### Page

The Ranking section shows a table, highlights the player and has a button that goes to their position.

## Privacy

The ranking has only names, race, alliance and points. Never emails, internal ids, resources or planets. The points by
type tell how a player plays, and it is accepted as part of the ranking.

## Acceptance criteria

- [x] The scoring review is done and has its tests.
- [x] Two requests with the same data give the same order, also with ties and between pages.
- [x] A player finds their position without going through the pages.
- [x] Measured with 100 players and 100,000 entries, and the time is in the pull request.
- [x] The page shows the ranking and highlights the player.

## Tests

Engine: the scoring review. API: order, ties, pages, player without points or alliance, own position, private fields,
invalid page and request without session. Frontend: list, own row, empty ranking and error.
