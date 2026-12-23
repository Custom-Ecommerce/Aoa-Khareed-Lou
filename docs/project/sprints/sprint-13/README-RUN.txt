HOW TO RUN SPRINT 13 (hands-off, one fresh session per batch)

1. Docker Desktop must already be running with mongo-verify up (the runner never starts Docker). Keep the PC awake (Settings > Power: never sleep while plugged in).
2. In a terminal (PowerShell or Git Bash) at the repo root, with the "claude" command available (claude --version):
     node docs/project/sprints/sprint-13/run-sprint-13.mjs
3. The runner runs B1, then B2 ... B8. Each batch is a new session that reads 00_CONTEXT.txt, PROGRESS.txt and earlier reports first, does ONLY its batch, writes its report, adds "Bn DONE ..." to PROGRESS.txt, commits locally.
4. When the usage limit hits, the runner waits (until the reset time if the message gives it, otherwise 20 minutes at a time) and starts the SAME batch again in a fresh session. A cut-off batch continues from its uncommitted work and the earlier commits.
5. To resume after closing the terminal or restarting the PC: run the same command. Batches already DONE are skipped.
6. It stops (exit code 2) when a batch writes "BLOCKED: reason", or (3/4) when a session ends with no DONE and no limit message. Everything is printed live in the terminal and also saved in docs/project/sprints/sprint-13/reports/logs/.
7. The runner forbids git push, reset, rebase, clean, stash and branch delete for Claude Code. You push yourself at the end.
Settings you can change with environment variables: S13_WAIT_MIN (default 20), S13_MAX_TRIES (default 60).
