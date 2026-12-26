// Handles every form marked data-form (contact form, recommendation form).
// With a Web3Forms key: sends the message by e-mail without leaving the page.
// Without a key (data-ready != "yes"): opens the visitor's e-mail app with the message prepared.
// Texts come from data-attributes on the <form>: data-subject, data-email, data-sending, data-send,
// data-sent, data-error, data-mailto. Status messages go to the form's .form-status element.
//
// One listener on the document (event delegation), so forms that are added or replaced later still work.

let installed = false;

export function initForms(): void {
  if (installed) return;
  installed = true;
  document.addEventListener('submit', (e) => {
    const form = (e.target as Element | null)?.closest?.('form[data-form]') as HTMLFormElement | null;
    if (form) void handleSubmit(form, e);
  });
}

async function handleSubmit(form: HTMLFormElement, e: SubmitEvent | Event) {
  const status = form.querySelector('.form-status') as HTMLElement;
  const button = form.querySelector('button[type=submit]') as HTMLButtonElement;
  const d = form.dataset;

  const data = new FormData(form);
  if (data.get('botcheck') === 'on') {
    e.preventDefault(); // spam trap
    return;
  }
  const fields = Object.fromEntries(data) as Record<string, string>;
  const subject = `${d.subject} ${fields.name ?? ''}`.trim();

  if (d.ready !== 'yes') {
    e.preventDefault();
    const { message, name, email, botcheck, access_key, ...rest } = fields;
    const extra = Object.entries(rest)
      .map(([k, v]) => `${k}: ${v}`)
      .join('\n');
    const body = `${message}\n\n${name} (${email})${extra ? '\n' + extra : ''}`;
    status.textContent = d.mailto || '';
    window.location.href = `mailto:${d.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return;
  }

  e.preventDefault();
  button.disabled = true;
  button.textContent = d.sending || '…';
  status.textContent = '';
  status.className = 'form-status';
  try {
    const res = await fetch(form.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ ...fields, subject }),
    });
    const json = await res.json();
    if (!res.ok || !json.success) throw new Error('send failed');
    status.textContent = d.sent || '';
    status.classList.add('is-ok');
    form.reset();
  } catch {
    status.textContent = d.error || '';
    status.classList.add('is-error');
  } finally {
    button.disabled = false;
    button.textContent = d.send || '';
  }
}
