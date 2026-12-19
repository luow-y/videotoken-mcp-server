#!/usr/bin/env node
/**
 * VideoToken MCP Server (Model Context Protocol, JSON-RPC 2.0 over stdio)
 * Zero external dependencies — requires Node.js 18+ (or Bun).
 *
 * Environment variables:
 *   VIDEOTOKEN_API_KEY   - Bearer API key from https://video-token.cc/keys (required for generation/polling/download)
 *   VIDEOTOKEN_BASE_URL  - Optional base URL override (default: https://video-token.cc)
 */

import { randomUUID } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import readline from 'node:readline';

const SERVER_INFO = { name: 'videotoken-mcp-server', version: '1.1.0' };
const PROTOCOL_VERSION = '2024-11-05';
const BASE_URL = (process.env.VIDEOTOKEN_BASE_URL || 'https://video-token.cc').replace(/\/+$/, '');

function sanitizeGroupName(raw) {
  const s = String(raw || '').trim();
  if (/nsfw/i.test(s)) return 'Dreamina Official';
  if (/特惠/.test(s)) return 'Seedance Value';
  if (/官方/.test(s)) return 'Seedance Official';
  if (/wan/i.test(s)) return 'Wan 3.0';
  return s || 'Standard';
}

function formatUSD(n) {
  if (!Number.isFinite(n)) return '0';
  if (n === 0) return '0';
  if (Math.abs(n) < 0.0001) return Number(n.toFixed(6)).toString();
  return Number(n.toFixed(4)).toString();
}

async function fetchPublicPricing() {
  const res = await fetch(`${BASE_URL}/api/pricing`, {
    headers: { Accept: 'application/json', 'User-Agent': 'videotoken-mcp-server/1.0.0' },
  });
  if (!res.ok) {
    throw new Error(`GET /api/pricing failed with HTTP ${res.status}`);
  }
  const json = await res.json();
  return Array.isArray(json.data) ? json.data : [];
}

function requireApiKey() {
  const key = (process.env.VIDEOTOKEN_API_KEY || '').trim();
  if (!key) {
    throw new Error(
      'VIDEOTOKEN_API_KEY is not set. Create an API key at https://video-token.cc/keys and pass it in your MCP server env.'
    );
  }
  return key;
}

const TOOLS = [
  {
    name: 'list_video_models',
    description:
      'Fetch live published AI video models and USD pricing from VideoToken (Seedance 2.6, Seedance 2.6 Flash, HappyWan 4-45s, Seedance 2.5, Alibaba Wan 3.0). No API key required.',
    inputSchema: {
      type: 'object',
      properties: {
        query: {
          type: 'string',
          description: 'Optional substring filter by model ID or display name (e.g. "seedance-2-6", "happywan", "wan").',
        },
        billing: {
          type: 'string',
          enum: ['all', 'seconds', 'output_tokens'],
          description: 'Optional filter by billing meter ("seconds" or "output_tokens").',
        },
      },
    },
  },
  {
    name: 'estimate_video_cost',
    description:
      'Estimate exact USD cost for generating video clips on VideoToken using live /api/pricing rates, and compare per-second models against public reference benchmarks.',
    inputSchema: {
      type: 'object',
      required: ['model'],
      properties: {
        model: {
          type: 'string',
          description: 'Public VideoToken model ID (e.g. "seedance-2-6", "seedance-2-6-flash", "happywan", or "wan3.0-video").',
        },
        resolution: {
          type: 'string',
          description: 'Target resolution such as "480p", "720p", "1080p", or "4k". Defaults to model first available spec.',
        },
        duration_seconds: {
          type: 'number',
          description: 'Clip duration in seconds (for per-second models). Defaults to 5.',
        },
        clips: {
          type: 'number',
          description: 'Number of clips to estimate. Defaults to 1.',
        },
      },
    },
  },
  {
    name: 'generate_video',
    description:
      'Submit an asynchronous AI video generation task to VideoToken (supports Seedance 2.6 / 2.6 Flash, HappyWan, Seedance 2.5, and Alibaba Wan 3.0). Requires VIDEOTOKEN_API_KEY.',
    inputSchema: {
      type: 'object',
      required: ['model', 'prompt'],
      properties: {
        model: {
          type: 'string',
          description: 'Public model ID from list_video_models (e.g. "seedance-2-6", "seedance-2-6-flash", "happywan", "wan3.0-video").',
        },
        prompt: {
          type: 'string',
          description: 'Detailed visual scene description for video generation.',
        },
        duration: {
          type: 'integer',
          description: 'Video duration in whole seconds (e.g. 4..30 for Seedance 2.6, 4..45 for HappyWan). Defaults to 5.',
        },
        resolution: {
          type: 'string',
          description: 'Output resolution tier (e.g. "720p", "1080p", "4k" for Seedance 2.6; "480p"-"1080p" for Wan/HappyWan). Defaults to "720p".',
        },
        ratio: {
          type: 'string',
          description: 'Aspect ratio (e.g. "16:9", "9:16", "1:1", "4:3", "3:4", "21:9"). Explicit ratio required on Seedance 2.6.',
        },
        protocol: {
          type: 'string',
          enum: ['native', 'videos', 'newapi', 'ark'],
          description: 'Endpoint format: "native" (/v1/videos/generations, auto-selected for seedance-2-6* & seedance-2-5*), "videos" (/v1/videos, default for Wan/HappyWan), "newapi" (/v1/video/generations), or "ark" (/api/v3/contents/generations/tasks).',
        },
      },
    },
  },
  {
    name: 'get_video_task',
    description:
      'Poll the status and retrieve output video URLs for a VideoToken generation task ID. Requires VIDEOTOKEN_API_KEY.',
    inputSchema: {
      type: 'object',
      required: ['task_id'],
      properties: {
        task_id: {
          type: 'string',
          description: 'Platform task ID returned by generate_video.',
        },
        protocol: {
          type: 'string',
          enum: ['native', 'videos', 'newapi', 'ark'],
          description: 'Protocol used when submitting the task ("native" polls /v1/tasks/{id}; defaults to "videos").',
        },
      },
    },
  },
  {
    name: 'download_video',
    description:
      'Download a completed VideoToken MP4 video via GET /v1/videos/{id}/content?download=1 to a local file path. Requires VIDEOTOKEN_API_KEY.',
    inputSchema: {
      type: 'object',
      required: ['task_id', 'output_path'],
      properties: {
        task_id: { type: 'string', description: 'Completed platform task ID.' },
        output_path: { type: 'string', description: 'Local file path where the MP4 should be saved.' },
      },
    },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === 'list_video_models') {
    const rows = await fetchPublicPricing();
    const q = String(args.query || '').trim().toLowerCase();
    const billing = String(args.billing || 'all');
    const filtered = rows
      .filter((m) => m.category === 'video')
      .filter((m) => !q || `${m.model_name} ${m.display_name} ${sanitizeGroupName(m.group_name)}`.toLowerCase().includes(q))
      .filter((m) => billing === 'all' || (m.prices || []).some((p) => p.meter === billing))
      .map((m) => ({
        model_id: m.model_name,
        display_name: m.display_name,
        group: sanitizeGroupName(m.group_name),
        url: `${BASE_URL}/models/${encodeURIComponent(m.model_name)}`,
        prices: (m.prices || []).map((p) => ({
          spec: p.spec_key,
          input_mode: p.input_mode || 'all',
          meter: p.meter,
          unit_size: p.unit_size,
          usd_rate: formatUSD(Number(p.rate)),
        })),
      }));
    return {
      source: `${BASE_URL}/api/pricing`,
      comparison_page: `${BASE_URL}/compare`,
      count: filtered.length,
      models: filtered,
    };
  }

  if (name === 'estimate_video_cost') {
    const modelID = String(args.model || '').trim();
    const rows = await fetchPublicPricing();
    const m = rows.find((x) => x.model_name === modelID);
    if (!m) {
      throw new Error(`Model "${modelID}" not found in live catalog. Run list_video_models to see available model IDs.`);
    }
    const specs = [...new Set((m.prices || []).map((p) => p.spec_key))];
    const spec = args.resolution && specs.includes(String(args.resolution).toLowerCase())
      ? String(args.resolution).toLowerCase()
      : specs[0];
    const duration = Math.max(1, Number(args.duration_seconds || 5));
    const clips = Math.max(1, Number(args.clips || 1));
    const matching = (m.prices || []).filter((p) => p.spec_key === spec && p.currency === 'USD');
    const secRow = matching.find((p) => p.meter === 'seconds');
    if (secRow) {
      const ratePerSec = Number(secRow.rate) / Number(secRow.unit_size);
      const perClip = ratePerSec * duration;
      const total = perClip * clips;
      return {
        model: m.model_name,
        group: sanitizeGroupName(m.group_name),
        resolution: spec,
        billing: 'per_second',
        usd_per_second: formatUSD(ratePerSec),
        duration_seconds: duration,
        clips,
        estimated_usd_per_clip: Number(perClip.toFixed(4)),
        estimated_total_usd: Number(total.toFixed(4)),
        compare_url: `${BASE_URL}/compare`,
      };
    }
    const tokNoVid = matching.find((p) => p.meter === 'output_tokens' && p.input_mode !== 'with_video') || matching.find((p) => p.meter === 'output_tokens');
    const tokWithVid = matching.find((p) => p.meter === 'output_tokens' && p.input_mode === 'with_video');
    if (tokNoVid) {
      return {
        model: m.model_name,
        group: sanitizeGroupName(m.group_name),
        resolution: spec,
        billing: 'per_1m_output_tokens',
        usd_per_1m_tokens_standard: formatUSD(Number(tokNoVid.rate) * (1000000 / Number(tokNoVid.unit_size))),
        usd_per_1m_tokens_with_ref_video: tokWithVid ? formatUSD(Number(tokWithVid.rate) * (1000000 / Number(tokWithVid.unit_size))) : null,
        note: 'Output-token models settle strictly on actual reported output tokens after completion.',
        model_url: `${BASE_URL}/models/${encodeURIComponent(m.model_name)}`,
      };
    }
    return { model: m.model_name, resolution: spec, prices: matching };
  }

  if (name === 'generate_video') {
    const apiKey = requireApiKey();
    const modelID = String(args.model || '').trim();
    const prompt = String(args.prompt || '').trim();
    const duration = Number(args.duration || 5);
    const resolution = String(args.resolution || '720p').toLowerCase();
    const protocol = args.protocol || (
      /^seedance-2-[56]/.test(modelID) ? 'native'
        : /^(doubao-seedance|dreamina-seedance-2-[05](?!.*cheap))/.test(modelID) ? 'newapi'
        : 'videos'
    );

    let path = '/v1/videos';
    let payload;
    if (protocol === 'native') {
      path = '/v1/videos/generations';
      payload = {
        model: modelID,
        resolution,
        ratio: String(args.ratio || '16:9'),
        duration,
        content: [{ type: 'text', text: prompt }],
      };
    } else if (protocol === 'ark') {
      path = '/api/v3/contents/generations/tasks';
      payload = { model: modelID, content: [{ type: 'text', text: prompt }], resolution, duration };
      if (args.ratio) payload.ratio = String(args.ratio);
    } else if (protocol === 'newapi') {
      path = '/v1/video/generations';
      const dims = { '720p': { width: 1280, height: 720 }, '1080p': { width: 1920, height: 1080 } };
      payload = { model: modelID, prompt, duration, ...(dims[resolution] || { resolution }) };
    } else {
      payload = { model: modelID, prompt, duration, resolution };
      if (args.ratio) payload.ratio = String(args.ratio);
    }

    const idempotencyKey = randomUUID();
    const res = await fetch(`${BASE_URL}${path}`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`POST ${path} failed (${res.status}): ${JSON.stringify(body)}`);
    }
    return { endpoint: `POST ${path}`, protocol, idempotency_key: idempotencyKey, response: body };
  }

  if (name === 'get_video_task') {
    const apiKey = requireApiKey();
    const id = encodeURIComponent(String(args.task_id || '').trim());
    const protocol = args.protocol || 'videos';
    const path = protocol === 'native'
      ? `/v1/tasks/${id}`
      : protocol === 'ark'
        ? `/api/v3/contents/generations/tasks/${id}`
        : protocol === 'newapi'
          ? `/v1/video/generations/${id}`
          : `/v1/videos/${id}`;
    const res = await fetch(`${BASE_URL}${path}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`GET ${path} failed (${res.status}): ${JSON.stringify(body)}`);
    }
    return { endpoint: `GET ${path}`, task: body };
  }

  if (name === 'download_video') {
    const apiKey = requireApiKey();
    const id = encodeURIComponent(String(args.task_id || '').trim());
    const outPath = String(args.output_path || '').trim();
    const res = await fetch(`${BASE_URL}/v1/videos/${id}/content?download=1`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    if (!res.ok) {
      throw new Error(`Download failed (${res.status}): ${await res.text()}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    await writeFile(outPath, buf);
    return { saved_to: outPath, bytes: buf.length, content_type: res.headers.get('content-type') || 'video/mp4' };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function send(msg) {
  process.stdout.write(JSON.stringify(msg) + '\n');
}

async function handleMessage(msg) {
  if (!msg || typeof msg !== 'object') return;
  const { id, method, params } = msg;

  if (method === 'notifications/initialized') return;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: PROTOCOL_VERSION,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      },
    });
    return;
  }

  if (method === 'ping') {
    send({ jsonrpc: '2.0', id, result: {} });
    return;
  }

  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }

  if (method === 'tools/call') {
    try {
      const data = await handleToolCall(params?.name, params?.arguments || {});
      send({
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: JSON.stringify(data, null, 2) }],
        },
      });
    } catch (err) {
      send({
        jsonrpc: '2.0',
        id,
        result: {
          isError: true,
          content: [{ type: 'text', text: err instanceof Error ? err.message : String(err) }],
        },
      });
    }
    return;
  }

  if (id !== undefined) {
    send({
      jsonrpc: '2.0',
      id,
      error: { code: -32601, message: `Method not found: ${method}` },
    });
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
rl.on('line', (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  try {
    const parsed = JSON.parse(trimmed);
    handleMessage(parsed).catch((err) => {
      if (parsed.id !== undefined) {
        send({ jsonrpc: '2.0', id: parsed.id, error: { code: -32603, message: err.message } });
      }
    });
  } catch {
    send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } });
  }
});
