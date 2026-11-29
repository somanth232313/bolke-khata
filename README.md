# 📒 Bolke Khata (बोलके खाता)

[![CI](https://github.com/somanth232313/bolke-khata/actions/workflows/ci.yml/badge.svg)](https://github.com/somanth232313/bolke-khata/actions/workflows/ci.yml)

**A voice-first udhaar (credit) ledger for Indian kirana shopkeepers.**
*Bolo, aur hisaab ho gaya.* Just speak. Your ledger is done.

🔗 **Live demo:** https://somanth232313.github.io/bolke-khata/ (open in Chrome, allow the mic)

Built for **India Runs on Voice**, a Scaler × Wispr Flow hackathon · Theme: **Livelihoods and small business**

---

## The problem
Lakhs of kirana shopkeepers run on *udhaar* (credit), and they track it in a paper notebook. When the shop is busy, entries get skipped. Pages get lost, and arguments over "kitna baaki hai?" hurt customer relationships. Ledger apps exist, but they make the shopkeeper stop, unlock the phone and type, and that doesn't happen at a busy counter.

## The solution
The shopkeeper simply **speaks** in Hindi, Hinglish or Roman Hindi:

| Say this | Bolke Khata does |
|---|---|
| "Ramesh Sharma ne 350 ka saaman liya, udhaar mein" | Asks *"350 udhaar. Sahi hai?"* aloud, then saves ₹350 credit |
| "Gupta aunty ne 500 wapas diye" | Records a ₹500 payment and updates the balance |
| "Sharma ji ka kitna baaki hai?" | Speaks the balance and how many days it has been unpaid |
| "Pintu ko saade teen sau udhaar" | Understands spoken Hindi numbers (350) |
| "Jinka 15 din se zyada baaki hai, sabko reminder bhejo" | Opens WhatsApp reminders with a UPI pay link |
| "Aaj ka hisaab batao" | Speaks today's credit given and money received |
| "Pichla wala hatao" | Undoes the last entry, after confirming |

### Handles real-shop problems
- **Missing info:** if the amount is missing, it asks *"Kitne rupaye?"*. If the name is missing, it asks *"Kiska hisaab hai?"*.
- **Two customers with the same name:** "Sharma ji" leads to *"Kaun se? Ramesh Sharma ya Suresh Sharma?"*. Answer by name, "pehla"/"dusra", or a tap.
- **New customer:** it asks *"Naya grahak jodein: Mohan ji?"*.
- **Unclear credit or payment:** it asks *"Udhaar diya ya paise mile?"*.
- **Misheard numbers:** if an amount is more than 10× the customer's usual entry (or over ₹20,000), the confirmation includes a warning.
- **Corrections:** saying *"nahi, 450"* at the confirmation fixes the amount instead of cancelling.
- **Noise:** a live mic level meter. A noisy room gets *"Thoda paas aakar boliye"*.
- **Mixed scripts:** Devanagari (what Chrome's hi-IN recogniser returns), Roman Hindi, or both mixed.
- Every entry keeps the **original sentence**. Tap any entry to edit or delete it.
- **WhatsApp receipt** after each entry, which ends "maine itna nahi liya" disputes.

## Try it in 60 seconds (no Hindi needed)
1. Open the **[live demo](https://somanth232313.github.io/bolke-khata/)** in Chrome.
2. Tap **▶ Watch 60-second demo**. It plays a full shop conversation with spoken replies.
3. Then tap 🎙 and speak. Use **EN** at the top right to switch to English: *"Ramesh took 350 on credit"*, *"How much does Pintu owe?"*

### Hands-free mode 🤚
Turn on **Hands-free**. After every reply it starts listening again on its own, so the shopkeeper never touches the phone during a sale. Tap the mic to stop.

### Also
- **English and Hindi:** the UI, spoken replies and speech recognition all switch with one tap. English words heard by the Hindi recogniser (क्रेडिट, पेमेंट, बैलेंस) are understood too.
- **No Hindi voice on the device?** Spoken replies fall back to English, so they're never silent.
- **Installable and offline:** a PWA you can add to the home screen. The ledger opens without internet.
- **Export (⚙️):** download the full credit history as CSV, the first step toward a loan-ready record.

## Works with Wispr Flow
The text box at the bottom accepts dictation. Focus it and dictate with **Wispr Flow** (or just type). Commands go through the same voice pipeline. The 🎙 button uses the browser's built-in speech recognition (`hi-IN`).

## Run it (no API keys, no accounts)

**Build requirements checklist**
- ✅ Public repo, and `docker compose up` starts the app on **port 8080** (`ports: - "8080:8080"`). It shows the app's main screen, not a default page.
- ✅ **No secret keys** and no `.env` needed. `.env.example` only documents the optional `PORT`.
- ✅ Written from scratch during the hackathon (about 1,300 lines), with no starter template.
- ✅ CI builds and runs the Docker image on every push.


**Docker (one command):**
```bash
docker compose up --build
# open http://localhost:8080 in Chrome
```

**Without Docker (Node 18+, zero dependencies):**
```bash
npm start            # http://localhost:8080
```

Use **Google Chrome** (desktop or Android) for the mic. The browser needs to be online for speech recognition. Typing and the example chips work in any browser. Data is stored in the browser (localStorage), and 8 demo customers are preloaded. Reset them from ⚙️ Settings.

## How it works
```
🎙 Speech (Web Speech API, hi-IN, 3 alternatives)  ─┐
⌨️ Text / Wispr Flow dictation                      ─┤
                                                     ▼
  parser.js (offline, rule-based)
   • Devanagari → Roman transliteration + spelling-tolerant keys (हज़ार = hazaar = hajar)
   • Hindi number phrases: saade teen sau = 350, dhai hazaar = 2500, sava sau = 125
   • Intent: credit / payment / balance / reminder / daily summary / undo
   • Fuzzy customer match on names + nicknames, ignoring ji / bhaiya / aunty
                                                     ▼
  Conversation state machine: ask for what's missing → spoken confirm → save
                                                     ▼
  Ledger (localStorage) · 🔊 SpeechSynthesis reply · WhatsApp receipt / reminder + UPI link
```

No LLM, so there's **no secret key**, the same sentence always gives the same result, and it works after one page load.

## Tests
```bash
npm test     # 58 parser tests: Hinglish, Devanagari, English, Hindi numbers, intents, yes/no, junk input
```

## Project structure
```
public/index.html      UI shell
public/styles.css      Mobile-first, high-contrast styles
public/js/app.js       Voice loop, conversation, ledger, rendering
public/js/parser.js    Offline Hindi/Hinglish parser
public/js/sample.js    Demo customers
public/sw.js           Offline support (network-first)
server.js              Zero-dependency static server
Dockerfile, docker-compose.yml
tests/parser.test.js
```

## Roadmap
More languages (Marathi, Tamil, Bengali), an offline on-device speech model, cloud sync and backup, sending WhatsApp reminders automatically through the Business API, and exporting credit history for small-business loans.

## Author
Built by **Somnath Gautam** ([@somanth232313](https://github.com/somanth232313)) for *India Runs on Voice*, a Scaler × Wispr Flow hackathon.
