"""Quickstart: Generate a 5-second 720p Seedance 2.5 video via VideoToken /v1/videos."""

import json
import os
import time
import urllib.request
import uuid

BASE_URL = os.environ.get("VIDEOTOKEN_BASE_URL", "https://video-token.cc").rstrip("/")
API_KEY = os.environ["VIDEOTOKEN_API_KEY"]

headers = {
    "Authorization": f"Bearer {API_KEY}",
    "Content-Type": "application/json",
    "Idempotency-Key": str(uuid.uuid4()),
}

payload = {
    "model": "dreamina-seedance-2-5-cheap",
    "prompt": "Cinematic aerial shot of golden sunrise waves breaking over black basalt cliffs",
    "duration": 5,
    "resolution": "720p",
}

req = urllib.request.Request(
    f"{BASE_URL}/v1/videos",
    data=json.dumps(payload).encode("utf-8"),
    headers=headers,
    method="POST",
)
with urllib.request.urlopen(req) as resp:
    created = json.load(resp)

task_id = created["id"]
print("Submitted task:", task_id)

while True:
    poll = urllib.request.Request(
        f"{BASE_URL}/v1/videos/{task_id}",
        headers={"Authorization": f"Bearer {API_KEY}"},
    )
    with urllib.request.urlopen(poll) as resp:
        task = json.load(resp)
    status = task.get("status")
    print("Status:", status)
    if status in ("succeeded", "completed"):
        print("Video URL:", task.get("video_url"))
        break
    if status == "failed":
        raise RuntimeError(f"Task failed: {task.get('error_code')}")
    time.sleep(5)
