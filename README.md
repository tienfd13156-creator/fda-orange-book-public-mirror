# FDA Orange Book public mirror

Downloads only the official public FDA Orange Book ZIP from https://www.fda.gov/media/76860/download?attachment= . No Google credentials, application code, users, notes, projects, or private data belong in this repository.

The workflow supports manual runs and is scheduled for 04:30 Vietnam time on the 15th of each month (21:30 UTC on the 14th). GitHub schedules can be delayed or disabled by platform policy.

Before publication the downloader validates ZIP CRC, required table headers, row widths, product identifiers and references, and rejects a drop greater than 20% in any table. ZIP files use immutable SHA-256 names; data/latest.json is updated only after validation. Consumers must independently verify the hash, size, freshness and row counts. A successful GitHub run does not automatically publish data in any downstream application.

## Live test status — 2026-12-01

The repository and monthly workflow are configured, but automatic downloading is NOT operational yet. Manual runs on Ubuntu/Python, Windows/Python, and Windows/PowerShell all failed at the official FDA download (HTTP 404 / Not found). Publication was skipped in every run. No data/latest.json or ZIP has been published by these tests. The scheduled workflow remains enabled and will attempt the same validated download; failure never replaces existing mirror data. Downstream applications must keep their existing source/data until a successful end-to-end validation is available.

Test runs: [Ubuntu](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46695934881), [Windows Python](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46696136545), [Windows PowerShell](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46696580713).

## Alternative source tested — 2026-12-02

A read-only manual workflow, `Test alternative official FDA sources`, successfully downloaded and validated the official openFDA Orange Book JSON ZIP. [Run 46862985794](https://github.com/tienfd13156-creator/fda-orange-book-public-mirror/actions/runs/46862985794) completed successfully. The query-free original TXT media URL still returned HTTP 404.

openFDA export date: 2026-12-02. ZIP: 2,470,375 bytes; SHA-256 `bc619d3347f128dbfef0c0aae2e2b05bca9fb78b9e31b438d6e554d310f1bd0b`. Independent local download produced the same hash. CRC, JSON structure, catalog counts and unique product IDs passed. Counts: 48,990 products, 17,882 patent records and 2,256 exclusivity records. These differ from the original TXT baseline of 48,990 / 22,599 / 2,462; the patent count drops by more than 20%. This source is NOT a production replacement. No JSON-to-TXT conversion, mirror publication, downstream source change or data publication was performed. A successful probe means the transport works, not that data equivalence has been established.

Official references: https://open.fda.gov/apis/downloads/ and https://open.fda.gov/apis/drug/orangebook/ . The probe has read-only repository permissions and no schedule; the original monthly TXT workflow is unchanged and remains blocked by its download error.
