# SilliconValley Bot

A static frontend for company research. Both providers have built-in keys. Connections accepts optional per-provider overrides. Each submitted question triggers fresh Exa research followed by Groq synthesis. Follow-ups include recent conversation context. Use Chat history to reopen conversations stored in this browser on the same site. New chat starts a separate thread. Clearing site data removes the saved history.

The browser translates Exa progress and Groq streaming deltas into [AG-UI lifecycle and text-message events](https://docs.ag-ui.com/concepts/events). A native DOM renderer consumes those events and saves the completed response with its research links.

## Run locally

From this directory run `python3 -m http.server 8000 --directory docs` and open http://localhost:8000.

## Deploy on GitHub Pages

Use this directory as the repository root, including the checked-in docs folder. In Settings → Pages choose Deploy from a branch, your branch and /docs. All asset paths are relative.

## Update the configuration or UI

Edit content.yaml, run `ruby build.rb`, then commit the YAML and docs/content.json. Ruby is required only when changing the content.

## Providers

Groq offers a rate-limited free tier. The configured model is openai/gpt-oss-20b. Check your account limits at https://console.groq.com/docs/rate-limits. Exa MCP uses https://mcp.exa.ai/mcp. Configure defaults with groqApiKey and exaMcpKey in content.yaml and rebuild. GitHub Pages publicly serves both values. A nonblank key in Connections takes precedence for that provider until cleared or refreshed.

## Test locally

Run `node --test tests/*.test.mjs` with Node 22 or later. Fixtures exercise streaming, formatted replies, interrupted responses and provider rate limits without contacting Groq or Exa.
