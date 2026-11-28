// Quickstart: Generate a 5-second 720p Alibaba Wan 3.0 video via VideoToken /v1/videos.
const BASE_URL = (process.env.VIDEOTOKEN_BASE_URL || 'https://video-token.cc').replace(/\/+$/, '');
const API_KEY = process.env.VIDEOTOKEN_API_KEY;
if (!API_KEY) throw new Error('Set VIDEOTOKEN_API_KEY first');

const createRes = await fetch(`${BASE_URL}/v1/videos`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${API_KEY}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': crypto.randomUUID(),
  },
  body: JSON.stringify({
    model: 'wan3.0-video',
    prompt: 'A serene mist rolling through emerald bamboo forest at dawn, 35mm film look',
    duration: 5,
    resolution: '720p',
  }),
});
const created = await createRes.json();
if (!createRes.ok) throw new Error(JSON.stringify(created));
console.log('Submitted task:', created.id);

for (;;) {
  const pollRes = await fetch(`${BASE_URL}/v1/videos/${encodeURIComponent(created.id)}`, {
    headers: { Authorization: `Bearer ${API_KEY}` },
  });
  const task = await pollRes.json();
  console.log('Status:', task.status);
  if (task.status === 'succeeded' || task.status === 'completed') {
    console.log('Video URL:', task.video_url);
    break;
  }
  if (task.status === 'failed') {
    throw new Error(`Task failed: ${task.error_code}`);
  }
  await new Promise((r) => setTimeout(r, 5000));
}
