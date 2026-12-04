import {checkResponse, providerError} from './provider-error.mjs';
import {searchExa} from './exa.mjs';

// Groq's SSE transport can split a UTF-8 character or data line across reads.
async function* answerDeltas(response) {
  await checkResponse(response);
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  try {
    while (true) {
      const {value, done} = await reader.read();
      buffer += value || '';
      const lines = buffer.split('\n');
      buffer = done ? '' : lines.pop();
      for (const line of lines) {
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data) continue;
        if (data === '[DONE]') return;
        const packet = JSON.parse(data);
        if (packet.error) throw providerError(JSON.stringify(packet.error));
        if (packet.choices?.[0]?.finish_reason === 'length') throw Error('truncated');
        const delta = packet.choices?.[0]?.delta?.content;
        if (delta) yield delta;
      }
      if (done) throw Error('Incomplete stream');
    }
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

export async function* researchRun({threadId, recent, question, exa, groq, config}) {
  const runId = crypto.randomUUID();
  const messageId = crypto.randomUUID();
  yield {type:'RUN_STARTED', threadId, runId};
  let provider = 'Exa';
  try {
    yield {type:'STEP_STARTED', stepName:'research'};
    const context = recent.map(item => item.content).join('\n');
    const research = await searchExa([context, question].filter(Boolean).join('\n'), exa);
    if (!research.some(text => text.trim())) throw Error(config.empty);
    const evidence = research.join('\n\n').slice(0, 16000);
    const links = [];
    for (const href of new Set(evidence.match(/https?:\/\/[^\s<>"\])]+/g) || [])) {
      try { links.push([new URL(href).hostname, href]); } catch { continue; }
    }
    yield {type:'STEP_FINISHED', stepName:'research'};
    provider = 'Groq';
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method:'POST', signal:AbortSignal.timeout(60000),
      headers:{'Content-Type':'application/json', Authorization:'Bearer ' + groq},
      body:JSON.stringify({model:config.model, stream:true, reasoning_effort:'low', max_completion_tokens:config.maxCompletionTokens, messages:[
        {role:'system', content:config.system}, ...recent,
        {role:'user', content:JSON.stringify({question, evidence})}
      ]})
    });
    yield {type:'TEXT_MESSAGE_START', messageId, role:'assistant'};
    let hasText = false;
    for await (const delta of answerDeltas(response)) {
      if (delta.trim()) hasText = true;
      yield {type:'TEXT_MESSAGE_CONTENT', messageId, delta};
    }
    if (!hasText) throw Error();
    yield {type:'TEXT_MESSAGE_END', messageId};
    yield {type:'RUN_FINISHED', threadId, runId, result:{links}};
  } catch (error) {
    const kind = error.kind || (error.name === 'TimeoutError' ? 'timeout' :
      error.message === 'Incomplete stream' ? 'interrupted' :
      error.message === 'truncated' ? 'truncated' : 'providerFailure');
    let message = error.message === config.empty ? config.empty : config[kind].replace('{provider}', provider);
    if (error.status) message += ' (' + error.status + ')';
    if (error.retrySeconds) message += ' ' + config.retryAfter.replace('{seconds}', error.retrySeconds);
    yield {type:'RUN_ERROR', message};
  }
}
