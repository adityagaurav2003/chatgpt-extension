(function() {
  "use strict";
  async function request(name, args) {
    const reply = await chrome.runtime.sendMessage({ name, args });
    if (!reply.ok) throw new Error(reply.error);
    return reply.result;
  }
  const SITES = { "chatgpt.com": "ChatGPT", "claude.ai": "Claude" };
  const list = document.querySelector("#chats");
  const empty = document.querySelector("#empty");
  const footer = document.querySelector("footer");
  const report = (error) => {
    console.error("[Side Window]", error);
    empty.textContent = "Something went wrong. Close this and try again.";
    empty.hidden = false;
  };
  function onSure(button, action) {
    const label = button.textContent;
    const calm = () => {
      button.classList.remove("sure");
      button.textContent = label;
    };
    button.addEventListener("blur", calm);
    button.addEventListener("click", () => {
      if (button.classList.contains("sure")) {
        calm();
        action().then(show).catch(report);
        return;
      }
      button.classList.add("sure");
      button.textContent = "Sure?";
    });
  }
  function row(chat) {
    const url = chat.info && URL.canParse(chat.info.url) ? new URL(chat.info.url) : null;
    const site = url?.protocol === "https:" ? SITES[url.hostname] : void 0;
    const open = document.createElement(site ? "a" : "div");
    open.className = "chat";
    if (open instanceof HTMLAnchorElement) {
      open.href = url.href;
      open.target = "_blank";
      open.title = "Open this chat";
    }
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = chat.info?.title || chat.firstQuestion || "Chat";
    const about = document.createElement("span");
    about.className = "about";
    const date = new Date(chat.lastAsked).toLocaleDateString(void 0, { day: "numeric", month: "short", year: "numeric" });
    about.textContent = [site, `${chat.questions} ${chat.questions === 1 ? "question" : "questions"}`, date].filter(Boolean).join(" · ");
    open.append(name, about);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "Delete";
    remove.setAttribute("aria-description", `Saved answers of: ${name.textContent}`);
    onSure(remove, () => request("forgetChat", { mainChatId: chat.id }));
    const item = document.createElement("li");
    item.append(open, remove);
    return item;
  }
  let chats = [];
  async function show() {
    chats = await request("listChats", {});
    list.replaceChildren(...chats.map(row));
    empty.hidden = chats.length > 0;
    footer.hidden = chats.length === 0;
  }
  onSure(document.querySelector("#all"), async () => {
    for (const { id } of chats) await request("forgetChat", { mainChatId: id });
  });
  show().catch(report);
})();
