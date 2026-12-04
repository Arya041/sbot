export function fixtureFetch(scenario, config) {
  return async (url, options) => {
    if (url === './content.json') return Response.json(config);
    const request = JSON.parse(options.body);
    if (url === 'https://mcp.exa.ai/mcp') {
      if (scenario === 'exa-limit') return new Response('', {status:429, headers:{'Retry-After':'30'}});
      if (!request.id) return new Response(null, {status:202});
      const result = request.id === 1 ? {protocolVersion:'2025-06-18'} :
        {content:[{type:'text', text:'Fixture source https://example.org/team'}]};
      return Response.json({id:request.id, result});
    }
    if (url !== 'https://api.groq.com/openai/v1/chat/completions') throw Error('Unexpected fixture URL');
    if (scenario === 'groq-limit') return new Response('', {status:429, headers:{'Retry-After':'12'}});
    if (request.max_completion_tokens !== config.maxCompletionTokens) throw Error('Missing token cap');
    const lines = ['**Mina Park** leads Acme.', '\n- Research\n- Engineering'].map(content =>
      'data: ' + JSON.stringify({choices:[{delta:{content}}]}) + '\r\n\r\n');
    if (scenario !== 'interrupted') lines.push('data: [DONE]\n\n');
    return new Response(lines.join(''));
  };
}
