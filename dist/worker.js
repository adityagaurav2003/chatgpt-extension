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
  const saveLink = (mainChatId, sideChatId) => inOrder(async () => chrome.storage.local.set({ sideChats: { ...await readLinks(), [mainChatId]: sideChatId } }));
  async function readHidden() {
    const hidden = (await chrome.storage.local.get("hidden")).hidden;
    return hidden ?? Object.values(await readLinks());
  }
  const getHidden = () => inOrder(readHidden);
  const hideChat = (id) => inOrder(async () => chrome.storage.local.set({ hidden: [.../* @__PURE__ */ new Set([...await readHidden(), id])] }));
  const marksKey = (mainChatId) => `marks:${mainChatId}`;
  async function readMarks(mainChatId) {
    const key = marksKey(mainChatId);
    return (await chrome.storage.local.get(key))[key] ?? [];
  }
  const getMarks = (mainChatId) => inOrder(() => readMarks(mainChatId));
  const saveMark = (mainChatId, mark) => inOrder(async () => {
    const others = (await readMarks(mainChatId)).filter((m) => m.id !== mark.id);
    await chrome.storage.local.set({ [marksKey(mainChatId)]: [...others, mark] });
  });
  const dropMark = (mainChatId, id) => inOrder(async () => {
    const others = (await readMarks(mainChatId)).filter((m) => m.id !== id);
    if (others.length) await chrome.storage.local.set({ [marksKey(mainChatId)]: others });
    else await chrome.storage.local.remove(marksKey(mainChatId));
  });
  const tabId = (sender) => {
    if (sender.tab?.id === void 0) throw new Error("Message did not come from a tab");
    return sender.tab.id;
  };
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
    async saveLink({ mainChatId, sideChatId }) {
      await saveLink(mainChatId, sideChatId);
      return null;
    },
    getMarks: ({ mainChatId }) => getMarks(mainChatId),
    async saveMark({ mainChatId, mark }) {
      await saveMark(mainChatId, mark);
      return null;
    },
    async dropMark({ mainChatId, id }) {
      await dropMark(mainChatId, id);
      return null;
    },
    async read({ questions, wanted }, sender) {
      void tell(tabId(sender), { event: "read", questions, wanted });
      return null;
    },
    async sideReady(_args, sender) {
      void tell(tabId(sender), { event: "sideReady" });
      return null;
    },
    async sideChat({ id }, sender) {
      void tell(tabId(sender), { event: "sideChat", id });
      return null;
    },
    async progress(progress, sender) {
      void tell(tabId(sender), { event: "progress", progress });
      return null;
    },
    getHidden: () => getHidden(),
    async hideChat({ id }) {
      await hideChat(id);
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
