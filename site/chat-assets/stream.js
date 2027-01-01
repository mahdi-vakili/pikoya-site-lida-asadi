function parseFrame(frame, onEvent) {
  let event = 'message'
  const data = []
  for (const line of frame.split(/\r?\n/)) {
    if (line.startsWith('event:')) event = line.slice(6).trim()
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''))
  }
  if (!data.length) return
  let payload = {}
  try { payload = JSON.parse(data.join('\n')) } catch { return }
  onEvent(event, payload)
}

function errorText(message) {
  if (message === 'approval_required') return 'این درخواست نیاز به تأیید دارد و فعلاً پشتیبانی نمی‌شود.'
  if (message === 'upstream_stream_failed') return 'ارتباط با دستیار قطع شد.'
  return 'خطایی رخ داد؛ دوباره امتحان کن.'
}

export async function streamReply({API, session, text, reply, status, updateCredits, stopTyping, scroll}) {
  const response = await fetch(`${API}/chat`, {
    method: 'POST',
    headers: {Authorization: `Bearer ${session.session_token}`, 'Content-Type': 'application/json', Accept: 'text/event-stream'},
    body: JSON.stringify({session_id: session.session_id, text})
  })
  if (response.status === 401) {
    throw new Error('session_expired')
  }
  if (!response.ok || !response.body) {
    let code = ''
    try { code = ((await response.json()) || {}).error || '' } catch {}
    if (response.status === 402 || code === 'credits_exhausted') {
      updateCredits(0)
      throw new Error('credits_exhausted')
    }
    if (code === 'hermes_error') throw new Error('hermes_error')
    throw new Error('chat_failed')
  }
  const reader = response.body.getReader(), decoder = new TextDecoder()
  let buffer = ''
  const handle = (event, payload) => {
    if (event === 'delta') {
      stopTyping(reply)
      status.textContent = ''
      reply.textContent = (reply.textContent + (payload.text || '')).trimStart()
      scroll()
    } else if (event === 'credits') {
      updateCredits(payload.credits_remaining)
    } else if (event === 'done') {
      stopTyping(reply)
      if (payload.credits_remaining !== undefined) updateCredits(payload.credits_remaining)
      if (payload.status === 'failed') status.textContent = 'پاسخ کامل نشد.'
      else status.textContent = session.credits_remaining === 0 ? 'اعتبار پیام‌های این گفت‌وگو تمام شده است.' : ''
    } else if (event === 'error') {
      stopTyping(reply)
      reply.textContent = errorText(payload.message || payload.error)
      status.textContent = ''
    }
  }
  while (true) {
    const {value, done} = await reader.read()
    buffer += decoder.decode(value || new Uint8Array(), {stream: !done})
    const frames = buffer.split(/\r?\n\r?\n/)
    buffer = frames.pop() || ''
    for (const frame of frames) parseFrame(frame, handle)
    if (done) break
  }
  if (buffer.trim()) parseFrame(buffer, handle)
}
