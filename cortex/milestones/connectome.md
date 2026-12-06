---
summary: Why the Connectome milestone exists, why it comes before Documentation, and what finishes it.
updated: 2026-12-05
---

# Connectome (0.2.0)

Tracked in [epic #37](https://github.com/alanbsmith/repo-cortex/issues/37). The design is in [discussion #36](https://github.com/alanbsmith/repo-cortex/discussions/36), and the rules are in [decision 0018](../decisions/0018-connect-cortexes-with-a-connectome.md).

## Why

Some work spans several repos that depend on each other. One repo changes a file format or delays a feature, and the others find out late. Each cortex answers for its own repo, and nothing answers what breaks elsewhere if this repo changes. A connectome is a cortex for the connections between repos. This milestone builds the first one by hand, for two repos (ontology-kit and eval-kit, an evaluation runner), so the pattern comes from something real before any command encodes it.

## Why now

The owner put it before the Documentation milestone, so the docs describe single and multi-repo use as people really do it. It also gives the skill a real second repo to run on: eval-kit's first cortex replaces the "try it on a second repo" purpose of the Canvas Kit trial.

## Done when

A fresh agent, starting only at the connectome's README and reading no source code, correctly answers three questions:

- **Format:** if ontology-kit changes the snapshot resource, what breaks, in which repo, and who has to be told?
- **Timing:** what is eval-kit waiting on from ontology-kit right now?
- **Privacy:** what may ontology-kit's public brain say about eval-kit?

## Log

- 2026-12-05: Recorded the milestone and proposed decision 0018.
- 2026-12-05: Wrote the connectome path into the build-cortex skill (`references/connectome.md`) and added `Role` and `Cortex` columns to the `related-projects.md` template.
- 2026-12-05: The owner accepted decision 0018, eval-kit decisions 0001 to 0014 and the connectome's decision 0001.
- 2026-12-05: Finished. The cold read passed (#39), and every repo's PR merged. Two open questions whose triggers this milestone met (one agent instructions file, what 1.0 means) wait for Documentation planning.
