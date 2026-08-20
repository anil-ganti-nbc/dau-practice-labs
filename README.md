# DAU Practice Labs

Canonical contract for **DAU Practice Labs**, the umbrella of interactive companions around [Dead Air University](https://github.com/anil-ganti-nbc/idle-time-learning-doodad) (**DAU**).

This repository is the authoritative reference for:

- practice request schema
- practice result schema
- Practice Lab registry conventions
- transport conventions (`?practice=` and `dau:practice-result`)
- Chudbox compatibility adapter
- DAU / Practice Lab ownership boundary
- procedure for adding future Practice Labs

It is a contract skeleton. It does **not** contain implementations of individual Practice Labs.

## Terminology

| Term | Meaning |
| --- | --- |
| DAU | Dead Air University |
| DAU Practice Labs | the umbrella: registry, contract, adapters, and this repository |
| Practice Lab | one interactive companion |
| Chudbox | the first implemented external Practice Lab |

## What is here

- static Practice Lab registry
- versioned request / result schemas
- URL-safe `?practice=` encode / decode
- `dau:practice-result` message helpers
- Chudbox adapter for the existing `chudbox:practice-result` contract
- `getCompatibleLabs` / `canLaunchLab`

The contract itself is in [`src/practice-labs/`](src/practice-labs/). The full handshake is documented in [docs/PRACTICE_LABS.md](docs/PRACTICE_LABS.md).

## Canonical DAU

DAU remains the authority over curriculum, mastery, SRS, quizzes, placement, and progression.

Canonical DAU: [https://github.com/anil-ganti-nbc/idle-time-learning-doodad](https://github.com/anil-ganti-nbc/idle-time-learning-doodad)

A Practice Lab only runs interactive practice and returns lightweight evidence that practice occurred. DAU learning state is browser-local (`dau-progress-v1`). Export format is `dead-air-university-export` v2. There is no practice-module code in DAU today.

## Chudbox

Chudbox is the first implemented external Practice Lab (`status: implemented-external`). Compatibility follows its published `?practice=` / `chudbox:practice-result` contract. No Chudbox GitHub URL is linked here; live inspection was unavailable when this skeleton was written, and no substitute repository was searched.

## Planned Practice Labs (metadata only)

These registry rows exist so DAU can name them. They are not implemented in this repository, and `canLaunchLab` is false for each of them:

- Fab Lab
- Compiler Workbench
- Packet Lab
- Movement Bench
- Pipeline Playground

## Size

The contract's only runtime validator is `zod`, which DAU already uses. This skeleton adds no other production packages.

## Non-goals

No Practice Lab simulations, plugin system, iframe framework, backend, accounts, cloud sync, grading engine, mastery engine, SRS, or curriculum editor.

## Verify

```bash
npm install
npm test
```
