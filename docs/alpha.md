# Alpha 0.0.1

What has to be ready so the project owner and some friends can test the game dynamics, in which
order, and what is still undecided. Each feature has its own document and its own pull request.

How to read the feature documents:

- **Decided** — confirmed by the project owner. Implement it as written.
- **Today** — how the code behaves now, checked when it was written.
- **Proposal** — a suggested implementation. It can change in the pull request.
- **Open decisions** — nobody has decided them. Ask the owner before implementing them. The
  recommendation is only a suggestion.

## Where we are

- **Done:** all the rules of the game, five playable races, special planets, battles, alliances and the inbox.
- **Missing to launch:** the session and registration, the server with its backups, the diagnostics of the engine and the
  review of the scoring.
- **Not needed to launch:** see [During the alpha](#during-the-alpha).

## Missing to launch, in order

| #   | Feature                                                                 | Size   | Why here                                                                                                                     |
| --- | ----------------------------------------------------------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 9   | ✅ [Task history of the player](alpha/09-task-history.md)               | Medium | It helps to investigate any problem of the next ones                                                                         |
| 10  | [Session, registration and login](alpha/10-session-and-registration.md) | Small  | A reload loses the player today. Nothing else can be tested comfortably in a real server before this                         |
| 13  | [Deployment, updates and backups](alpha/13-deployment-and-backups.md)   | Large  | It has the most unknowns (server, domain, email). Doing it early leaves time to rehearse, and the next ones are tested on it |
| 11  | [Engine diagnostics and server status](alpha/11-engine-status.md)       | Medium | It needs a server running for days to be useful. It must collect data before the players arrive                              |
| 12  | [Individual ranking](alpha/12-ranking.md): scoring review and API       | Small  | Independent. It must be right before the first real point                                                                    |

The number is the one of the document, not the order. One pull request for each feature. 13 can be divided: first the
server, then the closed registration, then backups and rehearsals.

```mermaid
flowchart LR
    F9[9 Task history ✅] --> F10[10 Session]
    F10 --> F13[13 Deployment]
    F13 --> F11[11 Engine status]
    F13 --> R[Rehearsal]
    F11 --> R
    F12[12 Scoring and ranking API] --> R
    R --> A[Alpha 0.0.1]
```

## During the alpha

They do not block the start:

- better design of the errors of login and registration;
- the page of the individual ranking;
- final images of the units;
- visual fixes;
- balance changes from the experience of the players, always with a [migration](development.md#migrations).

## Still to decide

**Not approved.** The owner decides if they enter, and when.

### Recommended before the first external player

| Candidate                             | What happens today                                                                                                                                                                                                                                     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A failing task stops the game**     | An unexpected error in one task is retried forever and delays all the later ones. The diagnostics will show it, but not solve it. At least, document how the owner unblocks it. See [tech debt](tech-debt.md#high-priority-correctness-and-robustness) |
| **Fleets blocked after an error**     | If an arrival is rejected, its fleet stays in flight and uses a slot. The diagnostics will detect it. The owner needs a way to recover it                                                                                                              |
| **Empty sections**                    | Resources, Specials, Ranking and Settings are in the menu without content, and the dashboard shows an empty box. Hide them                                                                                                                             |
| **"Schedule" buttons without effect** | They appear for researches and units but do nothing. Hide them or connect them to the API, which already accepts a date                                                                                                                                |
| **Way to send feedback**              | There is none. An external channel is enough for a few friends                                                                                                                                                                                         |

### Can wait

| Candidate                                 | What happens today                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Cancel scheduled orders**               | The player sees the pending orders in [Logs](game.md#logs), but cannot cancel them                                                                           |
| **Forgotten password**                    | There is no way to recover an account. The owner can do it by hand                                                                                           |
| **Bonuses without effect**                | `STEALTH_FLEETS_BONUS` (ghosts), `INTERGALACTIC_TRAVEL_BONUS` and the intergalactic threshold of each race are not used. Implement them or stop showing them |
| **Failure messages of researches/builds** | When a queued or scheduled one is rejected, the player only sees it in Logs. Fleets do send a message                                                        |
| **Size of the universe**                  | There are 2,880 planets whatever the number of players. A few friends may take long to meet                                                                  |

Not proposed for the alpha: activatable specials, counterattacks, unit capture, chat, more languages, moons and
deep space. They stay in the [roadmap](roadmap.md).

## Release checklist of 0.0.1

**Code**

- [ ] Features 10, 11, 12 (scoring and API) and 13 merged, with their acceptance criteria checked.
- [ ] Every candidate "before the first external player" is done or rejected by the owner.
- [ ] Tests and linter green in `main`. The three Dependabot alerts reviewed.
- [ ] Version `0.0.1` in the packages and a git tag. Images built from that tag.

**Server**

- [ ] HTTPS, domain and CORS checked from another network. MongoDB is not reachable.
- [ ] New secrets, different from `.env.example`. `TRUST_PROXY=true`.
- [ ] Registration only for the invited people. Activation email received in a real inbox.
- [ ] Data kept after recreating the containers and after restarting the server.

**Data**

- [ ] The last automatic backup is out of the server and was restored successfully.
- [ ] Update with a migration, and rollback, rehearsed with a copy.
- [ ] The database is created again from zero just before the start. **It is the last reset.**

**Rehearsal**, some days with only the owner and test accounts in the real server:

- [ ] Register, activate, log in, reload, log out and expired session.
- [ ] Research, build, explore, transport, attack, colonize and conquer, with two players.
- [ ] Engine stopped for ten minutes: it recovers, and the server status shows it.
- [ ] No unexpected exceptions, blocked fleets or blocked builds in the server status.
- [ ] Points of the ranking checked by hand for one player.

**Start**

- [ ] The players know how to send feedback, that it is an alpha and what happens with their progress.
- [ ] From this moment, the [rule of the migrations](development.md#migrations) applies: no more resets.

## Game features

The rules of the game for the alpha are finished. Only the final images are missing, and they do not block the start.

| #   | Feature                                                                     | Size   | Needs | Why here                                                                                                          |
| --- | --------------------------------------------------------------------------- | ------ | ----- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | ✅ [Cancel researches and builds](game.md#cancelling-researches-and-builds) | Small  | –     | Independent. It is the first order that cancels a pending task, and the next ones follow its pattern              |
| 2   | ✅ [Recall fleets](game.md#recalling-a-fleet)                               | Medium | –     | Automatic exploration needs it                                                                                    |
| 3   | ✅ [Abandon planets](game.md#abandoning-a-planet)                           | Medium | –     | Completes the ways to lose a planet, which special planets must handle                                            |
| 4   | ✅ [Initial garrisons](game.md#initial-garrisons)                           | Medium | –     | Changes the creation of the universe, as special planets do. It sets the difficulty of the early game             |
| 5   | ✅ [Special planets](game.md#special-planets)                               | Large  | 3, 4  | Losing a planet must already work in every case                                                                   |
| 6   | ✅ [Planets section](game.md#planets-section)                               | Medium | 3, 5  | Shows special planets in their own tab and offers to abandon a planet                                             |
| 7   | ✅ [Automatic exploration](game.md#automatic-exploration)                   | Medium | 2     | Uses the recall to stop. The planets section makes its results useful                                             |
| 8   | [Content of four more races](alpha/08-races-content.md)                     | Huge   | –     | Independent of the code above. Units, heroes and researches are ready. The final images can come during the alpha |

## Rules for these pull requests

- Follow [AGENTS.md](../AGENTS.md) and the [security checklist](security.md).
- Resolve the open decisions of the feature with the owner first, and update its document.
- When a feature is merged, move its rules to [game.md](game.md), update the
  [roadmap](roadmap.md) and delete its document from `docs/alpha/`. The documents 9 to 13
  stay until the release, because the checklist uses them.
