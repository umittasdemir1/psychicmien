# Bildirimler planı (telefon ve bilgisayar bildirimi)

Durum: site tarafı **canlıda** (2026-12-24, #54). Bu plan panelin **WizyClub → Bildirimler** sayfası ve sonrası için (#56).
1. aşama yayında (2026-12-24); 2. aşama müşteriler bildirimi açmaya başlayınca. **[Sen]** = senin kararın ya da işin, **[Ben]** = Claude.

## Bugün ne var

- Müşteri sitede menü → Bildirimler'den açar; indirim ve kupon, günlük burcu (yerel saatiyle 09:00), kendi sipariş haberleri.
- Panelde: elle ve planlı gönderme, 5 dile çeviri, hedef kitle, otomatikleri açıp kapama, gönderilen ve açan sayısı.
- İndirim ve kuponda oran büyük görselde ve sağdaki küçük resimde, Kuponlarım'daki yazıyla. Diğerlerinde Android'de sağ taraf boş.
- Gerçek telefonda görüldü (2026-12-24): iki görsel, dokununca doğru sayfa, "Açan" sayacı.

Değiştiremediklerimiz: bildirimin üstündeki "wizyclub.com" ve ad satırının boyutu, rengi (Chrome ve Android belirler);
iPhone'da görsel çıkmaz.

## 1. aşama: yanlış gönderimi önlemek (önce bu)

- [x] 1.1 **[Ben]** **Kısa başlıklar:** Paneldeki hazır indirim başlıkları sitedekilerle aynı olur ("%50 indirim başladı"); kupon
      ve diğer uzun başlıklar da kısalır.
- [x] 1.2 **[Ben]** **Telefon önizlemesi:** Yazdıkça bildirimin kapalı ve açık hali, seçilen dilde, indirim görseliyle. Telefonun
      kendi görünüşü markaya göre biraz değişir.
- [x] 1.3 **[Ben]** **Deneme öne çıkar:** "Yalnız bana gönder", "Gönder"in yanında. E-posta kutusu kalır.
- [x] 1.4 **[Ben]** **Sıklık uyarısı:** Son 24 saatte aynı kişilere bildirim gittiyse ikinci basıştan önce söyler; engellemez.
- [x] 1.5 **[Ben]** **Biten indirim ve kupon:** Planlı bildirimin saati geldiğinde indirim ya da kupon bitmişse gitmez, listede
      "Süresi bitti" yazar.
- [x] 1.6 **[Ben]** **Sütun adı:** "Giden" → "Gönderilen" (telefonda göründüğünü değil, yola çıktığını sayar).
- [x] 1.7 **[Ben]** **Elle gönderilen "Burç yorumları" kalkar;** her sabah 09:00'daki otomatik kalır.

Bitti sayılır: testler geçer; panelden "Yalnız bana gönder" yalnız senin telefonuna gelir; önizleme gelenle aynı sözleri gösterir.

## Zil ikonu (#57)

- [x] **[Ben]** Üst çubukta zil, okunmamış sayısı, yan panelde liste, altında bildirim ayarları (2026-12-24).
- [x] **[Ben]** Eşit boy satırlar, bütününü açan pencere, sil ve okunmadı (telefonda kaydırınca, webde fareyle), konuya göre 1:1 resimler (2026-12-24).
- [x] **[Ben]** Ayarlar: her tür ayrı düğme (indirim, kupon, yenilik, sipariş, günlük burç); üyede Profil → İletişim tercihleri, üye olmayanda küçük pencere (2026-12-24).
- [ ] **[Sen + Ben]** İçeriği: neler görünsün, sıra, sözler, kaç gün dursun (şimdi 30 gün, en çok 20; süresi biten teklif çıkmaz).
- [ ] **[Ben]** Dokununca açılmama (#55): Chrome "sayfayı aç" isteğine cevap vermiyor. `public/sw.js` ve `pushOpened`'daki
      geçici adım kaydı (`trace`) sebep bulununca kalkar.

## 2. aşama: müşteriler bildirimi açmaya başlayınca

- [ ] 2.1 **[Ben]** **Müşterinin yerel saati:** "Herkese kendi saatiyle 19:00'da" seçeneği. Bugün herkese aynı anda gider;
      Amerika'da gece yarısına düşebilir.
- [ ] 2.2 **[Ben]** **"Son gün" bildirimi:** İndirim ya da kupon bitmeden önce kendiliğinden hatırlatma; panelden açılıp kapanır,
      başta kapalı.
- [ ] 2.3 **[Ben]** **Daha çok kişi açsın:** Sitede bildirimin nerede önerileceğine bakılır (sipariş sonrası, burç sayfası,
      kuponlar). Kendiliğinden soru çıkmaz (bugünkü kural).

## 3. aşama: gerek olursa

- [ ] 3.1 **[Ben]** **Tekrar kullan, düzenle:** Eski bildirimi kopyalama, planlı olanı düzeltme (bugün yalnız iptal).
- [ ] 3.2 **[Ben]** **Otomatiklerin sayıları:** Burç, kupon ve "Okuman hazır"dan kaç tane gittiği ve açıldığı.
- [ ] 3.3 **[Ben]** **"Yalnız şu dilde"** ayarı "Öbür dilleri gör ve düzelt"in içine taşınır.

Kuponların kendiliğinden verilmesi (bekleyen sepet, doğum günü, uzun süredir gelmeyen üye) ayrı iş: #27.

## Senin kararların

1. ✓ 1. aşamanın yedi maddesi olduğu gibi yapıldı (2026-12-24).
2. **[Sen]** İndirim başlayınca kendiliğinden giden bildirim açılsın mı? Şu an kapalı; öneri: açılsın (panel → Bildirimler → "İndirim başladı").
3. ✓ Haftada en çok 2 kampanya bildirimi; aşınca panel uyarır, engellemez (`WEEKLY`).

## Denemesi kalanlar (#55)

- [ ] **[Sen]** Dottie: Hesap → Bildirimler → "Bu cihazda aç"; eşinin telefonunda da aynısı.
- [ ] **[Sen]** Telefonun ayarlarında Dottie'nin bildirim sesi "DottieKasa".
- [ ] **[Sen]** WizyClub: menü → Bildirimler'de günlük burcu işaretle; ertesi sabah 09:00'da gelmeli.

## Teknik notlar (Claude için)

- Panel: `src/lib/wizy/{push,push-words}.ts`, `src/app/(dashboard)/wizyclub/notifications/`, `tests/push.test.ts` (panel D76).
  Buradaki eş: `api/src/{push,push-words}.ts`. `saleTexts()` ile `saleWords()` aynı sözleri taşır.
- 1.5: `offOf()` (api/src/push.ts) indirimi ve kuponu gönderirken zaten okur, ama kuponun `expires_at`'ine bakmaz; o da eklenir.
  Yeni durum `expired`: panel bunu `STATUS`'ta bilmezse sayfa bozulur, bu yüzden **önce panel, sonra API** yayına girer.
- 1.2: görseller `https://wizyclub.com/push/off/{p50|p50-tr|d5}[-s].png`; panelin CSP'si dış resme izin veriyor mu bakılır.
- 1.4: `push_campaigns`'te son 24 saatte `sent`, `test` olmayan satır; migration gerekmez.
- 2.1: `push_subs.tz` var. Bir kampanya saat dilimlerine bölünerek gider; tek `cursor` yetmez, migration gerekir (panelin
  `tests/fixtures/wizyclub-schema.sql`'i de).
- Panelin yayını elle: `npm run cf:deploy` (panel reposu), kullanıcının onayıyla.
