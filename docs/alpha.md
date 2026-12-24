# Alpha 0.0.1

What has to be ready so the project owner and some friends can test the game dynamics, in which
order, and what is still undecided. Each feature has its own document and its own pull request.

How to read the feature documents:

- **Decided** — confirmed by the project owner. Implement it as written.
- **Today** — how the code behaves now, checked on 2026-12-24.
- **Proposal** — a suggested implementation. It can change in the pull request.
- **Open decisions** — nobody has decided them. Ask the owner before implementing them. The
  recommendation is only a suggestion.

## Selected features, in order

| #   | Feature                                                                     | Size   | Needs | Why here                                                                                               |
| --- | --------------------------------------------------------------------------- | ------ | ----- | ------------------------------------------------------------------------------------------------------ |
| 1   | ✅ [Cancel researches and builds](game.md#cancelling-researches-and-builds) | Small  | –     | Independent. It is the first order that cancels a pending task, and the next ones follow its pattern   |
| 2   | [Recall fleets](alpha/02-recall-fleets.md)                                  | Medium | –     | Automatic exploration needs it                                                                         |
| 3   | [Abandon planets](alpha/03-abandon-planets.md)                              | Medium | –     | Completes the ways to lose a planet, which special planets must handle                                 |
| 4   | [Initial garrisons](alpha/04-initial-garrisons.md)                          | Medium | –     | Changes the creation of the universe, as special planets do. It sets the difficulty of the early game  |
| 5   | [Special planets](alpha/05-special-planets.md)                              | Large  | 3, 4  | Losing a planet must already work in every case                                                        |
| 6   | [Planets section](alpha/06-planets-section.md)                              | Medium | 3, 5  | Shows special planets in their own tab and offers to abandon a planet                                  |
| 7   | [Automatic exploration](alpha/07-automatic-exploration.md)                  | Medium | 2     | Uses the recall to stop. The planets section makes its results useful                                  |
| 8   | [Content of the other six races](alpha/08-races-content.md)                 | Huge   | –     | Independent of the code above. One pull request per race, **in parallel** with the rest from the start |

Features 1, 2, 3, 4 and 8 do not depend on each other, so their order can change. The race content
is by far the largest item and most of it is design work. It will probably decide the date of the
alpha.

```mermaid
flowchart LR
    F3[3 Abandon planets] --> F5[5 Special planets]
    F4[4 Initial garrisons] --> F5
    F5 --> F6[6 Planets section]
    F3 --> F6
    F2[2 Recall fleets] --> F7[7 Automatic exploration]
    F6 -.-> F7
    F1[1 Cancel researches and builds]
    F8[8 Race content, one PR per race]
```

## Candidates found in the review

**Not approved.** These gaps were found while reviewing the code for the alpha. The owner decides
which ones enter.

### Recommended before the first external player

| Candidate                                  | What happens today                                                                                                                                                                            | Suggested moment             |
| ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **Production environment**                 | The repository has Dockerfiles and a local `docker-compose.yml`, but no deployment, HTTPS or backup configuration                                                                             | Start early, finish before 8 |
| **Policy for updates during the alpha**    | Content changes are applied by [resetting the database](../AGENTS.md#rules). With real players this deletes their progress. Decide between resets agreed with the testers and real migrations | Before inviting anyone       |
| **A failing task can stop the whole game** | An unexpected error in one task is retried forever and delays all the later ones. See [tech debt](tech-debt.md#high-priority-correctness-and-robustness)                                      | Before inviting anyone       |
| **Login and register errors**              | Both pages lack error handling and translations (`TODO` in the code). A wrong password shows nothing useful                                                                                   | Any time, small              |
| **Forgotten password**                     | There is no way to recover an account. For a few friends the owner could do it by hand                                                                                                        | Any time                     |
| **See and cancel scheduled orders**        | Fleets can be scheduled, but the player cannot see or cancel the pending orders. The Tasks page is a placeholder                                                                              | After 2, same pattern        |

### Recommended to test the dynamics properly

| Candidate                                 | What happens today                                                                                                                                                  | Suggested moment |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------- |
| **Empty sections**                        | Resources, Specials, Tasks, Ranking and Settings are in the menu without content, and the dashboard shows an empty box. Hide them or implement them                 | Before inviting  |
| **Ranking**                               | Points are stored for researches, units and battles, but only the alliance roster uses them. Testers cannot compare themselves                                      | After 6          |
| **Capture units**                         | `FLEET_CAPTURE_BONUS` (+20%) is one of the two bonuses of the pirates and has no effect, because units cannot be captured                                           | With 8           |
| **Bonuses without effect**                | `STEALTH_FLEETS_BONUS` (ghosts), `INTERGALACTIC_TRAVEL_BONUS` and the intergalactic threshold of each race are not used either. Implement them or stop showing them | With 8           |
| **Failure messages of researches/builds** | When a queued or scheduled research or build is rejected, the player is not told. Fleets do send a message                                                          | With 1           |
| **"Schedule" buttons**                    | They appear for researches and units but do nothing. The API already accepts a date                                                                                 | Any time, small  |
| **Size of the universe**                  | There are 2,880 planets whatever the number of players. A few friends may take long to meet. Special planets help, but only once explored                           | With 4 or 5      |
| **Way to send feedback**                  | There is none. An external channel is enough for a few friends                                                                                                      | Before inviting  |

Not proposed for the alpha: activatable specials, counterattacks, chat, more languages, moons and
deep space. They stay in the [roadmap](roadmap.md).

## Rules for these pull requests

- Follow [AGENTS.md](../AGENTS.md) and the [security checklist](security.md).
- Resolve the open decisions of the feature with the owner first, and update its document.
- When a feature is merged, move its rules to [game.md](game.md), update the
  [roadmap](roadmap.md) and delete its document from `docs/alpha/`.
