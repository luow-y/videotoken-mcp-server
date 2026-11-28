import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';

const child = spawn(process.execPath, ['./bin/videotoken-mcp.mjs'], {
  stdio: ['pipe', 'pipe', 'inherit'],
});

const responses = new Map();
let buf = '';
child.stdout.on('data', (chunk) => {
  buf += chunk.toString();
  const lines = buf.split('\n');
  buf = lines.pop() || '';
  for (const line of lines) {
    if (!line.trim()) continue;
    const msg = JSON.parse(line);
    if (msg.id !== undefined) responses.set(msg.id, msg);
  }
});

function call(id, method, params = {}) {
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  return new Promise((resolve, reject) => {
    const deadline = Date.now() + 15000;
    const tick = () => {
      if (responses.has(id)) return resolve(responses.get(id));
      if (Date.now() > deadline) return reject(new Error(`Timeout waiting for id=${id}`));
      setTimeout(tick, 50);
    };
    tick();
  });
}

try {
  const init = await call(1, 'initialize');
  assert.equal(init.result.serverInfo.name, 'videotoken-mcp-server');

  const tools = await call(2, 'tools/list');
  assert.equal(tools.result.tools.length, 5);

  const listed = await call(3, 'tools/call', { name: 'list_video_models', arguments: { query: 'wan' } });
  const parsedList = JSON.parse(listed.result.content[0].text);
  assert.ok(parsedList.count >= 1, 'Expected at least 1 Wan model from live /api/pricing');
  assert.ok(!listed.result.content[0].text.toLowerCase().includes('nsfw'), 'Must not leak nsfw');

  const est = await call(4, 'tools/call', {
    name: 'estimate_video_cost',
    arguments: { model: 'dreamina-seedance-2-5-cheap', resolution: '720p', duration_seconds: 5, clips: 10 },
  });
  const parsedEst = JSON.parse(est.result.content[0].text);
  assert.equal(parsedEst.billing, 'per_second');
  assert.ok(parsedEst.estimated_total_usd > 0 && parsedEst.estimated_total_usd < 10);

  console.log('MCP_SMOKE_PASSED', {
    tools: tools.result.tools.map((t) => t.name),
    wanModels: parsedList.count,
    seedance10x5sUSD: parsedEst.estimated_total_usd,
  });
} finally {
  child.kill();
}
