// Parse the inline formatting used in short research answers into safe DOM nodes.
function inline(parent, text) {
  const tokens = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let end = 0;
  for (const match of text.matchAll(tokens)) {
    parent.append(text.slice(end, match.index));
    const el = document.createElement(match[1] ? 'b' : 'a');
    if (!match[1]) Object.assign(el, {href:match[3], target:'_blank', rel:'noopener noreferrer'});
    el.textContent = match[1] || match[2];
    parent.append(el);
    end = match.index + match[0].length;
  }
  parent.append(text.slice(end));
}

export function renderReply(bubble, reply) {
  const body = bubble.querySelector('.body');
  body.replaceChildren();
  let list;
  for (const line of reply.body.split(/\r?\n/)) {
    const bullet = /^\s*[-*] (.+)/.exec(line);
    if (bullet) {
      if (!list) {
        list = document.createElement('ul');
        body.append(list);
      }
      const item = document.createElement('li');
      inline(item, bullet[1]);
      list.append(item);
    } else {
      list = null;
      if (line.trim()) {
        const paragraph = document.createElement('p');
        inline(paragraph, line);
        body.append(paragraph);
      }
    }
  }
  for (const [label, href] of reply.links || []) {
    if (!/^https?:\/\//i.test(href)) continue;
    const link = document.createElement('a');
    Object.assign(link, {textContent:label, href, target:'_blank', rel:'noopener noreferrer', className:'source'});
    bubble.append(link);
  }
  if (reply.error) {
    bubble.classList.add('failed');
    if (reply.notice) {
      const notice = document.createElement('p');
      notice.className = 'notice';
      notice.textContent = reply.notice;
      bubble.append(notice);
    }
  }
}
