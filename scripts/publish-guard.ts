// Runs as `prepublishOnly`, which npm runs only when it publishes a folder. Releases publish a packed tarball, so they skip it.
console.error(
  [
    "::error::Don't publish repo-cortex by hand from a clone.",
    "Releases go through .github/workflows/release.yml, which records provenance.",
    'CONTRIBUTING.md\'s "Releases" section has the steps.',
  ].join("\n"),
);
process.exit(1);
