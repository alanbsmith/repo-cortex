---
summary: The project's own jargon, as used in plans, issues and the cortex.
updated: 2026-12-05
---

# Glossary

Words the project uses for its own work. Keep each entry to a line or two and link to where it's decided.

- **Cortex:** a folder of plain Markdown at a repo's root that holds the why behind the project ([decision 0001](decisions/0001-keep-a-cortex.md)). `cortex/` by default.
- **Connectome:** a cortex whose job is the connections between other cortexes: its members, the contracts between them, decisions more than one repo follows, and the waits across them ([decision 0018](decisions/0018-connect-cortexes-with-a-connectome.md)).
- **Contract:** what one repo promises another, kept in a connectome when more than one repo would have to change. It links to the code that defines the shape and never restates it ([decision 0018](decisions/0018-connect-cortexes-with-a-connectome.md)).
- **Living file:** any cortex file except a decision. Rewritten in place, so anything stale in one is an error.
- **Home:** the one place a kind of information lives, such as the tracker for statuses. The README's "Where things live" table lists them.
- **Cold read:** the skill's last test. A fresh subagent with no context reads the cortex and answers the owner's planning questions.
- **`TODO(cortex)`:** the marker the scaffold leaves where repo-specific content goes. `check` warns while any remain.
