/**
 * The pull request conventions, in one place: scripts/pr.ts checks PR bodies against the categories and
 * scripts/changelog.ts groups the changelog by them. CONTRIBUTING.md documents the list.
 */

/**
 * Release categories, in the order the changelog lists them. Each PR picks one in its `## Release Category`
 * section. `about` is what the PR template shows.
 */
export const CATEGORIES = [
  { name: "CLI", about: "commands, flags, output and exit codes" },
  {
    name: "Check",
    about:
      "the rules of `repo-cortex check`, including any change that can fail a cortex that passed",
  },
  { name: "Templates", about: "what `init`, `decision` and `snippet` write" },
  { name: "Skill", about: "skills/build-cortex" },
  { name: "Documentation", about: "the README, CONTRIBUTING.md and the docs" },
  {
    name: "Infrastructure",
    about: "CI, the release workflow, build and repo tooling, tests",
  },
] as const;

export type Category = (typeof CATEGORIES)[number]["name"];

export const CATEGORY_NAMES: readonly Category[] = CATEGORIES.map(
  (c) => c.name,
);
