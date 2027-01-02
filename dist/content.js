(function() {
  "use strict";
  const DOUBT_LABEL = "My doubt:";
  const FIRST_LIMITS = { max: 4e4, reach: Infinity };
  const LATER_LIMITS = { max: 8e3, reach: 2 };
  const FRAME_NAME = "chatgpt-side-window";
  const OLD_FRAME_NAME = "chatgpt-side-window-old";
  async function request(name, args) {
    const reply = await chrome.runtime.sendMessage({ name, args });
    if (!reply.ok) throw new Error(reply.error);
    return reply.result;
  }
  function onTabEvent(handler) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.event) handler(message);
    });
  }
  const TEXT_TAGS = /* @__PURE__ */ new Set([
    "p",
    "br",
    "hr",
    "ul",
    "ol",
    "li",
    "strong",
    "b",
    "em",
    "i",
    "del",
    "sup",
    "sub",
    "code",
    "pre",
    "blockquote",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "table",
    "thead",
    "tbody",
    "tr",
    "th",
    "td",
    "a"
  ]);
  const MATH_TAGS = /* @__PURE__ */ new Set([
    "math",
    "semantics",
    "mrow",
    "mi",
    "mo",
    "mn",
    "ms",
    "mtext",
    "mspace",
    "msup",
    "msub",
    "msubsup",
    "mfrac",
    "msqrt",
    "mroot",
    "mover",
    "munder",
    "munderover",
    "mtable",
    "mtr",
    "mtd",
    "mstyle",
    "mpadded",
    "mphantom",
    "menclose"
  ]);
  const SKIP = 'button, [role="button"], svg, style, script, noscript, annotation, input, textarea, img, video, audio, iframe, .sr-only, [aria-hidden="true"]';
  const MATH_NS = "http://www.w3.org/1998/Math/MathML";
  function readNodes(parent, codeOf2 = () => null, skip = SKIP) {
    const out = [];
    for (const node of parent.childNodes) {
      if (node instanceof Text) {
        if (node.data) out.push(node.data);
        continue;
      }
      if (!(node instanceof Element) || node.matches(skip)) continue;
      const tag = node.localName;
      const whole = codeOf2(node);
      if (whole !== null) {
        out.push({ tag: "pre", children: [whole.replace(/\n$/, "")] });
      } else if (tag === "pre") {
        const code = node.querySelector("code") ?? node;
        out.push({ tag, children: [(code.innerText ?? code.textContent ?? "").replace(/\n$/, "")] });
      } else if (TEXT_TAGS.has(tag) || MATH_TAGS.has(tag)) {
        const href = tag === "a" && /^https?:/.test(node.href) ? node.href : void 0;
        out.push({ tag, ...href ? { href } : {}, children: readNodes(node, codeOf2, skip) });
      } else out.push(...readNodes(node, codeOf2, skip));
    }
    return out;
  }
  const plainText = (nodes) => nodes.map((n) => typeof n === "string" ? n : plainText(n.children)).join("");
  function drawNodes(nodes) {
    const fragment = document.createDocumentFragment();
    for (const node of nodes) {
      if (typeof node === "string") {
        fragment.append(node);
        continue;
      }
      const isMath = MATH_TAGS.has(node.tag);
      if (!isMath && !TEXT_TAGS.has(node.tag)) continue;
      const el = isMath ? document.createElementNS(MATH_NS, node.tag) : document.createElement(node.tag);
      if (el instanceof HTMLAnchorElement && node.href && /^https?:/.test(node.href)) {
        el.href = node.href;
        el.target = "_blank";
        el.rel = "noopener noreferrer";
      }
      el.append(drawNodes(node.children));
      fragment.append(el);
    }
    return fragment;
  }
  const version$1 = 7;
  const promptBox$1 = ["#prompt-textarea", '.ProseMirror[contenteditable="true"]'];
  const sendButton$1 = ['[data-testid="send-button"]', "#composer-submit-button", 'button[aria-label="Send" i]', 'button[aria-label="Send prompt" i]'];
  const stopButton$1 = ['[data-testid="stop-button"]', 'button[aria-label^="Stop" i]'];
  const turn$1 = ["[data-turn-key]", '[data-testid^="conversation-turn"]', "[data-turn]", "article"];
  const chatRow$1 = ['[data-sidebar-archive-key]:has([data-sidebar-archive-chatgpt-id="{id}"])', '[data-sidebar-archive-chatgpt-id="{id}"]', 'nav a[href$="/c/{id}"]', 'aside a[href$="/c/{id}"]'];
  const chatRowId$1 = ["[data-sidebar-archive-chatgpt-id]", 'nav a[href*="/c/"]', 'aside a[href*="/c/"]'];
  const chatRowWhole$1 = ["[data-sidebar-archive-key]"];
  const deleteConfirm$1 = ['[data-testid="delete-conversation-confirm-button"]'];
  const notice$1 = ['[role="dialog"]', '[role="alertdialog"]'];
  const codeBlock$1 = ["[data-chatgpt-copy-code]", '[data-markdown-copy="code-block"]', ".cm-editor"];
  const assistantMessage$1 = ['[data-markdown-text-style="assistant-message"]', '[data-message-author-role="assistant"]'];
  const userMessage$1 = ["[data-user-message-bubble]", '[data-message-author-role="user"]'];
  const answerText$1 = [];
  const notText$1 = [];
  const chatgptSelectors = {
    version: version$1,
    promptBox: promptBox$1,
    sendButton: sendButton$1,
    stopButton: stopButton$1,
    turn: turn$1,
    chatRow: chatRow$1,
    chatRowId: chatRowId$1,
    chatRowWhole: chatRowWhole$1,
    deleteConfirm: deleteConfirm$1,
    notice: notice$1,
    codeBlock: codeBlock$1,
    assistantMessage: assistantMessage$1,
    userMessage: userMessage$1,
    answerText: answerText$1,
    notText: notText$1
  };
  const version = 1;
  const promptBox = ['[data-testid="chat-input"]', '.ProseMirror[contenteditable="true"]'];
  const sendButton = ['[data-testid="chat-input-send"]', 'button[aria-label^="Send" i]'];
  const stopButton = ['[data-testid="chat-input-stop"]', 'button[aria-label^="Stop" i]', '[data-testid="assistant-message"][data-is-streaming="true"]'];
  const turn = ['[data-testid="transcript-row"]', '[role="article"]'];
  const chatRow = ['[data-row-key="chat:{id}"]', 'aside li:has(a[href$="/chat/{id}"])', 'aside a[href$="/chat/{id}"]', 'nav a[href$="/chat/{id}"]'];
  const chatRowId = ['aside a[href*="/chat/"]', 'nav a[href*="/chat/"]'];
  const chatRowWhole = ['[data-row-key^="chat:"]', "aside li"];
  const deleteConfirm = ['[data-testid="delete-modal-confirm"]'];
  const notice = ['[role="dialog"]', '[role="alertdialog"]'];
  const codeBlock = [];
  const assistantMessage = ['[data-testid="assistant-message"]', '[data-cds="AssistantMessage"]', ".font-claude-response"];
  const userMessage = ['[data-testid="user-message"]'];
  const answerText = ['[data-cds="Prose"]'];
  const notText = ['[data-cds="TurnStatus"]', '[data-testid="message-actions"]', '[role="toolbar"]', "#static-composer"];
  const claudeSelectors = {
    version,
    promptBox,
    sendButton,
    stopButton,
    turn,
    chatRow,
    chatRowId,
    chatRowWhole,
    deleteConfirm,
    notice,
    codeBlock,
    assistantMessage,
    userMessage,
    answerText,
    notText
  };
  const CHATGPT = {
    name: "ChatGPT",
    selectors: chatgptSelectors,
    temporary: "/?temporary-chat=true",
    isTemporary: (search) => new URLSearchParams(search).get("temporary-chat") === "true",
    chatPath: "/c/",
    deleteButton: 'button[type="submit"]'
  };
  const CLAUDE = {
    name: "Claude",
    selectors: claudeSelectors,
    temporary: "/new?incognito",
    isTemporary: (search) => new URLSearchParams(search).has("incognito"),
    chatPath: "/chat/",
    deleteButton: "button"
  };
  const site = location.hostname === "claude.ai" ? CLAUDE : CHATGPT;
  const { selectors } = site;
  const NOT_TEXT = [SKIP, ...selectors.notText].join(",");
  const elementOf = (node) => node instanceof Element ? node : node.parentElement;
  const textOf = (el) => el.innerText ?? el.textContent ?? "";
  function messageText(el) {
    const list = selectors.answerText.join(",");
    const parts = list ? [...el.querySelectorAll(list)].filter((part) => !part.parentElement?.closest(list) && !part.closest(selectors.notText.join(","))) : [];
    return (parts.length ? parts.map(textOf).join("\n\n") : textOf(el)).trim();
  }
  const EDITABLE = 'textarea, input, [contenteditable="true"], [role="textbox"]';
  const inAnswer = (box) => box.closest([...selectors.codeBlock, ...selectors.assistantMessage, ...selectors.notText].join(",")) !== null;
  const holdsBox = (el) => [...el.querySelectorAll(EDITABLE)].some((box) => !inAnswer(box));
  function answerAround(node) {
    const el = elementOf(node);
    const box = el?.closest(EDITABLE);
    if (!el || box && !inAnswer(box)) return null;
    const assistant = selectors.assistantMessage.join(",");
    const user = selectors.userMessage.join(",");
    if (document.querySelector(`${assistant},${user}`)) {
      const answer = el.closest(assistant);
      if (answer || el.closest(user)) return answer;
      const turn2 = el.closest(selectors.turn.join(","));
      return turn2?.querySelector(assistant) ? turn2 : null;
    }
    const main = el.closest("main");
    if (!main || el === main || el.closest("nav, aside, header, footer")) return null;
    let block = el;
    while (block.parentElement && block.parentElement !== main && !holdsBox(block.parentElement)) {
      block = block.parentElement;
    }
    return block;
  }
  function answerBlocks() {
    const known = messagesOf(selectors.assistantMessage);
    if (!known.length) return [...document.querySelectorAll("main")];
    return [...known, ...messagesOf(selectors.turn)];
  }
  function readSelection() {
    const selection = getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return null;
    return selectionFrom(selection.getRangeAt(0), selection.toString());
  }
  function selectionFrom(original, highlight = original.toString()) {
    const range = original.cloneRange();
    const answer = answerAround(range.startContainer);
    if (!answer) return null;
    if (!answer.contains(range.endContainer)) {
      range.setEnd(answer, answer.childNodes.length);
      highlight = range.toString();
    }
    highlight = highlight.trim();
    if (!highlight) return null;
    const before = new Range();
    before.setStart(answer, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const position = before.toString().length / Math.max(1, answer.textContent?.length ?? 1);
    return { range, highlight, answer: messageText(answer), answerElement: answer, position };
  }
  function readChat({ answer, answerElement }) {
    const assistant = selectors.assistantMessage.join(",");
    const elements = [...document.querySelectorAll([assistant, ...selectors.userMessage].join(","))].filter((el) => el === answerElement || messageText(el));
    const index = elements.indexOf(answerElement);
    if (index === -1) return { messages: [{ role: "assistant", text: answer }], index: 0 };
    const messages = elements.map((el) => ({ role: el.matches(assistant) ? "assistant" : "user", text: messageText(el) }));
    return { messages, index };
  }
  function chatIdOf(path) {
    const [, id = ""] = path.split(site.chatPath);
    return id.match(/^[0-9a-f]{8}-[0-9a-f-]{20,}/i)?.[0] ?? null;
  }
  function chatInfo() {
    const title = document.title.replace(new RegExp(`\\s+[-–|]\\s+${site.name}$`), "").trim();
    return { title: [site.name, "New chat", "Untitled"].includes(title) ? "" : title, url: location.origin + location.pathname };
  }
  const chatRows = (id) => /^[0-9a-f-]+$/i.test(id) ? selectors.chatRow.map((s) => s.replaceAll("{id}", id)) : [];
  function chatOfRow(el) {
    const ids = selectors.chatRowId.join(",");
    const row = el.closest(ids) ?? el.closest(selectors.chatRowWhole.join(","))?.querySelector(ids);
    const id = row?.getAttribute("data-sidebar-archive-chatgpt-id") ?? row?.getAttribute("href") ?? "";
    return chatIdOf(id.includes("/") ? id : site.chatPath + id);
  }
  const DIALOG = '[role="dialog"], [role="alertdialog"]';
  const inPopup = (el) => el.closest(`${DIALOG}, [role="menu"]`) !== null;
  function confirmsDelete(el) {
    if (el.closest(selectors.deleteConfirm.join(","))) return true;
    const button = el.closest(site.deleteButton);
    return !!button?.closest(DIALOG) && /^delete( chat)?$/i.test(button.textContent?.trim() ?? "");
  }
  const isVisible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 5 && r.height > 5 && getComputedStyle(el).visibility !== "hidden";
  };
  function findPromptBox() {
    const visible = (selector) => [...document.querySelectorAll(selector)].filter((el) => isVisible(el) && !inAnswer(el));
    const known = selectors.promptBox.flatMap(visible)[0];
    if (known) return known;
    const textbox = visible('[contenteditable="true"][role="textbox"]')[0];
    if (textbox) return textbox;
    const all = visible('[contenteditable="true"], textarea');
    const low = all.filter((el) => el.getBoundingClientRect().bottom > innerHeight / 2);
    const area = (el) => el.getBoundingClientRect().width * el.getBoundingClientRect().height;
    return (low.length ? low : all).sort((a, b) => area(b) - area(a))[0] ?? null;
  }
  const hasNotice = () => firstVisible(selectors.notice) !== null;
  const firstVisible = (list) => list.flatMap((s) => [...document.querySelectorAll(s)]).find(isVisible) ?? null;
  const isWriting = () => firstVisible(selectors.stopButton) !== null;
  function findSendButton() {
    const button = firstVisible(selectors.sendButton);
    const off = button?.matches(':disabled, [aria-disabled="true"]') || button?.matches(selectors.stopButton.join(","));
    return off ? null : button;
  }
  function readBox(box) {
    return box instanceof HTMLTextAreaElement ? box.value : textOf(box);
  }
  const messagesOf = (list) => [...document.querySelectorAll(list.join(","))];
  const squash$3 = (s) => s.replace(/\s+/g, "");
  const FOLD_LABEL = /^show (more|less)$/i;
  const OUTSIDE = `${EDITABLE}, form, nav, aside, header, footer`;
  const userMessages = () => messagesOf(selectors.userMessage);
  function findQuestion(prompt) {
    const opening = squash$3(prompt.trim().split("\n")[0] ?? "").slice(0, 30);
    const known = userMessages().at(-1);
    if (known && squash$3(known.textContent ?? "").includes(opening)) return known;
    let found = null;
    const walker = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const parent = walker.currentNode.parentElement;
      if (parent && squash$3(walker.currentNode.textContent ?? "").startsWith(opening) && !parent.closest(OUTSIDE)) found = parent;
    }
    const ending = squash$3(prompt).slice(-20);
    for (let el = found; el && el.localName !== "main" && el !== document.body; el = el.parentElement) {
      if (squash$3(el.textContent ?? "").includes(ending)) return el;
    }
    return found?.closest(selectors.turn.join(",")) ?? found;
  }
  function readExchanges(questions) {
    const known = userMessages();
    const messages = known.length ? known : questionsByText(questions);
    return messages.map((el, i) => {
      const text = squash$3(el.textContent ?? "");
      const nodes = answerAfter(el, messages[i + 1]);
      return { key: el.closest("[data-turn-key]")?.getAttribute("data-turn-key") ?? text + plainText(nodes), text, nodes };
    });
  }
  function matchAnswers(questions, exchanges) {
    const answers = /* @__PURE__ */ new Map();
    let next = 0;
    for (const { id, text, quote } of questions) {
      const words = squash$3(quote ? DOUBT_LABEL + text : text);
      const at = exchanges.findIndex((exchange, i) => {
        if (i < next || !exchange.text.includes(words.slice(0, 150))) return false;
        return quote ? exchange.text.includes(quote) : exchange.text.length - words.length < 40;
      });
      if (at === -1) continue;
      next = at + 1;
      answers.set(id, exchanges[at].nodes);
    }
    return answers;
  }
  function scrollChat(screens) {
    for (let el = userMessages()[0]?.parentElement; el; el = el.parentElement) {
      if (el.scrollHeight <= el.clientHeight + 10 || !/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
      const before = el.scrollTop;
      el.scrollBy({ top: screens * el.clientHeight * 0.8, behavior: "instant" });
      return Math.abs(el.scrollTop - before) > 1;
    }
    return false;
  }
  function questionsByText(questions) {
    const found = /* @__PURE__ */ new Set();
    const walker = document.createTreeWalker(document.querySelector("main") ?? document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const text = squash$3(walker.currentNode.textContent ?? "");
      const parent = walker.currentNode.parentElement;
      if (!text || !parent || parent.closest(OUTSIDE)) continue;
      if (questions.some((q) => !q.quote && text === squash$3(q.text))) found.add(parent);
      const doubts = questions.filter((q) => q.quote && text.startsWith(squash$3(DOUBT_LABEL + (q.text.split("\n")[0] ?? "")).slice(0, 30)));
      if (!doubts.length) continue;
      let el = parent;
      const whole = (e) => doubts.some((q) => squash$3(e.textContent ?? "").includes(q.quote));
      while (el && el.localName !== "main" && !whole(el)) el = el.parentElement;
      found.add(el && el.localName !== "main" ? el : parent);
    }
    return [...found];
  }
  function codeOf(el) {
    if (!selectors.codeBlock.some((s) => el.matches(s))) return null;
    const whole = el.getAttribute("data-chatgpt-copy-code") ?? el.getAttribute("data-markdown-copy-text");
    if (whole !== null) return whole;
    const lines = [...el.querySelectorAll(".cm-line")];
    return lines.length ? lines.map((line) => line.textContent).join("\n") : el.querySelector("code")?.textContent ?? null;
  }
  function newestAnswer() {
    const answers = messagesOf(selectors.assistantMessage);
    const last = answers.at(-1);
    if (!last) return [];
    const turn2 = last.closest(selectors.turn.join(","));
    return answers.filter((el) => el === last || turn2 && turn2.contains(el)).flatMap((el) => readNodes(el, codeOf, NOT_TEXT));
  }
  function answerAfter(question, until) {
    const following = (list) => messagesOf(list).filter((el) => question.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING && (!until || until.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_PRECEDING && !el.contains(until)));
    const read = (els) => {
      const nodes = els.filter((el) => !el.matches(`${OUTSIDE}, ${NOT_TEXT}`) && !holdsBox(el)).filter((el) => !els.some((other) => other !== el && other.contains(el))).flatMap((el) => readNodes(el, codeOf, NOT_TEXT));
      const text = plainText(nodes).trim();
      return text && !FOLD_LABEL.test(text) ? nodes : null;
    };
    const known = read(following(selectors.assistantMessage)) ?? read(following(selectors.turn));
    if (known) return known;
    if (question.matches(selectors.userMessage.join(","))) return [];
    for (let el = question; el && el.localName !== "main" && el !== document.body; el = el.parentElement) {
      const after = [];
      for (let next = el.nextElementSibling; next && !(until && next.contains(until)); next = next.nextElementSibling) after.push(next);
      const nodes = read(after);
      if (nodes) return nodes;
    }
    return [];
  }
  const describePage = () => `${userMessages().length} questions, ${messagesOf(selectors.assistantMessage).length} answers, ${messagesOf(selectors.turn).length} turns`;
  function isDark() {
    const mode = document.documentElement.dataset.mode;
    if (mode === "dark" || mode === "light") return mode === "dark";
    for (const el of [document.body, document.documentElement]) {
      const [r = 0, g = 0, b = 0, alpha = 1] = (getComputedStyle(el).backgroundColor.match(/[\d.]+/g) ?? []).map(Number);
      if (alpha > 0) return (r * 299 + g * 587 + b * 114) / 1e3 < 128;
    }
    return matchMedia("(prefers-color-scheme: dark)").matches;
  }
  const CSS_TEXT = `
  :host { all: initial; }
  .layer { position: fixed; z-index: 2147483647; box-sizing: border-box; color: var(--fg);
    font: 14px/1.45 ui-sans-serif, system-ui, "Segoe UI", sans-serif;
    --bg: #fff; --fg: #0d0d0d; --soft: #6b6b6b; --hover: #0000000f; --edge: #00000014; --solid: #4f46e5; --on: #fff;
    --float: 0 0 0 1px var(--edge), 0 2px 6px #00000014, 0 12px 32px #00000029; }
  .layer.dark { --bg: #2a2a2a; --fg: #f3f3f3; --soft: #a6a6a6; --hover: #ffffff1a; --edge: #ffffff1f; --solid: #5b52ea; --on: #fff;
    --float: 0 0 0 1px var(--edge), 0 4px 10px #00000059, 0 20px 56px #000000a6; }
  svg { display: block; flex: none; width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
  .logo { stroke: none; }
  button { font: inherit; color: inherit; border: 0; padding: 0; cursor: pointer; }
  :focus-visible { outline: 2px solid var(--fg); outline-offset: 2px; }

  .bubble { display: grid; place-items: center; width: 38px; height: 38px; border-radius: 11px;
    background: linear-gradient(180deg, #5b52ea, #4338ca); box-shadow: inset 0 1px 0 #ffffff40, 0 0 0 1px #312e81, 0 4px 14px #4338ca73; animation: pop .16s cubic-bezier(.2, .9, .3, 1.2); transition: transform .15s; }
  .bubble:hover { transform: translateY(-2px); }
  .bubble svg { width: 26px; height: 26px; }

  .pin { z-index: 2147483646; animation: pop .16s ease-out; }
  .pin button { display: block; border-radius: 6px; background: none; transition: transform .15s; }
  .pin button:hover { transform: scale(1.15); }
  .pin svg { width: 22px; height: 22px; }

  .box > .logo { width: 24px; height: 24px; margin-bottom: 6px; }
  .box { display: flex; align-items: flex-end; gap: 10px; width: min(380px, calc(100vw - 16px)); padding: 8px 8px 8px 14px;
    background: var(--bg); border-radius: 26px; box-shadow: var(--float); animation: pop .18s cubic-bezier(.2, .9, .3, 1.1); }
  textarea { flex: 1; min-width: 0; field-sizing: content; min-height: 36px; max-height: 160px; box-sizing: border-box; resize: none;
    padding: 7px 0; border: 0; outline: 0; background: transparent; color: inherit; font-family: inherit; font-size: 15px; line-height: 22px; }
  textarea:focus-visible { outline: 0; }
  .box:has(textarea:focus-visible) { box-shadow: 0 0 0 2px var(--solid), var(--float); }
  textarea::placeholder { color: var(--soft); opacity: 1; }
  .send { display: grid; place-items: center; width: 36px; height: 36px; border-radius: 50%; background: var(--solid); color: var(--on); transition: transform .15s; }
  .send:hover { transform: scale(1.06); }

  .answer { display: flex; flex-direction: column; overflow: hidden; width: min(400px, calc(100vw - 24px)); background: var(--bg);
    border-radius: 22px; box-shadow: var(--float); transform-origin: 50% 0; animation: open .22s cubic-bezier(.2, .8, .2, 1); }
  .bar { display: flex; align-items: center; gap: 8px; flex: none; padding: 12px 8px 6px 16px; cursor: grab; touch-action: none; user-select: none; }
  .dragging .bar { cursor: grabbing; }
  .bar > .logo { width: 22px; height: 22px; }
  .bar button { display: grid; place-items: center; flex: none; width: 30px; height: 30px; border-radius: 50%; background: transparent; color: var(--soft); }
  .bar button:hover { background: var(--hover); color: var(--fg); }
  .bar button svg { width: 16px; height: 16px; }
  .title { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; font-size: 15px; }
  .body { flex: 1 1 auto; min-height: 0; overflow: auto; overscroll-behavior: contain; padding: 4px 18px 12px; font-size: 15px; line-height: 1.6;
    overflow-wrap: anywhere; user-select: text; scrollbar-width: thin; outline-offset: -2px; }
  .question { margin: 14px 0 6px; padding-top: 12px; border-top: 1px solid var(--edge); font-weight: 600; white-space: pre-wrap; }
  .turn > :first-child { margin-top: 0; } .turn > :last-child { margin-bottom: 0; }
  .turn p { margin: 0 0 10px; } .turn ul, .turn ol { margin: 0 0 10px; padding-left: 22px; } .turn li { margin: 3px 0; } .turn li p { margin: 0; }
  .turn h1, .turn h2, .turn h3, .turn h4, .turn h5, .turn h6 { margin: 14px 0 6px; font-size: 16px; line-height: 1.4; }
  .turn code { padding: 1px 5px; border-radius: 5px; background: var(--hover); font: 13px/1.5 ui-monospace, Consolas, monospace; }
  .turn pre { margin: 0 0 10px; padding: 12px; overflow: auto; border-radius: 12px; background: var(--hover); font: 13px/1.5 ui-monospace, Consolas, monospace; overflow-wrap: normal; }
  .turn blockquote { margin: 0 0 10px; padding-left: 12px; border-left: 3px solid var(--edge); color: var(--soft); }
  .turn table { display: block; overflow: auto; margin: 0 0 10px; border-collapse: collapse; font-size: 14px; }
  .turn th, .turn td { padding: 5px 10px; border: 1px solid var(--edge); text-align: left; }
  .turn a { color: inherit; text-underline-offset: 3px; }
  .turn hr { border: 0; border-top: 1px solid var(--edge); margin: 12px 0; }
  .turn.writing::after { content: ""; display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: var(--soft); animation: wait 1.1s infinite; }
  .problem { color: var(--soft); } .link { background: none; text-decoration: underline; text-underline-offset: 3px; font-weight: 600; }
  .wait { display: flex; gap: 6px; padding: 8px 0; }
  .wait i { width: 8px; height: 8px; border-radius: 50%; background: var(--soft); animation: wait 1.1s infinite ease-in-out; }
  .wait i:nth-child(2) { animation-delay: .15s; } .wait i:nth-child(3) { animation-delay: .3s; }
  .follow { display: flex; align-items: flex-end; gap: 8px; flex: none; margin: 0 10px 10px; padding: 4px 4px 4px 14px; border-radius: 22px; background: var(--hover); }
  .follow textarea { min-height: 32px; max-height: 96px; padding: 5px 0; }
  .follow .send { width: 32px; height: 32px; }

  /* Invisible but really laid out, so the site works normally inside it. */
  .frame { right: 12px; bottom: 12px; display: flex; flex-direction: column; overflow: hidden; width: min(440px, calc(100vw - 24px)); height: min(640px, calc(100vh - 24px));
    background: var(--bg); border-radius: 22px; box-shadow: var(--float); }
  :host(.retired) .layer:not(.notice) { display: none; }
  .notice { right: 24px; bottom: 96px; display: flex; align-items: center; gap: 14px; padding: 8px 8px 8px 18px; border-radius: 24px; background: var(--bg); box-shadow: var(--float); }
  .notice button { height: 34px; padding: 0 16px; border-radius: 17px; background: var(--solid); color: var(--on); font-weight: 600; }
  /* The site removes messages that are scrolled out of view, so while hidden it is very tall and nothing has to scroll.
     It is scaled down to stay inside the window, because parts outside the window are not drawn. */
  .frame:not(.shown) { opacity: 0; pointer-events: none; z-index: -1; height: 6000px; transform: scale(.08); transform-origin: 100% 100%; }
  .frame .bar { cursor: default; }
  iframe { flex: 1; width: 100%; min-height: 0; border: 0; }

  @keyframes open { from { opacity: 0; transform: scale(.94, .5); } }
  @keyframes wait { 0%, 70%, 100% { opacity: .3; } 35% { opacity: 1; } }
  @keyframes pop { from { opacity: 0; transform: translateY(6px) scale(.92); } }
  @media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } .layer { animation: none !important; transition: none !important; } }
`;
  const ICONS = {
    // The same picture as the extension's icon: a highlighted line and a speech bubble.
    logo: '<svg class="logo" viewBox="0 0 96 96" aria-hidden="true"><rect width="96" height="96" rx="22" fill="#4f46e5"/><rect x="12" y="14" width="56" height="14" rx="7" fill="#fde047"/><path fill="#fff" d="M34 38h38a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12H54L40 90V78h-6a12 12 0 0 1-12-12V50a12 12 0 0 1 12-12Z"/></svg>',
    /** Without the coloured square, for use on a coloured button. */
    spark: '<svg class="logo" viewBox="8 8 80 84" aria-hidden="true"><rect x="12" y="14" width="56" height="14" rx="7" fill="#fde047"/><path fill="#fff" d="M34 38h38a12 12 0 0 1 12 12v16a12 12 0 0 1-12 12H54L40 90V78h-6a12 12 0 0 1-12-12V50a12 12 0 0 1 12-12Z"/></svg>',
    bin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>'
  };
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  const style = document.createElement("style");
  style.textContent = CSS_TEXT;
  root.append(style);
  let onKey = null;
  function guardKeyboard() {
    for (const type of ["keydown", "keypress", "keyup", "paste", "copy", "cut", "beforeinput", "input"]) {
      window.addEventListener(type, (event) => {
        const isEsc = type === "keydown" && event.key === "Escape" && onKey !== null;
        if (event.target !== host && !isEsc) return;
        event.stopImmediatePropagation();
        if (type === "keydown") onKey?.(event);
      }, true);
    }
  }
  const setKeyHandler = (handler) => {
    onKey = handler;
  };
  const isOurs = (target) => target === host;
  function mount(className) {
    if (!host.isConnected) document.documentElement.append(host);
    const layer2 = document.createElement("div");
    layer2.className = `layer ${className} ${isDark() ? "dark" : ""}`;
    root.append(layer2);
    return layer2;
  }
  function watchForUpdate() {
    const timer = setInterval(() => {
      if (chrome.runtime?.id) return;
      clearInterval(timer);
      setKeyHandler(null);
      drawHighlight(null);
      host.classList.add("retired");
      const el = mount("notice");
      el.setAttribute("role", "status");
      el.append("Side Window was updated");
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = "Reload page";
      button.addEventListener("click", () => location.reload());
      el.append(button);
    }, 1e3);
  }
  function drawHighlight(range) {
    if (!range) {
      CSS.highlights?.delete("side-window-asking");
      return;
    }
    const highlight = new Highlight(range);
    highlight.priority = 1;
    CSS.highlights?.set("side-window-asking", highlight);
  }
  let marked = [];
  function drawMarks(ranges) {
    if (ranges.length === marked.length && ranges.every((range, i) => range === marked[i])) return;
    marked = ranges;
    if (ranges.length) CSS.highlights?.set("side-window-marks", new Highlight(...ranges));
    else CSS.highlights?.delete("side-window-marks");
  }
  function placeNear(layer2, range) {
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const inView = rects.filter((r) => r.bottom > 0 && r.top < innerHeight);
    const last = inView.at(-1);
    layer2.style.visibility = last ? "visible" : "hidden";
    if (!last) return false;
    const { offsetWidth: width, offsetHeight: height } = layer2;
    const left = Math.min(Math.max(8, last.right - width / 2), innerWidth - width - 8);
    const top = Math.min(last.bottom + 8, innerHeight - height - 8);
    layer2.style.left = `${left}px`;
    layer2.style.top = `${top}px`;
    return true;
  }
  function keepFocus(input) {
    input.addEventListener("blur", () => queueMicrotask(() => {
      const now = root.activeElement;
      if (input.isConnected && now instanceof HTMLIFrameElement && now.inert) input.focus({ preventScroll: true });
    }));
  }
  function placeBeside(el, range) {
    const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
    const first = rects[0], last = rects.at(-1);
    if (!first || !last) return;
    const margin = 12, enough = 320;
    const below = innerHeight - margin - (last.bottom + 8), above = first.top - 8 - margin;
    const useBelow = below >= enough || below >= above;
    const room = Math.max(200, useBelow ? below : above);
    el.style.maxHeight = `${Math.min(520, room)}px`;
    if (useBelow) el.style.top = `${Math.max(margin, Math.min(last.bottom + 8, innerHeight - margin - room))}px`;
    else el.style.bottom = `${Math.max(margin, Math.min(innerHeight - first.top + 8, innerHeight - margin - room))}px`;
    el.style.left = `${Math.max(margin, Math.min(last.right - el.offsetWidth / 2, innerWidth - el.offsetWidth - margin))}px`;
  }
  function makeDraggable(el, bar) {
    bar.addEventListener("pointerdown", (down) => {
      if (down.target.closest("button")) return;
      const dx = down.clientX - el.offsetLeft, dy = down.clientY - el.offsetTop;
      bar.setPointerCapture(down.pointerId);
      el.classList.add("dragging");
      const move = (e) => {
        const left = Math.max(0, Math.min(e.clientX - dx, innerWidth - el.offsetWidth));
        const top = Math.max(0, Math.min(e.clientY - dy, innerHeight - 120));
        Object.assign(el.style, { left: `${left}px`, top: `${top}px`, bottom: "auto", maxHeight: `${Math.min(520, innerHeight - top - 12)}px` });
      };
      bar.addEventListener("pointermove", move);
      bar.addEventListener("lostpointercapture", () => {
        bar.removeEventListener("pointermove", move);
        el.classList.remove("dragging");
      }, { once: true });
    });
  }
  const GAP = "[...]";
  const SMALLEST_PIECE = 200;
  const EARLIER_SHARE = 0.4;
  const squash$2 = (s) => s.replace(/\s+/g, "");
  function fill(chat, highlight, doubt, before) {
    return [
      `${DOUBT_LABEL} ${doubt}`,
      `It is about this part of a ${site.name} answer I am reading:
"${highlight}"`,
      ...before ? [`What I already asked you about this part, and your answers:

${before}`] : [],
      ...chat ? [`The chat, for background:

${chat}`] : [],
      "Answer only my doubt from the first line, about the part I highlighted. Keep it short and simple."
    ].join("\n\n");
  }
  function buildPrompt({ messages, index, highlight, doubt, position, earlier = [] }, { max, reach }) {
    const question = doubt.trim() || "Explain this simply.";
    const before = tell(earlier, max * EARLIER_SHARE);
    const texts = /* @__PURE__ */ new Map();
    const render = () => {
      const parts = [];
      messages.forEach(({ role }, i) => {
        const text = texts.get(i);
        if (text !== void 0) {
          const who = role === "user" ? "Me" : i === index ? `${site.name} (the answer I am reading)` : site.name;
          parts.push(`${who}: ${text}`);
        } else if (parts.at(-1) !== GAP) parts.push(GAP);
      });
      return fill(texts.size ? parts.join("\n\n") : "", highlight, question, before);
    };
    const add = (i, shorten) => {
      const text = messages[i]?.text ?? "";
      texts.set(i, text);
      if (render().length <= max) return true;
      texts.set(i, "");
      const room = max - render().length;
      const short = room >= SMALLEST_PIECE ? shorten(text, room) : "";
      if (short) texts.set(i, short);
      else texts.delete(i);
      return false;
    };
    if (!add(index, (text, room) => trimAnswer(text, highlight, position, room))) return render();
    for (let step = 1; step <= Math.min(reach, messages.length); step++) {
      for (const i of [index - step, index + step]) {
        if (i < 0 || i >= messages.length) continue;
        if (!add(i, (text, room) => `${text.slice(0, room - GAP.length - 1)} ${GAP}`)) return render();
      }
    }
    return render();
  }
  function tell(earlier, room) {
    let text = "";
    for (const { question, answer } of [...earlier].reverse()) {
      const next = `Me: ${question}

${site.name}: ${answer}${text && "\n\n"}${text}`;
      if (next.length > room) return text || `${next.slice(0, room - GAP.length - 1)} ${GAP}`;
      text = next;
    }
    return text;
  }
  function trimAnswer(answer, highlight, position, room) {
    const paragraphs = answer.split(/\n+/).filter((p) => p.trim());
    const flat = squash$2(answer), quote = squash$2(highlight);
    const guess = position * flat.length;
    let start = -1;
    for (let at = quote ? flat.indexOf(quote) : -1; at !== -1; at = flat.indexOf(quote, at + 1)) {
      if (start === -1 || Math.abs(at - guess) < Math.abs(start - guess)) start = at;
    }
    const end = start === -1 ? guess : start + quote.length;
    if (start === -1) start = guess;
    let offset = 0;
    const ranked = paragraphs.map((text, index) => {
      const from = offset, to = offset += squash$2(text).length;
      return { index, distance: Math.max(0, from - end, start - to) };
    }).sort((a, b) => a.distance - b.distance);
    const kept = /* @__PURE__ */ new Set();
    let best = "";
    for (const { index } of ranked) {
      kept.add(index);
      const text = join(paragraphs, kept);
      if (text.length > room) break;
      best = text;
    }
    return best;
  }
  function join(paragraphs, kept) {
    const parts = [];
    paragraphs.forEach((text, i) => {
      if (kept.has(i)) parts.push(text);
      else if (parts.at(-1) !== GAP) parts.push(GAP);
    });
    return parts.join("\n\n");
  }
  const AROUND = 40;
  const LONG_QUOTE = 60;
  const squash$1 = (s) => s.replace(/\s+/g, "");
  function makeAnchor(range, answer) {
    const before = new Range();
    before.setStart(answer, 0);
    before.setEnd(range.startContainer, range.startOffset);
    const after = new Range();
    after.setStart(range.endContainer, range.endOffset);
    after.setEnd(answer, answer.childNodes.length);
    return {
      quote: squash$1(range.toString()),
      before: squash$1(before.toString()).slice(-AROUND),
      after: squash$1(after.toString()).slice(0, AROUND)
    };
  }
  const isAt = (range, anchor) => range.startContainer.isConnected && !range.collapsed && squash$1(range.toString()) === anchor.quote;
  function findAnchor({ quote, before, after }, answers) {
    if (!quote) return null;
    let best = null;
    let bestScore = -1;
    for (const answer of answers) {
      const text = readText(answer);
      for (let at = text.flat.indexOf(quote); at !== -1; at = text.flat.indexOf(quote, at + 1)) {
        const end2 = at + quote.length;
        let score = 0;
        while (score < before.length && before.at(-1 - score) === text.flat[at - 1 - score]) score++;
        for (let i = 0; i < after.length && after[i] === text.flat[end2 + i]; i++) score++;
        if (score > bestScore) {
          bestScore = score;
          best = { text, at };
        }
      }
    }
    if (!best || quote.length < LONG_QUOTE && bestScore < (before.length + after.length) / 2) return null;
    const range = new Range();
    const start = best.text.place(best.at), end = best.text.place(best.at + quote.length - 1);
    range.setStart(start.node, start.offset);
    range.setEnd(end.node, end.offset + 1);
    return range;
  }
  function readText(el) {
    const pieces = [];
    let flat = "";
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = squash$1(node.data);
      if (!text) continue;
      pieces.push({ node, start: flat.length });
      flat += text;
    }
    const place = (index) => {
      const { node, start } = pieces.findLast((piece) => piece.start <= index);
      let left = index - start;
      let offset = 0;
      while (/\s/.test(node.data[offset]) || left-- > 0) offset++;
      return { node, offset };
    };
    return { flat, place };
  }
  let chatId = null;
  let items = [];
  let changed = true;
  const report$1 = (error) => console.error("[Side Window]", error);
  function startMarks() {
    new MutationObserver(() => {
      changed = true;
    }).observe(document, { childList: true, subtree: true, characterData: true });
    setInterval(refresh, 700);
    chrome.storage.onChanged.addListener((changes, area) => {
      const change = area === "local" && chatId ? changes[`marks:${chatId}`] : void 0;
      if (!change || change.newValue !== void 0 || !items.length) return;
      items.forEach((item) => item.pin?.remove());
      items = [];
      drawMarks([]);
    });
    let waiting = false;
    const moveSoon = () => {
      if (waiting || !items.length) return;
      waiting = true;
      requestAnimationFrame(() => {
        waiting = false;
        items.forEach(placePin);
      });
    };
    window.addEventListener("scroll", moveSoon, { capture: true, passive: true });
    window.addEventListener("resize", moveSoon);
    document.addEventListener("click", (event) => {
      if (isOurs(event.target) || !getSelection()?.isCollapsed) return;
      if (event.target.closest?.('a, button, input, textarea, [contenteditable="true"]')) return;
      const { clientX: x, clientY: y } = event;
      const hit = items.find(({ range }) => range && [...range.getClientRects()].some((r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom));
      if (hit) open(hit);
    });
  }
  function showMarks(id) {
    items.forEach((item) => item.pin?.remove());
    items = [];
    chatId = id;
    drawMarks([]);
    if (!id) return;
    request("getMarks", { mainChatId: id }).then((marks) => {
      if (chatId !== id) return;
      const known = new Set(items.map((item) => item.mark.id));
      items.push(...marks.filter((mark) => !known.has(mark.id)).map((mark) => ({ mark, range: null, pin: null })));
      changed = true;
      refresh();
      if (marks.length) setTimeout(() => {
        if (chatId === id) request("noteChat", { mainChatId: id, info: chatInfo() }).catch(report$1);
      }, 3e3);
    }).catch(report$1);
  }
  function nameChat(id) {
    chatId = id;
    items.forEach((item) => saveMark(item.mark));
  }
  function addMark({ range, answerElement }) {
    const anchor = makeAnchor(range, answerElement);
    const same = items.find((item) => item.range?.compareBoundaryPoints(Range.START_TO_START, range) === 0 && item.mark.quote === anchor.quote);
    if (same) return same.mark;
    const mark = { id: crypto.randomUUID(), ...anchor, questions: [] };
    items.push({ mark, range: range.cloneRange(), pin: null });
    return mark;
  }
  function saveMark(mark) {
    if (!items.some((item) => item.mark === mark)) return;
    refresh();
    if (chatId) request("saveMark", { mainChatId: chatId, mark, info: chatInfo() }).catch(report$1);
  }
  function removeMark(mark) {
    items.find((item) => item.mark === mark)?.pin?.remove();
    items = items.filter((item) => item.mark !== mark);
    drawMarks(items.flatMap((item) => item.range ?? []));
    if (chatId) request("dropMark", { mainChatId: chatId, id: mark.id }).catch(report$1);
  }
  const allQuestions = () => items.flatMap((item) => item.mark.questions).sort((a, b) => a.at - b.at);
  function open({ mark, range }) {
    const selected = range && selectionFrom(range);
    if (selected) openMark(mark, selected);
  }
  function refresh() {
    if (changed) {
      changed = false;
      const lost = items.filter((item) => !item.range || !isAt(item.range, item.mark));
      if (lost.length) {
        const answers = answerBlocks();
        for (const item of lost) item.range = findAnchor(item.mark, answers);
      }
    }
    drawMarks(items.flatMap((item) => item.range ?? []));
    items.forEach(placePin);
  }
  const BLOCKS = "p, pre, ul, ol, table, blockquote, h1, h2, h3, h4, h5, h6";
  function placePin(item) {
    const line = item.range && [...item.range.getClientRects()].find((r) => r.width > 0 && r.height > 0);
    let block = null;
    for (let el = item.range?.startContainer.parentElement ?? null; el && el.localName !== "main"; el = el.parentElement) {
      if (el.matches(BLOCKS) || !block) block = el;
    }
    const middle = line ? (line.top + line.bottom) / 2 : -1;
    const seen = line && block && middle > 0 && middle < innerHeight ? document.elementFromPoint(Math.min(line.left + 2, innerWidth - 1), middle) : null;
    const visible = !!seen && (block.contains(seen) || isOurs(seen));
    if (!visible) {
      if (item.pin) item.pin.style.display = "none";
      return;
    }
    if (!item.pin) {
      item.pin = mount("pin");
      const button2 = document.createElement("button");
      button2.type = "button";
      button2.innerHTML = ICONS.logo;
      button2.addEventListener("mousedown", (e) => e.preventDefault());
      button2.addEventListener("click", () => open(item));
      item.pin.append(button2);
    }
    const label = `Open your doubt: ${item.mark.questions[0]?.text ?? ""}`;
    const button = item.pin.firstElementChild;
    if (button.title !== label) {
      button.title = label;
      button.setAttribute("aria-label", label);
    }
    Object.assign(item.pin.style, {
      display: "",
      top: `${middle - 11}px`,
      left: `${Math.max(4, block.getBoundingClientRect().left - 30)}px`
    });
  }
  let mainChatId = null;
  let layer = null;
  let ready = false;
  let oldLayer = null;
  let oldReady = false;
  let setup = Promise.resolve();
  const listeners = /* @__PURE__ */ new Map();
  function startSideChat() {
    onTabEvent((message) => {
      if (message.event === "sideReady") {
        if (message.old) oldReady = true;
        else ready = true;
      }
      if (message.event === "progress" && message.progress.kind === "answer") showFrame(false);
      if (message.event === "progress") listeners.get(message.progress.id)?.(message.progress);
    });
    enterChat(chatIdOf(location.pathname));
    let path = location.pathname;
    setInterval(() => {
      if (location.pathname === path) return;
      path = location.pathname;
      const id = chatIdOf(path);
      if (id === mainChatId) return;
      if (!mainChatId && id && layer) {
        mainChatId = id;
        nameChat(id);
      } else enterChat(id);
    }, 500);
  }
  function enterChat(id) {
    forgetUnfinished();
    listeners.clear();
    layer?.remove();
    layer = null;
    closeOld();
    mainChatId = id;
    showMarks(id);
    setup = request("reset", {}).catch((error) => console.error("[Side Window]", error));
  }
  async function prepare() {
    const chat = mainChatId;
    await setup;
    if (layer || chat !== mainChatId) return;
    ready = false;
    const el = mount("frame");
    layer = el;
    el.innerHTML = `<div class="bar"><span class="title">${site.name}</span><button type="button" aria-label="Hide ${site.name}">${ICONS.close}</button></div>`;
    el.querySelector("button").addEventListener("click", () => showFrame(false));
    addFrame(el, FRAME_NAME, site.temporary);
    showFrame(false);
  }
  function addFrame(el, name, path) {
    const frame2 = document.createElement("iframe");
    frame2.name = name;
    frame2.title = `${site.name} side chat`;
    frame2.inert = true;
    frame2.src = new URL(path, location.origin).href;
    el.append(frame2);
  }
  function closeOld() {
    oldLayer?.remove();
    oldLayer = null;
    oldReady = false;
  }
  function showFrame(show) {
    layer?.classList.toggle("shown", show);
    const frame2 = layer?.querySelector("iframe");
    if (frame2) frame2.inert = !show;
    layer?.toggleAttribute("inert", !show);
  }
  const canShowFrame = () => layer !== null;
  async function ask(doubt, onProgress) {
    listeners.set(doubt.id, onProgress);
    await prepare();
    await request("ask", doubt);
    setTimeout(() => {
      if (!ready && listeners.has(doubt.id)) onProgress({ kind: "problem", id: doubt.id, text: `${site.name} is not loading. Check your connection.` });
    }, 25e3);
  }
  const LOST = "This answer was not saved, because the page was closed or changed before it was complete. Ask it again below.";
  async function readAgain(questions, wanted, onProgress) {
    const fail = (text) => wanted.forEach((id) => onProgress({ kind: "problem", id, text }));
    const chat = mainChatId;
    try {
      const link = chat ? await request("getLink", { mainChatId: chat }) : null;
      if (chat !== mainChatId) return;
      if (!link) return fail(LOST);
      const waiting = new Set(wanted);
      wanted.forEach((id) => listeners.set(id, (progress) => {
        onProgress(progress);
        waiting.delete(id);
        if (!waiting.size && oldLayer === el) closeOld();
      }));
      closeOld();
      const el = mount("frame");
      oldLayer = el;
      el.toggleAttribute("inert", true);
      addFrame(el, OLD_FRAME_NAME, site.chatPath + link);
      for (let waited = 0; !oldReady; waited += 100) {
        if (oldLayer !== el) return;
        if (waited > 25e3) {
          closeOld();
          return fail(`${site.name} is not loading. Check your connection.`);
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
      if (oldLayer === el) await request("read", { questions, wanted });
    } catch (error) {
      console.error("[Side Window]", error);
      fail("The extension was updated. Reload this page and try again.");
    }
  }
  let bubble = null;
  const views = /* @__PURE__ */ new Map();
  const latest = /* @__PURE__ */ new Map();
  const asked = /* @__PURE__ */ new Set();
  const receive = (progress) => {
    latest.set(progress.id, progress);
    views.get(progress.id)?.(progress);
  };
  const receiveFor = (mark) => (progress) => {
    receive(progress);
    const question = mark.questions.find((q) => q.id === progress.id);
    if (!question || progress.kind !== "answer" || !progress.done) return;
    question.answer = progress.nodes;
    saveMark(mark);
  };
  function closeAnswer() {
    if (!bubble) return;
    bubble.remove();
    bubble = null;
    views.clear();
    setKeyHandler(null);
    drawHighlight(null);
  }
  function forgetUnfinished() {
    closeAnswer();
    asked.clear();
    for (const [id, progress] of latest) if (progress.kind !== "answer" || !progress.done) latest.delete(id);
  }
  function makeDoubt(selected, mark, question) {
    const before = mark.questions.slice(0, mark.questions.indexOf(question));
    const earlier = before.flatMap(({ text, answer }) => answer ? [{ question: text, answer: plainText(answer).trim() }] : []);
    const about = { ...readChat(selected), highlight: selected.highlight, position: selected.position, doubt: question.text, earlier };
    const after = before.at(-1)?.id;
    return {
      id: question.id,
      first: buildPrompt(about, FIRST_LIMITS),
      later: buildPrompt(about, LATER_LIMITS),
      ...after && !question.quote ? { follow: { after, words: question.text } } : {}
    };
  }
  function openAnswer(selected, text) {
    const mark = addMark(selected);
    openBubble(mark, selected, text).askNow(text, selected.highlight);
  }
  function openMark(mark, selected) {
    const { showTurn } = openBubble(mark, selected, mark.questions[0]?.text ?? "");
    mark.questions.forEach((question, i) => showTurn(question, i > 0));
    const missing = mark.questions.map((q) => q.id).filter((id) => !asked.has(id) && !knownAnswer(mark, id));
    if (missing.length) void readAgain(allQuestions(), missing, receiveFor(mark));
  }
  function knownAnswer(mark, id) {
    const heard = latest.get(id);
    if (heard && (heard.kind === "answer" || asked.has(id))) return heard;
    const nodes = mark.questions.find((q) => q.id === id)?.answer;
    return nodes && { kind: "answer", id, nodes, done: true };
  }
  function openBubble(mark, selected, title) {
    closeAnswer();
    const el = mount("answer");
    bubble = el;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-label", "Side Window: answer to your doubt");
    el.innerHTML = `
    <div class="bar">${ICONS.logo}<span class="title"></span>
      <button class="remove" type="button" aria-label="Remove this mark" title="Remove this mark">${ICONS.bin}</button>
      <button class="close" type="button" aria-label="Close" title="Close (Esc)">${ICONS.close}</button></div>
    <div class="body" tabindex="0" aria-live="polite"></div>
    <div class="follow"><textarea rows="1" aria-label="Ask a follow-up" placeholder="Ask a follow-up"></textarea>
      <button class="send" type="button" aria-label="Ask" title="Ask (Enter)">${ICONS.up}</button></div>`;
    const body = el.querySelector(".body");
    const input = el.querySelector("textarea");
    el.querySelector(".title").textContent = title;
    const showTurn = (question, withHeading) => {
      if (withHeading) {
        const heading = document.createElement("div");
        heading.className = "question";
        heading.textContent = question.text;
        body.append(heading);
      }
      const turn2 = document.createElement("div");
      turn2.className = "turn";
      turn2.innerHTML = '<div class="wait" role="status" aria-label="Waiting for the answer"><i></i><i></i><i></i></div>';
      body.append(turn2);
      const show = (progress) => {
        if (progress.kind === "answer") {
          turn2.replaceChildren(drawNodes(progress.nodes));
          turn2.classList.toggle("writing", !progress.done);
          return;
        }
        const note = document.createElement("p");
        note.className = "problem";
        note.textContent = progress.text;
        const open2 = document.createElement("button");
        open2.type = "button";
        open2.className = "link";
        open2.textContent = `Show ${site.name}`;
        open2.addEventListener("click", () => showFrame(true));
        turn2.replaceChildren(note, ...canShowFrame() ? [open2] : []);
      };
      views.set(question.id, show);
      const known = knownAnswer(mark, question.id);
      if (known) show(known);
    };
    const askNow = (text, highlight) => {
      const quote = highlight?.replace(/\s+/g, "").slice(0, 40);
      const question = { id: crypto.randomUUID(), text, at: Date.now(), ...quote ? { quote } : {} };
      mark.questions.push(question);
      saveMark(mark);
      asked.add(question.id);
      showTurn(question, !quote);
      if (!quote) requestAnimationFrame(() => {
        body.scrollTop = body.scrollHeight;
      });
      ask(makeDoubt(selected, mark, question), receiveFor(mark)).catch((error) => {
        console.error("[Side Window]", error);
        receive({ kind: "problem", id: question.id, text: "The extension was updated. Reload this page and ask again." });
      });
    };
    const followUp = () => {
      const text = input.value.trim();
      if (!text) return;
      input.value = "";
      askNow(text);
    };
    el.querySelector(".send").addEventListener("click", followUp);
    el.querySelector(".close").addEventListener("click", closeAnswer);
    el.querySelector(".remove").addEventListener("click", () => {
      closeAnswer();
      removeMark(mark);
    });
    setKeyHandler((event) => {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        closeAnswer();
      } else if (event.key === "Enter" && !event.shiftKey && event.composedPath()[0] === input) {
        event.preventDefault();
        followUp();
      }
    });
    makeDraggable(el, el.querySelector(".bar"));
    placeBeside(el, selected.range);
    drawHighlight(selected.range);
    keepFocus(input);
    input.focus({ preventScroll: true });
    return { showTurn, askNow };
  }
  function openAskBox(selected, onClose) {
    closeAnswer();
    const layer2 = mount("box");
    layer2.setAttribute("role", "dialog");
    layer2.setAttribute("aria-label", "Ask Side Window");
    layer2.innerHTML = `${ICONS.logo}
    <textarea rows="1" aria-label="Your doubt" placeholder="Ask Side Window…"></textarea>
    <button class="send" type="button" aria-label="Ask" title="Ask (Enter)">${ICONS.up}</button>`;
    const input = layer2.querySelector("textarea");
    const button = layer2.querySelector("button");
    drawHighlight(selected.range);
    const move = () => {
      placeNear(layer2, selected.range);
    };
    const resized = new ResizeObserver(move);
    resized.observe(layer2);
    let closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      drawHighlight(null);
      resized.disconnect();
      setKeyHandler(null);
      layer2.remove();
      onClose();
    };
    const submit = () => {
      const question = input.value.trim() || "Explain this simply.";
      close();
      openAnswer(selected, question);
    };
    setKeyHandler((event) => {
      if (event.isComposing) return;
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      } else if (event.key === "Enter" && !event.shiftKey && event.composedPath()[0] !== button) {
        event.preventDefault();
        submit();
      }
    });
    button.addEventListener("click", () => submit());
    move();
    keepFocus(input);
    input.focus({ preventScroll: true });
    return { move, close };
  }
  function startAskButton() {
    let bubble2 = null;
    let current = null;
    let box = null;
    let pointerDown = false;
    let timer = 0;
    const hide = () => {
      bubble2?.remove();
      bubble2 = null;
      current = null;
    };
    const update = () => {
      if (box || pointerDown) return;
      hide();
      const selected = readSelection();
      if (!selected) return;
      current = selected;
      prepare().catch((error) => console.error("[Side Window]", error));
      bubble2 = mount("");
      const button = document.createElement("button");
      button.type = "button";
      button.className = "bubble";
      button.innerHTML = ICONS.spark;
      button.title = "Ask Side Window";
      button.setAttribute("aria-label", "Ask Side Window about the highlighted text");
      button.addEventListener("mousedown", (e) => e.preventDefault());
      button.addEventListener("click", () => {
        hide();
        box = openAskBox(selected, () => {
          box = null;
        });
      });
      bubble2.append(button);
      placeNear(bubble2, selected.range);
    };
    const updateSoon = () => {
      clearTimeout(timer);
      timer = window.setTimeout(update, 150);
    };
    document.addEventListener("selectionchange", updateSoon);
    window.addEventListener("pointerdown", (e) => {
      if (isOurs(e.target)) return;
      pointerDown = true;
      box?.close();
      hide();
    }, true);
    for (const type of ["pointerup", "pointercancel"]) {
      window.addEventListener(type, () => {
        pointerDown = false;
        updateSoon();
      }, true);
    }
    const move = () => {
      box?.move();
      if (bubble2 && current) placeNear(bubble2, current.range);
    };
    window.addEventListener("scroll", move, { capture: true, passive: true });
    window.addEventListener("resize", move);
  }
  const sleep$2 = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const isListed = (id) => chatRows(id).some((row) => document.querySelector(row) !== null);
  const isOpen = (id) => chatIdOf(location.pathname) === id;
  function forgetDeletedChats() {
    let about = null;
    const notice2 = (event) => {
      const el = event.target;
      if (!(el instanceof Element) || isOurs(el) || inPopup(el)) return;
      about = chatOfRow(el) ?? chatIdOf(location.pathname);
    };
    for (const type of ["pointerdown", "contextmenu", "keydown"]) window.addEventListener(type, notice2, true);
    window.addEventListener("click", (event) => {
      if (about && event.target instanceof Element && confirmsDelete(event.target)) {
        forgetOnceGone(about).catch((error) => console.error("[Side Window]", error));
      }
    }, true);
  }
  async function forgetOnceGone(id) {
    const listed = isListed(id), open2 = isOpen(id);
    if (!listed && !open2) return;
    const isGone = () => !isListed(id) && !isOpen(id);
    for (let gone = 0, waited = 0; waited < 15e3; waited += 250) {
      await sleep$2(250);
      gone = isGone() ? gone + 1 : 0;
      if (gone < 12) continue;
      await request("forgetChat", { mainChatId: id });
      return;
    }
  }
  function hideSideChats() {
    const sheet = new CSSStyleSheet();
    document.adoptedStyleSheets.push(sheet);
    const hide = (ids) => sheet.replaceSync(ids.flatMap(chatRows).map((row) => `${row} { display: none !important; }`).join("\n"));
    request("getHidden", {}).then(hide).catch((error) => console.error("[Side Window]", error));
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.hidden) hide(changes.hidden.newValue ?? []);
    });
  }
  let borrowing = false;
  const frame = () => window.frameElement;
  function stayQuiet() {
    const outer = frame();
    if (!outer) return;
    const sync = () => {
      const quiet = outer.inert && !borrowing;
      if (document.documentElement.inert !== quiet) document.documentElement.inert = quiet;
    };
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(outer, { attributes: true, attributeFilter: ["inert"] });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["inert"] });
  }
  async function withFocus(job) {
    const outer = frame();
    if (!outer?.inert) return job();
    const layer2 = outer.parentElement;
    const root2 = outer.getRootNode();
    const previous = root2.activeElement ?? outer.ownerDocument.activeElement;
    borrowing = true;
    layer2?.removeAttribute("inert");
    outer.inert = false;
    document.documentElement.inert = false;
    try {
      return await job();
    } finally {
      borrowing = false;
      outer.inert = true;
      layer2?.setAttribute("inert", "");
      document.documentElement.inert = true;
      previous?.focus({ preventScroll: true });
    }
  }
  const CHUNK = 2e3;
  const sleep$1 = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const squash = (s) => s.replace(/\s+/g, "");
  function split(text) {
    const parts = [];
    let from = 0;
    while (text.length - from > CHUNK) {
      let to = from + CHUNK;
      while (to > from + 1 && !/^[\x21-\x7e]{2}$/.test(text.slice(to - 1, to + 1))) to--;
      if (to === from + 1) to = from + CHUNK;
      parts.push(text.slice(from, to));
      from = to;
    }
    parts.push(text.slice(from));
    return parts;
  }
  function paste(box, text) {
    const data = new DataTransfer();
    data.setData("text/plain", text);
    return !box.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
  }
  async function insert(prompt, attempt) {
    return withFocus(async () => {
      findPromptBox()?.focus({ preventScroll: true });
      await sleep$1(50);
      const box = findPromptBox();
      if (!box) return "no box";
      if (document.activeElement !== box) box.focus({ preventScroll: true });
      const focused = document.activeElement === box;
      let taken = false;
      let way = "paste";
      if (box.isContentEditable && attempt <= 2) {
        for (const [i, part] of split(prompt).entries()) {
          taken = paste(box, part) || taken;
          if (i > 0) continue;
          await sleep$1(50);
          if (!squash(readBox(box))) break;
        }
      } else {
        way = "insert";
        const flat = box.isContentEditable ? prompt.replace(/\s*\n\s*/g, " ") : prompt;
        taken = document.execCommand("insertText", false, flat);
      }
      await sleep$1(50);
      const size = box.getBoundingClientRect();
      return [
        `${box.localName}#${box.id}`,
        `${Math.round(size.width)}x${Math.round(size.height)}`,
        way,
        taken ? "taken" : "ignored",
        focused ? "focused" : "no focus",
        `${readBox(box).length}/${prompt.length}`
      ].join(", ");
    });
  }
  let running = false;
  let again = false;
  async function askWaiting() {
    again = true;
    if (running) return;
    running = true;
    try {
      while (again) {
        again = false;
        for (let doubt = await request("nextDoubt", {}); doubt; doubt = await request("nextDoubt", {})) {
          const follow = await deliver(doubt);
          await request("doubtDone", {});
          await follow?.();
        }
      }
    } finally {
      running = false;
    }
  }
  const problem = (id, text) => request("progress", { kind: "problem", id, text });
  async function deliver(doubt) {
    const started = Date.now();
    let tries = 0;
    let ours = "";
    let detail = "";
    let warned = false;
    let escapes = 0;
    let blocked = false;
    const warn = async (text) => {
      if (!warned) {
        warned = true;
        await problem(doubt.id, text);
      }
    };
    while (Date.now() - started < 10 * 6e4) {
      await sleep$1(100);
      const waited = Date.now() - started;
      const box = findPromptBox();
      if (!box || !isReady(box, waited)) {
        if (waited > 2e4) await warn(`${site.name} needs your attention, for example to log in.`);
        continue;
      }
      if (!worked && escapes < 3 && hasNotice()) {
        escapes++;
        document.activeElement?.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", code: "Escape", keyCode: 27, bubbles: true, cancelable: true }));
        await sleep$1(700);
        continue;
      }
      const prompt = !worked ? doubt.first : doubt.follow && answered.has(doubt.follow.after) ? doubt.follow.words : doubt.later;
      const text = squash(readBox(box));
      if (text && (text === ours || text === squash(prompt))) {
        if (isWriting()) continue;
        const before = { question: findQuestion(prompt), answer: JSON.stringify(newestAnswer()) };
        if (await send(text)) {
          if (!worked) void hideThisChat();
          worked = true;
          answered.add(doubt.id);
          return () => passAnswer(doubt.id, prompt, before);
        }
        await problem(doubt.id, `${site.name} did not accept the message.`);
        return void 0;
      }
      if (text) {
        await warn("There is unsent text in the side chat. Clear it and your doubt will be asked.");
      } else if (tries < 4) {
        tries++;
        detail = await insert(prompt, tries);
        const shown = squash(readBox(findPromptBox() ?? box));
        if (shown.length >= squash(prompt).length * 0.9) ours = shown;
        await sleep$1(250);
      } else if (hasNotice()) {
        blocked = true;
        await warn(`${site.name} is showing a message first. Click Show ${site.name} and close it. Your doubt will then be asked.`);
      } else if (blocked) {
        blocked = false;
        tries = 0;
      } else {
        await problem(doubt.id, `Your doubt could not be typed into ${site.name}. (${detail})`);
        return void 0;
      }
    }
    return void 0;
  }
  async function hideThisChat() {
    for (let waited = 0; waited < 6e4; waited += 100) {
      const id = chatIdOf(location.pathname);
      if (id && !site.isTemporary(location.search)) {
        await request("hideChat", { id }).catch(console.error);
        return;
      }
      await sleep$1(100);
    }
  }
  let worked = false;
  const answered = /* @__PURE__ */ new Set();
  function isReady(box, waited) {
    if (worked) return true;
    if (document.readyState === "complete" && waited > 5e3) return true;
    return box.isContentEditable && (!location.pathname.includes(site.chatPath) || userMessages().length > 0);
  }
  async function passAnswer(id, prompt, before) {
    const started = Date.now();
    let last = "";
    let changed2 = Date.now();
    let done = false;
    let warned = false;
    let asked2 = false;
    while (Date.now() - started < 10 * 6e4) {
      await sleep$1(120);
      const quiet = Date.now() - changed2;
      if (done && (again || quiet > 6e4)) return;
      const question = findQuestion(prompt);
      const found = question !== null && question !== before.question;
      asked2 ||= found;
      let nodes = found ? answerAfter(question) : [];
      if (!found && (asked2 || before.answer === "[]")) {
        const newest = newestAnswer();
        const start = last && squash(plainText(JSON.parse(last))).slice(0, 40);
        if (last ? squash(plainText(newest)).startsWith(start) : JSON.stringify(newest) !== before.answer) nodes = newest;
      }
      const seen = JSON.stringify(nodes);
      if (!plainText(nodes).trim()) {
        if (last && !done && quiet > 5e3 && !isWriting()) {
          done = true;
          await request("progress", { kind: "answer", id, nodes: JSON.parse(last), done });
        }
        if (!last && !warned && Date.now() - started > (isWriting() ? 12e4 : 25e3)) {
          warned = true;
          const where = !question ? "question not found" : question === before.question ? "old question" : "question found";
          await problem(id, `The answer could not be read. (${where}, ${describePage()})`);
        }
      } else if (seen !== last) {
        last = seen;
        changed2 = Date.now();
        done = false;
        await request("progress", { kind: "answer", id, nodes, done });
      } else if (!done && quiet > 1200 && !isWriting()) {
        done = true;
        await request("progress", { kind: "answer", id, nodes, done });
      }
    }
  }
  async function send(text) {
    const waiting = () => {
      const box2 = findPromptBox();
      return box2 && squash(readBox(box2)) === text ? box2 : null;
    };
    const leftWithin = async (ms) => {
      for (let t = 0; t < ms; t += 100) {
        await sleep$1(100);
        if (!waiting()) return true;
      }
      return false;
    };
    let button = null;
    for (let i = 0; i < 20 && !button; i++) {
      button = findSendButton();
      if (!button) await sleep$1(100);
    }
    if (button && waiting()) {
      button.click();
      if (await leftWithin(5e3)) return true;
    }
    const box = waiting();
    if (!box) return true;
    box.focus({ preventScroll: true });
    box.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", code: "Enter", keyCode: 13, bubbles: true, cancelable: true }));
    return leftWithin(3e3);
  }
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const PATIENCE = 2e4;
  async function readAnswers(questions, wanted) {
    const started = Date.now();
    const inTime = () => Date.now() - started < PATIENCE;
    let answers = /* @__PURE__ */ new Map();
    const complete = () => wanted.every((id) => plainText(answers.get(id) ?? []).trim());
    while (!complete() && inTime()) {
      let exchanges = await settled(questions, inTime);
      answers = matchAnswers(questions, exchanges);
      let scrolled = false;
      while (!complete() && inTime() && scrollChat(-1)) {
        scrolled = true;
        await sleep(200);
        const now = readExchanges(questions);
        const known = new Set(exchanges.map((e) => e.key));
        exchanges = [...now.filter((e) => !known.has(e.key)), ...exchanges.map((e) => now.find((n) => n.key === e.key) ?? e)];
        answers = matchAnswers(questions, exchanges);
      }
      if (scrolled) scrollChat(1e3);
      if (!complete()) await sleep(300);
    }
    await Promise.all(wanted.map((id) => {
      const nodes = answers.get(id) ?? [];
      return request("progress", plainText(nodes).trim() ? { kind: "answer", id, nodes, done: true } : { kind: "problem", id, text: `This answer could not be found in ${site.name} any more.` });
    }));
  }
  async function settled(questions, inTime) {
    let last = "";
    for (; ; ) {
      const exchanges = readExchanges(questions);
      const seen = JSON.stringify(exchanges);
      if (exchanges.length && seen === last && !isWriting() || !inTime()) return exchanges;
      last = seen;
      await sleep(250);
    }
  }
  const report = (error) => console.error("[Side Window]", error);
  const inOurPage = window.parent === window.top && location.ancestorOrigins[0] === location.origin;
  if (window === window.top) {
    guardKeyboard();
    startAskButton();
    hideSideChats();
    forgetDeletedChats();
    startMarks();
    startSideChat();
    watchForUpdate();
  } else if (inOurPage && window.name === FRAME_NAME) {
    stayQuiet();
    onTabEvent((message) => {
      if (message.event === "doubt") askWaiting().catch(report);
    });
    request("sideReady", { old: false }).catch(report);
    askWaiting().catch(report);
  } else if (inOurPage && window.name === OLD_FRAME_NAME) {
    stayQuiet();
    onTabEvent((message) => {
      if (message.event === "read") readAnswers(message.questions, message.wanted).catch(report);
    });
    request("sideReady", { old: true }).catch(report);
  }
})();
