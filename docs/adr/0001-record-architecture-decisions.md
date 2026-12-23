# 0001: Record architecture decisions

- Status: Accepted
- Date: 2026-12-22
- Supersedes: None
- Superseded by: None

## Context

The Pixel Art Builder moved out of
[wintermuted/game-of-life](https://github.com/wintermuted/game-of-life) into this repository,
recorded there in
[ADR 0006](https://github.com/wintermuted/game-of-life/blob/master/docs/adr/0006-move-pixel-art-builder-to-its-own-repository.md).
game-of-life records its decisions as ADRs following the wintermuted ADR standard, and every
active wintermuted repository is to adopt it
([wintermuted/corpo#1](https://github.com/wintermuted/corpo/issues/1)). This repository started
with none.

## Decision

We will record significant architecture decisions in `docs/adr/` following the
[wintermuted ADR standard](https://github.com/wintermuted/corpo/blob/main/adr/STANDARD.md),
starting new ADRs from its
[template](https://github.com/wintermuted/corpo/blob/main/adr/template.md).

We will keep the [index](README.md) current and point coding agents at these records through the
standard's instruction snippet in
[`.github/copilot-instructions.md`](../../.github/copilot-instructions.md).

Decisions made while this code lived in game-of-life stay recorded there. This repository's ADRs
start from the split.

## Consequences

- Decisions have one documented location, format and status vocabulary, shared with other
  wintermuted repositories, and agents are told to check them before architectural changes.
- Contributors update the index in the same pull request as an ADR, and change direction through
  superseding ADRs rather than rewriting accepted ones.
- Nothing checks the ADR format automatically. Reviewers check it.
