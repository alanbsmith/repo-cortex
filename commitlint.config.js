// Conventional Commits, checked on every commit (.husky/commit-msg) and on each PR's commits and title (.github/workflows/pr.yml).
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // `feat(check): Warn about a stale milestone log`: the subject starts with a capital.
    "subject-case": [2, "always", "sentence-case"],
    // The scope is optional. When there is one, it names the part of the repo that changed.
    "scope-enum": [
      2,
      "always",
      [
        "cli", // the command line and its commands (src/)
        "check", // repo-cortex check
        "templates", // what init and decision write
        "skill", // skills/build-cortex
        "cortex", // this repo's own cortex/
        "release", // publishing
        "deps", // dependency updates
      ],
    ],
    // Commit bodies are prose paragraphs, unwrapped like the docs.
    "body-max-line-length": [0],
    "footer-max-line-length": [0],
  },
};
