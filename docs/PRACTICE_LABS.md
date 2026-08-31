# DAU Practice Labs contract

This repository is the canonical handshake for **DAU Practice Labs**. It is not the Practice Labs themselves.

Dead Air University (**DAU**) teaches a concept. A specialised **Practice Lab** lets the learner practise that concept. DAU then records lightweight evidence that practice occurred.

Canonical DAU: [https://github.com/anil-ganti-nbc/idle-time-learning-doodad](https://github.com/anil-ganti-nbc/idle-time-learning-doodad)

## Ownership

DAU owns:

- curriculum
- mastery
- spaced repetition
- quizzes
- placement
- progression
- browser-local learning state

A Practice Lab owns:

- interactive practice state
- its own local saves, presets, and UI

A Practice Lab must not return mastery scores, SRS intervals, quiz scores, course completion, or proficiency judgements.

## DAU facts this contract is aligned to

Inspected from the canonical repository
[`anil-ganti-nbc/idle-time-learning-doodad`](https://github.com/anil-ganti-nbc/idle-time-learning-doodad)
at commit `bf63b3d`.

### Curriculum shape

`Category → Course → Module → Concept → Lesson`

Machine IDs are kebab-case strings:

| Layer | Examples |
| --- | --- |
| Subject / category | `music-theory`, `death-metal`, `semiconductors`, `compilers`, `networking`, `horology`, `cpu` |
| Course | `mus-foundations`, `dm-construction`, `semi-process`, `cmp-frontend`, `net-foundations`, `horo-foundations`, `cpu-foundations` |
| Concept | `mus-rhythm`, `dm-riff-cell`, `semi-wafer` |
| Lesson | opaque string on the lesson record, always paired with `conceptId` |

Music / death-metal courses currently in DAU:

- `mus-foundations`, `mus-harmony`, `mus-heavy`
- `dm-history`, `dm-construction`, `dm-advanced`

DAU has no practice-module code today. Practice evidence is not part of export schema v2.

### Learning state

All learning state is browser-local.

| Key | Store | Contents |
| --- | --- | --- |
| `dau-progress-v1` | `localStorage` | profile, SRS / concept progress, sessions, custom catalog, course placement |
| `dau-live-session` | `sessionStorage` | in-progress lesson |
| `dau-secrets` | `localStorage` | optional API keys |
| export format | JSON file | `dead-air-university-export`, `schema_version: 2` |

PGLite / Postgres is only for optional auth. It never holds learning state.

SRS is SM-2 relative and is computed from quiz score plus self-rating. Practice Labs must not schedule reviews.

## Request flow

DAU → validated practice payload → Practice Lab.

```text
DAU lesson
  → parsePracticeRequest()
  → encodePracticeRequest()          // generic Practice Labs
  → encodeChudboxPracticeQuery()     // Chudbox adapter
  → lab URL ?practice=<url-safe-base64-json>
```

Generic request fields:

- `schemaVersion` (currently `1`)
- `sourceApp`
- `labId`
- `conceptId`
- `lessonId`
- `practiceType`
- `goal`
- optional `initialState`, `parameters`, `allowedTools`, `constraints`, `completionCriteria`

Keep guitars, wafers, packets, compiler passes, and watch gears inside `parameters` / `constraints`. The common schema does not know about them.

Malformed JSON, unknown keys at the top level, and unsupported `schemaVersion` values are rejected.

## Result flow

Practice Lab → validated lightweight result → DAU.

Generic envelope:

```json
{
  "type": "dau:practice-result",
  "result": {
    "schemaVersion": 1,
    "labId": "chudbox",
    "conceptId": "mus-rhythm",
    "lessonId": "mus-rhythm",
    "completed": true,
    "attempts": 2,
    "timeSpentMs": 84000,
    "selfRating": 4
  }
}
```

DAU should validate:

1. message shape
2. schema version
3. expected Practice Lab
4. expected concept / lesson
5. `event.origin` against an allow-list for that Practice Lab

`matchPracticeResult()` rejects a result that names the wrong Practice Lab, concept, or lesson.

## Isolation

Practice Labs can run as separate local applications or repositories. This skeleton does not embed them, proxy them, or host their assets.

A missing `launchUrl` on a registry row means “this environment does not know where the Practice Lab lives.” It does not mean the Practice Lab is unimplemented if `status` is `implemented-external`.

## Chudbox compatibility

Chudbox is the first implemented external Practice Lab. Live Chudbox inspection was unavailable here. No Chudbox GitHub URL is recorded, and no substitute repository was searched.

Published contract used as the adapter reference:

- launch: `/?practice=<url-safe-base64-json>`
- payload fields include `schemaVersion`, `sourceApp`, `conceptId`, `lessonId`, `practiceType`, `goal`, `tempo`, `patternLength`, `allowedTools`, `constraints`, `completionCriteria`
- result fields: `conceptId`, `lessonId`, `completed`, `attempts`, `timeSpentMs`, optional `selfRating`
- existing message: `postMessage({ type: "chudbox:practice-result", result })`

The adapter:

- lifts `parameters.tempo` / `parameters.patternLength` to Chudbox top-level fields
- does not send `labId` to Chudbox
- fills `labId: "chudbox"` and `schemaVersion: 1` on the way back
- adapts `chudbox:practice-result` into the generic DAU result

Chudbox does not need to be rewritten for this skeleton.

## Planned Practice Labs

Registry metadata only. Not implemented here. `canLaunchLab` is false:

- Fab Lab
- Compiler Workbench
- Packet Lab
- Movement Bench
- Pipeline Playground

## Adding a future Practice Lab

1. Add a registry row in `src/practice-labs/registry/labs.ts`.
2. Add a Practice Lab-specific parameters schema only if the companion cannot live in the open `parameters` record.
3. Set `launchType` / optional `launchUrl`.
4. If the Practice Lab already has a private message type, add an adapter next to `adapters/chudbox.ts`.
5. Map DAU `supportedCourseIds` / `conceptPatterns`.

Do not change the core request or result schema for a new instrument.

## Capability matching

`getCompatibleLabs(courseId, conceptId)` uses the static registry only.

`canLaunchLab(labId)` is true for `available` and `implemented-external`. Planned and disabled Practice Labs cannot launch.

There is no recommendation engine.

## Session layer (DAU-owned)

The wire remains schemaVersion 1. Optional handshake fields (`sessionId`, `nonce`, `exerciseId`, `exerciseVersion`, `issuedAt`, `expiresAt`, `returnOrigin`) may appear on request and result. Frozen consumers can ignore them.

DAU creates the session before launch and ingest:

- origin allow-list is required; `"*"` is rejected
- a thin result without `sessionId` binds to the unique open session for that `labId`
- duplicate / cancelled / expired / stale-nonce results are rejected
- evidence is stored separately from SRS (`dau-practice-evidence-v1`)
- mastery fields on the result still fail schema validation

Handbook v0.1 is a first-class adapter (`labId: clank-systems-handbook`). It does not echo session identity. DAU correlates the open session and still origin-checks `event.origin`.

## Deferred considerations

Not implemented, on purpose:

- practice evidence fields on DAU export v2
- iframe sandboxing and per-lab origin configuration UI
- curriculum JSON in DAU that points at a Practice Lab
- feeding practice results into SRS
- live Chudbox source inspection
- hosting or rewriting any planned Practice Lab
- accounts, cloud sync, backend, or plugin infrastructure

If a future Practice Lab needs a richer handshake, document the gap rather than growing this skeleton first.
