// Bolke Khata — offline Hindi / Hinglish command parser.
// No network, no API keys. Works on Devanagari, Roman Hindi, or a mix of both.

/* ---------------- Devanagari -> Roman transliteration ---------------- */
const VOWELS = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au', 'ऑ': 'o', 'ऍ': 'e' };
const MATRAS = { 'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ॉ': 'o', 'ॅ': 'e' };
const CONS = {
  'क': 'k', 'ख': 'kh', 'ग': 'g', 'घ': 'gh', 'ङ': 'n', 'च': 'ch', 'छ': 'chh', 'ज': 'j', 'झ': 'jh', 'ञ': 'n',
  'ट': 't', 'ठ': 'th', 'ड': 'd', 'ढ': 'dh', 'ण': 'n', 'त': 't', 'थ': 'th', 'द': 'd', 'ध': 'dh', 'न': 'n',
  'प': 'p', 'फ': 'ph', 'ब': 'b', 'भ': 'bh', 'म': 'm', 'य': 'y', 'र': 'r', 'ल': 'l', 'व': 'v',
  'श': 'sh', 'ष': 'sh', 'स': 's', 'ह': 'h', 'ळ': 'l',
  'क़': 'q', 'ख़': 'kh', 'ग़': 'g', 'ज़': 'z', 'ड़': 'r', 'ढ़': 'rh', 'फ़': 'f', 'य़': 'y',
};
const NUKTA_MAP = { 'क': 'q', 'ख': 'kh', 'ग': 'g', 'ज': 'z', 'ड': 'r', 'ढ': 'rh', 'फ': 'f', 'य': 'y' };
const SIGNS = { 'ं': 'n', 'ँ': 'n', 'ः': 'h' };
const VIRAMA = '्';
const NUKTA = '़';
const DEV_DIGITS = '०१२३४५६७८९';

export function translit(text) {
  const chars = [...String(text)];
  let out = '';
  let lastInherent = false; // did we just add an implicit "a"?
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (CONS[c] !== undefined) {
      let base = CONS[c];
      let j = i + 1;
      if (chars[j] === NUKTA) { base = NUKTA_MAP[c] ?? base; j++; }
      const n = chars[j];
      if (MATRAS[n] !== undefined) { out += base + MATRAS[n]; i = j; lastInherent = false; }
      else if (n === VIRAMA) { out += base; i = j; lastInherent = false; }
      else { out += base + 'a'; i = j - 1; lastInherent = true; }
      continue;
    }
    if (VOWELS[c] !== undefined) { out += VOWELS[c]; lastInherent = false; continue; }
    if (SIGNS[c] !== undefined) { out += SIGNS[c]; lastInherent = false; continue; }
    if (MATRAS[c] !== undefined) { out += MATRAS[c]; lastInherent = false; continue; }
    const d = DEV_DIGITS.indexOf(c);
    if (d >= 0) { out += String(d); lastInherent = false; continue; }
    // any other char is a word boundary: drop the final inherent schwa ("उधार" -> "udhaar")
    if (lastInherent) out = out.slice(0, -1);
    lastInherent = false;
    out += (c === '।' || c === '॥') ? ' ' : c;
  }
  if (lastInherent) out = out.slice(0, -1);
  return out;
}

/** Spelling-tolerant comparison key: "हज़ार", "hazaar", "hajar" -> "hajar". */
export function key(word) {
  let s = translit(String(word).normalize('NFC')).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (/^\d+$/.test(s)) return s;
  s = s.replace(/ph/g, 'f').replace(/w/g, 'v').replace(/z/g, 'j').replace(/q/g, 'k')
    .replace(/ee/g, 'i').replace(/oo/g, 'u').replace(/(.)\1+/g, '$1');
  return s;
}

const keySet = (...words) => new Set(words.map(key).filter(Boolean));

export function tokenize(text) {
  const t = String(text).normalize('NFC')
    .replace(/(\d)[,](?=\d)/g, '$1')        // 1,850 -> 1850
    .replace(/(\d)\.0+\b/g, '$1')           // 350.00 -> 350
    .replace(/₹/g, ' ₹ ')
    .replace(/(\d)(?=[^\d\s])/g, '$1 ')     // 350rs -> 350 rs
    .replace(/([^\d\s])(?=\d)/g, '$1 ');    // rs350 -> rs 350
  return t.split(/[\s,.!?;:।"“”'‘’()\-\/]+/).filter(Boolean)
    .map(raw => ({ raw, k: raw === '₹' ? '₹' : key(raw) }))
    .filter(t => t.k);
}

/* ---------------- Numbers ---------------- */
const HINDI_1_99 = ('एक दो तीन चार पाँच छह सात आठ नौ दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस बीस ' +
  'इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस चालीस ' +
  'इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ साठ ' +
  'इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्यासी अस्सी ' +
  'इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी नब्बे इक्यानबे बानबे तिरानबे चौरानबे पचानबे छियानबे सत्तानबे अट्ठानबे निन्यानबे').split(' ');

const NUMWORD = {};
HINDI_1_99.forEach((w, i) => { NUMWORD[key(w)] = i + 1; });
Object.entries({
  ek: 1, do: 2, teen: 3, tin: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chhah: 6, chah: 6,
  saat: 7, aath: 8, nau: 9, das: 10, dus: 10, gyarah: 11, gyara: 11, barah: 12, bara: 12, terah: 13, tera: 13,
  chaudah: 14, chauda: 14, pandrah: 15, pandra: 15, solah: 16, sola: 16, satrah: 17, satra: 17, atharah: 18,
  athara: 18, unnis: 19, unees: 19, bees: 20, bis: 20, pachees: 25, pachis: 25, tees: 30, chalis: 40,
  pachas: 50, pachaas: 50, saath: 60, sattar: 70, assi: 80, nabbe: 90,
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, fifteen: 15, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  dedh: 1.5, ded: 1.5, derh: 1.5, 'डेढ़': 1.5, 'डेढ': 1.5, dhai: 2.5, dhaai: 2.5, adhai: 2.5, 'ढाई': 2.5,
}).forEach(([w, v]) => { NUMWORD[key(w)] = v; });

// words that are numbers only when followed by sau/hazaar/rupaye ("do" = give, "saath" = with, "ek" = a)
const AMBIG = keySet('do', 'दो', 'ek', 'एक', 'saath', 'साथ', 'nau', 'नौ', 'tin', 'sat', 'one', 'char');
const MULT = {};
[['sau', 100], ['सौ', 100], ['so', 100], ['hundred', 100],
 ['hazaar', 1000], ['hazar', 1000], ['hajar', 1000], ['हज़ार', 1000], ['हजार', 1000], ['thousand', 1000], ['k', 1000],
 ['lakh', 100000], ['laakh', 100000], ['lac', 100000], ['लाख', 100000]].forEach(([w, v]) => { MULT[key(w)] = v; });
const FRAC = {};
[['saade', 0.5], ['sade', 0.5], ['sadhe', 0.5], ['saadhe', 0.5], ['साढ़े', 0.5], ['साढे', 0.5],
 ['sava', 0.25], ['sawa', 0.25], ['savva', 0.25], ['सवा', 0.25],
 ['paune', -0.25], ['pone', -0.25], ['पौने', -0.25]].forEach(([w, v]) => { FRAC[key(w)] = v; });
const CURRENCY = keySet('rupaye', 'rupay', 'rupaya', 'rupee', 'rupees', 'rupiya', 'rupaiya', 'rupye', 'rs', 'inr',
  'रुपये', 'रुपए', 'रुपया', 'रुपैया', 'रु');
CURRENCY.add('₹');

function numInfo(tok) {
  if (!tok) return null;
  const k = tok.k;
  if (/^\d+$/.test(k)) return { kind: 'num', v: parseInt(k, 10), digit: true };
  if (MULT[k] !== undefined) return { kind: 'mult', v: MULT[k] };
  if (FRAC[k] !== undefined) return { kind: 'frac', v: FRAC[k] };
  if (NUMWORD[k] !== undefined) return { kind: 'num', v: NUMWORD[k], ambiguous: AMBIG.has(k) };
  return null;
}

function confirmsNumber(tokens, j) {
  const n = tokens[j + 1];
  if (!n) return false;
  const info = numInfo(n);
  return (info && info.kind === 'mult') || CURRENCY.has(n.k);
}

/** Finds every number phrase: "saade teen sau" -> 350, "dhai hazaar" -> 2500, "1,850" -> 1850. */
export function findNumbers(tokens) {
  const spans = [];
  let i = 0;
  while (i < tokens.length) {
    const first = numInfo(tokens[i]);
    if (!first || (first.kind === 'num' && first.ambiguous && !confirmsNumber(tokens, i)) ||
        (first.kind === 'mult' && !CURRENCY.has(tokens[i + 1]?.k) && !numInfo(tokens[i + 1]))) { i++; continue; }
    let total = 0, cur = 0, pend = 0, got = false, j = i;
    for (; j < tokens.length; j++) {
      const t = numInfo(tokens[j]);
      if (!t) break;
      if (t.kind === 'frac') { if (got) break; pend = t.v; continue; }
      if (t.kind === 'num') {
        if (got && t.ambiguous && !confirmsNumber(tokens, j)) break;
        const v = t.v + pend; pend = 0;
        if (got && cur !== 0) { if (cur % 100 === 0 && v < 100) { cur += v; continue; } break; }
        if (got && cur === 0 && total > 0 && v >= 1000) break;
        cur += v; got = true; continue;
      }
      // multiplier
      if (!got) cur = 1 + pend;
      pend = 0; got = true;
      if (t.v === 100) cur = (cur || 1) * 100;
      else { total += (cur || 1) * t.v; cur = 0; }
    }
    if (got) spans.push({ value: Math.round(total + cur), start: i, end: j });
    i = Math.max(j, i + 1);
  }
  return spans;
}

/* ---------------- Keyword sets ---------------- */
const CREDIT_STRONG = keySet('udhaar', 'udhar', 'udhari', 'udhaari', 'udhaaar', 'credit', 'उधार', 'उधारी', 'likho', 'likh', 'likhdo', 'लिखो', 'लिख', 'khate', 'khata', 'खाते', 'खाता', 'क्रेडिट', 'udhaari', 'borrowed', 'owes');
const CREDIT_WEAK = keySet('liya', 'liye', 'lia', 'li', 'le', 'lekar', 'saman', 'saaman', 'samaan', 'सामान', 'लिया', 'लिए', 'लिये', 'ली', 'ले', 'took', 'bought', 'kharida', 'खरीदा', 'purchased', 'टुक', 'बॉट');
const PAY_STRONG = keySet('wapas', 'vapas', 'vaapas', 'वापस', 'jama', 'जमा', 'payment', 'paid', 'pay', 'chukaya', 'chukaye', 'chuka', 'चुकाया', 'चुकाए', 'चुका',
  'mila', 'mile', 'mil', 'मिला', 'मिले', 'मिल', 'lautaye', 'lautaya', 'लौटाए', 'लौटाया', 'bhugtan', 'भुगतान', 'received', 'returned', 'पेमेंट', 'पेड', 'रिसीव', 'repaid', 'settled');
const PAY_WEAK = keySet('diye', 'diya', 'die', 'dia', 'de', 'दिए', 'दिया', 'दिये', 'दे', 'gave', 'given');
const BALANCE = keySet('kitna', 'kitne', 'kitana', 'kitni', 'कितना', 'कितने', 'कितनी', 'baki', 'baaki', 'baqi', 'बाकी', 'बाक़ी', 'balance', 'bakaya', 'बकाया',
  'hisab', 'hisaab', 'हिसाब', 'outstanding', 'owe', 'due', 'बैलेंस', 'pending');
const TODAY = keySet('aaj', 'आज', 'today');
const SUMMARY = keySet('hisab', 'hisaab', 'हिसाब', 'total', 'टोटल', 'summary', 'bikri', 'बिक्री', 'kitna', 'कितना', 'report', 'kul', 'कुल', 'batao', 'बताओ', 'समरी', 'रिपोर्ट', 'collection');
const REMIND = keySet('reminder', 'reminders', 'remind', 'रिमाइंडर', 'yaad', 'yad', 'याद', 'message', 'msg', 'मैसेज', 'tagada', 'तगादा', 'whatsapp', 'व्हाट्सएप', 'रिमाइंड', 'मैसेज', 'remind');
const ALL = keySet('sab', 'sabko', 'sabhi', 'sare', 'saare', 'सब', 'सबको', 'सभी', 'सारे', 'all', 'everyone', 'jinka', 'jinke', 'jinki', 'jin', 'जिनका', 'जिनके', 'जिनकी');
const UNDO_VERB = keySet('undo', 'hatao', 'hata', 'hatado', 'हटाओ', 'हटा', 'हटादो', 'mitao', 'मिटाओ', 'delete', 'remove', 'kato', 'काटो', 'अनडू', 'डिलीट', 'रिमूव');
const DAYS = keySet('din', 'dino', 'dinon', 'दिन', 'दिनों', 'days', 'day');
export const YES = keySet('haan', 'han', 'ha', 'haa', 'hanji', 'हाँ', 'हां', 'हा', 'हांजी', 'sahi', 'sahee', 'सही', 'thik', 'theek', 'ठीक', 'ok', 'okay', 'ओके',
  'yes', 'yeah', 'yup', 'bilkul', 'बिलकुल', 'बिल्कुल', 'correct', 'right', 'save', 'jodo', 'जोड़ो', 'karo', 'pakka', 'पक्का');
export const NO = keySet('nahi', 'nahin', 'nai', 'nahee', 'नहीं', 'नही', 'na', 'ना', 'no', 'nope', 'galat', 'गलत', 'ग़लत', 'wrong', 'mat', 'मत');
export const CANCEL = keySet('cancel', 'कैंसल', 'chhodo', 'chodo', 'छोड़ो', 'rehne', 'rahne', 'रहने', 'ruko', 'रुको', 'stop', 'band', 'बंद');
const PARTICLES = keySet('ne', 'ko', 'ka', 'ki', 'ke', 'se', 'ने', 'को', 'का', 'की', 'के', 'से');
export const HONORIFIC = keySet('ji', 'jee', 'जी', 'bhai', 'भाई', 'bhaiya', 'bhaiyya', 'भैया', 'aunty', 'auntie', 'anti', 'आंटी', 'uncle', 'अंकल',
  'didi', 'दीदी', 'sahab', 'saab', 'साहब', 'sir', 'madam', 'bhabhi', 'भाभी', 'chacha', 'चाचा', 'wale', 'vale', 'wala', 'wali', 'वाले', 'वाला', 'वाली', 'waale', 'bhaisaab', 'seth', 'सेठ');
const FILLER = keySet('hai', 'he', 'h', 'tha', 'the', 'thi', 'aur', 'bhi', 'to', 'toh', 'batao', 'bataiye', 'bolo', 'karo', 'kar', 'kardo', 'krdo', 'do', 'dena', 'dedo',
  'please', 'plz', 'abhi', 'maine', 'mai', 'main', 'mera', 'meri', 'hamne', 'humne', 'is', 'iss', 'us', 'kya', 'naya', 'nayi', 'grahak', 'customer', 'add', 'entry',
  'paise', 'paisa', 'mein', 'me', 'mai', 'zyada', 'jyada', 'adhik', 'se', 'pichla', 'pichhla', 'pichli', 'last', 'wala', 'galti', 'bhejo', 'bhej', 'send', 'ab',
  'kilo', 'kg', 'packet', 'ka', 'udhaar', 'ke', 'of', 'the', 'a', 'and', 'for', 'from', 'has', 'have', 'how', 'much', 'what', 'is', 'to', 'me', 'my',
  'है', 'था', 'थे', 'थी', 'और', 'भी', 'तो', 'बताओ', 'बताइए', 'बोलो', 'करो', 'कर', 'करदो', 'दो', 'देना', 'मैंने', 'मेरा', 'मेरी', 'क्या', 'पैसे', 'पैसा', 'में', 'नया', 'नई',
  'ग्राहक', 'अभी', 'ज़्यादा', 'ज्यादा', 'पिछला', 'पिछली', 'भेजो', 'अब', 'किलो', 'पैकेट', 'हम', 'हमने', 'आप', 'आपका');

const STOP = new Set([...CREDIT_STRONG, ...CREDIT_WEAK, ...PAY_STRONG, ...PAY_WEAK, ...BALANCE, ...TODAY, ...SUMMARY, ...REMIND,
  ...ALL, ...UNDO_VERB, ...DAYS, ...YES, ...NO, ...CANCEL, ...PARTICLES, ...FILLER, ...CURRENCY,
  ...Object.keys(MULT), ...Object.keys(FRAC)]);

const has = (tokens, set) => tokens.some(t => set.has(t.k));
export const isYes = tokens => !has(tokens, NO) && has(tokens, YES);
export const isNo = tokens => has(tokens, NO);
export const isCancel = tokens => has(tokens, CANCEL);

/* ---------------- Customer matching ---------------- */
function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (Math.abs(m - n) > 2) return 9;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

function similar(a, b) {
  if (a === b) return true;
  const len = Math.min(a.length, b.length);
  if (len < 4) return false;
  if (a.startsWith(b) || b.startsWith(a)) return true; // "dudh" ~ "dudhvale"
  return lev(a, b) <= (len >= 7 ? 2 : 1);
}

/** Name words (keys) that identify a customer, ignoring honorifics like ji / bhaiya. */
export function customerKeys(c) {
  const words = [c.name, c.nameHi, ...(c.aliases || [])].filter(Boolean).join(' ');
  return [...new Set(tokenize(words).map(t => t.k).filter(k => !HONORIFIC.has(k) && !FILLER.has(k) && !/^\d+$/.test(k)))];
}

function nameTokens(tokens) {
  return tokens.filter(t => !STOP.has(t.k) && !HONORIFIC.has(t.k) && !numInfo(t));
}

/** Returns the best matching customers (more than one = ambiguous). */
export function matchCustomers(tokens, customers) {
  const words = nameTokens(tokens).map(t => t.k);
  if (!words.length) return [];
  let best = 0, out = [];
  for (const c of customers) {
    const ck = customerKeys(c);
    const score = ck.filter(k => words.some(w => similar(w, k))).length;
    if (score > best) { best = score; out = [c]; }
    else if (score === best && score > 0) out.push(c);
  }
  return out;
}

/** Guesses a new customer's name from the words before "ne/ko/ka/se". */
export function guessName(tokens) {
  const isNameWord = t => HONORIFIC.has(t.k) || (!STOP.has(t.k) && !numInfo(t));
  const real = run => run.some(t => !HONORIFIC.has(t.k));
  let run = [];
  // 1) words just before the first particle: "<Pintu bhai> ne ...", "<Mohan> ko ..."
  const pIdx = tokens.findIndex(t => PARTICLES.has(t.k));
  for (let i = pIdx - 1; i >= 0 && isNameWord(tokens[i]); i--) run.unshift(tokens[i]);
  // 2) otherwise the first run of name-like words anywhere
  if (!real(run)) {
    run = [];
    for (const t of tokens) {
      if (isNameWord(t)) run.push(t);
      else if (real(run)) break;
      else run = [];
    }
  }
  run = run.slice(-3);
  if (!run.some(t => !HONORIFIC.has(t.k))) return null;
  return run.map(t => t.raw).join(' ');
}

/* ---------------- Main parser ---------------- */
const EN_GAVE = keySet('gave', 'given');

export function detectType(tokens) {
  const hasNe = tokens.some(t => t.k === 'ne');
  if (has(tokens, PAY_STRONG)) return 'payment';
  if (has(tokens, CREDIT_WEAK)) return 'credit';
  if (has(tokens, CREDIT_STRONG)) return (has(tokens, PAY_WEAK) && hasNe) ? 'payment' : 'credit';
  if (has(tokens, PAY_WEAK) && (hasNe || has(tokens, EN_GAVE))) return 'payment';
  return null;
}

/**
 * parse("Sharma ji ne 350 ka saaman liya udhaar mein", customers)
 * -> { intent: 'transaction', type: 'credit', amount: 350, matches: [customer], nameGuess, ... }
 */
export function parse(text, customers = []) {
  const tokens = tokenize(text);
  const numbers = findNumbers(tokens);
  const dayIdx = tokens.findIndex(t => DAYS.has(t.k));
  const daySpan = dayIdx >= 0 ? numbers.find(s => s.end === dayIdx) : null;
  const amountSpan = numbers.find(s => s !== daySpan && s.value > 0);
  const amount = amountSpan ? amountSpan.value : null;
  const days = daySpan ? daySpan.value : null;
  const matches = matchCustomers(tokens, customers);
  const nameGuess = matches.length ? null : guessName(tokens);
  const hasCustomer = matches.length > 0 || !!nameGuess;
  const base = { text, tokens, amount, days, matches, nameGuess, type: null, all: has(tokens, ALL) };

  if (!tokens.length) return { ...base, intent: 'unknown', confidence: 0 };

  if (has(tokens, UNDO_VERB) && !amount) return { ...base, intent: 'undo', confidence: 0.9 };
  if (has(tokens, REMIND)) return { ...base, intent: 'reminder', confidence: 0.9 };
  if (has(tokens, TODAY) && has(tokens, SUMMARY) && !matches.length && !amount) return { ...base, intent: 'daily_summary', confidence: 0.9 };

  const type = detectType(tokens);
  if (has(tokens, BALANCE) && !amount && !type) return { ...base, intent: 'balance_query', confidence: hasCustomer ? 0.9 : 0.5 };

  if (type || amount) {
    let confidence = 0.4 + (type ? 0.2 : 0) + (amount ? 0.2 : 0) + (hasCustomer ? 0.2 : 0);
    return { ...base, intent: 'transaction', type, confidence };
  }
  if (matches.length) return { ...base, intent: 'balance_query', confidence: 0.6 };
  return { ...base, intent: 'unknown', confidence: 0 };
}
