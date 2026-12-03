# Security Policy

## Reporting a vulnerability

**Do not open a public issue or pull request for a security problem.** This
repository is public, and an issue body stays indexed even after it is edited or
deleted.

Report privately through GitHub:
[**Report a vulnerability**](https://github.com/by-carlos/tensei/security/advisories/new).
That opens a draft advisory visible only to you and the maintainer.

If that form is unavailable, contact the maintainer,
[Carlos Eng](https://github.com/by-carlos), through his GitHub profile and ask
for a private channel before sending any detail.

Include what you can: the affected file (the output style or a skill), the version from
`.claude-plugin/plugin.json`, the steps to reproduce, and what an attacker gains.
Scrub the report the same way an issue would be scrubbed -- placeholders instead
of real hostnames, paths, addresses or credentials.

Expect an acknowledgement within a week. This is a single-maintainer project
worked on in spare time, so a fix may take longer than that; you will be told
where it stands. Please give the maintainer a reasonable window to ship a fix
before disclosing publicly.

## Supported versions

Only the most recent release is supported. Releases are distributed from the
`release` branch, which the marketplace entry in
[`by-carlos/claude-plugins`](https://github.com/by-carlos/claude-plugins) points
at; `main` is the working branch and is not a distribution channel.

## What is in scope

Tensei is a Claude Code plugin: an output style and two small skills. There
is no server, no service and no code that runs outside your own Claude Code
session. In scope:

- Text in the output style or a skill that can induce Claude to write, send
  or publish something without the approval the rules require.
- The `uninstall-legacy` skill removing or changing anything beyond the three
  old Tensei files under the active profile's `daikenja/` folder and the
  Tensei import line in that profile's `CLAUDE.md` (the profile's folder is
  `$CLAUDE_CONFIG_DIR`, or `~/.claude`), or doing so without a backup.
- Secrets or personal data committed to this repository, including in history.
- A weakness in the release path: the tag, the `release` branch, or the CI
  workflows.

## What is out of scope

- Vulnerabilities in Claude Code or the Claude API. Report those to their own
  maintainers.
- Anything requiring an attacker who already controls your machine or your
  Claude Code configuration.
