import {checkResponse, providerError} from './provider-error.mjs';
export async function searchExa(query, key) {
  const headers = {
    Accept: 'application/json, text/event-stream',
    'Content-Type': 'application/json',
    'x-api-key': key,
  };
  async function rpc(method, params, id) {
    const response = await fetch('https://mcp.exa.ai/mcp', {
      method: 'POST', headers, signal: AbortSignal.timeout(35000),
      body: JSON.stringify({jsonrpc: '2.0', method, params, id}),
    });
    await checkResponse(response);
    const session = response.headers.get('mcp-session-id');
    if (session) headers['Mcp-Session-Id'] = session;
    if (id === undefined) return;
    const body = await response.text();
    const packets = response.headers.get('content-type')?.includes('text/event-stream')
      ? body.split(/\r?\n\r?\n/).map(event => event.split(/\r?\n/)
          .filter(line => line.startsWith('data:')).map(line => line.slice(5)).join('\n').trim())
          .filter(Boolean).map(data => JSON.parse(data))
      : [JSON.parse(body)];
    const reply = packets.find(packet => packet.id === id);
    if (!reply?.result || reply.result.isError) throw providerError(JSON.stringify(reply?.error || reply?.result?.content || ''));
    return reply.result;
  }
  const init = await rpc('initialize', {
    protocolVersion: '2025-06-18', capabilities: {},
    clientInfo: {name: 'silliconvalley-bot', version: '1.0'},
  }, 1);
  headers['MCP-Protocol-Version'] = init.protocolVersion;
  await rpc('notifications/initialized', {});
  const result = await rpc('tools/call', {name: 'web_search_exa', arguments: {query, numResults: 4}}, 2);
  return result.content.filter(item => item.type === 'text').map(item => item.text);
}
