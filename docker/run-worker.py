"""Run overdue processing serially every ten minutes; restart on command failure."""
import subprocess
import time

while True:
    subprocess.run(["python", "manage.py", "mark_overdue_tasks"], check=True)
    time.sleep(600)
