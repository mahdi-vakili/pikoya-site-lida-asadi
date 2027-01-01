export function footer({phone,map,instagram,nobat,icon}) {
  return `<footer id="contact">
    <div class="wrap directory">
      <div class="contact-line">
        <h2>تماس و نوبت مشاوره</h2>
        ${phone}
        <a class="action" href="${nobat}">${icon('calendar')} رزرو نوبت</a>
      </div>
      <div class="contact-links">
        <details>
          <summary>نشانی مطب</summary>
          <p>مرکز مشاورهٔ یارا، تهران، پاسداران، میدان هروی، خیابان وفامنش، مکران شمالی، پلاک ۱۱، ساختمان نگین، طبقهٔ دوم، واحد ۷</p>
        </details>
        <a href="${map}">مسیریابی</a>
        <a href="${instagram}">اینستاگرام</a>
        <a class="credit" href="https://pikoya.ir/">طراحی با پیکویا</a>
      </div>
    </div>
  </footer>`
}
