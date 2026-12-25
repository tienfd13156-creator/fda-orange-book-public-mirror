"""Fail when the verified manifest on standard input is older than the allowed number of days."""
import datetime as dt
import json
import sys

limit = int(sys.argv[1])
fetched = json.load(sys.stdin)['fetchedAt']
age = dt.datetime.now(dt.timezone.utc) - dt.datetime.fromisoformat(fetched.replace('Z', '+00:00'))
print(f'Verified snapshot fetched {fetched}, {age.days} days ago (limit {limit})')
if age > dt.timedelta(days=limit):
    sys.exit('Verified snapshot is overdue. Check the Windows task, then the Verify Orange Book runs.')
