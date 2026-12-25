// Pure logic for the demo: dates, reminders, the sample rows and the n8n workflow. No network, no DOM.
export const COLUMNS = ['Received', 'Name', 'Email', 'Service', 'Booking date', 'Notes', 'Reminder sends'];
export const REMINDER_DAYS_BEFORE = 1;
export const SERVICES = ['Home visit', 'Phone consultation', 'Workshop seat', 'Equipment pickup'];

const DAY = 86400000;
const toMs = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); if (!m) return NaN; const t = Date.UTC(+m[1], +m[2] - 1, +m[3]); const d = new Date(t); return d.getUTCMonth() === +m[2] - 1 ? t : NaN; };
const toIso = (ms) => new Date(ms).toISOString().slice(0, 10);

export function isValidDate(iso) { return !Number.isNaN(toMs(iso)); }
export function addDays(iso, n) { const t = toMs(iso); if (Number.isNaN(t)) throw new Error('Bad date: ' + iso); return toIso(t + n * DAY); }
export function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s || ''); }

// Reminder goes out `days` before the booking date at 09:00. If that moment has already passed, it goes out straight away.
export function reminderFor(bookingIso, todayIso, days = REMINDER_DAYS_BEFORE) {
  if (!isValidDate(bookingIso) || !isValidDate(todayIso)) throw new Error('Bad date');
  const send = addDays(bookingIso, -days);
  if (toMs(bookingIso) < toMs(todayIso)) return { date: null, status: 'skipped', label: 'Skipped: booking date is in the past' };
  if (toMs(send) <= toMs(todayIso)) return { date: todayIso, status: 'now', label: 'Sends right away (booking is too soon for a day-before reminder)' };
  return { date: send, status: 'scheduled', label: send + ' at 09:00' };
}

export function validate(f) {
  const errors = {};
  if (!(f.name || '').trim()) errors.name = 'Please enter a name.';
  if (!isEmail(f.email)) errors.email = 'Please enter a valid email address.';
  if (!SERVICES.includes(f.service)) errors.service = 'Please pick a service.';
  if (!isValidDate(f.date)) errors.date = 'Please pick a booking date.';
  return errors;
}

export function makeRow(f, todayIso) {
  const r = reminderFor(f.date, todayIso);
  return { Received: todayIso, Name: f.name.trim(), Email: f.email.trim(), Service: f.service, 'Booking date': f.date, Notes: (f.notes || '').trim(), 'Reminder sends': r.label, _reminder: r };
}

export function emailFor(row, todayIso) {
  const r = row._reminder || reminderFor(row['Booking date'], todayIso);
  const first = row.Name.split(/\s+/)[0];
  return {
    to: row.Email,
    subject: `Reminder: your ${row.Service.toLowerCase()} is on ${row['Booking date']}`,
    body: `Hi ${first},\n\nA quick reminder that your ${row.Service.toLowerCase()} is booked for ${row['Booking date']}.\n` +
      (row.Notes ? `Your note: "${row.Notes}"\n` : '') + `\nIf the date no longer works, just reply to this email.\n\nThanks,\nSample Studio`,
    sendOn: r.date, status: r.status, label: r.label,
  };
}

// Sample rows are made relative to "today" so the demo always looks current.
export function sampleRows(todayIso) {
  const base = [
    ['Amira Hassan', 'amira@example.com', 'Home visit', 5, 'Gate code is 4410'],
    ['Daniel Brooks', 'daniel@example.com', 'Phone consultation', 2, ''],
    ['Priya Nair', 'priya@example.com', 'Workshop seat', 9, 'Vegetarian lunch please'],
    ['Lucas Meyer', 'lucas@example.com', 'Equipment pickup', 1, 'Pickup after 5pm'],
    ['Sofia Rossi', 'sofia@example.com', 'Home visit', 14, ''],
  ];
  return base.map(([name, email, service, plus, notes]) => makeRow({ name, email, service, date: addDays(todayIso, plus), notes }, addDays(todayIso, -1)));
}

// Importable n8n workflow. Credentials are placeholders: choose your own after import.
export function buildWorkflow() {
  const n = (id, name, type, typeVersion, position, parameters, extra = {}) => ({ id, name, type, typeVersion, position, parameters, ...extra });
  const nodes = [
    n('a1', 'Webhook (form submit)', 'n8n-nodes-base.webhook', 2, [0, 0], { httpMethod: 'POST', path: 'booking-form', responseMode: 'onReceived', options: {} }, { webhookId: '00000000-0000-4000-8000-000000000001' }),
    n('a2', 'Add row to Google Sheet', 'n8n-nodes-base.googleSheets', 4.5, [260, 0], {
      operation: 'append',
      documentId: { __rl: true, value: 'YOUR_SPREADSHEET_ID', mode: 'id' },
      sheetName: { __rl: true, value: 'Sheet1', mode: 'name' },
      columns: { mappingMode: 'defineBelow', value: {
        Received: '={{ $now.toFormat("yyyy-MM-dd") }}', Name: '={{ $json.body.name }}', Email: '={{ $json.body.email }}',
        Service: '={{ $json.body.service }}', 'Booking date': '={{ $json.body.date }}', Notes: '={{ $json.body.notes }}' } },
      options: {} }, { credentials: { googleSheetsOAuth2Api: { id: 'REPLACE_ME', name: 'Google Sheets account (choose yours)' } } }),
    n('a3', 'Wait until 09:00 the day before', 'n8n-nodes-base.wait', 1.1, [520, 0], {
      resume: 'specificTime', dateTime: '={{ DateTime.fromISO($("Webhook (form submit)").item.json.body.date).minus({ days: 1 }).set({ hour: 9, minute: 0 }).toISO() }}' }, { webhookId: '00000000-0000-4000-8000-000000000002' }),
    n('a4', 'Send reminder email', 'n8n-nodes-base.gmail', 2.1, [780, 0], {
      resource: 'message', operation: 'send',
      sendTo: '={{ $("Webhook (form submit)").item.json.body.email }}',
      subject: '=Reminder: your {{ $("Webhook (form submit)").item.json.body.service }} is on {{ $("Webhook (form submit)").item.json.body.date }}',
      message: '=Hi {{ $("Webhook (form submit)").item.json.body.name }},\n\nA quick reminder about your booking on {{ $("Webhook (form submit)").item.json.body.date }}.\n\nThanks',
      options: {} }, { credentials: { gmailOAuth2: { id: 'REPLACE_ME', name: 'Gmail account (choose yours, or swap this node for Send Email / SMTP)' } } }),
  ];
  const link = (to) => ({ main: [[{ node: to, type: 'main', index: 0 }]] });
  return {
    name: 'Booking form to Google Sheet with day-before reminder (sample)',
    nodes,
    connections: {
      'Webhook (form submit)': link('Add row to Google Sheet'),
      'Add row to Google Sheet': link('Wait until 09:00 the day before'),
      'Wait until 09:00 the day before': link('Send reminder email'),
    },
    settings: { executionOrder: 'v1' },
    pinData: {},
    meta: { note: 'Sample from Volution Technology. Set your spreadsheet ID and credentials after import.' },
  };
}
