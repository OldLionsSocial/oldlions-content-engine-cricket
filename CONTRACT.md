# Ops system → content engine: data contract

The ops system sends one event per change. Full examples are in `samples/`.

## How to send an event

```
POST https://api.github.com/repos/<OWNER>/oldlions-content-engine-cricket/dispatches
Authorization: Bearer <fine-grained GitHub token: this repo only, Contents read & write>
Accept: application/vnd.github+json

{ "event_type": "ops-event", "client_payload": { "data": { ...event... } } }
```

The event goes inside `data` because GitHub limits `client_payload` to 10 top-level keys.
GitHub replies `204 No Content` on success. The pack appears at
`https://<OWNER>.github.io/oldlions-content-engine-cricket/packs/<pack-id>/` a minute or two later.
The build also writes `engine-receipt.json` into the Drive Content folder (see Receipts). That file is not committed.

## When to send

| Ops system moment | `event` value | Pack produced |
|---|---|---|
| Fixture created (or date/venue/time changed) | `fixture.created` / `fixture.updated` | Fixture graphic + captions |
| Team selected and confirmed | `team.selected` | Playing XI with the captain's photo, plus a match-day poster |
| CricClubs scorecard imported | `scorecard.imported` | Result, player of the match, and a milestone post for every 50, 100 or 5-for |
| Games milestone flagged | `milestone.games` | Yellow milestone card ("75 games"), with the note in the caption facts |
| Weekly, e.g. Thursday evening | `fixtures.weekly` | Club-wide weekend fixtures (carousel if more than 7 games) |
| Weekly, e.g. Monday morning | `results.weekly` | Club-wide weekend results |

Send one event per team per match. Re-sending the same event rebuilds and replaces that pack.

## Fields used by every event

| Field | Type | Example | Notes |
|---|---|---|---|
| `schema` | string | `"oldlions-engine-event/v1"` | **Required on every event.** The build fails without it |
| `event` | string | `"fixture.created"` | See table above |
| `matchId` | string | `"M-2026-0412"` or a UUID | Ops system match ID. Existing ids and UUIDs are both accepted |
| `band` | string | `"junior"` | Optional. A junior-band event must set `junior: true` on every player |
| `competition` | string | `"Premier League"` | |
| `round` | string | `"Round 4"` | Optional |
| `format` | string | `"50 overs"` | Optional |
| `team` | object | `{ "id": "T1", "name": "1st XI" }` | Our team. `name` without the club name |
| `opponent` | object | `{ "name": "Kensington Ridge CC" }` | |
| `homeAway` | string | `"home"` or `"away"` | |
| `date` | string | `"2026-10-31"` | Match date, local |
| `startTime` | string | `"10:00"` | 24-hour, local |
| `venue` | object | `{ "name": "Old Lions Oval" }` | |

## `team.selected` adds

`players`: array, one per selected player.

| Field | Type | Notes |
|---|---|---|
| `id` | string | Ops system player ID: an existing id such as `P103`, or a lower-case UUID |
| `name` | string | Full name. Juniors are still drawn as first name + surname initial |
| `preferredName` | string | Optional; used when the roster has no Display name |
| `battingOrder` | number | 1–11, sets the order on the graphic |
| `captain`, `wicketKeeper` | boolean | |
| `junior` | boolean | **Required for under-18s.** Also true when the roster says Junior true |
| `photoConsent` | boolean | **No photo is ever used unless this is `true`** |
| `consentRef` | string | Required when a junior has `photoConsent: true`. The build fails without it |
| `photoUrl` | string | Public URL of the headshot (a background-removed PNG looks best) |

## `scorecard.imported` adds

| Field | Notes |
|---|---|
| `result` | `{ "outcome": "won" \| "lost" \| "draw" \| "tie" \| "no result" \| "abandoned", "margin": "34 runs", "tossNote": "..." }` |
| `innings` | `[{ "team": "Old Lions", "runs": 268, "wickets": 7, "overs": "50" }, ...]` in batting order. `wickets: 10` means all out |
| `batting` | **Our players only**: `[{ "playerId", "name", "runs", "balls", "fours", "sixes", "notOut" }]` |
| `bowling` | **Our players only**: `[{ "playerId", "name", "overs", "maidens", "runs", "wickets" }]` |
| `topPerformerId` | Optional. Set it to override the automatic player-of-the-match pick |
| `players` | The same player list as `team.selected` (needed for photos, consent and junior flags) |

`playerId` values must match the ops system player IDs (existing ids or UUIDs). People are never matched by name: two players can share a name and stay two people. The roster's Display name is used when it is set.

## `milestone.games`

```json
{ "schema": "oldlions-engine-event/v1", "event": "milestone.games", "date": "2026-12-06",
  "team": { "id": "11111111-1111-4111-8111-111111111111", "name": "1st XI" },
  "playerId": "22222222-2222-4222-8222-222222222222", "name": "Riley Quinn",
  "games": 75, "note": "blazer" }
```

`games` and `note` come from the event. The card is the yellow milestone design and reads "75 games". The note (for example "blazer") is included in the caption facts. The name goes through `safeName`. Add `junior: true` for an under-18, and do not set `photoConsent` unless `consentRef` is set.

## Names and photos

`safeName(player, roster)` is the only name drawn on a graphic or sent to Claude for a person: playing XI, results, player of the match, milestones, player-of-the-week candidates, leaderboard rows, the guess reveal, weekend lists (when a row names players) and newsletter milestones. A player is junior when the event says `junior: true` or the roster column Junior is true. Juniors are shown as first name plus surname initial, for example "Sam K.". A photo is used only when `photoConsent` is true (and the roster agrees, when it knows that player).

Before a pack is built the event is checked. A junior-band event (`band` or `team.band` of `junior`) fails if any player is missing `junior: true`. A junior with `photoConsent: true` and no `consentRef` fails. Unknown fields warn and do not fail the build. A failed check produces no pack.

## Roster

Set `photoLibrary.rosterCsvFileId` to the ops CSV in Drive. It is a plain file, so the engine downloads it. When that id is set it is preferred over `rosterSheetId`. Rows are de-duplicated by Ops player ID. Headers are matched by name: the existing photo-matching columns ("Name in photo files", "Other spellings in file names", "Ops player ID") plus Band, Junior, Photo consent, Consent ref, CricClubs player ID, Display name and Disambiguator. If one photo-file name maps to two ids, that name is skipped and listed in the run report. Display name is used when it is set.

## Receipts

After each pack builds, the engine writes `engine-receipt.json` under the Drive Content folder (`contentFolderId` in `config/club.json`), in a sub-folder named after `matchId` or, if there is no match id, the date. The file records pack id, kind, review page link, warnings and build time for each pack in that folder. Review links are not written into this repo. If Drive credentials or `contentFolderId` are missing, the build logs a warning and continues.

## `fixtures.weekly`

```json
{ "schema": "oldlions-engine-event/v1", "event": "fixtures.weekly", "date": "2026-10-31", "title": "Saturday 31 October and Sunday 1 November",
  "fixtures": [ { "team": "1st XI", "opponent": "Kensington Ridge CC", "date": "2026-10-31",
                  "startTime": "10:00", "venue": "Old Lions Oval", "homeAway": "home", "competition": "Premier League" } ] }
```

`date` is the first match day of the weekend; posting time is worked out from it.

## `results.weekly`

```json
{ "schema": "oldlions-engine-event/v1", "event": "results.weekly", "date": "2026-11-01", "title": "Weekend of 31 October",
  "results": [ { "team": "1st XI", "opponent": "Kensington Ridge CC", "outcome": "won", "margin": "34 runs",
                 "ourScore": "268/7 (50)", "theirScore": "234 (46.3)" } ] }
```

`date` is the last match day of the weekend. `outcome` uses the same values as `scorecard.imported`.

## Photos

Photos are not sent in events. The engine picks them from the Google Drive Photo Library using the
player IDs above, and only uses a player's photos when `photoConsent` is `true` in the event
(and on the roster, when the roster has that player). Studio photos must be named `PLAYERID_pose.jpg`.
The id may be an existing id or a UUID; hyphens are part of the id.

## Interactive posts

All take `"date"` (the day to post) and optional `"brand"` and `"sponsor"`.

Every event below also includes `"schema": "oldlions-engine-event/v1"`. Candidates, reveal, leaderboard rows and newsletter milestones should include `playerId` and `junior` so the name can be checked against the roster. `photoConsent: true` on a junior also needs `consentRef`.

```json
{ "schema": "oldlions-engine-event/v1", "event": "predict.open", ...fixture fields..., "prize": "a bar voucher", "question": "optional custom question" }

{ "schema": "oldlions-engine-event/v1", "event": "potw.vote", "date": "2026-11-02", "title": "Weekend of 31 October",
  "candidates": [ { "playerId": "P103", "name": "Thabo Mokoena", "team": "1st XI", "line": "112 off 118", "photoConsent": true } ] }

{ "schema": "oldlions-engine-event/v1", "event": "guess.player", "date": "2026-11-04", "playerId": "P103", "photoConsent": true, "clue": "Captain. Scored a hundred last weekend." }
{ "schema": "oldlions-engine-event/v1", "event": "guess.reveal", "date": "2026-11-05", "playerId": "P103", "photoConsent": true, "name": "Thabo Mokoena" }

{ "schema": "oldlions-engine-event/v1", "event": "leaderboard", "date": "2026-11-03", "season": "2026-27", "metric": "Runs", "subtitle": "Season leaders",
  "rows": [ { "playerId": "P103", "name": "Thabo Mokoena", "team": "1st XI", "value": 342 } ] }

{ "schema": "oldlions-engine-event/v1", "event": "quiz", "date": "2026-11-03", "question": "...", "options": ["A", "B", "C", "D"], "answer": "B", "explanation": "...", "law": "Law 28.3" }
{ "schema": "oldlions-engine-event/v1", "event": "quiz.answer", ...same fields... }
```

Player of the week: pick candidates across all teams (juniors as first name + initial). Up to four.

## `newsletter.weekly`

```json
{ "schema": "oldlions-engine-event/v1", "event": "newsletter.weekly", "date": "2026-11-02", "title": "Week of 2 November",
  "results":  [ ...same as results.weekly... ],
  "fixtures": [ ...same as fixtures.weekly... ],
  "milestones": [ { "playerId": "P103", "name": "Thabo Mokoena", "junior": false, "team": "1st XI", "text": "112 off 118 balls v Kensington Ridge CC" } ],
  "news":   [ { "title": "...", "text": "..." } ],
  "events": [ { "date": "2026-11-07", "title": "Quiz night", "details": "..." } ],
  "classifieds": [ { "category": "Gear for sale", "title": "...", "text": "...", "price": "R1,200", "contact": "..." } ] }
```

Only include **approved** classifieds. Send on Sunday evening so the draft is ready to check on Monday morning.

## Brands and sponsors

Any event can include `"brand": "super-sixers"` (or a franchise key from config/brands.json) and `"sponsor": "Sponsor name"` (must match a file name in Brand Assets / Sponsors).
