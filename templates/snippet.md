## The cortex

For planning or "why" questions, start at `{{dir}}/README.md` and open only the files it points to; don't grep the repo first. At the end of a session, update `{{dir}}/now.md` if the focus moved, add a line to the milestone's log in `{{dir}}/milestones/` if there is one, and record any decision you made in `{{dir}}/decisions/` as `status: proposed` (`npx repo-cortex decision "<title>"{{dirFlag}}`). Run `npx repo-cortex check{{dirFlag}}` after editing the cortex.
