import {renderReply} from './response-view.mjs';
import {researchRun} from './research-run.mjs';
const $ = selector => document.querySelector(selector);
const config = await (await fetch('./content.json')).json();

document.title = config.name;
$('meta[name=description]').content = config.description;
document.querySelectorAll('[data-k]').forEach(el => el.textContent = config[el.dataset.k]);
$('#query').placeholder = config.placeholder;
$('#query').ariaLabel = config.placeholder;
$('#send').ariaLabel = config.send;
$('#settings').onclick = () => $('#connections').showModal();
function message(author, text) {
  const el = document.createElement('section');
  el.className = author === config.you ? 'user' : 'assistant';
  const name = document.createElement('strong');
  name.textContent = author;
  const body = document.createElement('div');
  body.className = 'body';
  body.textContent = text;
  el.append(name, body);
  $('#feed').append(el);
  return el;
}

function nearBottom(feed) {
  return feed.scrollHeight - feed.scrollTop - feed.clientHeight < 48;
}
const prefix = 'silliconvalley-bot:' + new URL('.', location.href).pathname + ':chat:';
let thread;
let busy = false;
const memory = new Map();

function storageWarning() {
  $('#storage-status').hidden = false;
}

function savedChats() {
  const chats = new Map(memory);
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(prefix)) continue;
      try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(saved.messages) && saved.updated >= (chats.get(saved.id)?.updated || 0)) {
          chats.set(saved.id, saved);
        }
      } catch { storageWarning(); }
    }
  } catch { storageWarning(); }
  return [...chats.values()].sort((a, b) => b.updated - a.updated);
}

function saveThread() {
  thread.updated = Date.now();
  memory.set(thread.id, thread);
  try {
    localStorage.setItem(prefix + thread.id, JSON.stringify(thread));
  } catch { storageWarning(); }
}

function openThread(saved) {
  thread = saved || {id: crypto.randomUUID(), messages: []};
  $('#feed').replaceChildren();
  for (const item of thread.messages) {
    const bubble = message(item.role === 'user' ? config.you : config.name, item.body);
    if (item.role === 'assistant') renderReply(bubble, item);
  }
  $('#starters').hidden = thread.messages.length > 0;
  $('#query').value = '';
  $('#feed').scrollTop = $('#feed').scrollHeight;
  $('#query').focus();
}

$('#reset').onclick = () => openThread();
$('#history').onclick = () => {
  const list = $('#threads');
  list.replaceChildren();
  const chats = savedChats();
  if (!chats.length) list.textContent = config.noHistory;
  for (const saved of chats) {
    const button = document.createElement('button');
    button.textContent = saved.messages[0].body;
    button.onclick = () => {
      $('#history-dialog').close();
      openThread(saved);
    };
    list.append(button);
  }
  $('#history-dialog').showModal();
};
openThread(savedChats()[0]);

$('#composer').onsubmit = async event => {
  event.preventDefault();
  const question = $('#query').value.trim();
  if (!question || busy) return;
  const groq = $('#groq').value.trim() || config.groqApiKey?.trim();
  const exa = $('#exa').value.trim() || config.exaMcpKey?.trim();
  if (!groq || !exa) {
    $('#connections').showModal();
    const input = $(groq ? '#exa' : '#groq');
    input.setCustomValidity(groq ? config.missing : config.groqMissing);
    input.oninput = () => input.setCustomValidity('');
    input.reportValidity();
    return;
  }
  busy = true;
  $('#history').disabled = $('#reset').disabled = $('#send').disabled = true;
  const recent = thread.messages.filter(item => !item.error).slice(-4)
    .map(item => ({role: item.role, content: item.body.slice(0, 750)}));
  thread.messages.push({role:'user', body:question});
  saveThread();
  $('#query').value = '';
  $('#starters').hidden = true;
  message(config.you, question);
  const reply = {role:'assistant', body:'', links:[]};
  let bubble;
  let content;
  try {
    for await (const update of researchRun({threadId:thread.id, question, recent, exa, groq, config})) {
      const feed = $('#feed');
      const follow = update.type === 'RUN_STARTED' || nearBottom(feed);
      switch (update.type) {
        case 'RUN_STARTED':
          bubble = message(config.name, '');
          content = bubble.querySelector('.body');
          break;
        case 'STEP_STARTED':
          content.textContent = config.waiting;
          break;
        case 'STEP_FINISHED':
          content.textContent = config.composing;
          break;
        case 'TEXT_MESSAGE_START':
          content.textContent = config.composing;
          break;
        case 'TEXT_MESSAGE_CONTENT':
          reply.body += update.delta;
          if (reply.body === update.delta) content.replaceChildren();
          content.append(update.delta);
          break;
        case 'RUN_FINISHED':
          reply.links = update.result.links;
          break;
        case 'RUN_ERROR':
          if (reply.body) reply.notice = update.message;
          else reply.body = update.message;
          reply.error = true;
          break;
      }
      if (update.type === 'RUN_FINISHED' || update.type === 'RUN_ERROR') renderReply(bubble, reply);
      if (follow) feed.scrollTop = feed.scrollHeight;
    }
    thread.messages.push(reply);
    saveThread();
  } finally {
    busy = false;
    $('#history').disabled = $('#reset').disabled = $('#send').disabled = false;
  }
};

// Draw the chat mark at double resolution for high-density displays.
const mark = $('canvas').getContext('2d');
mark.strokeStyle = '#ddf4c6';
mark.lineWidth = 4;
mark.lineJoin = 'round';
mark.beginPath();
mark.moveTo(15,17);
for (const [x,y] of [[49,17],[49,39],[32,39],[21,48],[21,39],[15,39],[15,17]]) mark.lineTo(x,y);
mark.stroke();
