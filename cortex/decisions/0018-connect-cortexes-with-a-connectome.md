---
summary: Plan across repos with a connectome, a cortex of members and contracts, under rules that keep links honest and private content private.
status: proposed
decided-by: owner, on a recommendation
date: 2026-12-05
updated: 2026-12-05
links: ["https://github.com/alanbsmith/repo-cortex/discussions/36", "https://github.com/alanbsmith/repo-cortex/issues/37"]
---

# 0018: Connect cortexes with a connectome

**Decision:** a **connectome** is a cortex whose job is the connections between other cortexes. It is a repo with an ordinary `cortex/` folder that holds its members, the contracts between them, decisions more than one repo must follow, a `now.md` and open questions. These rules govern it ([discussion #36](https://github.com/alanbsmith/repo-cortex/discussions/36) has the detail):

- **Link, don't copy.** A contract links to the code that defines a shape and never restates it. It says producer and consumer, the promise and why, which versions work together, and what counts as breaking. The connectome's `now.md` says which repo waits on which and why, links the issue and each member's `now.md`, and the issue wins when the two disagree. Status lives on a board for cross-repo issues only.
- **Placement.** A contract or decision lives in the repo that would have to change. If more than one would, it lives in the connectome, and each member links to it. A contract's shared promise goes in the connectome, and how a repo keeps it stays in that repo's cortex. A producer proposes a breaking change in the connectome first.
- **Backlinks.** Every link has a backlink, in `related-projects.md`, with a `role` of `neighbor`, `member` or `connectome`. A backlink may say less, down to a placeholder, but the row is there. The exception: when the link's existence is itself private, only the more private side has a row.
- **Information only flows toward a more private place.** Content is copied or summarized only into a place at least as private as its source. A link may point anywhere, but the words around it, and the URL, follow the less private side.
- **Links are GitHub URLs.** An agent reads a local checkout (`../<name>`) when there is one, and says so when it can't read a member.
- **One line in each member's agent instructions** points to the connectome's README for planning that crosses projects. Work inside one repo doesn't load it.
- **One word.** The docs say "connectome". What a repo or folder is called is up to its owner.

**Why:** some work spans repos that depend on each other, and one repo can change a file format or delay a feature that another needs. Each cortex answers for its own repo only, so the others find out late. The owner and a session settled the design in an interview, recorded in discussion #36. It stays proposed until the owner accepts it after the first connectome is tried by hand, before the CLI encodes it.

**Weighed:** neighbor links only, which show that repos are related but not what one promises another, so format and timing lag stay hidden. An MCP server first, which would build a reader before anyone knows what there is to read. A separate skill, when most of the work is the same as building a cortex, so the build-cortex skill gets a connectome path instead.

**Consequences:** repo-cortex ships no CLI code for this at first. A connectome is built by hand once, the same wait-for-evidence reasoning as [decision 0005](0005-check-only-what-every-cortex-shares.md) and [decision 0008](0008-no-cli-library-until-the-commands-need-one.md). The Connectome milestone ([epic #37](https://github.com/alanbsmith/repo-cortex/issues/37)) tests the rules. CLI support and an MCP server wait on the triggers in [open-questions.md](../open-questions.md).
