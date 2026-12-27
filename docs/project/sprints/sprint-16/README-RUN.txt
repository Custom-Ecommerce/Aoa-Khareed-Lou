HOW TO RUN SPRINT 16 (full testing, hands-off, one fresh session per batch)

BEFORE YOU START (once)
1. Docker Desktop is already running with mongo-verify up (the runner never starts Docker). Keep the PC awake (never sleep while plugged in). Close heavy apps: this PC has 8 GB.
2. Chrome is open with the "Claude in Chrome" extension installed and signed in to the SAME account as Claude Code. Allow the extension on localhost. Use a Chrome window you do not need: Claude opens its own tabs, but do not click inside them while it works.
3. In a terminal at the repo root:  claude --version  and  claude --chrome  (type /chrome to see "connected", then exit). If batch T1 ends with "BLOCKED: Chrome", do this step again.
4. The sprint branch is created by T1 from main. main must contain the repo reorganize (PR #12).

TWO LAPTOPS (important)
- Run this sprint on ONE laptop only. The runner tells every session the name of the computer it runs on (RUNNER NOTE) and the session must pick the Chrome of that computer (list_connected_browsers, select_browser) and write its choice to verify/sprint-16/BROWSER.txt. It must never touch the Chrome of the other laptop.
- Make sure the two laptops have DIFFERENT names (Windows: Settings > System > About > Rename this PC), otherwise a session cannot tell them apart and will stop with "BLOCKED: Chrome (which laptop?)".
- If the extension shows the browser under another name than the computer name, start the runner like this (PowerShell):  $env:S16_BROWSER="name shown in the extension"; node docs/project/sprints/sprint-16/run-sprint-16.mjs
- While this sprint runs, the Claude work on the other laptop keeps using its own Chrome. Do not start the same sprint on both laptops, and do not start two Claude sessions on the same Chrome.

RUN
   node docs/project/sprints/sprint-16/run-sprint-16.mjs
The runner runs T1, then T2 ... T13. Each batch is a new session that reads 00_CONTEXT.txt, PROGRESS.txt, BUGS.md and earlier reports first, does ONLY its batch, fixes every bug it finds (test first), writes its report, adds "Tn DONE ..." to PROGRESS.txt and commits locally.
- Usage limit: the runner waits (until the reset time if the message gives it, otherwise 20 minutes at a time) and restarts the SAME batch in a fresh session.
- Resume after closing the terminal or restarting the PC: run the same command. Batches already DONE are skipped.
- It stops with exit code 2 on "BLOCKED: reason" (read the reason: Chrome, Docker, a wrong branch), and with 3 or 4 when a session ends with no DONE and no limit message.
- Without Chrome: S16_NO_CHROME=1 node ...  (only the batches that do not need a browser will make sense; use it only for a test of the runner).
- Everything is printed live and saved in docs/project/sprints/sprint-16/reports/logs/.
- The runner forbids git push, reset, rebase, clean, stash and branch delete. You push yourself at the end.
- Settings: S16_WAIT_MIN (default 20), S16_MAX_TRIES (default 60).

WHAT IS LEFT FOR YOU (Claude Code cannot do it): a real Android phone on mobile data with Wi-Fi off, Firefox, Safari or an iPhone, your own eyes on the design, approvals (film script, wording, logo, legal text, testimonials). The list is in reports/S16-FINAL_REPORT.md. Your checklist stays in Testing/version-01/testing-checklist.html.
