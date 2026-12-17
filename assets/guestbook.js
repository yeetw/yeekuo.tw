const guestbook = document.querySelector('.guestbook');
const endpoint = guestbook.dataset.endpoint;
const form = document.querySelector('#guestbook-form');
const statusText = document.querySelector('#guestbook-status');
const listStatus = document.querySelector('#guestbook-list-status');
const list = document.querySelector('#guestbook-list');
const more = document.querySelector('#guestbook-more');
const submit = form.querySelector('button');
const dateFormat = new Intl.DateTimeFormat('zh-TW', { dateStyle: 'medium', timeZone: 'Asia/Taipei' });
let next = '';
let submissionId = crypto.randomUUID();

async function loadComments() {
  more.disabled = true;
  try {
    const url = new URL(endpoint);
    if (next) url.searchParams.set('before', next);
    const response = await fetch(url, { signal: AbortSignal.timeout(12000) });
    if (!response.ok) throw new Error('留言載入失敗');
    const { comments, before } = await response.json();
    for (const comment of comments) {
      const entry = document.createElement('li');
      const name = document.createElement('strong');
      const date = document.createElement('time');
      const message = document.createElement('p');
      name.textContent = comment.name || '匿名';
      date.dateTime = comment.created_at;
      date.textContent = dateFormat.format(new Date(comment.created_at));
      message.textContent = comment.message;
      entry.append(name, date, message);
      list.append(entry);
    }
    next = before || '';
    listStatus.textContent = list.children.length ? '' : '目前還沒有公開留言。';
    more.hidden = !next;
    more.textContent = '載入更多留言';
  } catch {
    listStatus.textContent = '暫時無法載入留言。';
    more.hidden = false;
    more.textContent = '重新載入留言';
  } finally {
    more.disabled = false;
  }
}

more.addEventListener('click', loadComments);
loadComments();

form.addEventListener('input', () => { submissionId = crypto.randomUUID(); });
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const data = new FormData(form);
  const message = data.get('message').trim();
  const token = data.get('cf-turnstile-response');
  if (!message || !token) {
    statusText.textContent = message ? '請先完成驗證。' : '請輸入留言。';
    return;
  }

  submit.disabled = true;
  statusText.textContent = '正在送出留言…';
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: submissionId, name: data.get('name').trim(), message, token }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) {
      statusText.textContent = response.status === 403 ? '驗證已失效，請重新驗證後再送出。' : '暫時無法送出留言，請再試一次。';
      return;
    }
    if (form.elements.message.value.trim() === message && form.elements.name.value.trim() === data.get('name').trim()) {
      form.reset();
      submissionId = crypto.randomUUID();
    }
    statusText.textContent = '留言已送出，審核後會公開。';
  } catch {
    statusText.textContent = '暫時無法送出留言，請再試一次。';
  } finally {
    window.turnstile?.reset();
    submit.disabled = false;
  }
});
submit.disabled = false;
