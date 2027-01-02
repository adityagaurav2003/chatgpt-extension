(function() {
  "use strict";
  function listen(handlers) {
    chrome.runtime.onMessage.addListener((message, sender, respond) => {
      const handler = handlers[message.name];
      if (!handler) return false;
      handler(message.args, sender).then(
        (result) => respond({ ok: true, result }),
        (error) => respond({ ok: false, error: String(error) })
      );
      return true;
    });
  }
  let last = Promise.resolve();
  function inOrder(job) {
    const next = last.then(job, job);
    last = next.catch(() => {
    });
    return next;
  }
  const queueKey = (tabId2) => `queue:${tabId2}`;
  async function readQueue(tabId2) {
    const key = queueKey(tabId2);
    return (await chrome.storage.session.get(key))[key] ?? [];
  }
  const writeQueue = (tabId2, queue) => chrome.storage.session.set({ [queueKey(tabId2)]: queue });
  const addDoubt = (tabId2, doubt) => inOrder(async () => writeQueue(tabId2, [...await readQueue(tabId2), doubt]));
  const firstDoubt = (tabId2) => inOrder(async () => (await readQueue(tabId2))[0] ?? null);
  const dropDoubt = (tabId2) => inOrder(async () => writeQueue(tabId2, (await readQueue(tabId2)).slice(1)));
  const clearDoubts = (tabId2) => inOrder(() => chrome.storage.session.remove(queueKey(tabId2)));
  async function readLinks() {
    return (await chrome.storage.local.get("sideChats")).sideChats ?? {};
  }
  const getLink = (mainChatId) => inOrder(async () => (await readLinks())[mainChatId] ?? null);
  async function readHidden() {
    const hidden = (await chrome.storage.local.get("hidden")).hidden;
    return hidden ?? Object.values(await readLinks());
  }
  const getHidden = () => inOrder(readHidden);
  const hideChat = (id) => inOrder(async () => chrome.storage.local.set({ hidden: [.../* @__PURE__ */ new Set([...await readHidden(), id])] }));
  const MARKS = "marks:";
  const marksKey = (mainChatId) => MARKS + mainChatId;
  const infoKey = (mainChatId) => `chat:${mainChatId}`;
  async function readMarks(mainChatId) {
    const key = marksKey(mainChatId);
    return (await chrome.storage.local.get(key))[key] ?? [];
  }
  const getMarks = (mainChatId) => inOrder(() => readMarks(mainChatId));
  async function writeInfo(mainChatId, info) {
    const key = infoKey(mainChatId);
    const known = (await chrome.storage.local.get(key))[key];
    await chrome.storage.local.set({ [key]: { ...info, title: info.title || known?.title || "" } });
  }
  const noteChat = (mainChatId, info) => inOrder(async () => {
    if ((await readMarks(mainChatId)).length) await writeInfo(mainChatId, info);
  });
  const listChats = () => inOrder(async () => {
    const all = await chrome.storage.local.get(null);
    return Object.keys(all).filter((key) => key.startsWith(MARKS)).map((key) => {
      const id = key.slice(MARKS.length);
      const questions = all[key].flatMap((mark) => mark.questions).sort((a, b) => a.at - b.at);
      return {
        id,
        info: all[infoKey(id)] ?? null,
        firstQuestion: questions[0]?.text ?? "",
        questions: questions.length,
        lastAsked: questions.at(-1)?.at ?? 0
      };
    }).sort((a, b) => b.lastAsked - a.lastAsked);
  });
  const saveMark = (mainChatId, mark, info) => inOrder(async () => {
    const others = (await readMarks(mainChatId)).filter((m) => m.id !== mark.id);
    await chrome.storage.local.set({ [marksKey(mainChatId)]: [...others, mark] });
    await writeInfo(mainChatId, info);
  });
  const dropMark = (mainChatId, id) => inOrder(async () => {
    const others = (await readMarks(mainChatId)).filter((m) => m.id !== id);
    if (others.length) await chrome.storage.local.set({ [marksKey(mainChatId)]: others });
    else await chrome.storage.local.remove([marksKey(mainChatId), infoKey(mainChatId)]);
  });
  const forgetChat = (mainChatId) => inOrder(async () => {
    const hidden = await readHidden();
    const { [mainChatId]: _gone, ...sideChats } = await readLinks();
    await chrome.storage.local.set({ sideChats, hidden });
    await chrome.storage.local.remove([marksKey(mainChatId), infoKey(mainChatId)]);
  });
  const tabId = (sender) => {
    if (sender.tab?.id === void 0) throw new Error("Message did not come from a tab");
    return sender.tab.id;
  };
  const isPrivate = (sender) => sender.tab?.incognito === true;
  const isOurWindow = (sender) => sender.url?.startsWith(chrome.runtime.getURL("")) === true;
  const tell = (tab, event) => chrome.tabs.sendMessage(tab, event).catch(() => {
  });
  listen({
    async reset(_args, sender) {
      await clearDoubts(tabId(sender));
      return null;
    },
    async ask(doubt, sender) {
      await addDoubt(tabId(sender), doubt);
      void tell(tabId(sender), { event: "doubt" });
      return null;
    },
    getLink: ({ mainChatId }) => getLink(mainChatId),
    async forgetChat({ mainChatId }) {
      await forgetChat(mainChatId);
      return null;
    },
    getMarks: ({ mainChatId }) => getMarks(mainChatId),
    async saveMark({ mainChatId, mark, info }, sender) {
      if (!isPrivate(sender)) await saveMark(mainChatId, mark, info);
      return null;
    },
    async noteChat({ mainChatId, info }, sender) {
      if (!isPrivate(sender)) await noteChat(mainChatId, info);
      return null;
    },
    async listChats(_args, sender) {
      if (!isOurWindow(sender)) throw new Error("Not allowed");
      return listChats();
    },
    async dropMark({ mainChatId, id }) {
      await dropMark(mainChatId, id);
      return null;
    },
    async read({ questions, wanted }, sender) {
      void tell(tabId(sender), { event: "read", questions, wanted });
      return null;
    },
    async sideReady({ old }, sender) {
      void tell(tabId(sender), { event: "sideReady", old });
      return null;
    },
    async progress(progress, sender) {
      void tell(tabId(sender), { event: "progress", progress });
      return null;
    },
    getHidden: () => getHidden(),
    async hideChat({ id }, sender) {
      if (!isPrivate(sender)) await hideChat(id);
      return null;
    },
    nextDoubt: (_args, sender) => firstDoubt(tabId(sender)),
    async doubtDone(_args, sender) {
      await dropDoubt(tabId(sender));
      return null;
    }
  });
  chrome.tabs.onRemoved.addListener((id) => void clearDoubts(id));
})();
