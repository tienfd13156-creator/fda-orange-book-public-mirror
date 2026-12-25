# FDA Orange Book public mirror

This repository contains only public FDA Orange Book data and tools for downloading, validating and transferring those public files. Private application source, internal users/projects/notes and authentication secrets do not belong here. Operator credential-entry tools are kept locally.

## Transfer test — 2026-12-02

A Windows scheduled task downloaded the official original TXT ZIP, validated it and pushed the ZIP/manifest successfully. Its actual Task Scheduler result was 0. The receiving Google application then downloaded the exact snapshot and independently checked its hash, three tables, identifiers, references, dates and row counts. The currently published dataset remained unchanged because the ZIP matched its existing baseline. Four subsequent hourly Google clock-trigger executions completed successfully.

The current snapshot is always the one in the [verified manifest](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/blob/orange-book-verified/data/latest.json). Snapshot used in this test:
- Official source: https://www.fda.gov/media/76860/download?attachment=
- Downloaded at: 2026-12-02T12:04:16.314Z
- Size: 1,104,034 bytes
- SHA-256: `d4dbc9d85df4fbd78c5e448f130a55b05054f529d2054a46df10735437792241`
- Counts: 48,990 products / 22,599 patent rows / 2,462 exclusivity rows
- [Scheduled-task data commit](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/commit/c2873e7dbc396b090a724deea2bcffcfcdf88e88)

## Schedule and failure behavior

The primary Windows task runs every Monday at 04:30 Vietnam time and requires the computer to be on, connected and logged in. It is configured to run when available after a missed start. The Google consumer checks the manifest hourly, and keeps its existing monthly synchronization schedule. A successful current test does not guarantee that a future scheduled run will succeed.

[check-freshness.yml](.github/workflows/check-freshness.yml) runs daily and fails when the verified snapshot is more than 10 days old. Snapshots older than 45 days are rejected as stale.

An installed Windows task does not change when this repository changes. Copy the updated scripts to the Windows machine, remove the old task and run `install_windows_schedule.ps1` again.

The GitHub-hosted direct FDA workflow (`fda-sync.yml`) is manual-only and is not a working fallback: every hosted Ubuntu and Windows attempt returned HTTP 404 / Not found. Its failed download never published replacement data.

## Validation and publication

The downloader verifies ZIP CRC and size limits, three required TXT tables, exact headers, dates, unique product identifiers and linked patent/exclusivity rows. `validate_fda.cjs`, `fetch_fda.py` and the GitHub verifier apply the same table rules. A loss greater than 20% in any table stops publication. ZIP filenames are immutable SHA-256 values. The publisher reconstructs a manifest containing only public fields and stages only the hash-named ZIP and `data/latest.json` in one commit. It refuses a snapshot older than the one on `main`, unrelated dirty files, an unexpected remote and non-allowlisted changes; it never force-pushes.

New data reaches `main` first. [verify-orange-book.yml](.github/workflows/verify-orange-book.yml) checks it and only then fast-forwards the `orange-book-verified` branch. Read data from `orange-book-verified`, not from `main`. Run the tests with `node --test test_mirror.cjs`.

Consumers must independently verify the manifest source, hash, size, freshness and all table counts before replacing their published dataset. The Google consumer also checks dates and protects the checked staging dataset before changing its active-version pointer. Authentication material is managed outside this repository.

## Alternative source test

The official [openFDA JSON download](https://open.fda.gov/apis/downloads/) was reachable from Windows and GitHub, but had 17,882 patent rows and 2,256 exclusivity rows for the same 48,990 product IDs. It failed the patent count-loss guard and was not used as a production replacement. [Read-only test run](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46862985794).
