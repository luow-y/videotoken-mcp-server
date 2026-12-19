# VideoToken MCP Server

[![License: MIT](https://img.shields.io/badge/License-MIT-pink.svg)](./LICENSE)
[![Node.js 18+](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![Glama MCP Score](https://glama.ai/mcp/servers/luow-y/videotoken-mcp-server/badges/score.svg)](https://glama.ai/mcp/servers/luow-y/videotoken-mcp-server)

A zero-dependency **Model Context Protocol (MCP)** server for **[VideoToken](https://video-token.cc)** — the unified AI video generation API for **ByteDance Seedance 2.6 & 2.6 Flash (NEW · 50% OFF)**, **Alibaba Wan 3.0**, **Alibaba HappyWan (Wan 4.0 / HappyHorse 1.0–1.1)**, **Seedance 2.5**, and **Seedance 2.0**.

Let **OpenCode**, **Claude Code**, **Claude Desktop**, **Cursor**, **Windsurf**, or **Antigravity** inspect live USD video pricing, estimate batch generation costs, generate 480p–4K AI videos, poll async tasks, and download Cloudflare R2 MP4 outputs directly from your editor.

---

## Live Discounted USD Pricing (December 2026)

> Live rates are always publicly verifiable at [`GET https://video-token.cc/api/pricing`](https://video-token.cc/api/pricing), [`/llms.txt`](https://video-token.cc/llms.txt), and side-by-side at **[video-token.cc/compare](https://video-token.cc/compare)**.

### Per-Second Video Models (Cloudflare R2 CDN · From $1 · Zero Subscription)

| Model | Public Model ID | 480p / sec | 720p / sec | 1080p / sec | 5s 720p Clip | Discount vs Official |
| :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **NEW · Seedance 2.6 Flash** | `seedance-2-6-flash` | — | `$0.07992` | `$0.19926` | **`$0.40`** | **50% OFF** BytePlus · 4–30s, 20 refs, R2 CDN |
| **NEW · Seedance 2.6 Flagship** | `seedance-2-6` | — | `$0.12204` | `$0.30132` (`$0.486` 4K) | **`$0.61`** | **50% OFF** BytePlus · Native 4K, 4–30s, 50 refs |
| **Alibaba Wan 3.0** | `wan3.0-video` | `$0.0225` | `$0.045` | `$0.09` | **`$0.225`** | **55% OFF** Alibaba Cloud list (`$22.50` / 100 clips) |
| **Alibaba Wan 3.0 Prime** | `wan3.0-video-prime` | `$0.0374` | `$0.077` | `$0.154` | **`$0.385`** | **45% OFF** Alibaba Cloud list |
| **Alibaba HappyWan (Wan 4.0)** | `happywan` | `$0.025` | `$0.05` | `$0.10` | **`$0.25`** | **50% OFF** · 4–45s single-pass, 70 refs |
| **Seedance 2.5 Flash** | `seedance-2-5-flash` | `$0.0352` | `$0.0756` | — | **`$0.378`** | **50% OFF** BytePlus official USD |
| **Seedance 2.5 Pro** | `seedance-2-5` | `$0.0538` | `$0.11555` | `$0.2843` (`$0.4569` 4K) | **`$0.5778`** | **50% OFF** BytePlus · Draft Mode & 4K |

### Official Token-Billed Seedance Models (Ark v3 Compatible)

| Model | Public Model ID | 480p / 720p (USD / 1M Tokens) | BytePlus Official Rate | Discount vs Official |
| :--- | :--- | :---: | :---: | :--- |
| **Doubao Seedance 2.5** | `doubao-seedance-2-5-260628` | `$7.704` (`$4.608` w/ ref video) | `$10.70` / `$6.40` | **28% OFF** |
| **Doubao Seedance 2.5 Flash** | `doubao-seedance-2-5-flash-261115` | `$5.04` (`$3.096` w/ ref video) | `$7.00` / `$4.30` | **28% OFF** |

- Pay-as-you-go USD from `$1` (Card, Apple Pay, Google Pay, PayPay, Alipay, WeChat Pay, USDT) · Balances never expire · **100% automatic refunds** on failed/timed-out tasks · **True unlimited concurrency** (10,000+ concurrent async jobs, zero per-IP rate limits) · **Corporate bank-to-bank wire transfers & official commercial invoices** via `support@video-token.cc`.
- Commercial solution pages: [Image-to-Video API](https://video-token.cc/solutions/image-to-video-api) · [Bulk Video Generator](https://video-token.cc/solutions/bulk-video-generator) · [Product Photo to Video](https://video-token.cc/solutions/product-photo-to-video) · [White-Label & Enterprise](https://video-token.cc/solutions/white-label-enterprise-video-api) · [OpenRouter for Video API Guide](https://video-token.cc/blog/openrouter-for-ai-video-api-no-kyb-unlimited-concurrency) · [Cost Calculator](https://video-token.cc/tools/ai-video-api-cost-calculator).

---

## Quick Setup (OpenCode / Cursor / Claude Code / Claude Desktop)

### OpenCode (`opencode.json`)
```json
{
  "mcp": {
    "videotoken": {
      "type": "local",
      "command": ["npx", "-y", "github:luow-y/videotoken-mcp-server"],
      "environment": {
        "VIDEOTOKEN_API_KEY": "vt_live_your_key"
      }
    }
  }
}
```

1. Get an API key at **[https://video-token.cc/keys](https://video-token.cc/keys)** *(Note: `list_video_models` and `estimate_video_cost` work even without an API key)*.
2. Add the server to your MCP config:

```json
{
  "mcpServers": {
    "videotoken": {
      "command": "npx",
      "args": ["-y", "videotoken-mcp-server"],
      "env": {
        "VIDEOTOKEN_API_KEY": "YOUR_VIDEOTOKEN_API_KEY"
      }
    }
  }
}
```

Or run locally from a cloned repo:

```json
{
  "mcpServers": {
    "videotoken": {
      "command": "node",
      "args": ["/path/to/videotoken-mcp-server/bin/videotoken-mcp.mjs"],
      "env": {
        "VIDEOTOKEN_API_KEY": "YOUR_VIDEOTOKEN_API_KEY"
      }
    }
  }
}
```

---

## Available MCP Tools

| Tool | Auth Required | Description |
| :--- | :---: | :--- |
| `list_video_models` | No | Fetch live published video models and USD rate cards from `/api/pricing`. |
| `estimate_video_cost` | No | Estimate exact USD cost per clip and total batch cost by model, resolution, and duration. |
| `generate_video` | Yes | Submit an async video generation job (`POST /v1/videos`, NewAPI JSON, or Ark v3) with automatic `Idempotency-Key`. |
| `get_video_task` | Yes | Poll task status and retrieve completed output URLs. |
| `download_video` | Yes | Download a completed MP4 file directly to a local path. |

---

## Standalone Code Examples

- Python quickstart (Seedance 2.5): [`examples/seedance_quickstart.py`](./examples/seedance_quickstart.py)
- Node.js quickstart (Alibaba Wan 3.0): [`examples/wan3_quickstart.mjs`](./examples/wan3_quickstart.mjs)

## Links

- Website & Online Studio: [https://video-token.cc](https://video-token.cc) · [https://video-token.cc/studio?model=seedance-2-6](https://video-token.cc/studio?model=seedance-2-6)
- Seedance 2.6 50%-OFF Pricing & Guide: [https://video-token.cc/compare/seedance-2-6-api-pricing](https://video-token.cc/compare/seedance-2-6-api-pricing) · [https://video-token.cc/blog/seedance-2-6-api-python-curl-guide](https://video-token.cc/blog/seedance-2-6-api-python-curl-guide)
- Live Models & Pricing: [https://video-token.cc/models](https://video-token.cc/models)
- Pricing Comparison vs BytePlus / Alibaba Cloud / fal.ai: [https://video-token.cc/compare](https://video-token.cc/compare)
- Full API Documentation: [https://video-token.cc/docs](https://video-token.cc/docs)
- LLM Reference: [https://video-token.cc/llms.txt](https://video-token.cc/llms.txt)
