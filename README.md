# Tensei

The Daikenja way of working, for every Claude Code session on your computer,
as a plugin.

Answers lead with the finding, push back on a wrong premise and say how sure
they are. Design advice lists every option, ranked, and a lasting design is
reviewed before you see it. Every message makes sense to someone who saw
none of the earlier ones. Nothing others can see goes out without your yes,
apart from opening a pull request.

Tensei ships as an **output style that switches itself on while the plugin is
enabled**. Its text goes with every request and updates with the plugin:
there is no copied file to keep current.

## Install

Tensei is published through the `by-carlos/claude-plugins` catalog. Once it
is listed there, add the catalog and install `tensei` from it, then
start a new session.

**If you used `/daikenja:tensei` before**, remove the old copy so the rules
do not load twice: run `/tensei:uninstall-legacy`. It backs up
everything first. See [`docs/upgrading.md`](docs/upgrading.md).

## What is in it

| Part | What it does |
|---|---|
| `output-styles/tensei.md` | The rule text, forced on while the plugin is enabled. |
| `skills/plan-review-lenses/` | Lets the rule text read the design-review lenses from wherever the plugin is installed. |
| `references/plan-review-lenses.md` | The lenses, a byte-identical copy from `by-carlos/plan-staged-rollout`. |
| `skills/design-record/` | Says where a design's rejected options are recorded, and reads the design-note convention. |
| `references/designs.md` | The convention for dated design notes, a byte-identical copy from `by-carlos/plan-staged-rollout`. |
| `skills/uninstall-legacy/` | `/tensei:uninstall-legacy`: removes the old copy-based install. |
| `skills/keep-alive/` | `/tensei:keep-alive`: keeps an idle session's one-hour prompt cache from lapsing for a long wait. |
| `agents/claude-api-reference.md` | A helper that answers Claude API and model questions without loading the large reference into your conversation. |
| `hooks/guard-cd` | Refuses a `cd` that would make Claude Code ask for approval, so the command is re-run without it. |
| `hooks/guard-dialog-codes` | Refuses a question dialog that names things by code instead of in words. |
| `hooks/check-lint-on-edit` | Lints each edited Python, shell, Dockerfile or YAML file with the linters you have installed. |
| `hooks/session-end-return-to-main` | When a session ends on a finished, clean branch, switches the repository back to `main`. |
| `hooks/session-start-ssh-no-auto-fix` | On an SSH host, tells the session that Auto-fix does not exist there and to watch CI with a background command instead. |
| `hooks/register.ts`, `hooks/keep-alive.ts` | Where Claude Code loads hooks modules: keeps large idle sessions warm in the background, with no extra turn, and draws the footer button for it. |
| `hooks/usage-gate.ts` | Refuses a costly subagent or workflow launch when the five-hour usage window is at 90% or more, so you choose to wait, run anyway or run cheaper. |
| `hooks/output-trim.ts` | Cuts Bash output past 200 lines to its first and last lines, with the full output saved in the session's scratch folder. |
| `hooks/tool-deferral.ts` | Moves tool groups a repository's recent sessions never called behind tool search. |
| `hooks/privacy-check.ts` | Refuses a file write derived from your personas file outside the session's scratch folder. |
| `hooks/terminal-banner.tsx` | Shows a pop-up and a banner while a command Claude runs in a terminal tab waits for your password, PIN or yes/no. |
| `scripts/claude-with-token` | Runs the `claude` CLI with a long-lived token loaded. |

## Limits worth knowing

- **One output style at a time.** While this plugin is enabled, its style
  overrides the one you picked in settings.
- **Subagents do not get it.** Output styles apply to the main conversation
  (and to a fork); other subagents run their own system prompt.
- **`claude -p` gets it too.** The Claude Code docs do not say so, but a
  test on Claude Code 2.1.333 (3 Dec 2026) showed the forced style loading in
  `claude -p`, in an interactive CLI session, and over a user-set
  `outputStyle`.

Your own `CLAUDE.md` still wins wherever the two differ.

## Read more

- [The guide](docs/guide.md): what changes, side by side, and every rule in
  plain words.
- [`CHANGELOG.md`](CHANGELOG.md) and [`docs/upgrading.md`](docs/upgrading.md).
- [`CONTRIBUTING.md`](CONTRIBUTING.md) to change it.

## History

This repository was split out of
[`by-carlos/daikenja`](https://github.com/by-carlos/daikenja) with the
history of the Tensei files kept. Commit messages were not rewritten, so a
`#N` in a commit from before the split means `by-carlos/daikenja#N`.

## License

[FSL-1.1-ALv2](LICENSE).

© 2026 [Carlos Eng](https://github.com/by-carlos). For a commercial licence or consulting,
contact me on [GitHub](https://github.com/by-carlos) or
[LinkedIn](https://www.linkedin.com/in/carlos-eng/).
