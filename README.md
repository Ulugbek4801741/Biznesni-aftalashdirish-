# BIZNES AI — Yagona biznes avtomatlashtirish platformasi

BIZNES AI — barcha turdagi korxonalar uchun yagona, modulli AI platforma. Maqsad: kompyuterda bajariladigan takroriy biznes vazifalarini avtomatlashtirish, ishlab chiqaruvchi va sotuvchini bozor bilan bog‘lash, mahsulotga talabni ishlab chiqarishdan oldin tekshirish va oldindan buyurtmalar orqali savdoni rejalashtirish.

## Asosiy tamoyil

AI mustaqil ravishda izlaydi, tahlil qiladi, tayyorlaydi, taklif beradi va ruxsat berilgan xavfsiz vazifalarni bajaradi. Pul mablag‘i, majburiy shartnoma, ommaviy reklama xarajati, narxni keskin o‘zgartirish, mijoz ma’lumotlarini ulashish, soliq/buxgalteriya hujjatini topshirish va ishlab chiqarish majburiyatlari kabi yuqori ta’sirli amallar tasdiqlashdan keyin bajariladi.

## Asosiy modullar

1. **AI boshqaruv markazi** — agentlar, vazifalar, ruxsatlar, audit jurnali va rahbar paneli.
2. **Bozor tadqiqoti** — ruxsat etilgan Google qidiruvi, ochiq kataloglar va qonuniy manbalardan trend, talab, narx va raqobat tahlili.
3. **Mahsulot topish va sourcing** — ishlab chiqaruvchi, distribyutor, yetkazib beruvchi va hamkorlarni topish; takliflarni solishtirish.
4. **Talabni tekshirish va oldindan sotuv** — mahsulot ishlab chiqarilishidan oldin kutish ro‘yxati, talab testi va shartlari aniq ko‘rsatilgan oldindan buyurtmalar.
5. **Marketing va reklama** — mahsulot sahifasi, matn, kreativ, kampaniya rejasi va ruxsat etilgan kanallarda reklama boshqaruvi.
6. **CRM va savdo** — mijozlar, takliflar, buyurtmalar, savdo voronkasi va mijozlarga xizmat.
7. **Ishlab chiqarish** — talab prognozi, xomashyo, quvvat, tannarx, ishlab chiqarish jadvali va sifat nazorati.
8. **Ombor va logistika** — zaxira, partiya, yetkazib berish, qaytarish va kuzatuv.
9. **Buxgalteriya va moliya** — hisob-kitob, kassa/bank integratsiyasi, debitor-kreditor, budjet va moliyaviy hisobotlar.
10. **Hujjatlar markazi** — shartnoma, hisob-faktura, buyurtma, dalolatnoma, tijorat taklifi va boshqa hujjat loyihalarini tayyorlash.
11. **Xodimlar va vazifalar** — ish jadvali, topshiriqlar, KPI, davomat va ichki jarayonlar.
12. **Hisobot va prognoz** — foyda, pul oqimi, savdo, ishlab chiqarish va xavf tahlili.

## Ishlab chiqarishdan oldingi savdo oqimi

1. AI bozor va mijoz talabini o‘rganadi.
2. Yetkazib beruvchilar va ishlab chiqaruvchilarni topib, narx, sifat, quvvat va muddatni solishtiradi.
3. Mahsulot g‘oyasi va iqtisodiy modelni rahbarga taqdim etadi.
4. Tasdiqlangan mahsulot uchun talab testi va oldindan buyurtma sahifasini yaratadi.
5. Mijozga mahsulot hali ishlab chiqarilmagani, taxminiy yetkazish muddati, bekor qilish/qaytarish shartlari va to‘lov qoidalarini aniq ko‘rsatadi.
6. Buyurtma va talab chegarasi tasdiqlangach, ishlab chiqarish rejasini tuzadi.
7. Ishlab chiqarish, sifat tekshiruvi, jo‘natish va yetkazib berishni kuzatadi.

Oldindan buyurtma faqat yetkazib berish imkoniyati, huquqiy talablar, qaytarish siyosati va to‘lov himoyasi tekshirilgandan keyin faollashtiriladi. AI mavjud bo‘lmagan mahsulotni omborda bor deb ko‘rsatmaydi.

## Raqobat tahlili

- Faqat ochiq va foydalanishga ruxsat etilgan ma’lumotlardan foydalanish.
- Raqobatchilarning ommaviy narxlari, mahsulot xususiyatlari, reklama xabarlari va bozor pozitsiyasini tahlil qilish.
- Maxfiy hisoblar, yopiq tizimlar, shaxsiy ma’lumotlar yoki kirish cheklovlarini chetlab o‘tmaslik.
- Soxta sharh, yolg‘on da’vo, spam yoki raqobatchiga zarar yetkazuvchi noqonuniy harakatlarni taqiqlash.

## AI agentlar

- Market Research Agent
- Product Discovery Agent
- Supplier & Procurement Agent
- Demand Validation Agent
- Pre-order & Sales Agent
- Marketing Agent
- CRM Agent
- Production Planning Agent
- Inventory & Logistics Agent
- Accounting Assistant Agent
- Document Preparation Agent
- HR & Operations Agent
- Finance & Risk Agent
- Executive Reporting Agent

Har bir agent faqat o‘ziga berilgan vakolat, ma’lumot va budjet doirasida ishlaydi. Barcha muhim harakatlar audit jurnaliga yoziladi.

## Texnik arxitektura — boshlang‘ich taklif

- Backend: Node.js + TypeScript (modulli API).
- Ma’lumotlar bazasi: PostgreSQL.
- Frontend: mobilga mos, yengil va responsiv web-ilova.
- Fon vazifalari: navbat (queue) va rejalashtirilgan workerlar.
- Fayllar: obyekt saqlash xizmati, hujjatlar versiyalari bilan.
- Integratsiyalar: Google va boshqa xizmatlarning rasmiy API/OAuth ruxsatlari; reklama, to‘lov, CRM, logistika va buxgalteriya tizimlari.
- Xavfsizlik: kompaniyalar ma’lumotlarini qat’iy ajratish, rollar va ruxsatlar, shifrlash, audit jurnali, zaxira nusxalari.
- Joylashtirish: avval sinov muhiti, keyin tasdiqlangan production muhiti.

## Ishlab chiqish bosqichlari

1. Talablar, foydalanuvchi rollari va xavfsizlik modeli.
2. Monorepo tuzilmasi, API, autentifikatsiya va kompaniyalararo ma’lumot izolyatsiyasi.
3. AI boshqaruv markazi va agentlar orkestratori.
4. Bozor tadqiqoti, mahsulot topish va yetkazib beruvchi katalogi.
5. Talab testi, oldindan buyurtma va CRM.
6. Marketing va reklama integratsiyalari.
7. Ishlab chiqarish, ombor va logistika.
8. Buxgalteriya yordamchisi va hujjatlar.
9. Sinovlar, xavfsizlik auditi va bosqichma-bosqich ishga tushirish.

## Ishlash qoidalari

- Hech qanday API kaliti yoki maxfiy ma’lumot GitHub'ga yozilmaydi.
- Har bir kompaniya faqat o‘z ma’lumotlarini ko‘radi.
- AI hujjat loyihasini tayyorlashi mumkin; qonuniy kuchga ega topshirish/imzolash vakolatli shaxs tasdig‘ini talab qiladi.
- Reklama xarajatlari va to‘lovlar limit hamda tasdiqlash bilan boshqariladi.
- Natijalar sinov va dalil bilan tekshiriladi; tekshirilmagan imkoniyat “ishlayapti” deb e’lon qilinmaydi.

---
**Loyiha holati:** 30 kunlik zavod rejalashtirish MVP kodi GitHub’ga qo‘shildi (`server.js`, `public/index.html`, `package.json`). Hozircha demo ma’lumotlar server xotirasida turadi; PostgreSQL, haqiqiy korxona ma’lumotlari, sensor/PLC/SCADA integratsiyasi va production deploy hali bajarilmagan. GitHub Actions orqali Node.js sintaksis tekshiruvi workflow’i qo‘shildi.


## Uzluksiz zavod va ta'minot zanjiri boshqaruvi

BIZNES AI korxonaning ishlab chiqarish faoliyatini imkon qadar 24/7 kuzatib, rejalashtiradi va uzilishlarning oldini olishga yordam beradi. Maqsad — zavodning xavfsiz ishlashini saqlagan holda, ishlab chiqarish, xomashyo xaridi, ombor va savdoni bir-biriga bog‘lash.

### 30 kunlik oldindan rejalashtirish

- AI har kuni va real vaqt rejimida ishlab chiqarish rejasi, buyurtmalar, ombordagi xomashyo, tayyor mahsulot, yetkazib berish muddatlari va uskunalar holatini kuzatadi.
- Keyingi 30 kun uchun xomashyo, ehtiyot qismlar, qadoqlash materiallari va tayyor mahsulotga ehtiyojni prognoz qiladi.
- Minimal zaxira va xavfsizlik zaxirasini hisoblaydi; yetishmovchilik yuz berishidan oldin xarid buyurtmasi loyihasini tayyorlaydi.
- Yetkazib beruvchilarning narxi, sifati, yetkazish muddati va ishonchliligini taqqoslaydi.
- Ishlab chiqarish quvvati, xomashyo kelish sanasi va mavjud buyurtmalarga qarab 30 kunlik ishlab chiqarish jadvalini tuzadi.
- Tayyor mahsulot bo‘yicha talabni oldindan shakllantiradi: mijozlardan buyurtma yoki talab tasdig‘ini yig‘adi, mavjud zaxira va kelajakdagi ishlab chiqarish partiyalarini alohida ko‘rsatadi.
- Xarid, ishlab chiqarish va sotuv rejalarini birgalikda hisoblab, pul oqimi va aylanma mablag‘ ehtiyojini oldindan ko‘rsatadi.

### Zavodning uzluksiz ishlashini kuzatish

- Uskuna va ishlab chiqarish liniyalarining holati, to‘xtash vaqti, ishlab chiqarish tezligi va rejadan chetlanishlarni kuzatish.
- Sensor/IoT, PLC, SCADA yoki mavjud korxona tizimlariga faqat ruxsatli va xavfsiz integratsiya orqali ulanish.
- Rejali texnik xizmat, ehtiyot qismlar va profilaktika muddatlarini oldindan eslatish.
- Xomashyo tugashi, uskuna nosozligi, sifat pasayishi, elektr/aloqa uzilishi yoki logistika kechikishi xavfini erta aniqlash.
- Muammo aniqlanganda mas'ul xodimga darhol ogohlantirish, sabab va xavfsiz choralar bo‘yicha tavsiya berish.
- Xavfsizlikka taalluqli nosozlikda tizim mustaqil ravishda uskunani ishga tushirmaydi yoki himoya blokirovkasini chetlab o‘tmaydi; favqulodda to‘xtatish va qayta ishga tushirish zavodning sertifikatlangan xavfsizlik avtomatikasi hamda vakolatli xodimlar nazoratida qoladi.

### Avtomatik xarid va sotuv vakolatlari

AI zaxira prognozi asosida xarid so‘rovi, yetkazib beruvchi taklifi, sotuv taklifi va buyurtma loyihalarini avtomatik tayyorlaydi. Oldindan belgilangan limit, tasdiqlangan yetkazib beruvchi va shartnoma doirasidagi kichik takroriy buyurtmalarni avtomatik yuborish imkoniyati bo‘lishi mumkin. Limitdan oshadigan xaridlar, yangi yetkazib beruvchi, kredit, avans, bank to‘lovi, ishlab chiqarish majburiyati va mijoz pulini qabul qilish inson tasdig‘ini talab qiladi.

### Boshqaruv panelidagi asosiy ko‘rsatkichlar

- Zavod holati: ishlayapti / ogohlantirish / to‘xtagan.
- Keyingi 30 kunlik xomashyo ehtiyoji va yetishmovchilik sanasi.
- Ombordagi xomashyo va tayyor mahsulot zaxirasi.
- Ishlab chiqarish rejasi va amaldagi natija.
- Uskunalar holati va rejalashtirilgan texnik xizmat.
- Kutilayotgan buyurtmalar, oldindan sotuv va yetkazish sanalari.
- Xaridlar, sotuvlar, tannarx, pul oqimi va xavf ogohlantirishlari.

**Muhim:** “Zavod hech qachon to‘xtamaydi” degan kafolat berilmaydi. Tizim uzilish ehtimolini kamaytiradi, erta ogohlantiradi va tiklanishni tezlashtiradi; elektr, uskuna, xomashyo, xavfsizlik va inson omiliga bog‘liq xavflar baribir mavjud.

