# FDA Orange Book public mirror

Downloads only the official public FDA Orange Book ZIP from https://www.fda.gov/media/76860/download?attachment= . No Google credentials, application code, users, notes, projects, or private data belong in this repository.

The workflow supports manual runs and is scheduled for 04:30 Vietnam time on the 15th of each month (21:30 UTC on the 14th). GitHub schedules can be delayed or disabled by platform policy.

Before publication the downloader validates ZIP CRC, required table headers, row widths, product identifiers and references, and rejects a drop greater than 20% in any table. ZIP files use immutable SHA-256 names; data/latest.json is updated only after validation. Consumers must independently verify the hash, size, freshness and row counts. A successful GitHub run does not automatically publish data in any downstream application.
