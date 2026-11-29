// Demo customers and history so the app is useful on first open.
export const SAMPLE_CUSTOMERS = [
  { id: 'c1', name: 'Ramesh Sharma', nameHi: 'रमेश शर्मा', aliases: ['Sharma ji'] },
  { id: 'c2', name: 'Suresh Sharma', nameHi: 'सुरेश शर्मा', aliases: [] },
  { id: 'c3', name: 'Gupta Aunty', nameHi: 'गुप्ता आंटी', aliases: ['Gupta ji'] },
  { id: 'c4', name: 'Raju Doodhwale', nameHi: 'राजू दूधवाले', aliases: ['doodh wale bhaiya', 'doodhwala'] },
  { id: 'c5', name: 'Pintu', nameHi: 'पिंटू', aliases: [] },
  { id: 'c6', name: 'Meena Didi', nameHi: 'मीना दीदी', aliases: [] },
  { id: 'c7', name: 'Verma Ji', nameHi: 'वर्मा जी', aliases: [] },
  { id: 'c8', name: 'Ali Bhai', nameHi: 'अली भाई', aliases: [] },
];

// [customerId, type, amount, daysAgo]
const HISTORY = [
  ['c6', 'credit', 2000, 35], ['c3', 'credit', 900, 25], ['c1', 'credit', 800, 20], ['c6', 'payment', 1000, 20],
  ['c5', 'credit', 150, 18], ['c8', 'credit', 700, 17], ['c5', 'credit', 220, 16], ['c1', 'credit', 400, 12],
  ['c3', 'credit', 300, 10], ['c2', 'credit', 600, 8], ['c1', 'credit', 300, 5], ['c2', 'payment', 200, 3],
  ['c4', 'credit', 250, 2], ['c7', 'credit', 450, 1], ['c7', 'payment', 450, 0],
];

export function sampleData(now = Date.now()) {
  const DAY = 86400000;
  return {
    customers: SAMPLE_CUSTOMERS.map(c => ({ ...c, phone: '' })),
    entries: HISTORY.map(([customerId, type, amount, daysAgo], i) => ({
      id: 'e' + (i + 1), customerId, type, amount,
      ts: now - daysAgo * DAY - (HISTORY.length - i) * 60000,
      transcript: '(demo data)',
    })),
  };
}
