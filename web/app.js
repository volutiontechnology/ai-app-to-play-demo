import { COLUMNS, SERVICES, validate, makeRow, emailFor, sampleRows, buildWorkflow } from './logic.js';
const today = new Date(); const todayIso = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
const $ = (s) => document.querySelector(s);
const rows = sampleRows(todayIso); let selected = 0, newest = -1;
const f = $('#f');
SERVICES.forEach((s) => f.service.add(new Option(s, s)));
f.date.min = todayIso;
// Each error line is tied to its field so a screen reader reads it with the field.
document.querySelectorAll('.err').forEach((el) => { el.id = 'err-' + el.dataset.for; f[el.dataset.for].setAttribute('aria-describedby', el.id); });
$('#sheet thead').innerHTML = '<tr>' + COLUMNS.map((c) => `<th>${c}</th>`).join('') + '</tr>';

function render(focusRow = -1) {
  const tb = $('#sheet tbody'); tb.textContent = '';
  rows.forEach((r, i) => {
    const tr = document.createElement('tr'); if (i === selected) tr.className = 'sel'; if (i === newest) tr.classList.add('new');
    COLUMNS.forEach((c) => { const td = document.createElement('td'); td.textContent = r[c]; tr.appendChild(td); });
    tr.tabIndex = 0; tr.setAttribute('aria-selected', String(i === selected));
    tr.onclick = () => { selected = i; render(); };
    tr.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selected = i; render(i); } };
    tb.appendChild(tr);
  });
  const m = emailFor(rows[selected], todayIso), box = $('#mail'); box.textContent = '';
  const add = (k, v, cls) => { const dt = document.createElement('dt'); dt.textContent = k; const dd = document.createElement('dd'); if (cls) { const s = document.createElement('span'); s.className = 'tag ' + cls; s.textContent = v; dd.appendChild(s); } else dd.textContent = v; box.append(dt, dd); };
  add('Goes out', m.label, m.status); add('To', m.to); add('Subject', m.subject);
  const dt = document.createElement('dt'); dt.textContent = 'Message'; const dd = document.createElement('dd'); const pre = document.createElement('pre'); pre.textContent = m.body; dd.appendChild(pre); box.append(dt, dd);
  if (focusRow >= 0) tb.children[focusRow].focus();
}

f.addEventListener('submit', (e) => {
  e.preventDefault();
  const v = { name: f.name.value, email: f.email.value, service: f.service.value, date: f.date.value, notes: f.notes.value };
  const errors = validate(v);
  document.querySelectorAll('.err').forEach((el) => { el.textContent = errors[el.dataset.for] || ''; f[el.dataset.for].setAttribute('aria-invalid', String(!!errors[el.dataset.for])); });
  const firstBad = Object.keys(errors)[0];
  if (firstBad) { f[firstBad].focus(); return; }
  rows.push(makeRow(v, todayIso)); selected = newest = rows.length - 1; render(); f.reset();
  $('#sheet').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
});

// A web page can save a file with a download link, but an Android web view ignores that link. Copying works in both.
$('#dl').onclick = async () => {
  const msg = $('#dl-msg');
  try { await navigator.clipboard.writeText(JSON.stringify(buildWorkflow(), null, 2)); msg.textContent = 'Workflow copied.'; }
  catch { msg.textContent = 'Could not copy on this device.'; }
};
render();
