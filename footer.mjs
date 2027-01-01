import { services } from './services.mjs'

export function footer({doctor,phone,map,instagram,nobat,icon}) {
  return `<footer id="contact">
    <div class="booking">
      <div class="wrap">
        <div><h2>هماهنگی جلسهٔ مشاوره</h2>
          <p>حضوری در تهران یا آنلاین، با هماهنگی قبلی</p>
        </div>
        <div class="actions">${phone}<a class="action" href="${nobat}">${icon('calendar')} نوبت اینترنتی</a></div>
      </div>
    </div>
    <div class="wrap directory">
      <div class="signature">
        <a class="brand" href="index.html"><img src="mark.svg" width="46" height="46" alt="">${doctor}</a>
        <p>روان‌شناس، زوج‌درمانگر و مدرس دانشگاه</p>
        <p>پروانهٔ اشتغال ۷۴۲۵</p>
        <a class="social" href="${instagram}" dir="ltr">
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17" cy="7" r=".6"/></svg>
          @dr.asaadi_psychologist
        </a>
      </div>
      <div><h3>خدمات مشاوره</h3>
        ${services.map(([slug,title])=>`<a href="${slug}.html">${title}</a>`).join('\n')}
      </div>
      <div class="shortcuts"><h3>دسترسی سریع</h3>
        <a href="index.html#about">دربارهٔ دکتر</a>
        <a href="index.html#articles">مقاله‌ها</a>
        <a href="index.html#faq">پرسش‌های رایج</a>
        <a href="#top">بازگشت به بالا ↑</a>
      </div>
      <div class="address"><h3>مرکز مشاورهٔ یارا</h3>
        <p>تهران، پاسداران، میدان هروی، خیابان وفامنش، مکران شمالی، پلاک ۱۱، ساختمان نگین، طبقهٔ دوم، واحد ۷</p>
        <a class="link" href="${map}">${icon('pin')} مسیریابی روی نقشه</a>
      </div>
    </div>
    <div class="wrap end"><span>© تمامی حقوق این سایت برای ${doctor} محفوظ است.</span>
      <a href="https://pikoya.ir/">طراحی و توسعه با پیکویا</a></div>
  </footer>`
}
