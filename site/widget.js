(() => {
  const API = location.origin
  const assets = new URL('chat-assets/', document.currentScript.src)
  const standalone = document.body.hasAttribute('data-chat-page')
  const storage = `pikoya:chat:${document.body.dataset.id}:v1`
  const invite = new URLSearchParams(location.search).get('invite')
  let session = readSession()
  if (standalone || invite || session) {
    const css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = new URL('widget.css?v=2', document.currentScript.src)
    css.referrerPolicy = 'no-referrer'
    document.head.append(css)
  }
  if (!invite && !session && !standalone) {
    return
  }
  if (!invite && !session) {
    if (standalone) document.body.append('برای شروع، لینک دعوت خود را باز کن.')
    return
  }
  const stream = import(new URL('stream.js', assets))
  function scroll() {
    const {viewport, contact} = els
    if (contact.hidden) {
      viewport.scrollTop = viewport.scrollHeight
      return
    }
    viewport.scrollTop += contact.getBoundingClientRect().top -
      viewport.getBoundingClientRect().top - parseFloat(getComputedStyle(viewport).paddingTop)
  }
  function saveMessages() {
    if (!session) return
    session.messages = [...els.previous.children, ...els.messages.children].filter(el => !el.hasAttribute('data-intro')).map(el => ({
      text: el.textContent, kind: el.dataset.kind
    })).filter(item => item.text)
    saveSession()
  }

  const faNum = n => String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d])
  let busy = false
  let exhausted = false
  let els = null

  function readSession() {
    try { return JSON.parse(sessionStorage.getItem(storage) || 'null') } catch { return null }
  }

  function saveSession() {
    try { sessionStorage.setItem(storage, JSON.stringify(session)) } catch {}
  }

  async function exchangeInvite() {
    if (!invite) return session
    const response = await fetch(`${API}/access`, {
      method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({invite_token: invite})
    })
    if (response.status === 402) throw new Error('credits_exhausted')
    if (!response.ok) throw new Error('invite_invalid')
    session = await response.json()
    if (!standalone && session.preview_id !== document.body.dataset.id) throw new Error('wrong_site')
    saveSession()
    const clean = new URL(location.href)
    clean.searchParams.delete('invite')
    history.replaceState(null, '', clean)
    return session
  }

  function syncComposer() {
    if (!els) return
    const locked = !session || exhausted || Boolean(session && Number(session.credits_remaining) <= 0)
    els.input.disabled = locked
    els.send.disabled = locked || busy
    const finished = exhausted && !busy
    els.form.hidden = finished
    els.contact.hidden = !finished
  }

  function updateCredits(remaining) {
    if (remaining === null || remaining === undefined) return
    const n = Number(remaining)
    if (!Number.isFinite(n)) return
    if (session) { session.credits_remaining = n; saveSession() }
    if (els && els.credits) {
      els.credits.hidden = false
      els.credits.textContent = faNum(n) + ' پیام باقی‌مانده'
      els.credits.classList.toggle('is-low', n > 0 && n <= 3)
      els.credits.setAttribute('aria-label', faNum(n) + ' پیام باقی‌مانده')
    }
    exhausted = n <= 0
    syncComposer()
  }

  function addMessage(list, text, kind) {
    const message = document.createElement('div')
    message.className = `piko-chat__message piko-chat__message--${kind}`
    message.dataset.kind = kind
    message.textContent = text
    list.append(message)
    return message
  }

  let waiting
  function startTyping(message) {
    const typing = document.createElement('span')
    typing.className = 'piko-chat__typing'
    typing.setAttribute('role', 'status')
    typing.setAttribute('aria-label', 'در حال نوشتن')
    typing.innerHTML = '<i></i><i></i><i></i><span></span>'
    message.append(typing)
    const short = ['دارم بررسی می‌کنم…', 'چند لحظه فرصت بده…', 'دارم روش کار می‌کنم…', 'یه کم دیگه صبر کن…', 'هنوز مشغولم…']
    const long = ['کمی بیشتر از معمول طول کشید…', 'نگران نباش، هنوز دارم روش کار می‌کنم.', 'ممنون که منتظری…', 'به‌محض آماده شدن، همین‌جا جواب می‌دم.']
    const queue = [...short].sort(() => Math.random() - 0.5)
    const calmQueue = [...long].sort(() => Math.random() - 0.5)
    let step = 0
    const change = () => {
      const label = typing.lastElementChild
      label.textContent = step < 2 ? queue[step] : calmQueue[(step - 2) % calmQueue.length]
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        label.animate([{opacity:0}, {opacity:1, offset:.15}, {opacity:1, offset:.88}, {opacity:0}], 2000)
      }
      step++
    }
    change()
    waiting = setInterval(change, 5000)
    scroll()
  }

  function stopTyping(message) {
    clearInterval(waiting)
    const typing = message.querySelector('.piko-chat__typing')
    if (typing) typing.remove()
  }

  async function start() {
    try { await exchangeInvite() } catch (error) {
      const notice = document.createElement('div')
      notice.className = 'piko-chat__notice'
      notice.setAttribute('role', 'alert')
      notice.textContent = error.message === 'credits_exhausted' ? 'اعتبار پیام‌هات تموم شده. برای ادامه، اعتبار بیشتری درخواست کن.' :
        error.message === 'invite_invalid' ? 'لینک دعوت معتبر نیست یا منقضی شده است.' :
        error.message === 'wrong_site' ? 'این دعوت برای سایت دیگری است.' : 'اتصال به چت برقرار نشد. صفحه را دوباره باز کن.'
      document.body.append(notice)
      return
    }
    const root = document.createElement('div')
    root.innerHTML = `<div class="piko-chat__dock">
      <button class="piko-chat__wave" type="button" aria-label="گفت‌وگو با پیکویا"><img src="${assets}wave.webp" alt=""></button>
      <span class="piko-chat__badge" aria-hidden="true">من پیکویام 👋</span>
      </div>
      <dialog class="piko-chat__dialog" aria-labelledby="piko-chat-title">
        <div class="piko-chat__head">
          <span class="piko-chat__portrait" aria-hidden="true"><img src="${assets}profile.png" alt=""></span>
          <div><strong id="piko-chat-title">دستیار هوشمند پیکویا</strong>
          <span class="piko-chat__credits" hidden></span></div>
          <button class="piko-chat__close" type="button">بستن چت <span aria-hidden="true">×</span></button>
        </div>
        <button class="piko-chat__history" aria-controls="piko-previous" aria-expanded="false" hidden>نمایش پیام‌های قبلی</button>
        <div class="piko-chat__messages"><div id="piko-previous" hidden></div><div aria-live="polite"></div>
        <section class="piko-chat__contact" aria-labelledby="piko-chat-contact-title" hidden>
          <span class="piko-chat__contact-avatar" aria-hidden="true"><img src="${assets}profile.png" alt=""></span>
          <h2 class="piko-chat__contact-title" id="piko-chat-contact-title">اعتبار چت پیش‌نمایش‌تون تموم شد</h2>
          <p class="piko-chat__contact-lead">تا پایان مهلت پیش‌نمایش می‌تونید سایت‌تون رو ببینید. برای فعال‌سازی سایت و ادامهٔ تغییرات با پیکویا، بهمون پیام بدید.</p>
          <div class="piko-chat__contact-links">
            <a class="telegram" href="https://t.me/pikoya_admin" target="_blank" rel="noopener"><span class="piko-chat__contact-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="m21 3-18 7 7 2 2 7L21 3Z"/><path d="m10 12 11-9"/></svg></span><span>پیام در تلگرام</span></a>
            <a class="whatsapp" href="https://wa.me/989302958962" target="_blank" rel="noopener"><span class="piko-chat__contact-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M19.1 4.9A9.8 9.8 0 0 0 3.5 16.7L2 22l5.4-1.4A9.8 9.8 0 0 0 19.1 4.9Z"/><path d="M8.4 7.7c.2-.4.4-.4.7-.4h.5c.2 0 .4.1.5.4l.7 1.7c.1.2 0 .4-.1.6l-.5.6c.7 1.2 1.6 2 2.9 2.6l.5-.6c.2-.2.4-.2.7-.1l1.6.7c.3.1.4.3.3.6-.2.9-.9 1.5-1.8 1.6-1.5.1-3.7-1-5.3-2.6-1.6-1.6-2.7-3.8-2.6-5.1.1-.8.5-1.3 1-1.6Z"/></svg></span><span>پیام در واتساپ</span></a>
            <a class="instagram" href="https://instagram.com/pikoya.ir" target="_blank" rel="noopener"><span class="piko-chat__contact-icon" aria-hidden="true"><svg viewBox="0 0 24 24"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.7" r="1" class="piko-chat__contact-dot"/></svg></span><span>پیام در اینستاگرام</span></a>
          </div>
        </section></div>
        <div class="piko-chat__status"></div>
        <form class="piko-chat__form"><textarea aria-label="پیام" class="piko-chat__input" rows="1" maxlength="2000" required placeholder="مثلاً رنگ دکمه‌ها رو آبی کن…"></textarea><button class="piko-chat__send" type="submit">ارسال</button></form></dialog>`
    const portrait = root.querySelector('.piko-chat__portrait')
    Object.assign(portrait.style, {
      display: 'inline-block', flex: '0 0 48px', width: '48px', height: '48px',
      maxWidth: '48px', maxHeight: '48px', borderRadius: '50%'
    })
    document.body.append(root)
    els = {
      dock: root.querySelector('.piko-chat__dock'),
      wave: root.querySelector('.piko-chat__wave'),
      dialog: root.querySelector('dialog'),
      viewport: root.querySelector('.piko-chat__messages'),
      previous: root.querySelector('#piko-previous'),
      messages: root.querySelector('[aria-live]'),
      form: root.querySelector('form'),
      input: root.querySelector('textarea'),
      send: root.querySelector('.piko-chat__send'),
      status: root.querySelector('.piko-chat__status'),
      contact: root.querySelector('.piko-chat__contact'),
      credits: root.querySelector('.piko-chat__credits')
    }
    els.status.setAttribute('role', 'status')
    if (session.credits_remaining !== undefined) updateCredits(session.credits_remaining)
    const history = session.messages || []
    for (const item of history) addMessage(els.previous, item.text, item.kind)
    const toggle = root.querySelector('.piko-chat__history')
    toggle.hidden = !history.length
    toggle.onclick = () => {
      const open = els.previous.hidden
      els.previous.hidden = !open
      toggle.setAttribute('aria-expanded', String(open))
      toggle.textContent = open ? 'پنهان کردن پیام‌های قبلی' : 'نمایش پیام‌های قبلی'
      if (open) els.viewport.scrollTop = 0
      else scroll()
    }
    if (!history.length && !exhausted) {
      const owner = document.body.dataset.name?.trim() || 'صاحب سایت'
      const intro = `سلام ${owner} عزیز! من پیکویام. هر سه طرح آماده است. کدام را بیشتر دوست دارید؟ اگر جایی نیاز به تغییر دارد، همین‌جا بهم بگید تا انجامش بدم.`
      addMessage(els.messages, intro, 'assistant').dataset.intro = ''
    } else if (!exhausted) {
      addMessage(els.messages, 'خوش برگشتی! امروز کجای سایتت رو تغییر بدیم؟', 'assistant').dataset.intro = ''
    }
    els.dock.onclick = () => { els.dialog.showModal(); scroll() }
    if (standalone) { els.dialog.show(); scroll() }
    root.querySelector('.piko-chat__close').onclick = () => els.dialog.close()
    els.form.onsubmit = async event => {
      event.preventDefault()
      const text = els.input.value.trim()
      if (!text || busy || exhausted) return
      els.input.value = ''
      addMessage(els.messages, text, 'user')
      saveMessages()
      const reply = addMessage(els.messages, '', 'assistant')
      startTyping(reply)
      busy = true
      els.input.blur()
      syncComposer()
      try {
        const {streamReply} = await stream
        await streamReply({API, session, text, reply, status: els.status, updateCredits, stopTyping, scroll})
      } catch (error) {
        stopTyping(reply)
        els.status.textContent = ''
        const code = error && error.message
        if (code === 'session_expired') {
          session = null
          reply.textContent = 'لطفاً لینک دعوت را دوباره باز کن.'
          try { sessionStorage.removeItem(storage) } catch {}
        }
        else if (code === 'credits_exhausted') reply.textContent = 'پیامت ارسال نشد.'
        else if (code === 'hermes_error') reply.textContent = 'ارتباط با دستیار برقرار نشد؛ دوباره امتحان کن.'
        else reply.textContent = 'ارسال پیام انجام نشد؛ دوباره امتحان کن.'
      } finally {
        stopTyping(reply)
        busy = false
        syncComposer()
        saveMessages()
        scroll()
      }
    }
  }

  start()
})()
