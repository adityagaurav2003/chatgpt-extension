<img src="public/icons/128.png" width="72" alt="Side Window icon">

# Side Window for ChatGPT and Claude

Ask about any part of a ChatGPT or Claude answer without losing your place.


## The problem

You are halfway through a long answer and have a doubt. You ask it, and
the new answer goes to the bottom. Now you have to scroll back up and find your
line again.

## The solution

Highlight the confusing part and ask right there. The answer opens in a small
bubble beside the text. Your main chat stays where it is.

Free. No API key. Uses your own ChatGPT or Claude login.
It detects which site you are on, and asks your doubt there.

## How to use

### 1. Highlight the text and click the logo

![Highlighted text with the Side Window button](share/photos/1-highlight-and-click-ask.png)

### 2. Type your doubt and press Enter

![Typing a doubt](share/photos/2-type-your-doubt.png)

### 3. Read the answer

Ask a follow-up in the same bubble if you need to.

![The answer in a bubble](share/photos/3-read-the-answer.png)

### 4. Click the mark to open it again later

![A mark beside the highlighted text](share/photos/4-click-the-mark-to-reopen.png)

## Install

You need Chrome on a computer.

1. **[Download side-window.zip](../../releases/latest/download/side-window.zip)** and unzip it.
2. Open `chrome://extensions`.
3. Turn on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped folder.
5. Open [chatgpt.com](https://chatgpt.com) or [claude.ai](https://claude.ai), log in and reload the page.

![Side Window installed in Chrome](share/photos/0-install-page.png)

Don't delete the unzipped folder. Chrome needs it.

## Good to know

- Your doubts are sent from your own ChatGPT or Claude account and count towards your message limit.
- They are asked in a ChatGPT Temporary Chat or a Claude incognito chat, so they do not fill up your chat
  list on any device.
- The answers are saved only in the browser where you asked. If you remove the
  extension, they are gone.
- Deleted a chat on your phone? Click the Side Window icon in the browser's toolbar
  and delete its saved answers there.
- The chat you are reading is sent along with your doubt, so the answer fits.
- The extension sends doubts and reads replies automatically. The terms of
  [OpenAI](https://openai.com/policies/terms-of-use/) and
  [Anthropic](https://www.anthropic.com/legal/consumer-terms) restrict automated
  use, so use it at your own risk.

## Privacy

No server and no tracking. Your marks, questions and their answers are saved only in your
browser. The extension never reads your password.
[Full privacy policy](store/privacy-policy.txt)

## Not working?

- **"Manifest file is missing"?** Choose the folder that has the file **manifest.json** directly inside it.
- **No button?** Reload the page and highlight text in an answer.
- **"ChatGPT (or Claude) needs your attention"?** Click **Show ChatGPT** or **Show Claude** and log in.
- **Anything else?** Reload the page and ask again.

---

This is an independent project. It is not made or endorsed by OpenAI or Anthropic.
