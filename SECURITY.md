# Security policy

## Report a vulnerability

Please don't open a public issue, pull request or discussion about a vulnerability.

Report it privately through GitHub: open the repo's **Security** tab and choose **Report a vulnerability**, or go straight to [the report form](https://github.com/alanbsmith/repo-cortex/security/advisories/new). You need a GitHub account.

It helps to include:

- the version or commit you tested
- the steps to reproduce the problem
- what someone could do with it

## Scope

- The CLI: `bin/`, `src/` and `templates/`.
- The skill: `skills/build-cortex/`.
- The release workflow: [`.github/workflows/release.yml`](.github/workflows/release.yml).

## Supported versions

Security fixes go into the newest release, which is 0.1.x today. Older releases don't get them.

## What to expect

One person maintains repo-cortex, so there's no promised time for a reply or a fix.

The maintainer reads your report and replies in the same private thread. If they confirm the problem, they work on a fix and publish a GitHub security advisory when it's out. The advisory credits you, unless you'd rather it didn't. If they don't think it's a vulnerability, they say why.

Please keep the details private until the fix is out.
