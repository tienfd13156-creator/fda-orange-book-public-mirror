# FDA Orange Book public mirror

Downloads only the official public FDA Orange Book ZIP from https://www.fda.gov/media/76860/download?attachment= . No Google credentials, application code, users, notes, projects, or private data belong in this repository.

The workflow supports manual runs and is scheduled for 04:30 Vietnam time on the 15th of each month (21:30 UTC on the 14th). GitHub schedules can be delayed or disabled by platform policy.

Before publication the downloader validates ZIP CRC, required table headers, row widths, product identifiers and references, and rejects a drop greater than 20% in any table. ZIP files use immutable SHA-256 names; data/latest.json is updated only after validation. Consumers must independently verify the hash, size, freshness and row counts. A successful GitHub run does not automatically publish data in any downstream application.

## Live test status — 2026-12-01

The repository and monthly workflow are configured, but automatic downloading is NOT operational yet. Manual runs on Ubuntu/Python, Windows/Python, and Windows/PowerShell all failed at the official FDA download (HTTP 404 / Not found). Publication was skipped in every run. No data/latest.json or ZIP has been published by these tests. The scheduled workflow remains enabled and will attempt the same validated download; failure never replaces existing mirror data. Downstream applications must keep their existing source/data until a successful end-to-end validation is available.

Test runs: [Ubuntu](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46695934881), [Windows Python](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46696136545), [Windows PowerShell](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46696580713).
