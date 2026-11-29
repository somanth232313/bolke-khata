// Bolke Khata — voice-first udhaar ledger. Runs fully in the browser, no API keys.
import { parse, tokenize, isYes, isNo, isCancel, matchCustomers, guessName, detectType, findNumbers, key } from './parser.js';
import { sampleData } from './sample.js';

/* ======================= Storage ======================= */
const STORE = 'bolkekhata.v1';
const DAY = 86400000;
let state = load();

function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE));
    if (s && s.customers) return s;
  } catch { /* ignore */ }
  return { shop: { name: 'Ramesh General Store', upi: 'yourshop@upi' }, lang: 'hi', muted: false, handsFree: false, ...sampleData() };
}
const save = () => localStorage.setItem(STORE, JSON.stringify(state));
const uid = () => Math.random().toString(36).slice(2, 10);

/* ======================= Ledger maths ======================= */
const entriesOf = id => state.entries.filter(e => e.customerId === id).sort((a, b) => a.ts - b.ts);
const balance = id => entriesOf(id).reduce((s, e) => s + (e.type === 'credit' ? e.amount : -e.amount), 0);
const customer = id => state.customers.find(c => c.id === id);

/** Days since the oldest credit that is still unpaid (payments settle oldest credit first). */
function unpaidDays(id) {
  const queue = [];
  for (const e of entriesOf(id)) {
    if (e.type === 'credit') queue.push({ ts: e.ts, left: e.amount });
    else {
      let pay = e.amount;
      while (pay > 0 && queue.length) {
        const q = queue[0];
        const used = Math.min(q.left, pay);
        q.left -= used; pay -= used;
        if (q.left === 0) queue.shift();
      }
    }
  }
  return queue.length ? Math.floor((Date.now() - queue[0].ts) / DAY) : 0;
}
function avgEntry(id) {
  const es = entriesOf(id);
  return es.length ? es.reduce((s, e) => s + e.amount, 0) / es.length : 0;
}
function todayTotals() {
  const start = new Date(); start.setHours(0, 0, 0, 0);
  let given = 0, got = 0;
  for (const e of state.entries) if (e.ts >= start.getTime()) e.type === 'credit' ? (given += e.amount) : (got += e.amount);
  return { given, got };
}
const totalDue = () => state.customers.reduce((s, c) => s + Math.max(0, balance(c.id)), 0);

/* ======================= Text ======================= */
const L = () => state.lang;
const rs = n => Math.round(n).toLocaleString('en-IN');
const nm = c => (L() === 'hi' && c.nameHi) ? c.nameHi : c.name;
const esc = s => String(s ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

const UI = {
  hi: {
    title: 'बोलके खाता', tagline: 'बोलो, और हिसाब हो गया', given: 'आज उधार दिया', got: 'आज पैसे मिले', due: 'कुल बाकी',
    home: 'आज', customers: 'ग्राहक', recent: 'हाल की एंट्री', tryThese: 'ये बोलकर देखिए', typeHere: 'यहाँ टाइप करें या Wispr Flow से बोलें…',
    tapMic: 'माइक दबाइए और बोलिए', listening: 'सुन रहा हूँ…', youSaid: 'आपने कहा', yes: 'हाँ, सही', no: 'नहीं', credit: 'उधार', payment: 'जमा',
    days: 'दिन', noEntries: 'अभी कोई एंट्री नहीं', receipt: 'WhatsApp रसीद भेजें', remind: 'रिमाइंडर भेजें', settings: 'सेटिंग्स',
    shopName: 'दुकान का नाम', upi: 'UPI ID', phone: 'WhatsApp नंबर', saveBtn: 'सेव करें', reset: 'डेमो डेटा फिर से लोड करें', close: 'बंद करें',
    edit: 'एंट्री बदलें', del: 'एंट्री हटाएँ', amount: 'रकम', back: '← वापस', heard: 'सुना गया', noSR: 'इस ब्राउज़र में आवाज़ पहचान नहीं है। Chrome इस्तेमाल करें या नीचे टाइप करें।',
    send: 'भेजें', advance: 'एडवांस', settled: 'हिसाब बराबर', reminders: 'रिमाइंडर', sendWA: 'WhatsApp पर भेजें',
    handsFree: 'हैंड्स-फ्री', handsFreeHint: 'हर जवाब के बाद अपने आप सुनता है', demo: '▶ 60 सेकंड का डेमो देखें', stopDemo: '■ डेमो रोकें',
    export: 'हिसाब CSV डाउनलोड करें', micLang: 'हिंदी / Hinglish', noSRBanner: 'माइक के लिए Chrome या Edge खोलें। तब तक टाइप करें या डेमो देखें।',
    demoNote: 'डेमो सैंपल डेटा से शुरू होता है।',
  },
  en: {
    title: 'Bolke Khata', tagline: 'Just speak. Your ledger is done.', given: 'Credit given today', got: 'Received today', due: 'Total due',
    home: 'Today', customers: 'Customers', recent: 'Recent entries', tryThese: 'Try saying', typeHere: 'Type here or dictate with Wispr Flow…',
    tapMic: 'Tap the mic and speak', listening: 'Listening…', youSaid: 'You said', yes: 'Yes, correct', no: 'No', credit: 'Credit', payment: 'Paid',
    days: 'days', noEntries: 'No entries yet', receipt: 'Send WhatsApp receipt', remind: 'Send reminder', settings: 'Settings',
    shopName: 'Shop name', upi: 'UPI ID', phone: 'WhatsApp number', saveBtn: 'Save', reset: 'Reload demo data', close: 'Close',
    edit: 'Edit entry', del: 'Delete entry', amount: 'Amount', back: '← Back', heard: 'Heard', noSR: 'Voice recognition is not available in this browser. Use Chrome, or type below.',
    send: 'Send', advance: 'advance', settled: 'Settled', reminders: 'Reminders', sendWA: 'Send on WhatsApp',
    handsFree: 'Hands-free', handsFreeHint: 'Keeps listening after every reply', demo: '▶ Watch 60-second demo', stopDemo: '■ Stop demo',
    export: 'Download ledger (CSV)', micLang: 'English (India)', noSRBanner: 'For the mic, open in Chrome or Edge. Meanwhile, type or watch the demo.',
    demoNote: 'The demo starts from sample data.',
  },
};
const t = k => UI[L()][k];

const MSG = {
  notUnderstood: () => ({ hi: 'समझ नहीं आया, फिर से बोलिए।', en: "Sorry, I didn't get that. Please say it again." }),
  noSpeech: () => ({ hi: 'कुछ सुनाई नहीं दिया। माइक दबाकर बोलिए।', en: "I didn't hear anything. Tap the mic and speak." }),
  tooNoisy: () => ({ hi: 'बहुत शोर है। थोड़ा पास आकर बोलिए।', en: "It's noisy. Please come closer and speak." }),
  askAmount: c => ({ hi: `${c ? nm(c) + ', ' : ''}कितने रुपये?`, en: `${c ? nm(c) + ', ' : ''}how much?` }),
  askCustomer: () => ({ hi: 'किसका हिसाब है?', en: 'Which customer?' }),
  askChoice: cs => ({ hi: `कौन से? ${cs.map(nm).join(' या ')}?`, en: `Which one? ${cs.map(nm).join(' or ')}?` }),
  askNew: n => ({ hi: `नया ग्राहक जोड़ें: ${n}?`, en: `Add new customer: ${n}?` }),
  askType: () => ({ hi: 'उधार दिया या पैसे मिले?', en: 'Credit given, or payment received?' }),
  confirm: d => {
    const c = customer(d.customerId);
    const warn = d.large ? { hi: 'ध्यान दें, रकम बड़ी है। ', en: 'Careful, this is a large amount. ' } : { hi: '', en: '' };
    return d.type === 'credit'
      ? { hi: `${warn.hi}${nm(c)}, ${rs(d.amount)} रुपये उधार। सही है?`, en: `${warn.en}${nm(c)}, ₹${rs(d.amount)} on credit. Correct?` }
      : { hi: `${warn.hi}${nm(c)} से ${rs(d.amount)} रुपये मिले। सही है?`, en: `${warn.en}Received ₹${rs(d.amount)} from ${nm(c)}. Correct?` };
  },
  yesNo: () => ({ hi: 'हाँ या ना बोलिए।', en: 'Please say yes or no.' }),
  saved: c => { const b = MSG.balance(c); return { hi: `हो गया। ${b.hi}`, en: `Done. ${b.en}` }; },
  cancelled: () => ({ hi: 'ठीक है, रद्द कर दिया।', en: 'Okay, cancelled.' }),
  balance: c => {
    const b = balance(c.id), d = unpaidDays(c.id);
    if (b > 0) return { hi: `${nm(c)} का ${rs(b)} रुपये बाकी है${d ? `, ${d} दिन से` : ''}।`, en: `${nm(c)} owes ₹${rs(b)}${d ? `, for ${d} days` : ''}.` };
    if (b < 0) return { hi: `${nm(c)} का ${rs(-b)} रुपये एडवांस जमा है।`, en: `${nm(c)} has ₹${rs(-b)} paid in advance.` };
    return { hi: `${nm(c)} का कोई बाकी नहीं है।`, en: `${nm(c)} owes nothing.` };
  },
  daily: () => {
    const { given, got } = todayTotals();
    return { hi: `आज आपने ${rs(given)} रुपये उधार दिया और ${rs(got)} रुपये वापस मिले। कुल बाकी ${rs(totalDue())} रुपये।`,
      en: `Today you gave ₹${rs(given)} on credit and received ₹${rs(got)}. Total due is ₹${rs(totalDue())}.` };
  },
  reminders: (n, days) => n
    ? { hi: `${n} ग्राहकों के लिए रिमाइंडर तैयार हैं। हर एक पर WhatsApp दबाइए।`, en: `${n} reminders are ready. Tap WhatsApp on each one.` }
    : { hi: `किसी का ${days ? days + ' दिन से ज़्यादा ' : ''}बाकी नहीं है।`, en: `Nobody has dues${days ? ' older than ' + days + ' days' : ''}.` },
  undoAsk: e => {
    const c = customer(e.customerId);
    return { hi: `पिछली एंट्री: ${nm(c)}, ${rs(e.amount)} रुपये ${e.type === 'credit' ? 'उधार' : 'जमा'}। हटा दें?`,
      en: `Last entry: ${nm(c)}, ₹${rs(e.amount)} ${e.type === 'credit' ? 'credit' : 'payment'}. Delete it?` };
  },
  undone: () => ({ hi: 'पिछली एंट्री हटा दी।', en: 'Last entry deleted.' }),
  nothingToUndo: () => ({ hi: 'हटाने के लिए कोई एंट्री नहीं है।', en: 'There is no entry to delete.' }),
};

/* ======================= Speech output ======================= */
let voices = [];
let speaking = false;
const loadVoices = () => { voices = window.speechSynthesis ? speechSynthesis.getVoices() : []; };
if (window.speechSynthesis) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }

function speak(msg, done) {
  const finish = (() => { let called = false; return () => { if (!called) { called = true; speaking = false; done && done(); } }; })();
  if (state.muted || !window.speechSynthesis) { setTimeout(finish, 200); return; }
  speechSynthesis.cancel();
  // Use a Hindi voice when the device has one; otherwise read the English line so it is never silent or garbled.
  const want = L() === 'hi' ? 'hi' : 'en';
  let v = voices.find(v => v.lang.replace('_', '-').toLowerCase().startsWith(want));
  let lang = want;
  if (!v && want === 'hi' && voices.length) { lang = 'en'; v = voices.find(v => /en[-_]IN/i.test(v.lang)) || voices.find(v => v.lang.startsWith('en')); }
  const text = msg[lang] || msg.en;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang === 'hi' ? 'hi-IN' : 'en-IN';
  if (v) u.voice = v;
  speaking = true;
  u.onend = finish; u.onerror = finish;
  setTimeout(finish, Math.max(3000, text.length * 110)); // safety net if onend never fires
  speechSynthesis.speak(u);
}

/* ======================= Conversation ======================= */
// mode: idle | confirm | amount | customer | choice | newCustomer | type | undo
let convo = { mode: 'idle', draft: null, tries: 0 };
let lastInputVoice = false;
let assistant = { text: '', heard: '', kind: '' };
let lastSaved = null;

let replyDone = Promise.resolve();
function reply(msg, { ask = false, kind = '' } = {}) {
  const text = msg[L()];
  assistant = { ...assistant, text, kind };
  render();
  let resolve; replyDone = new Promise(r => { resolve = r; });
  speak(msg, () => {
    resolve();
    if (demo.running || !lastInputVoice) return;
    if ((ask && convo.mode !== 'idle') || state.handsFree) startListening();
  });
}
function reset() { convo = { mode: 'idle', draft: null, tries: 0 }; }
function setMode(mode, draft = convo.draft) { convo = { mode, draft, tries: mode === convo.mode ? convo.tries : 0 }; }

function handleInput(alternatives, viaVoice) {
  try { handleInputUnsafe(alternatives, viaVoice); }
  catch (err) { console.error(err); reset(); reply(MSG.notUnderstood(), { kind: 'warn' }); }
}
function handleInputUnsafe(alternatives, viaVoice) {
  lastInputVoice = viaVoice;
  const texts = alternatives.map(a => a.transcript.trim()).filter(Boolean);
  if (!texts.length) return reply(MSG.noSpeech());
  assistant.heard = texts[0];
  lastSaved = null;
  if (convo.mode !== 'idle') return followUp(texts);
  // pick the first alternative the parser understands
  let p = null;
  for (const tx of texts) { const q = parse(tx, state.customers); if (!p || q.confidence > p.confidence) p = q; if (q.confidence >= 0.8) break; }
  assistant.heard = p.text;
  const conf = alternatives[0].confidence;
  if (p.intent === 'unknown' || (conf > 0 && conf < 0.35 && p.confidence < 0.8)) {
    return reply(noisy ? MSG.tooNoisy() : MSG.notUnderstood(), { kind: 'warn' });
  }
  command(p);
}

function command(p) {
  switch (p.intent) {
    case 'undo': {
      const last = [...state.entries].sort((a, b) => b.ts - a.ts)[0];
      if (!last) return reply(MSG.nothingToUndo());
      setMode('undo', { entryId: last.id });
      return reply(MSG.undoAsk(last), { ask: true });
    }
    case 'daily_summary': reset(); return reply(MSG.daily());
    case 'reminder': return openReminders(p);
    case 'balance_query':
      setMode('resolve', { purpose: 'balance', candidates: p.matches, nameGuess: null, transcript: p.text });
      return advance();
    case 'transaction':
      setMode('resolve', { purpose: 'txn', type: p.type, amount: p.amount, candidates: p.matches, nameGuess: p.nameGuess, transcript: p.text });
      return advance();
  }
}

/** Fill in whatever the draft is missing, one question at a time. */
function advance() {
  const d = convo.draft;
  if (!d.customerId) {
    if (d.candidates?.length === 1) d.customerId = d.candidates[0].id;
    else if (d.candidates?.length > 1) { setMode('choice'); return reply(MSG.askChoice(d.candidates), { ask: true }); }
    else if (d.nameGuess && d.purpose === 'txn') { setMode('newCustomer'); return reply(MSG.askNew(d.nameGuess), { ask: true }); }
    else { setMode('customer'); return reply(MSG.askCustomer(), { ask: true }); }
  }
  const c = customer(d.customerId);
  if (d.purpose === 'balance') { reset(); return reply(MSG.balance(c)); }
  if (!d.amount) { setMode('amount'); return reply(MSG.askAmount(c), { ask: true }); }
  if (!d.type) { setMode('type'); return reply(MSG.askType(), { ask: true }); }
  const avg = avgEntry(c.id);
  d.large = d.amount >= 20000 || (avg > 0 && d.amount > avg * 10);
  setMode('confirm');
  reply(MSG.confirm(d), { ask: true, kind: d.large ? 'warn' : '' });
}

function retry(msg) {
  convo.tries++;
  if (convo.tries > 2) { reset(); return reply(MSG.cancelled()); }
  reply(msg, { ask: true, kind: 'warn' });
}

function followUp(texts) {
  const d = convo.draft;
  const toks = texts.map(tokenize);
  const any = fn => toks.some(fn);
  if (any(isCancel) && convo.mode !== 'confirm') { reset(); return reply(MSG.cancelled()); }

  switch (convo.mode) {
    case 'confirm': {
      if (any(isYes)) return commit();
      if (any(isNo) || any(isCancel)) {
        // "nahi, 450" -> correct the amount instead of cancelling
        const fix = findNumbers(toks[0])[0];
        if (fix) { d.amount = fix.value; return advance(); }
        reset(); return reply(MSG.cancelled());
      }
      const fix = findNumbers(toks[0])[0];
      if (fix) { d.amount = fix.value; return advance(); }
      return retry(MSG.yesNo());
    }
    case 'undo': {
      if (any(isYes)) {
        state.entries = state.entries.filter(e => e.id !== d.entryId); save(); reset();
        return reply(MSG.undone());
      }
      if (any(isNo)) { reset(); return reply(MSG.cancelled()); }
      return retry(MSG.yesNo());
    }
    case 'amount': {
      for (const tk of toks) { const n = findNumbers(tk)[0]; if (n) { d.amount = n.value; d.type ||= detectType(tk); return advance(); } }
      return retry(MSG.askAmount(customer(d.customerId)));
    }
    case 'type': {
      for (const tk of toks) {
        const ty = detectType(tk) || (tk.some(x => ['mile', 'mila', 'jama'].includes(x.k)) ? 'payment' : null);
        if (ty) { d.type = ty; return advance(); }
      }
      return retry(MSG.askType());
    }
    case 'choice': {
      const pick = pickCandidate(toks, d.candidates);
      if (pick) { d.customerId = pick.id; return advance(); }
      return retry(MSG.askChoice(d.candidates));
    }
    case 'newCustomer': {
      if (any(isYes)) return chooseCustomer(addCustomer(d.nameGuess).id);
      if (any(isNo)) { d.nameGuess = null; setMode('customer'); return reply(MSG.askCustomer(), { ask: true }); }
      return retry(MSG.yesNo());
    }
    case 'customer': {
      for (const tk of toks) {
        const m = matchCustomers(tk, state.customers);
        if (m.length) { d.candidates = m; return advance(); }
      }
      const guess = guessName(toks[0]) || texts[0];
      if (d.purpose === 'txn' && guess) { d.nameGuess = guess; return advance(); }
      return retry(MSG.askCustomer());
    }
  }
  reset(); reply(MSG.notUnderstood());
}

function pickCandidate(toks, cands) {
  const ORD = [['pehla', 'pahla', 'पहला', 'pehle', 'first', 'ek', '1'], ['dusra', 'doosra', 'दूसरा', 'dusre', 'second', 'do', '2'], ['tisra', 'teesra', 'तीसरा', 'third', 'teen', '3']]
    .map(ws => new Set(ws.map(key)));
  for (const tk of toks) {
    const m = matchCustomers(tk, cands);
    if (m.length === 1) return m[0];
    const i = ORD.findIndex(set => tk.some(x => set.has(x.k)));
    if (i >= 0 && cands[i]) return cands[i];
  }
  return null;
}

function chooseCustomer(id) { convo.draft.customerId = id; advance(); }

function addCustomer(name) {
  const isDev = /[ऀ-ॿ]/.test(name);
  const c = { id: 'c' + uid(), name, nameHi: isDev ? name : '', aliases: [], phone: '' };
  state.customers.push(c); save();
  return c;
}

function commit() {
  const d = convo.draft;
  const e = { id: 'e' + uid(), customerId: d.customerId, type: d.type, amount: d.amount, ts: Date.now(), transcript: d.transcript };
  state.entries.push(e); save();
  lastSaved = e;
  reset();
  chime();
  reply(MSG.saved(customer(e.customerId)), { kind: 'ok' });
}

/* ======================= WhatsApp / UPI ======================= */
function waLink(c, text) {
  const phone = (c.phone || '').replace(/\D/g, '');
  const num = phone.length === 10 ? '91' + phone : phone;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
const upiLink = amt => `upi://pay?pa=${encodeURIComponent(state.shop.upi)}&pn=${encodeURIComponent(state.shop.name)}&am=${amt}&cu=INR`;
function receiptText(e) {
  const c = customer(e.customerId);
  return `नमस्ते ${c.name} जी, ${state.shop.name} में आपके खाते में ₹${rs(e.amount)} ${e.type === 'credit' ? 'उधार जोड़ा गया' : 'जमा हुए'}। कुल बाकी: ₹${rs(balance(c.id))}। धन्यवाद! — Bolke Khata`;
}
function reminderText(c) {
  const b = balance(c.id);
  return `नमस्ते ${c.name} जी, ${state.shop.name} में आपका ₹${rs(b)} बाकी है। कृपया जल्दी भुगतान करें।\nUPI ID: ${state.shop.upi}\nPay: ${upiLink(b)}\nधन्यवाद!`;
}

/* ======================= Speech input ======================= */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let rec = null, listening = false, interim = '', noisy = false, stopRequested = false, silentRounds = 0;
let meter = { stream: null, ctx: null, analyser: null, raf: 0, loudFrames: 0, frames: 0 };
const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);

async function startMeter() {
  if (isMobile || !navigator.mediaDevices?.getUserMedia) return;
  try {
    if (!meter.stream) {
      meter.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      meter.ctx = new AudioContext();
      meter.analyser = meter.ctx.createAnalyser();
      meter.analyser.fftSize = 512;
      meter.ctx.createMediaStreamSource(meter.stream).connect(meter.analyser);
    }
    meter.loudFrames = 0; meter.frames = 0;
    const buf = new Uint8Array(meter.analyser.fftSize);
    const bar = () => document.getElementById('level');
    const tick = () => {
      meter.analyser.getByteTimeDomainData(buf);
      let sum = 0; for (const v of buf) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / buf.length);
      meter.frames++; if (rms > 0.18) meter.loudFrames++;
      const el = bar(); if (el) el.style.width = Math.min(100, rms * 400) + '%';
      if (listening) meter.raf = requestAnimationFrame(tick);
    };
    tick();
  } catch { /* meter is optional */ }
}

function startListening() {
  if (!SR) { assistant = { ...assistant, text: t('noSR'), kind: 'warn' }; render(); document.getElementById('textIn')?.focus(); return; }
  if (demo.running) stopDemo();
  if (listening) { stopRequested = true; rec && rec.stop(); return; }
  stopRequested = false;
  window.speechSynthesis && speechSynthesis.cancel();
  rec = new SR();
  rec.lang = L() === 'en' ? 'en-IN' : 'hi-IN';
  rec.interimResults = true;
  rec.maxAlternatives = 3;
  rec.continuous = false;
  let finalAlts = null, error = null;
  rec.onresult = ev => {
    const r = ev.results[ev.results.length - 1];
    interim = r[0].transcript;
    if (r.isFinal) finalAlts = Array.from(r).map(a => ({ transcript: a.transcript, confidence: a.confidence }));
    render();
  };
  rec.onerror = ev => { error = ev.error; };
  rec.onend = () => {
    listening = false; cancelAnimationFrame(meter.raf);
    noisy = meter.frames > 20 && meter.loudFrames / meter.frames > 0.6;
    interim = '';
    if (finalAlts) { silentRounds = 0; handleInput(finalAlts, true); }
    else if (error === 'not-allowed' || error === 'service-not-allowed') reply({ hi: 'माइक की अनुमति दीजिए।', en: 'Please allow microphone access.' }, { kind: 'warn' });
    else if (error === 'network') reply({ hi: 'आवाज़ पहचान के लिए इंटरनेट चाहिए। नीचे टाइप करें।', en: 'Speech recognition needs internet. Please type below.' }, { kind: 'warn' });
    else if (state.handsFree && !stopRequested && ++silentRounds < 4) { render(); setTimeout(startListening, 300); return; }
    else reply(noisy ? MSG.tooNoisy() : MSG.noSpeech(), { kind: 'warn' });
    render();
  };
  listening = true; interim = '';
  try { rec.start(); } catch { listening = false; }
  startMeter();
  render();
}

function chime() {
  try {
    const ctx = meter.ctx || new AudioContext();
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.08;
    o.connect(g).connect(ctx.destination); o.start();
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.25); o.stop(ctx.currentTime + 0.26);
  } catch { /* no audio */ }
}

/* ======================= Rendering ======================= */
let view = { name: 'home', id: null };
let modal = null; // { kind: 'settings' | 'reminders' | 'edit', ... }

const EXAMPLES = {
  hi: ['रमेश शर्मा ने 350 का सामान लिया उधार में', 'गुप्ता आंटी ने 500 वापस दिए', 'शर्मा जी का कितना बाकी है?', 'पिंटू को साढ़े तीन सौ उधार', 'जिनका 15 दिन से ज़्यादा बाकी है, सबको रिमाइंडर भेजो', 'आज का हिसाब बताओ', 'पिछला वाला हटाओ'],
  en: ['Ramesh Sharma ne 350 ka saaman liya udhaar mein', 'Gupta aunty ne 500 wapas diye', 'Sharma ji ka kitna baaki hai?', 'Pintu ko saade teen sau udhaar', 'Jinka 15 din se zyada baaki hai, sabko reminder bhejo', 'Aaj ka hisaab batao', 'Pichla wala hatao'],
};

function entryRow(e, showName = true) {
  const c = customer(e.customerId);
  const when = new Date(e.ts).toLocaleString(L() === 'hi' ? 'hi-IN' : 'en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
  return `<li class="entry" data-edit="${e.id}">
    <div><b>${showName ? esc(nm(c)) : esc(t(e.type))}</b><small>${esc(when)}${e.transcript && e.transcript !== '(demo data)' ? ` · “${esc(e.transcript)}”` : ''}</small></div>
    <span class="amt ${e.type}">${e.type === 'credit' ? '+' : '−'}₹${rs(e.amount)}</span></li>`;
}

function pendingCard() {
  const d = convo.draft;
  if (convo.mode === 'confirm') {
    const c = customer(d.customerId);
    const nb = balance(c.id) + (d.type === 'credit' ? d.amount : -d.amount);
    return `<div class="card pending ${d.large ? 'warn' : ''}">
      <div class="pc-row"><b>${esc(nm(c))}</b><span class="amt ${d.type}">${d.type === 'credit' ? '+' : '−'}₹${rs(d.amount)} ${esc(t(d.type))}</span></div>
      <div class="pc-sub">${L() === 'hi' ? 'नया बाकी' : 'New balance'}: <b>₹${rs(nb)}</b></div>
      <div class="btns"><button class="btn yes" data-act="yes">✓ ${t('yes')}</button><button class="btn no" data-act="no">✕ ${t('no')}</button></div></div>`;
  }
  if (convo.mode === 'choice') {
    return `<div class="card pending"><div class="btns col">${d.candidates.map(c =>
      `<button class="btn big" data-pick="${c.id}">${esc(nm(c))} <small>₹${rs(balance(c.id))}</small></button>`).join('')}</div></div>`;
  }
  if (convo.mode === 'type') {
    return `<div class="card pending"><div class="btns"><button class="btn credit" data-type="credit">${t('credit')}</button><button class="btn payment" data-type="payment">${t('payment')}</button></div></div>`;
  }
  if (convo.mode === 'newCustomer' || convo.mode === 'undo') {
    return `<div class="card pending"><div class="btns"><button class="btn yes" data-act="yes">✓ ${t('yes')}</button><button class="btn no" data-act="no">✕ ${t('no')}</button></div></div>`;
  }
  if (lastSaved) {
    const c = customer(lastSaved.customerId);
    if (c) return `<div class="card pending ok"><a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(c, receiptText(lastSaved)))}">🟢 ${t('receipt')}</a></div>`;
  }
  return '';
}

function homeView() {
  const { given, got } = todayTotals();
  const recent = [...state.entries].sort((a, b) => b.ts - a.ts).slice(0, 10);
  return `
    <section class="stats">
      <div class="stat"><span>${t('given')}</span><b class="credit">₹${rs(given)}</b></div>
      <div class="stat"><span>${t('got')}</span><b class="payment">₹${rs(got)}</b></div>
      <div class="stat"><span>${t('due')}</span><b>₹${rs(totalDue())}</b></div>
    </section>
    ${!SR ? `<p class="banner">⚠️ ${t('noSRBanner')}</p>` : ''}
    <section class="controls">
      <button class="pill ${demo.running ? 'on' : ''}" data-act="demo">${demo.running ? t('stopDemo') : t('demo')}</button>
      <button class="pill ${state.handsFree ? 'on' : ''}" data-act="handsfree" title="${t('handsFreeHint')}">🤚 ${t('handsFree')}: ${state.handsFree ? 'ON' : 'OFF'}</button>
    </section>
    <section class="assistant ${assistant.kind}" aria-live="polite">
      ${demo.running && interim ? `<p class="listening">🎙 “${esc(interim)}”</p>` : listening ? `<p class="listening">🎙 ${t('listening')}</p><div class="meter"><div id="level"></div></div>${interim ? `<p class="heard">“${esc(interim)}”</p>` : ''}`
        : `${assistant.heard ? `<p class="heard"><small>${t('youSaid')}:</small> “${esc(assistant.heard)}”</p>` : ''}
           <p class="say">${esc(assistant.text || t('tapMic'))}</p>`}
    </section>
    ${pendingCard()}
    <section><h3>${t('tryThese')}</h3><div class="chips">${EXAMPLES[L()].map(x => `<button class="chip" data-say="${esc(x)}">${esc(x)}</button>`).join('')}</div></section>
    <section><h3>${t('recent')}</h3><ul class="list">${recent.map(e => entryRow(e)).join('') || `<li class="empty">${t('noEntries')}</li>`}</ul></section>`;
}

function customersView() {
  const rows = state.customers.map(c => ({ c, b: balance(c.id), d: unpaidDays(c.id) })).sort((a, b) => b.b - a.b);
  return `<section><h3>${t('customers')} (${rows.length})</h3><ul class="list">${rows.map(({ c, b, d }) => `
    <li class="entry" data-open="${c.id}"><div><b>${esc(nm(c))}</b><small>${b > 0 && d ? `${d} ${t('days')}` : b > 0 ? '' : b < 0 ? t('advance') : t('settled')}</small></div>
    <span class="amt ${b > 0 ? 'credit' : 'payment'}">₹${rs(Math.abs(b))}</span></li>`).join('')}</ul></section>`;
}

function customerView(id) {
  const c = customer(id);
  if (!c) { view = { name: 'customers' }; return customersView(); }
  const b = balance(id);
  const es = entriesOf(id).reverse();
  return `<button class="link" data-nav="customers">${t('back')}</button>
    <section class="card head"><h2>${esc(nm(c))}</h2>
      <p class="big ${b > 0 ? 'credit' : 'payment'}">₹${rs(Math.abs(b))} <small>${b > 0 ? (L() === 'hi' ? 'बाकी' : 'due') : b < 0 ? t('advance') : t('settled')}${b > 0 && unpaidDays(id) ? ` · ${unpaidDays(id)} ${t('days')}` : ''}</small></p>
      <label>${t('phone')} <input id="phone" inputmode="tel" value="${esc(c.phone)}" placeholder="98XXXXXXXX" data-cid="${c.id}"></label>
      ${b > 0 ? `<a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(c, reminderText(c)))}">🟢 ${t('remind')}</a>` : ''}
    </section>
    <ul class="list">${es.map(e => entryRow(e, false)).join('') || `<li class="empty">${t('noEntries')}</li>`}</ul>`;
}

function modalView() {
  if (!modal) return '';
  let body = '';
  if (modal.kind === 'settings') {
    body = `<h2>${t('settings')}</h2>
      <label>${t('shopName')}<input id="s-name" value="${esc(state.shop.name)}"></label>
      <label>${t('upi')}<input id="s-upi" value="${esc(state.shop.upi)}"></label>
      <div class="btns"><button class="btn yes" data-act="save-settings">${t('saveBtn')}</button></div>
      <button class="btn ghost" data-act="export">⬇ ${t('export')}</button>
      <button class="btn ghost" data-act="reset-demo">${t('reset')}</button>`;
  } else if (modal.kind === 'reminders') {
    body = `<h2>${t('reminders')}</h2><ul class="list">${modal.list.map(c => `<li class="entry"><div><b>${esc(nm(c))}</b>
      <small>₹${rs(balance(c.id))} · ${unpaidDays(c.id)} ${t('days')}</small></div>
      <a class="btn wa sm" target="_blank" rel="noopener" href="${esc(waLink(c, reminderText(c)))}">${t('sendWA')}</a></li>`).join('')}</ul>`;
  } else if (modal.kind === 'edit') {
    const e = state.entries.find(x => x.id === modal.id);
    if (!e) { modal = null; return ''; }
    body = `<h2>${t('edit')}</h2><p>${esc(nm(customer(e.customerId)))}</p>
      ${e.transcript && e.transcript !== '(demo data)' ? `<p class="heard"><small>${t('heard')}:</small> “${esc(e.transcript)}”</p>` : ''}
      <label>${t('amount')}<input id="e-amt" type="number" inputmode="numeric" value="${e.amount}"></label>
      <div class="btns"><button class="btn ${e.type === 'credit' ? 'credit' : 'ghost'}" data-etype="credit">${t('credit')}</button>
      <button class="btn ${e.type === 'payment' ? 'payment' : 'ghost'}" data-etype="payment">${t('payment')}</button></div>
      <div class="btns"><button class="btn yes" data-act="save-edit">${t('saveBtn')}</button><button class="btn no" data-act="delete-entry">${t('del')}</button></div>`;
  }
  return `<div class="overlay" data-act="close-modal"><div class="modal" role="dialog">${body}
    <button class="btn ghost" data-act="close-modal">${t('close')}</button></div></div>`;
}

function render() {
  document.documentElement.lang = L();
  document.getElementById('title').textContent = t('title');
  document.getElementById('tagline').textContent = state.shop.name + ' · ' + t('tagline');
  document.getElementById('langBtn').textContent = L() === 'hi' ? 'EN' : 'हिं';
  document.getElementById('muteBtn').textContent = state.muted ? '🔇' : '🔊';
  const main = document.getElementById('main');
  main.innerHTML = view.name === 'home' ? homeView() : view.name === 'customers' ? customersView() : customerView(view.id);
  document.getElementById('modal').innerHTML = modalView();
  const mic = document.getElementById('mic');
  mic.classList.toggle('on', listening);
  mic.setAttribute('aria-label', listening ? t('listening') : t('tapMic'));
  document.getElementById('micLang').textContent = listening ? t('listening') : t('micLang');
  document.getElementById('textIn').placeholder = t('typeHere');
  document.querySelectorAll('[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === view.name || (view.name === 'customer' && b.dataset.nav === 'customers')));
}

function openReminders(p) {
  const days = p.days ?? (p.all ? 0 : null);
  let list;
  if (p.matches.length === 1 && !p.all) list = p.matches.filter(c => balance(c.id) > 0);
  else list = state.customers.filter(c => balance(c.id) > 0 && unpaidDays(c.id) >= (days ?? 0));
  list.sort((a, b) => unpaidDays(b.id) - unpaidDays(a.id));
  reset();
  if (list.length) modal = { kind: 'reminders', list };
  reply(MSG.reminders(list.length, days));
}

/* ======================= Guided demo ======================= */
const DEMO = {
  hi: ['शर्मा जी ने 350 का सामान लिया उधार में', 'रमेश', 'हाँ', 'गुप्ता आंटी ने 500 वापस दिए', 'हाँ', 'मीना दीदी ने उधार लिया', 'साढ़े तीन सौ', 'हाँ',
    'पिंटू ने 35000 का सामान लिया', 'नहीं, 350', 'हाँ', 'मोहन जी ने 200 का सामान लिया', 'हाँ', 'हाँ', 'शर्मा जी का कितना बाकी है', 'पहला',
    'आज का हिसाब बताओ', 'जिनका 15 दिन से ज़्यादा बाकी है, सबको रिमाइंडर भेजो'],
  en: ['Sharma ji ne 350 ka saaman liya udhaar mein', 'Ramesh', 'haan', 'Gupta aunty ne 500 wapas diye', 'haan', 'Meena didi ne udhaar liya', 'saade teen sau', 'haan',
    'Pintu ne 35000 ka saaman liya', 'nahi, 350', 'haan', 'Mohan ji ne 200 ka saaman liya', 'haan', 'haan', 'Sharma ji ka kitna baaki hai', 'pehla',
    'Aaj ka hisaab batao', 'Jinka 15 din se zyada baaki hai, sabko reminder bhejo'],
};
const demo = { running: false, token: 0 };
const wait = ms => new Promise(r => setTimeout(r, ms));
function stopDemo() { demo.running = false; demo.token++; window.speechSynthesis?.cancel(); interim = ''; render(); }
async function runDemo() {
  if (listening) { stopRequested = true; rec?.stop(); }
  const my = ++demo.token;
  demo.running = true;
  Object.assign(state, sampleData()); save(); reset(); lastSaved = null; modal = null; view = { name: 'home' };
  assistant = { text: t('demoNote'), heard: '', kind: '' }; render();
  await wait(1200);
  for (const line of DEMO[L()]) {
    if (demo.token !== my) return;
    for (let i = 1; i <= line.length; i += 2) { interim = line.slice(0, i); render(); await wait(28); if (demo.token !== my) return; }
    interim = ''; modal = null;
    handleInput([{ transcript: line, confidence: 1 }], false);
    await Promise.race([replyDone, wait(9000)]);
    await wait(state.muted ? 1600 : 700);
  }
  if (demo.token === my) { await wait(2500); demo.running = false; modal = null; render(); }
}

/* ======================= Export ======================= */
function exportCSV() {
  const q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = [['Date', 'Customer', 'Type', 'Amount (INR)', 'Balance after', 'Spoken sentence']];
  const running = {};
  for (const e of [...state.entries].sort((a, b) => a.ts - b.ts)) {
    const c = customer(e.customerId); if (!c) continue;
    running[c.id] = (running[c.id] || 0) + (e.type === 'credit' ? e.amount : -e.amount);
    rows.push([new Date(e.ts).toISOString().slice(0, 16).replace('T', ' '), c.name, e.type, e.amount, running[c.id], e.transcript === '(demo data)' ? '' : e.transcript]);
  }
  const blob = new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `bolke-khata-${new Date().toISOString().slice(0, 10)}.csv` });
  document.body.appendChild(a); a.click(); a.remove();
}

/* ======================= Events ======================= */
document.addEventListener('click', ev => {
  const el = ev.target.closest('[data-act],[data-say],[data-pick],[data-type],[data-nav],[data-open],[data-edit],[data-etype]');
  if (!el) return;
  const d = el.dataset;
  if (d.say) { view = { name: 'home' }; reset(); return handleInput([{ transcript: d.say, confidence: 1 }], false); }
  if (d.pick) { lastInputVoice = false; return chooseCustomer(d.pick); }
  if (d.type) { lastInputVoice = false; convo.draft.type = d.type; return advance(); }
  if (d.nav) { view = { name: d.nav }; return render(); }
  if (d.open) { view = { name: 'customer', id: d.open }; return render(); }
  if (d.edit) { modal = { kind: 'edit', id: d.edit }; return render(); }
  if (d.etype) { const e = state.entries.find(x => x.id === modal.id); e.type = d.etype; save(); return render(); }
  switch (d.act) {
    case 'demo': return demo.running ? stopDemo() : runDemo();
    case 'handsfree': state.handsFree = !state.handsFree; save(); return render();
    case 'export': return exportCSV();
    case 'yes': return handleInput([{ transcript: 'haan', confidence: 1 }], false);
    case 'no': return handleInput([{ transcript: 'nahi', confidence: 1 }], false);
    case 'close-modal': if (ev.target === el) { modal = null; render(); } return;
    case 'save-settings':
      state.shop.name = document.getElementById('s-name').value.trim() || state.shop.name;
      state.shop.upi = document.getElementById('s-upi').value.trim() || state.shop.upi;
      save(); modal = null; return render();
    case 'reset-demo':
      Object.assign(state, sampleData()); save(); reset(); lastSaved = null; modal = null; view = { name: 'home' };
      assistant = { text: '', heard: '', kind: '' }; return render();
    case 'save-edit': {
      const e = state.entries.find(x => x.id === modal.id);
      const v = parseInt(document.getElementById('e-amt').value, 10);
      if (v > 0) e.amount = v;
      save(); modal = null; return render();
    }
    case 'delete-entry':
      state.entries = state.entries.filter(x => x.id !== modal.id); save(); modal = null; return render();
  }
});

document.addEventListener('change', ev => {
  if (ev.target.id === 'phone') { const c = customer(ev.target.dataset.cid); c.phone = ev.target.value.trim(); save(); render(); }
});

document.getElementById('mic').addEventListener('click', () => { view = { name: 'home' }; startListening(); });
document.getElementById('textForm').addEventListener('submit', ev => {
  ev.preventDefault();
  const inp = document.getElementById('textIn');
  const v = inp.value.trim();
  if (!v) return;
  inp.value = '';
  view = { name: 'home' };
  handleInput([{ transcript: v, confidence: 1 }], false);
});
document.getElementById('langBtn').addEventListener('click', () => { state.lang = L() === 'hi' ? 'en' : 'hi'; save(); assistant = { text: '', heard: '', kind: '' }; render(); });
document.getElementById('muteBtn').addEventListener('click', () => { state.muted = !state.muted; save(); if (state.muted) window.speechSynthesis?.cancel(); render(); });
document.getElementById('settingsBtn').addEventListener('click', () => { modal = { kind: 'settings' }; render(); });
document.addEventListener('keydown', ev => {
  // Space bar = mic (when not typing)
  if (ev.code === 'Space' && !['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName)) { ev.preventDefault(); startListening(); }
  if (ev.key === 'Escape' && modal) { modal = null; render(); }
});

render();
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
