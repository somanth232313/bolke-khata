// Run: node tests/parser.test.js   (no dependencies)
import assert from 'node:assert/strict';
import { parse, tokenize, findNumbers, translit, key, isYes, isNo } from '../public/js/parser.js';
import { SAMPLE_CUSTOMERS } from '../public/js/sample.js';

const customers = SAMPLE_CUSTOMERS;
let pass = 0, fail = 0;
function test(name, fn) {
  try { fn(); pass++; console.log('  ok  ', name); }
  catch (e) { fail++; console.log('  FAIL', name, '\n       ', e.message); }
}
const amt = s => findNumbers(tokenize(s))[0]?.value ?? null;
const names = p => p.matches.map(c => c.name).sort();

console.log('Transliteration');
test('उधार -> udhaar', () => assert.equal(translit('उधार'), 'udhaar'));
test('हज़ार key == hazaar key', () => assert.equal(key('हज़ार'), key('hazaar')));
test('शर्मा key == sharma key', () => assert.equal(key('शर्मा'), key('Sharma')));

console.log('Numbers');
test('350', () => assert.equal(amt('350 ka saaman'), 350));
test('1,850', () => assert.equal(amt('1,850 rupaye'), 1850));
test('₹500', () => assert.equal(amt('₹500'), 500));
test('saade teen sau', () => assert.equal(amt('saade teen sau'), 350));
test('dhai hazaar', () => assert.equal(amt('dhai hazaar'), 2500));
test('sava sau', () => assert.equal(amt('sava sau rupaye'), 125));
test('paune do sau', () => assert.equal(amt('paune do sau'), 175));
test('dedh hazaar', () => assert.equal(amt('dedh hazaar'), 1500));
test('ek hazaar paanch sau', () => assert.equal(amt('ek hazaar paanch sau'), 1500));
test('teen sau pachas', () => assert.equal(amt('teen sau pachas'), 350));
test('साढ़े तीन सौ', () => assert.equal(amt('साढ़े तीन सौ'), 350));
test('ढाई हज़ार', () => assert.equal(amt('ढाई हज़ार'), 2500));
test('पाँच सौ रुपये', () => assert.equal(amt('पाँच सौ रुपये'), 500));
test('"paise do" is not a number', () => assert.equal(amt('paise do'), null));
test('do sau = 200', () => assert.equal(amt('do sau'), 200));
test('2 hazar', () => assert.equal(amt('2 hazar'), 2000));

console.log('Intents (Roman Hinglish)');
test('credit with saaman liya', () => {
  const p = parse('Ramesh Sharma ne 350 ka saaman liya, udhaar mein', customers);
  assert.equal(p.intent, 'transaction'); assert.equal(p.type, 'credit'); assert.equal(p.amount, 350);
  assert.deepEqual(names(p), ['Ramesh Sharma']);
});
test('"Sharma ji" is ambiguous', () => {
  const p = parse('Sharma ji ne 350 ka saaman liya udhaar mein', customers);
  assert.deepEqual(names(p), ['Ramesh Sharma', 'Suresh Sharma']);
});
test('payment wapas diye', () => {
  const p = parse('Gupta aunty ne 500 wapas diye', customers);
  assert.equal(p.type, 'payment'); assert.equal(p.amount, 500); assert.deepEqual(names(p), ['Gupta Aunty']);
});
test('payment "ne ... diye" without wapas', () => {
  const p = parse('Pintu ne 200 diye', customers);
  assert.equal(p.type, 'payment'); assert.deepEqual(names(p), ['Pintu']);
});
test('udhaar diya (shopkeeper gave credit)', () => {
  const p = parse('Ali bhai ko 400 udhaar diya', customers);
  assert.equal(p.type, 'credit'); assert.equal(p.amount, 400); assert.deepEqual(names(p), ['Ali Bhai']);
});
test('nickname: doodh wale bhaiya', () => {
  const p = parse('doodh wale bhaiya ne dedh sau ka saaman liya', customers);
  assert.equal(p.amount, 150); assert.deepEqual(names(p), ['Raju Doodhwale']);
});
test('balance query', () => {
  const p = parse('Sharma ji ka kitna baaki hai?', customers);
  assert.equal(p.intent, 'balance_query'); assert.equal(p.matches.length, 2);
});
test('reminder with days', () => {
  const p = parse('Jinka 15 din se zyada baaki hai, sabko reminder bhejo', customers);
  assert.equal(p.intent, 'reminder'); assert.equal(p.days, 15); assert.equal(p.amount, null);
});
test('daily summary', () => assert.equal(parse('Aaj ka hisaab batao', customers).intent, 'daily_summary'));
test('undo', () => assert.equal(parse('Pichla wala hatao', customers).intent, 'undo'));
test('missing amount', () => {
  const p = parse('Meena didi ne udhaar liya', customers);
  assert.equal(p.type, 'credit'); assert.equal(p.amount, null); assert.deepEqual(names(p), ['Meena Didi']);
});
test('type unclear', () => {
  const p = parse('Verma ji 500', customers);
  assert.equal(p.intent, 'transaction'); assert.equal(p.type, null); assert.equal(p.amount, 500);
});
test('new customer name guess', () => {
  const p = parse('Mohan ji ne 300 ka saaman liya', customers);
  assert.equal(p.matches.length, 0); assert.equal(p.nameGuess, 'Mohan ji');
});
test('"mila" is not matched to Meena', () => {
  const p = parse('Ramesh Sharma se 500 mila', customers);
  assert.equal(p.type, 'payment'); assert.deepEqual(names(p), ['Ramesh Sharma']);
});

console.log('Intents (Devanagari, as Chrome hi-IN returns it)');
test('शर्मा जी ने 350 का सामान लिया उधार में', () => {
  const p = parse('रमेश शर्मा ने 350 का सामान लिया उधार में', customers);
  assert.equal(p.type, 'credit'); assert.equal(p.amount, 350); assert.deepEqual(names(p), ['Ramesh Sharma']);
});
test('गुप्ता आंटी ने 500 वापस दिए', () => {
  const p = parse('गुप्ता आंटी ने 500 वापस दिए', customers);
  assert.equal(p.type, 'payment'); assert.equal(p.amount, 500); assert.deepEqual(names(p), ['Gupta Aunty']);
});
test('पिंटू को साढ़े तीन सौ उधार', () => {
  const p = parse('पिंटू को साढ़े तीन सौ उधार', customers);
  assert.equal(p.type, 'credit'); assert.equal(p.amount, 350); assert.deepEqual(names(p), ['Pintu']);
});
test('वर्मा जी का कितना बाकी है', () => {
  const p = parse('वर्मा जी का कितना बाकी है', customers);
  assert.equal(p.intent, 'balance_query'); assert.deepEqual(names(p), ['Verma Ji']);
});
test('आज का हिसाब बताओ', () => assert.equal(parse('आज का हिसाब बताओ', customers).intent, 'daily_summary'));
test('new Devanagari name', () => assert.equal(parse('सोनू ने 200 का सामान लिया', customers).nameGuess, 'सोनू'));

console.log('English and English-in-Devanagari');
test('Ramesh took 350 on credit', () => {
  const p = parse('Ramesh took 350 on credit', customers);
  assert.equal(p.type, 'credit'); assert.equal(p.amount, 350); assert.deepEqual(names(p), ['Ramesh Sharma']);
});
test('Gupta aunty paid 500', () => {
  const p = parse('Gupta aunty paid 500', customers);
  assert.equal(p.type, 'payment'); assert.equal(p.amount, 500); assert.deepEqual(names(p), ['Gupta Aunty']);
});
test('Ali bhai gave 400', () => assert.equal(parse('Ali bhai gave 400', customers).type, 'payment'));
test('three hundred fifty', () => assert.equal(amt('three hundred fifty rupees'), 350));
test('How much does Pintu owe?', () => {
  const p = parse('How much does Pintu owe?', customers);
  assert.equal(p.intent, 'balance_query'); assert.deepEqual(names(p), ['Pintu']);
});
test("Today's summary", () => assert.equal(parse("Today's summary", customers).intent, 'daily_summary'));
test('Send reminders to everyone', () => assert.equal(parse('Send reminders to everyone', customers).intent, 'reminder'));
test('Undo the last entry', () => assert.equal(parse('Undo the last entry', customers).intent, 'undo'));
test('पिंटू 200 क्रेडिट', () => { const p = parse('पिंटू 200 क्रेडिट', customers); assert.equal(p.type, 'credit'); assert.equal(p.amount, 200); });
test('गुप्ता आंटी पेमेंट 300', () => assert.equal(parse('गुप्ता आंटी पेमेंट 300', customers).type, 'payment'));
test('अली भाई का बैलेंस', () => assert.equal(parse('अली भाई का बैलेंस', customers).intent, 'balance_query'));

console.log('Robustness');
test('empty input', () => assert.equal(parse('', customers).intent, 'unknown'));
test('emoji and symbols do not crash', () => assert.equal(parse('🙂 ??? ###', customers).intent, 'unknown'));
test('very long input does not crash', () => assert.ok(parse('Pintu ne 200 '.repeat(200), customers)));
test('no customers list', () => assert.equal(parse('Pintu ne 200 ka saaman liya', []).nameGuess, 'Pintu'));

console.log('Yes / No');
test('haan ji', () => assert.ok(isYes(tokenize('haan ji'))));
test('हाँ सही है', () => assert.ok(isYes(tokenize('हाँ सही है'))));
test('nahi galat', () => assert.ok(isNo(tokenize('nahi galat hai'))));
test('नहीं is not yes', () => assert.ok(!isYes(tokenize('नहीं'))));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
