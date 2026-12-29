# Rules for changing this repository

- Every change to code, workflows or documentation goes through a pull request into `main`. Do not push such changes to `main` directly, and do not force-push.
- Work on a separate branch taken from the latest `main`. Once a pull request is merged, start again from `main`.
- Run `node --test test_mirror.cjs` before opening a pull request. Do not skip or disable a test to make it pass.
- The pull request says what changed, why, the test results and what could not be checked.
- The repository owner reviews and merges. Claude does not approve, merge or turn on auto-merge.
- Exception: the scheduled data update (`publish_mirror.cjs`) and the verification workflow keep updating the FDA files under `data/` and the `orange-book-verified` branch without a pull request.
- This repository is public. Add only public FDA data and the tools for it.
