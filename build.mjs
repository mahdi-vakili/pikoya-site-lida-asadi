import { writeFileSync } from 'node:fs'
import { articles } from './articles.mjs'
import { home } from './home.mjs'

const base = 'https://asadi.pikoya.ir/'
const doctor = 'دکتر لیدا اسعدی طهرانی'
const instagram = 'https://www.instagram.com/dr.asaadi_psychologist/'
const nobat = 'https://nobat.ir/20534'
const phone = '<a href="tel:+989902044824" dir="ltr">۰۹۹۰ ۲۰۴ ۴۸۲۴</a>'
const map = 'https://www.google.com/maps/search/?api=1&amp;query=Yara+Clinic+Tehran&amp;query_place_id=ChIJy5iCgYgEjj8R7RlmZmqQV88'
const icons = {
  calendar: '<rect x="3" y="5" width="18" height="16" rx="4"/><path d="M7 3v4M17 3v4M3 10h18m-12 5 2 2 4-4"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>',
  arrow: '<path d="M21 12H3m7-7-7 7 7 7"/>',
  down: '<path d="M12 3v18m-7-7 7 7 7-7"/>',
  menu: '<path d="M3 6h18M3 12h18M8 18h13"/>'
}
const icon = key => `<svg viewBox="0 0 24 24" aria-hidden="true">${icons[key]}</svg>`
const save = (file, body) => writeFileSync(new URL('site/'+file, import.meta.url), body+'\n')
const footer = `<footer id="contact">
  <div class="wrap book">
    <div>
      <h2>گرفتن نوبت مشاوره</h2>
      <p>برای هماهنگی جلسهٔ حضوری یا آنلاین تماس بگیرید.</p>
      <div class="actions">${phone}<a class="action" href="${nobat}">${icon('calendar')} نوبت اینترنتی</a></div>
      <p>بعد از ثبت نوبت اینترنتی، برای تأیید با <a href="tel:+989123785569" dir="ltr">۰۹۱۲ ۳۷۸ ۵۵۶۹</a> تماس بگیرید.</p>
    </div>
    <div>
      <h3>مرکز مشاورهٔ یارا</h3>
      <p>تهران، پاسداران، میدان هروی، خیابان وفامنش، مکران شمالی، پلاک ۱۱، ساختمان نگین، طبقهٔ دوم، واحد ۷</p>
      <p>مراجعهٔ حضوری در روزهای دوشنبه و پنجشنبه با هماهنگی قبلی</p>
      <a class="link" href="${map}">${icon('pin')} مشاهده روی نقشه</a>
    </div>
  </div>
  <div class="wrap end"><a href="${instagram}" dir="ltr">@dr.asaadi_psychologist</a><span>© ${doctor} · طراحی با <a href="https://pikoya.ir/">پیکویا</a></span></div>
</footer>`

function page(title, description, content, file='', image='lida-asadi.jpg') {
  const prefix = file ? 'index.html' : ''
  const schema = file ? {
    '@type':'Article', headline:title, mainEntityOfPage:base+file, image:base+'assets/'+image
  } : {
    '@type':'Person', name:doctor, jobTitle:'روان‌شناس و زوج‌درمانگر',
    telephone:'+989902044824', sameAs:[instagram,nobat], image:base+'assets/'+image
  }
  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <title>${title}</title>
  <meta name="description" content="${description}">
  <link rel="canonical" href="${base+file}">
  <meta property="og:type" content="${file?'article':'website'}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${base+file}">
  <meta property="og:image" content="${base}assets/${image}">
  <link rel="icon" href="mark.svg" type="image/svg+xml">
  <link rel="preload" href="assets/AQNormalSans-VF.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="clinic.css">
  <link rel="stylesheet" href="layout.css">
  <script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org',url:base+file,...schema})}</script>
  <script defer src="menu.js"></script>
  <script defer src="widget.js?v=3"></script>
</head>
<body data-id="lida-asadi" data-name="${doctor}">
  <header>
    <div class="wrap bar">
      <a class="brand" href="index.html"><img src="mark.svg" width="46" height="46" alt="">${doctor}</a>
      <nav id="menu" aria-label="فهرست اصلی">
        <a href="${prefix}#services">خدمات</a><a href="${prefix}#about">دربارهٔ دکتر</a>
        <a href="${prefix}#articles">مقاله‌ها</a><a href="${prefix}#faq">پرسش‌های رایج</a>
      </nav>
      <a class="action" href="#contact">${icon('calendar')} رزرو نوبت</a>
      <button type="button" id="toggle" aria-expanded="false" aria-controls="menu" aria-label="فهرست">${icon('menu')}</button>
    </div>
  </header>
  ${content}
  ${footer}
</body>
</html>`
}

const cards = `<div class="cards">${articles.map(a=>`
  <a href="${a.slug}.html">
    <img alt="" loading="lazy" src="assets/${a.art}">
    <small>${a.topic}</small>
    <h3>${a.title}</h3>
    <span class="link">خواندن مقاله ${icon('arrow')}</span>
  </a>`).join('')}</div>`
const index = page(doctor+' | روان‌شناس و زوج‌درمانگر در تهران',
  'مشاورهٔ فردی، زوج‌درمانی و مشاورهٔ پیش از ازدواج با دکتر لیدا اسعدی طهرانی. نوبت حضوری در میدان هروی تهران یا مشاورهٔ آنلاین.',home(cards,icon))
save('index.html',index)
save('home.html',index)
for (const a of articles) {
  const body = `<main class="reading">
    <article>
      <a class="link" href="index.html#articles">مقاله‌ها / ${a.topic}</a>
      <h1>${a.title}</h1>
      <p class="lead">${a.intro}</p>
      <img class="article-art" src="assets/${a.art}" alt="">
      ${a.sections.map(([title,...paragraphs])=>`<h2>${title}</h2>
        ${paragraphs.map(p=>`<p>${p}</p>`).join('\n')}`).join('\n')}
      <aside>برای مطالعهٔ بیشتر <a href="${a.source[1]}">${a.source[0]}</a>
        <p>این نوشته برای آگاهی عمومی است و جای ارزیابی تخصصی را نمی‌گیرد.</p>
      </aside>
    </article>
    <a class="link" href="index.html#articles">بازگشت به مقاله‌ها ${icon('arrow')}</a>
  </main>`
  save(a.slug+'.html',page(a.title+' | '+doctor,a.intro,body,a.slug+'.html',a.art))
}
save('robots.txt', 'User-agent: *\nAllow: /\nSitemap: '+base+'sitemap.xml')
save('sitemap.xml',`<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['',...articles.map(a=>a.slug+'.html')].map(path=>'  <url><loc>'+base+path+'</loc></url>').join('\n')}
</urlset>`)
