# FDA Orange Book public mirror

> Current integration status, 2026-12-02: one validated public TXT ZIP baseline and its manifest were manually uploaded to data/ for an end-to-end Google intake test. Google downloaded it, verified all three tables/hash/counts and confirmed the published dataset was unchanged. The Google fallback and hourly manifest monitor are enabled. Windows automatic push is NOT enabled yet: repository-specific Windows credentials are pending owner authentication. The local scheduled download remains active. No private application source or credentials are stored here. Earlier status sections below are chronological history.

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

## Working original-TXT alternative — Windows task, 2026-12-02

The owner approved a monthly task on their Windows computer. `download_fda_windows.ps1` downloads the original official TXT ZIP with Windows TLS defaults; `validate_fda.cjs` verifies ZIP CRC, sizes, schema, row widths, unique product IDs, linked patent/exclusivity records and the 20% count-loss guard. Immutable hash-named ZIPs and a manifest are stored in a separate LOCAL public-data directory. No private data, password or Google credential is needed. No file is automatically uploaded to this repository or imported into the Google application.

The registered task was actually started through Windows Task Scheduler and completed with result 0. Its ZIP independently passed validation: 1,104,034 bytes; SHA-256 `d4dbc9d85df4fbd78c5e448f130a55b05054f529d2054a46df10735437792241`; 48,990 products / 22,599 patent / 2,462 exclusivity rows. Offline negative tests reject HTML, truncation, CRC corruption and count loss, retaining the previous manifest. This success applies to the owner's Windows network, not GitHub-hosted runners.

The schedule is day 15 at 04:30 Vietnam time, first scheduled run 2026-12-15. It uses an existing interactive Windows session with limited privilege and no stored password. The computer must be on, connected and logged in. The installer refuses to overwrite an existing task and does not create a Google data import. The local task is configured to run when available after a missed start. Automated delivery from the local mirror to Google is a separate remaining integration step.
