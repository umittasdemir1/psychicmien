# WizyClub — plan (tek sayfa)

Son güncelleme: 2026-12-26. Açık işlerin hepsi burada, öncelik sırasıyla. Bir iş bitince `[x]` olur; bitenler ayda bir
en alttaki "Bitenler" bölümüne taşınır. Ayrıntılar bağlantılı dosyalarda; kararlar ve sitenin durumu `docs/STATUS.md`.
**[Sen]** = senin kararın ya da işin, **[Ben]** = Claude.
**#numara** = işin [ISLER.md](ISLER.md)'deki numarası (kısa liste, kullanıcı oradan takip eder); iki dosya birlikte güncellenir.

Ayrıntı dosyaları: [Ödeme (ilk aşama)](docs/WHOP-PLAN.md) · [Ödeme: sıradakiler](docs/WHOP-NEXT-PLAN.md) ·
[Üyelik](docs/UYELIK-PLAN.md) · [Bildirimler](docs/BILDIRIM-PLAN.md) · [SEO / GEO](docs/SEO-GEO.md) · [Durum ve kararlar](docs/STATUS.md)

---

**Ödeme denemeleri (Ümit, 2026-12-25):** deneme ortamında (Whop sandbox) yapılabilen her şeyi **[Ben]** orada denerim; kural ve sınırları `AGENTS.md`'de.
Sıradaki: #35 ilk yenileme (1 Ocak 2027). Orada denenemeyenler: #7 canlı anahtarın iade yetkisi, #20 gerçek kesinti, #22 Apple/Google Pay.

## 1. Şimdi: senin kararların

- [x] #2 **[Sen]** (2026-12-25) Abonelik kararları: `docs/ABONELIK-PLAN.md`, bölüm 0 (Free / Plus / Premium, taslak 2026-12-25). Eski not: fiyat (öneri aylık 10 $), haftada kaç soru, deneme süresi; haftalık soru e-postayla mı,
      sitede üye formuyla mı (üyelik artık hazır). [Ödeme-sonraki 0.1–0.2]
- [x] #3 (2026-12-25: WELCOME10: %10, ilk alışveriş, kişi başı bir kez, indirimin üstüne, süresiz.) **[Sen]** İlk kampanya kuponları: panelde WizyClub → İndirimler → Yeni kampanya. [Ödeme-sonraki 0.4]
- [x] #4 (2026-12-25: Beş dilde davet sorusu (`readings.heading`).) **[Sen]** Okumalar sayfasının H1'i ("Tarot ve fal yorumları") ana sayfadaki gibi davet cümlesi olsun mu.

## 2. Ödeme: sepeti doğrulamak (önce bu)

- [x] **[Sen]** Sepetle (birden çok okuma) küçük gerçek ödeme ve iade (2026-12-21). [Ödeme-sonraki 0b.1]
- [x] **[Ben]** Whop'ta satırlar okunaklı (2026-12-21): her satır okumanın adı, adedi, ara toplamı ve indirimi; yanıtlar
      metadata'da numaralı (`1_name`, `1_questions`…). Ama ödenmiş **iki farklı okumalı** sepet yok: WS5ZFBGP tek okuma
      (×1); ×3'lük deneme ödenmemiş (open). [0b.1]
- [x] #1 (2026-12-25, Whop deneme ortamında; gerçek para geçmedi) **[Sen]** İki farklı okuma (birinden 2 adet) ve bir okumaya bağlı indirim kodu ile küçük gerçek ödeme, sonra iade.
      **[Ben]** Whop'ta satırlar ve kodun karışık sepette nasıl uygulandığı. [0b.1, 0b.2]
      Sonuç: kod yalnız bağlı olduğu okumanın satırından düşer; okumaya özel indirim Whop fiyatını taşır (8,75 → 7,00 $); boş bırakılan soru "Blind"
      gider; reddedilen karttan sonra aynı formda başka kartla ödenir; iki kez gelen olay tek sipariş, iki kez basılan iade tek iade. Avro ile ödenince
      toplam 1 sent oynayabilir (sayfa 28,87, Whop 28,88). Whop'un kendi form yazıları: "kart reddedildi" satırı Türkçe formda da İngilizce;
      e-postadan sonra açılan Whop giriş kodu penceresini kapatan bir ayar belgelerinde yok.
- [x] #64 **[Ben]** (2026-12-24) 26 okumanın adı, alt satırı, açıklaması ve etiketleri beş dilde yeniden yazıldı (Google önerilerinden kelimeler); her biri ayrı arama
      niyeti, cevapla başlayan açılış (sayfanın arama açıklaması), sorular, "hangi fal sana uygun". Kurallar: `docs/SEO-GEO.md` → "Reading texts".
- [x] #63 **[Ben]** (2026-12-24) Her adet 3 soru daha ve bir okuma boyu daha uzun metin; bir okumadan en çok 3 adet (`src/scripts/questions.js`,
      panel kararı D79). Soru metni en çok 2048, ikinci kişi 512 karakter: 4 satır Whop'un 40 alanına sığar.
- [x] **[Ben + Sen]** (2026-12-24) Ödemesiz deneme siparişi: sahte Whop cevabıyla gerçek kod yolundan sipariş, bildirimler, Telegram, e-postalar,
      okuma, teslim, iade talebi, iade: hepsi geldi; kayıtları silindi. Ödeme sayfası, kart, Whop'un makbuzu ve panelin iade emri #1'de.
- [x] #19 **[Ben]** Telefonda sepet paneli ve ödeme sayfası (iPhone Safari, Android Chrome). [0b.3] *(26 Aralık 2026: iPhone ve Android motorlarında baştan sona denendi, bulunanlar düzeltildi; gerçek telefonda son bakışı sen yaptın)*
- [x] #5 **[Sen + Ben]** (2026-12-25) Tek e-posta bizden: sipariş ve üyelik ödemesi e-postalarında "Ödeme bilgileri" (`api/src/receipt.ts`), yenilemeden bir gün önce hatırlatma (`soon`, `membership-mails.ts`). Whop'un bütün müşteri e-postaları kapalı (Whop paneli → Settings → Checkout → Member emails → All emails; API anahtarı değiştiremiyor), sandbox ve canlıda. Sandbox ödemesinde makbuz gelmediği görüldü. [Ödeme 4A]
      Deneme ortamı gerçekten e-posta gönderiyor (giriş kodu hello@'a geldi, 2026-12-25): orada hello@ ile bir ödeme yap, kutuya bak.
- [x] **[Ben]** (2026-12-22) Teslim e-postası 5 dilde, noreply@mail.wizyclub.com'dan; sipariş e-postaları orders@'a.
- [ ] #20 **[Ben]** İlk hafta: siparişler, reddedilen ödemeler, itirazlar, Whop'un gerçek kesinti oranı. [Ödeme 5.6] 28 Aralık: gerçek satış ve itiraz yok; yalnız 18-20 Aralık denemeleri (7 ödeme, 3'ü geçti). Kesinti 1,20 $'da 0,45 $, 2,40 $'da 0,47-0,50 $; gerçek oran ilk normal satışta.

## 3. Üyelik (canlıda) — [docs/UYELIK-PLAN.md](docs/UYELIK-PLAN.md)

- [x] **[Sen]** (2026-12-22) Canlıda gerçek telefonlarla dene, uygulama olarak yükleme dahil (iPhone + Android; e-posta ve Google ile kayıt, giriş, çıkış, silme;
      Arapça); gördüğünü yaz. [Üyelik 6.3]
- [x] #21 **[Ben]** (2026-12-28: 20 Aralık'tan beri API'de hata yok, D1 kullanımı küçük, kod e-postaları gelen kutusunda; gönderilen e-posta sayısı okunamadı, anahtarın yetkisi yok) İlk hafta günlük kontrol: D1 kullanımı, gönderilen e-posta sayısı, başarısız girişler, Turnstile'ın
      engellediği istekler; kod e-postalarının Outlook/Hotmail'de spama düşmesine yeniden bakış. [Üyelik 6.5]
- [x] #31 **[Ben]** (2026-12-26) "Verilerimi indir" (`GET /me/export`, `api/src/export.ts`): hesap penceresinde, JSON dosyası. [Üyelik 3.5]
- [x] #32 **[Ben]** (2026-12-26) API için otomatik testler (kod süresi, deneme sınırı, Google state, başka site, silinmiş hesap): `api/tests/account.test.ts`; her API yayınından önce çalışır. [Üyelik 3.7]
- [x] #33 **[Ben]** Kullanım Şartları'na hesap maddesi (gerekirse; gizlilik politikası hesapları anlatıyor). *(26 Aralık 2026)*
- [x] **[Ben]** Menüde Siparişler / Sepet / Kuponlarım (yalnız D1'de) yayında (2026-12-20): Whop webhook'u (tüm olay
      türleri; kaydı sen açtın, API anahtarının yetkisi yoktu), `WHOP_API_KEY` ve `WHOP_WEBHOOK_SECRET` Worker'da, iki
      eski test ödemesi siparişlere yazıldı.
- [x] **[Sen]** Canlıda üye olarak bir ödeme ve iade (2026-12-21): sipariş hesaba bağlandı, iade Whop'tan; webhook 1 sn içinde "İade edildi" yazdı.
- [x] **[Ben]** Siparişlerim bir sayfa (2026-12-21, yayına çıkınca): `/[lang]/orders/` (kartlar; `?id=` ile tek sipariş:
      durum ve anlamı, okumalar, gönderilen bilgiler, ödeme, kabul edilen politikalar, yardım). Webhook gönderilen
      bilgileri ve ödeme yöntemini D1'e yazar; bilgiler her gece, ödemeden 30 gün sonra silinir (cron). "İade talep et":
      neden + not → D1 `refund_requests` + `orders@wizyclub.com`'a e-posta; iade gelince talep kendiliğinden kapanır.
      Menüdeki Siparişler satırı bu sayfaya gider. Yerel önizleme: `?demo=1`.
- [x] #54 **[Ben]** Telefon bildirimleri (2026-12-24): Web Push, D1 `push_*` (migration 0019), `api/src/push.ts` dakikada bir gönderir;
      sitede menü → Bildirimler, burç sayfası, teşekkür sayfası; panelde WizyClub → Bildirimler (elle, planlı, otomatik). Panelin kendi
      bildirimleri (Dottie) ayrı: panel kararı D75, D76.
- [x] #55 (2026-12-25: Kullanıcı tamam dedi.) **[Sen]** Bildirim denemeleri. WizyClub gerçek telefonda çalıştı (2026-12-24): oran görselleri, dokununca doğru sayfa,
      "Açan" sayacı; iki Worker'ın dakikalık kayıtları hatasız. Dottie kullanıcının telefonunda "DottieKasa" sesiyle geldi. Kalan: eşinin telefonu,
      WizyClub'da günlük burcun sabah 07:30'da gelmesi. Kapalı uygulamayı
      bildirimdeki "Aç" düğmesi açıyor (kullanıcı denedi, 2026-12-24).
- [x] #56 **[Ben]** (bitti 2026-12-24) Panelde Bildirimler: üç aşama da yapıldı, [docs/BILDIRIM-PLAN.md](docs/BILDIRIM-PLAN.md).
- [x] #66 **[Ben]** (2026-12-25) Sabah burç bildiriminin kendi metni (kullanıcının kararı): üyeye adıyla, misafire burcuyla; başlık en çok 40, gövde en çok 65 karakter, o günün yorumundan, beş dilde (`push`, `scripts/generate-horoscopes.ts`); ikinci bir okuma saçma ya da anlaşılmaz olanı eler, geçemeyen burca o gün bildirim gitmez.
- [x] #57 **[Sen + Ben]** Zil ikonu wizyclub.com'un üst çubuğunda, sepet gibi okunmamış sayısıyla (2026-12-24). İlk hali yapıldı: *(2026-12-26: kullanıcı onayladı.)*
      üyeninki hesabından, üye olmayanınki o tarayıcıya gelenler; açınca okunmuş sayılır. İkinci hali (2026-12-24): eşit boy satırlar, bütününü açan pencere, kaydırınca sil ve okunmadı,
      konuya göre resimler. Bildirim ayarları iletişim tercihlerine taşındı, her tür ayrı düğme.
      Kalan: kullanıcının bakması.
- [x] #58 **[Ben]** (yayınlandı 2026-12-25) Gizlilik politikasında telefon bildirimleri yok: cihaz adresi, dil, saat dilimi, seçilen burç, okunma zamanı (5 dil).
      Otomatik kuponlar da eklenecek (#27): doğum tarihi doğum günü koduna, sepetin son değiştiği an bekleyen sepet koduna kullanılır.
      Kullanıcının kararı (2026-12-24): politika en sonda, hepsi bir arada; o zamana kadar sorma.
- [x] #61 **[Ben]** Uygulama kurulumlarının sayımı (sonra): uygulama bir cihazda ilk açıldığında bir kez sayılır (iPhone kurulumu haber vermez); *(2026-12-26: `installs` (0033), `api/src/app.ts`: rastgele cihaz numarası, tür, dil, üye; panelde Üyeler.)*
      üyede ilk açılış tarihi ve cihaz türü, panelde toplam / üye / cihaz. Üye olmayanın kim olduğu bilinemez. #58'e de girer.
- [x] #59 **[Ben]** (bitti 2026-12-24) Menüde "Uygulamayı indir": tarayıcının kurma penceresi, olmayan yerde adımlar (`AppDialog.astro`).
- [x] #60 **[Ben]** (bitti 2026-12-24) Açılıştan 5 sn sonra sağ üstte uygulama kartı, ekran görüntüleriyle (`AppCard.astro`).
- [ ] #62 **[Sen + Ben]** Gelecek planı (kullanıcı, 2026-12-24): Roamless üzerinden +1 ABD telefon numarası; müşteri destek aramaları, SMS ve
      doğrulama işlemleri için. WhatsApp Cloud API ayrıca değerlendirilecek.
- [x] #38 **[Sen + Ben]** Facebook ve Microsoft ile giriş (ücretsiz; Facebook için Meta geliştirici uygulaması). Microsoft açık (2026-12-28; uygulama, panelin Outlook hesabının Azure'unda, portal.azure.com'dan girilir; secret en geç 24 ayda yenilenir). Facebook'tan vazgeçildi (kullanıcının kararı, 2026-12-28): Meta yayın için işletme doğrulaması ve belge istiyor; kod duruyor, düğme kapalı: `META-KAYIT.md`. [Üyelik 7.4]
- [ ] #78 **[Sen + Ben]** Microsoft client secret'ını bitmeden yenile (28 Aralık 2026'da alındı, en fazla 24 ay). Kesin tarih not edilmedi: portal.azure.com → Uygulama kayıtları → WizyClub → Sertifikalar ve gizli diziler → Süre sonu. Yenisi `.env.local` ve Cloudflare'a (`wizyclub-api`, `MICROSOFT_CLIENT_SECRET`).

## 3b. WizyClub paneli (thedottiefamily.com içinde) — öncelikli

Kullanıcının kararı (2026-12-21): WizyClub'ın yönetimi panelde. Sağ üstteki WizyClub düğmesi paneli **WizyClub
moduna** çevirir (sekmeler WizyClub'ınki olur, tekrar basınca Etsy paneline dönülür); panelin stili aynı kalır.
Ürünler artık Etsy'den çekilmez: sitenin kataloğu panelden yönetilir, **Etsy'den tamamen ayrı** (Etsy'den yalnız
yorumlar okunur). Panel `wizyclub` D1'ine bağlı (`WIZY`); şema ve migration'lar bu repoda (`api/migrations/`).
Panelde karar: D66 (`umittasdemir1/etsy`, `docs/decisions.md`).

- [x] **[Ben]** 1. aşama kodu (2026-12-21, panel `cbee679`): WizyClub düğmesi ve modu; Genel bakış (30 gün ciro,
      bekleyen iade, üyeler), Siparişler (filtre, arama; tek sipariş: okumalar, gönderilen bilgiler, ödeme), İade
      talepleri (iki dokunuşla tek tuşla iade Whop'tan, reddet), Üyeler (sipariş, harcama). Test + build geçti.
- [x] **[Ben]** 1. aşama yayında (2026-12-21): panele `WHOP_API_KEY` secret'ı, `npm run cf:deploy` (sürüm 1d237d71).
- [ ] #7 **[Sen]** Panelde WizyClub düğmesine bas, dört sayfaya bak; gördüğünü yaz. İlk gerçek iadede "İade et" düğmesini dene
      (iade kodu deneme ortamında çalıştı, 2026-12-25; canlı anahtara `payment:manage` izni aynı gün eklendi ve para oynatmadan doğrulandı).
- [x] **[Ben]** İndirimler ve kuponlar (2026-12-21, panel D67): mağaza indirimi tek yerden (panel → `sales` → eşitleme
      `sale.json` + Whop fiyatları birlikte; Etsy'den ayrı); kupon kampanyaları: herkese açık kod ya da gruptaki her üyeye
      tek kullanımlık kendi kodu (sepet, favori, yeniden gel, hoş geldin, doğum günü, teşekkür, özür, pazarlama), yüzde ya
      da tutar, bir okumaya ya da bütün sepete, süre / sınır / kişi başı / ilk alışveriş; kampanya sayfasında kodlar,
      sipariş ve ciro, bitirme. Sitede `?code=` bağlantısı ödemede kendiliğinden uygulanır; üyenin kodu hemen çalışır.
- [x] **[Ben]** Kupon türü (2026-12-21, D67 6): "İndirimin üstüne eklenir" ya da "Tam fiyattan düşülür" (her okumaya
      ikinci, tam fiyatlı Whop planı; ödeme kodu yalnız indirimli fiyattan iyiyse alır). Okumayı 1 $'ın altına düşüren kod
      için panelde bir kez uyarı. Kuponlarım'da büyük kırmızı indirim yazısı ve türü; ödemede kodun altında türü.
      `npm run coupon` kaldırıldı. Whop eşitlemesinin 20 Aralık'tan beri sessizce çöktüğü bulundu ve düzeldi.
- [x] **[Sen + Ben]** "Siteye gönder" anahtarı (2026-12-21): `GITHUB_SYNC_TOKEN` (yalnız psychicmien, Actions) `.env.local`'da
      ve panelde; ilk çalıştırma başarılı (indirim %20 aynı, Whop eşitlemesi artık çökmüyor, süresi dolmuş kodlar listeden çıktı).
- [x] #27 **[Ben]** (2026-12-24, panel D81) Otomatik kuponlar: `coupon_rules` (migration 0026), panelin dakikalık cron'u 10 dakikada bir verir
      (`src/lib/wizy/auto-coupons.ts`): 24 saat bekleyen sepet (`users.cart_at`), doğum günü, 60 gündür gelmeyen. E-posta (5 dil) yalnız bülten
      listesindekilere, çıkış bağlantısıyla; herkes kodu hesabında, zilde ve izin verdiyse bildirimde görür.
- [x] #65 (2026-12-25: Üçü de açıldı (sepet %10, doğum günü %25, uzun süre %20).) **[Sen]** Panel → İndirimler ve kuponlar → Otomatik kuponlar: tutarlara bak, istediğini aç (üçü de kapalı).
- [x] **[Ben]** Ürünler, 1. aşama (2026-12-22, panel D68): `wizyclub` D1'inde `products`, `product_texts` (5 dil),
      `product_images` (migration 0011); Etsy'deki 26 okuma bir kez aktarıldı (aynı id'lerle: sayfalar, sepetler, favoriler,
      siparişler, Whop planları aynı). Site ürünleri D1'den okur (`sync-products.ts` → `src/data/shop/products.json`), çeviri
      D1'de (`translate-products.ts`, yalnız İngilizcesi değişenler), Whop fiyatları aynı dosyadan; Etsy'den artık yalnız
      yorumlar ve mağaza bilgisi. Panelde WizyClub → Ürünler: liste, düzenleme, yeni okuma; kayıt siteyi eşitler.
- [x] **[Ben]** Kendi ürün kodlarımız (2026-12-22, panel D69): her okumanın SKU'su `WZ` + konu + yöntem + sıra (Etsy'deki
      PM düzeni, aktarılanlar aynı rakamlarla: PM110008 → WZ110008), rakamları okumanın kodu (110008): D1, sepet, favori,
      sipariş, kupon, Whop. Sayfa adresi `/readings/love-tarot-reading-110008/`; eski adresler 301 ile yeniye. Etsy
      numarası yalnız yorumları bağlamak için gizli. Panelde adın altında SKU; yeni okumada konu + yöntem seçilir.
- [x] #8 **[Sen]** (bitti 2026-12-24) Panelde WizyClub → Ürünler'e bak; bir okumanın metnini ya da fiyatını değiştirip "Kaydet ve siteye gönder"i dene.
- [x] **[Ben]** Ürünler, 2. aşama (2026-12-22): resim yükleme. R2 kovası `wizyclub-products`, img.wizyclub.com; panelde
      "Resim yükle" (tarayıcı 1140/794/570 ve 300 kare boyutları yapar), Sola / Sağa / Sil, ilki kapak. Aktarılan 26 okumanın
      104 resmi de R2'ye taşındı (2026-12-22); artık hiçbir resim Etsy'den gelmiyor.
- [x] **[Ben]** Ürünler → "Hızlı düzenle" (2026-12-22): listede ad ve fiyat yerinde düzenlenir, satırdan çıkınca kendiliğinden
      kaydedilir (dönen halka, sonra tik); her kayıt siteyi eşitler.
- [x] (2026-12-25, #28'in ilk yarısı) Okumaya özel form: 12 hazır form (`forms`, migration 0028), panelde "Müşteriye sorulacaklar"; numaralı soru kutuları.
- [x] #28 **[Ben]** (2026-12-25) Okumaya özel indirim: panelde Yeni indirim → Okuma (`sales.product_id`, migration 0029); mağaza indirimiyle çakışırsa düşük fiyat geçerli.
- [ ] #67 **[Ben]** (~2027-01-20) Türkçe okuma sayfalarının Google başlık ve açıklamaları: 24 Aralık metinlerinin Search Console rakamlarına bak, zayıf kalanları yenile. [SEO-GEO, "Reading texts"]
- [x] **[Ben]** (2026-12-22) Teslim durumu (Hazırlanıyor / Teslim edildi) panelden üyenin sipariş sayfasına; teslim e-postası 5 dilde.
- [x] #29 **[Ben]** (2026-12-26) Panelde WizyClub → Ödemeler (Whop'tan canlı okunur: kesinti, vergi, eline kalan, reddedilenler nedeniyle,
      itirazlar), siparişte kesintinin dökümü; WizyClub siparişleri Etsy'nin Genel bakış ve Analiz sayfalarında (panel D88).
- [ ] #30 **[Ben]** Müşteriler: WizyClub üyesi Etsy müşterisiyle e-postadan eşlenir (müşteri kartında "WizyClub üyesi"),
      ortak e-posta çıkış listesi.

## 3c. Etsy bağımlılığını sıfırlamak — bitti (kullanıcının kararı, 2026-12-22)

Site Etsy'ye hiçbir şeyle bağlı değil: API çağrısı, bağlantı, resim, ad, kod yok. Alt bilgideki Etsy marka notu da
kalktı (kullanıcının kararı, 2026-12-22).

- [x] **[Ben]** Ürün kodları (WZ SKU), sayfa adresleri, 301 yönlendirmeler; canonical/hreflang kendi adreste.
- [x] **[Sen]** Yorumlar: Etsy'deki 576 yorum (müşterinin kısa adıyla) ve Mien'in fotoğrafı bir kez çekildi, kalıcı
      tutulur (D1 `reviews`, `src/assets/about/mien.webp`); Etsy API'si bir daha çağrılmaz. Etsy'nin şartlarının taze ya
      da silinmiş veri istediği bilinerek kullanıcının kararı.
- [x] **[Ben]** Satın al düğmesi Etsy'ye hiç gitmez; Whop fiyatı tutmayan kısa anda sayfa "birkaç dakika sonra" der.
- [x] **[Ben]** Arama motoru bilgisi: teklif ve ürün kendi sayfamızda, SKU `WZ…`, `sameAs`'ta Etsy yok; okuma sayfalarının
      açıklaması "WHAT'S INCLUDED" gibi başlık değil, okumayı anlatan cümle (130 sayfa).
- [x] **[Ben]** Ana sayfa: puan kendi yorum tablomuzdan, fotoğraf kendi dosyamız, Etsy'ye giden "Tüm yorumlar" kalktı.
- [x] **[Ben]** Etsy eşitlemesi kalktı (`sync-etsy.ts`, `src/data/etsy/`, panel D1'inden isim okuma, GitHub'daki Etsy
      anahtarları); iş `sync-shop.yml` oldu (panelin "Siteye gönder"i de). `products.etsy_listing_id` / `etsy_url` silindi.
- [x] **[Ben]** Kod ve metin: `src/lib/shop.ts`, `imageSized`; 26 okumanın açıklaması 5 dilde "Etsy mesajları" yerine
      "e-postayla"; teslimat politikasından pazaryeri maddesi çıktı; Etsy'ye ait arayüz metinleri kalktı.
- [ ] #17 **[Ben]** Search Console'da yeni adresler ve yönlendirmeler (2026-12-23'te bakıldı: dizin raporu
      hâlâ 18 Aralık'a ait, adresler 22'sinde değişti; ~30 Aralık'ta yeniden). Eski adresler 301 ile yenilerine gidiyor.
- [x] #34 Yapılmadan kapandı (kullanıcının kararı, 2026-12-27): sitenin kendi yorumları olmayacak, bu yüzden arama motoru için yıldız (aggregateRating) da eklenmez.

## 3d. Telegram botu: WizyClub'ı da yönetir — öncelikli (kullanıcının kararı, 2026-12-22; panelde D70)

Paneldeki aynı bot; her WizyClub mesajı "WizyClub" diye başlar, okumalar `WZ…` koduyla.

- [x] **[Ben]** Yeni sipariş ve iade talebi bildirimi (dakikalık iş, "Panelde aç" düğmesi).
- [x] **[Ben]** Asistan WizyClub'ın her şeyini görür: siparişler, üyeler (favori, sepet, kupon), okumalar (5 dil), indirim ve
      kuponlar, dönem karşılaştırması, serbest sorgu. Etsy ile WizyClub'ı ayrı söyler, toplamaz. Kişisel veriler (e-posta,
      doğum tarihi, siparişteki cevaplar, iade notu) gizlilik politikası değişene kadar kapalı.
- [x] **[Ben]** Asistan iş yapar, her biri **Onayla** düğmesiyle: okuma hazırlama ve güncelleme (çeviri ve siteye gönderme
      kendiliğinden), fiyat, indirim başlat/durdur, kupon kampanyası, iade (Whop) ve iade talebini reddetme.
      Yeni okuma taslak olarak açılır; resmi panelden eklenir.
- [x] **[Ben]** Bot kişiye özel kupon da verir (üyenin adı, kullanıcı adı ya da yazdığın e-posta); biten bir kuponun adı
      yeniden kullanılabilir (kuponlar Whop'un seri numarasıyla tutulur, migration 0014). Site telefona uygulama olarak yüklenir.
- [x] **[Sen]** (2026-12-22) Bottan dene: bir okumanın fiyatını değiştirt, sonra geri aldır; bir kupon yaptır, sonra bitirt.
- [x] **[Ben]** WizyClub siparişlerinde ChatGPT okumayı yazar, Etsy'deki gibi (panelde D71): Telegram'da kopyalanacak metin,
      Türkçesi, PDF, "Müşteriye gönderdim", "Yeniden yazdır", nota göre yeniden yazma, hatırlatma; WizyClub sipariş
      sayfasında okuma bölümü. Okuma müşterinin sitedeki dilinde gider (PDF yalnız İngilizce ve İspanyolcada).
      22 Aralık'tan önceki siparişler kendiliğinden yazılmaz, sipariş sayfasında "Okuma yaz" ile yazılır.
- [x] #9 **[Ben]** (2026-12-24) Panel → Okumalar → WizyClub: kapanış metni, COMEBACK25VIP (%25) ve türe göre öneriler kaydedildi; öneri linki müşterinin dilinde açılır (panel D80).
- [x] **[Ben]** Okumanın müşteriye e-postayla teslimi, 5 dilde (panelde D72): Telegram'da "📧 Müşteriye gönder" (ikinci
      dokunuşla), panelde "E-postayla gönder"; okuma müşterinin dilinde e-postanın içinde, İngilizce ve İspanyolcada PDF ekli.
      Hepsi gidince sipariş sitede "Teslim edildi".
- [x] **[Sen]** (2026-12-22) Test siparişiyle okuma e-postası denendi: orders@ ve Hotmail'e geldi (Hotmail birkaç dakika geç).
- [x] **[Ben]** Sipariş e-postaları: müşteriye sipariş onayı, iade talebi alındı, iade yapıldı, iade talebi reddedildi (5 dilde);
      orders@wizyclub.com'a yeni sipariş, iade, itiraz, okuma yazılamadı, teslim sözü geçti. Her biri bir kez gider.
- [x] #6 (2026-12-25: deneme ortamındaki ödemede gerçek sipariş koduyla ikisi de doğru yazıldı; kutuya ulaşması 2026-12-24 deneme siparişinde görüldü) **[Sen]** Gerçek ödemede orders@'a "Yeni sipariş" ve müşteri adresine "Siparişin için teşekkürler" gelsin.
- [x] **[Ben]** (2026-12-22) Asistan WizyClub'ın kişisel verilerini de görüyor (`WIZY_PERSONAL` açık, panel D73; sahibin kararı).
- [x] #40 **[Sen + Ben]** (yayınlandı 2026-12-25; panel WizyClub okumalarını 30 gün sonra siler (D83)) **Son adım:** gizlilik politikasına (5 dil) yapay zekâ hizmeti maddesi (asistan zaten açık).
      Acil: politika şu an "sorunu, fotoğraflarını, okumanı veri sağlayıcılara vermeyiz, otomatik sistemleri eğitmekte
      kullanmayız" diyor, oysa paneldeki okuma taslakları (D71) ve asistan bunları yapay zekâ hizmetine gönderiyor.
      Rüya yorumu için madde 2026-12-22'de eklendi; okumalar için eklenecek.

## 4. Ödeme: sıradakiler — [docs/WHOP-NEXT-PLAN.md](docs/WHOP-NEXT-PLAN.md)

- [x] Alan adı doğrulaması (2026-12-20): wizyclub.com Whop'ta Apple Pay için doğrulandı (`public/.well-known/`). [1]
- [x] Apple Pay / Google Pay ödeme sayfasında görünüyor (2026-12-20). Google Pay Türkiye'den denenince Google `OR_BIBED_10` (bölge desteklenmiyor) veriyor: Türk hesap/kart yüzünden, yurt dışı müşteride beklenmez. [1]
- [ ] #22 Yurt dışı müşteride Google Pay / Apple Pay ile ilk ödeme Whop panelinde görülsün. Whop Destek'e soruldu (2026-12-25, whop.com/support, "Whop Apple Pay and Google Pay…" sohbeti): yapay zekâ yanıtı, belgelerde satıcının ülkesine göre engel yok ama Türkiye için kesin söylenemiyor; temsilci 26 Aralık 08:00-15:00 (Türkiye) ya da 28 Aralık'ta. Sandbox'ta denenemez. [1] Hesaba bakan yanıt (2026-12-26, yapay zekâ): kısıtlı ödeme yöntemi ya da uyarı yok, satıcının ülkesi cüzdanları kapatmıyor, açılacak ayar yok; `OR_BIBED_10` büyük olasılıkla deneyenin Türk Google hesabı/kartı yüzünden. Kalan: ilk yurt dışı cüzdan ödemesi. Whop kaydı (2026-12-26): wizyclub.com `apple_pay: ready`, ilişkilendirme dosyası Whop'unkiyle aynı; canlı anahtara `domain:read` eklendi. Şimdiye kadarki 7 ödemenin hepsi Türkiye'den, kartla. Kullanıcının denemesi (2026-12-27): ABD VPN'i + gizli sekmede Google Pay `OR_BIBED_10` vermedi, kart eklemeyi istedi; yani Google Pay ABD'den açılıyor. Aynı gün VPN'le kart eklemeyi de denedi, Google eklettirmedi (nedeni bilinmiyor; kullanıcıya göre VPN'i fark etti). Kullanıcının kanısı: sorun Türkiye'den bağlanmaktı, ödeme tarafı tamam. İlan açıldı, başvuru bekleniyor (2026-12-27). Kalan: tamamlanmış bir Google Pay ödemesi ve Apple Pay. Whop belgesine göre `ready` = Apple alan adını onayladı, Google Pay'i de kapsar; hazır test servisleri bu iş için uygun değil (araştırıldı, 2026-12-26). **[Sen]** Deneme: Upwork ya da Fiverr'dan (ilan ~5 $) önce ABD'den iPhone + Apple Pay, sonra gerekirse İngiltere/Almanya'dan Android + Google Pay; "Yes or No Tarot Reading" (indirimle 2,50 $), kupon yok, yorum istenmez, okuma gönderilmeden panelden iade (#7'nin iade denemesi de olur).
- [x] Kuponlar (2026-12-21): panelden oluşturma, üye kodu hemen / açık kod eşitlemeden sonra, `?code=…` bağlantısı,
      indirimin üstüne ya da tam fiyattan, 5 dilde. [3]
- [ ] #35 Abonelik (`docs/ABONELIK-PLAN.md`; herkese açık, 2026-12-25; deneme ortamında baştan sona çalıştı: üyelik, Pusula Okuması, %15 indirim, paket değişikliği, iptal, iade; kalan: ilk yenileme): Whop planı, abonelik sayfası (5 dil), haftalık soru akışı, Şartlar/İade maddeleri,
      **[Sen]** gerçek kartla deneme. [4]
- [ ] #36 *(en sona: kullanıcının kararı, 2026-12-26)* Whop ortaklık (affiliate) programı: bağlantı, takip ve ödeme Whop'tan. Whop'un varsayılan payı %30; öneri ilk satıştan %15, **[Sen]** oran. [5, Ödeme 6.3]

**Whop'tan daha çok yararlanma** (Whop belgeleri ve paneli incelendi, 2026-12-25):

- [x] **[Ben]** (2026-12-25) Ekstre adı `WHOP*WIZYCLUB`; ödeme formunda telefon istenmiyor; "Payment orchestration" açık kalıyor (işlem başına %0,8, daha çok onay; kullanıcının kararı).
- [x] #68 (2026-12-25: Açıldı.) **[Ben]** Dispute Fighter açılsın (Settings → Risk): itirazı Whop savunur, yalnız kazanınca %15.
- [x] #69 (2026-12-25: Canlıda 75 ve üstü. Deneme ortamı risk puanı vermiyor; kural orada tutar koşuluyla denendi, eşleşti ve ödeme geçti. Kural Whop panelinden eklendi.) **[Ben]** Ödeme kuralı: `risk_score` yüksekse `enforce_3ds` (engelleme yok; öneri 75 ve üstü). Şu an hiç kural yok.
- [x] #77 **[Ben + Sen]** Kullanım Şartları 26 Aralık'ta değişti (hesap bölümü): yeni İngilizce PDF hazırlansın, Whop'a yüklensin (Settings → Terms and tax). *(2026-12-26: yüklendi.)*
- [x] #70 (2026-12-25: İngilizce metinler PDF olarak (Settings → Terms and tax); sitede değişirse yeniden yüklenir.) **[Ben]** Kullanım Şartları ve iade politikası Whop'a yüklensin (itirazda kanıt; sitedeki metin aynen).
- [x] #71 **[Ben]** Başarısız yenilemede (`payment.failed`, `payment.requires_action`) ödemenin `recovery_url`'i varsa "ödeme alınamadı" e-postasına eklensin. *(26 Aralık 2026)*
- [x] #72 **[Ben]** Satışın kaynağı: `utm_*` değerleri ödeme formunun `attribution` seçeneğiyle Whop'a, siparişle panele. *(26 Aralık 2026; `src/scripts/site/source.js`, migration 0031)*
- [x] #73 **[Sen + Ben]** Yarım kalan ödeme: Whop'un `checkout_started` olayı (`events.created`; e-posta için `member:email:read` izni). Üyelerde `cart_at` kuponu zaten var; bu misafirler için. **[Sen]** herkese mi, yalnız izin verene mi (öneri: yalnız izin veren). *(2026-12-26: Whop'un olayı izin ve dil taşımadığı için kendimiz: ödeme sayfasında "Hatırlat" (`api/src/remind.ts`, 0035), 3 saat sonra tek e-posta.)*
- [x] #74 **[Sen + Ben]** İptal ekranında bir kerelik indirim teklifi (Whop'ta `existing_memberships_only` kod); istemeyen aynı kolaylıkla iptal eder. **[Sen]** oran (öneri: bir ay %20). *(2026-12-26: %20, bir ödeme, üye başına bir kez (`/membership/stay`, 0034). Whop'ta `existing_memberships_only` kod API'den uygulanamıyor; tek kullanımlık kod üyeliğe uygulanıyor (sandbox'ta denendi).)*
- [x] #75 (2026-12-25, yayında) Beş para biriminde sabit fiyat (USD, TRY, EUR, GBP, SAR; Ümit, 2026-12-25): okumalar, üyelikler, tutar indirimleri. Ödenen para birimini ülke belirler (Cloudflare), elle seçim yalnız tahmini gösterir. Kurallar `AGENTS.md`'de, panel kararı D87.
      - [x] Site, üyelik sunucusu, panel ve testleri yazıldı; sandbox'ta denendi (eşitleme, sepet toplamları beş para biriminde kuruşu kuruşuna, liralı ödeme ve kısmi iade, kod).
      - [x] Yayında: site, API (migration 0030), panel.
      - [x] Fiyatlar Ümit'in tablosundan girildi (Panel → Ürünler → Fiyat listesi); Whop'ta 26 okuma ve iki üyelik beş para biriminde. Bir para birimi ancak bütün okumalarda ve iki üyelikte fiyatı varsa açılır; o zamana kadar herkes dolar öder.
- [x] #76 Lira bakiyesini Türkiye'deki bankaya çekmek: sorulmayacak, Ümit parayı Solana ile çekecek (2026-12-25).
- Şimdilik yok: Whop reklamları ve reklam takibi (bütçe olunca), ücretsiz deneme, PayPal (30.000 $ satış şartı), taksit (kategoriye kapalı). Erken itiraz uyarısı olduğu gibi kalır: uyarı başına 29 $, 500 $ altını otomatik iade eder, ama yeni hesabı korur; satış geçmişi oluşunca yeniden bakılır.

## 5. İçerik (arama trafiği)

- [x] **[Ben]** (2026-12-22) Tarot kart anlamları: `/tarot-cards/` ve 22 kart × 5 dil (düz/ters, aşk, iş, evet/hayır, öğüt;
      ücretsiz tarota ve tarot okumalarına bağlantı). Sembol kontrolü: Ermiş'in fenerindeki ve kart arkasındaki altı köşeli
      yıldız, destenin sade dört köşeli parıltısıyla değiştirildi.
- [x] **[Ben]** (2026-12-22) Burç sayfalarına kalıcı bölüm: element, nitelik, yönetici gezegen, karakter, güçlü/zayıf yanlar,
      aşkta, işte, en uyumlu burçlar.
- [x] **[Ben]** (2026-12-22) Türk kahvesi falı rehberi (`/coffee-reading/`) + 60 sembollü, aranabilir sözlük, 5 dilde.
- [x] **[Ben]** (2026-12-22) "Hangi okuma sana uygun" testi (`/which-reading/`), 3 soru.
- [x] #10 **[Sen]** (bitti 2026-12-24) Rehber metinlerine göz at (özellikle Türkçe); değiştirmek istediğini yaz. Metinler `src/data/guides/`.
- [ ] #25 **[Ben]** Canlı medyum sayfası (Kasamba, Keen, Psychic Source ortaklık bağlantıları).
- [ ] #39 **[Sen + Ben]** RoxyAPI (roxyapi.com), bir kerelik (kullanıcının kararı, 2026-12-22): **[Sen]** bir ay Starter
      (39 $, 50.000 istek); **[Ben]** o ay içinde işimize yarayan her şeyi (önce 2.200+ rüya sembolü, dillerinde; sonra melek
      sayıları, kristaller, numeroloji anlamları vb.) WizyClub'ın kendi veritabanına kaydederim; **[Sen]** ay bitmeden
      üyeliği iptal edersin. Şartları (18 Aralık 2026): ücretli dönemde alınan sonuçlar kalıcı ve geri alınamaz lisansla
      bizde kalır (5.2), çevirebilir, kısaltabilir, yeniden yazabiliriz (5.3); deneme anahtarıyla alınanlar kullanılamaz,
      toplu veri seti olarak dağıtılamaz (5.5: indirilebilir dosya ya da API olarak sunmayız), model eğitiminde
      kullanılamaz. Ödeme iade edilmez. Sitede metinleri olduğu gibi değil, kendi sözlerimizle yeniden yazarak
      kullanırız (aynı metni gösteren başka siteler var; Google özgün metni öne çıkarır).
- [x] **[Ben]** (2026-12-22) Rüya tabirleri sözlüğü (`/dream-meanings/`, 5 dil): ~1.200 rüya kısa anlamıyla, harf
      sayfaları, arama kutusu; en çok aranan 178 rüyaya ayrı sayfa. Liste: Miller 1901 (CC0, yalnızca konu listesi) ve
      Google arama önerileri (5 dil); metinler bizim. RoxyAPI gelince eksik rüyalar eklenir.
- [ ] #23 *(en sona: kullanıcının kararı, 2026-12-26)* **[Ben]** Rüya metinleri baştan, **gerçek tabir** olarak (kullanıcının kararı, 2026-12-23; şimdi değil, kullanıcı
      başlat deyince): şimdikiler psikolojik yorum ("yansıtabilir, olabilir"), insanların aradığı tabir değil. Yazım
      talimatı: [docs/DREAM-TEXTS.md](docs/DREAM-TEXTS.md) (net hüküm, iyi ya da kötü olduğu gibi, akan tek paragraf; 5 dilin
      her biri kendi geleneğinden, çeviri değil). Önce harf sayfalarındaki 1.029 kısa rüya: küçük bir deneme, kullanıcı
      onaylayınca kalanı; sonra ayrı sayfası olan 178 rüya. Rüya listesi, adlar ve sayfalar aynı kalır.
      `scripts/write-dreams.ts` kullanılacaksa önce içindeki eski kurallar (`RULES`) bu talimatla değişir.
      **[Sen]** Kim yazsın: Claude (ek ücret yok) ya da OpenAI (bir kerelik kullanım ücreti).
- [ ] #15 **[Sen]** Rüya metinlerine yeniden yazılınca göz at (özellikle Türkçe); `src/data/dreams/`.
- [x] **[Ben]** (2026-12-22) Üyelere ücretsiz rüya yorumu: her sayfada sağ altta WizyClub düğmesi, sohbet penceresi (rüya sayfalarında kendiliğinden açılır; telefonda küçük bir davet balonu), günde bir kez, 4–5 cümle (yapay
      zekâ, `DREAM_MODEL` = gpt-6-luna, kullanıcının seçimi), takip sorusu yok, rüya kaydedilmez; üye olmayana "üyelik gerekir, ücretsiz" + hesap penceresi.
      Gizlilik politikası (5 dil) güncellendi. **[Sen]** Üye olarak bir rüya yazıp dene.
- [x] **[Ben]** (2026-12-22) Rüya sohbeti artık **Wizy**: "nasılsın" gibi mesajlara doğal cevap (günlük hakkı harcamaz), her
      mesajdan önce "…", uzun cevap birkaç balonda; üyeye adıyla hitap, üye olmayana adını sorar (günde 100 mesaj). Alttaki
      sabit not kalktı, Wizy kendisi yazar. **[Sen]** Üye olarak ve üye olmadan dene.
- [x] **[Ben]** (2026-12-22) Rehber sayfaları: tarot kartları tek boy, adları resmin üstünde; kahve falı sembollerinde harf kutuları;
      harfler ve en çok aranan rüyalar tek satır (oklu); iç sayfalarda eşit aralık; harf sayfalarında 30'ar 30'ar rüya.
- [x] #11 **[Sen]** (bitti 2026-12-24) Wizy'yi dene: üye olarak (bir rüya da yaz) ve üye olmadan.
- [x] #50 **[Sen + Ben]** (2026-12-23) 29 round illustrations in the tarot deck's style, drawn by ChatGPT (`docs/sign-art-prompts.txt`): `src/assets/signs/{sign|element|quality|planet}-*.webp` (600 px, cropped a little closer), shown by `SignArt.astro` everywhere a sign stands and in the sign pages' facts; the old line icons are gone.
- [x] #51 **[Ben]** (2026-12-23) Reversed cards in the free draw: about one in three (`free-tarot.js`), the picture upside down, name, "reversed" and keywords upright in its empty part at the top (user's choice); own keywords and meaning in five languages (now in `src/data/draw/`, #52); yes or no follows the commonly published answers for all 78 cards, a reversed card is a no, two of three decide (user's rule; sources and count: `docs/yes-no-tarot.md`).
- [x] #52 **[Ben]** (2026-12-23) Realistic, direct texts (user's choice): `scripts/lib/voice.ts` for every writing script; the free draw has 440 texts a language, one for each card, side and place (`src/data/draw/`, `scripts/write-draw.ts`, weight from Waite: `docs/tarot-classic-meanings.txt`), fetched once a reading is chosen (`/data/draw-{lang}.json`); on phones the texts stand under the three cards; daily horoscopes with plainly hard and good days.
- [x] #53 **[Ben]** (2026-12-24) The same voice for what was already written: 78 card pages (weight from `docs/tarot-classic-meanings.txt`), zodiac profiles, coffee guide and symbols in 5 languages (`npm run gen:guides`); Wizy reads a dream as the tradition of the language does, good or bad, and stands by it (`api/src/wizy.ts`; still no death, illness or pregnancy of a real person); the paid readings' default rules (panel D74). The three card links of the free draw stand in one line.
- [x] #37 **[Sen + Ben]** (2026-12-23) 56 minör tarot kartı: resimleri ChatGPT çizdi (`docs/tarot-art-prompts-minor.txt`), WebP olarak `src/assets/tarot/`'ta (22–77); anlamları gpt-6.2-sol yazdı ve çevirdi (`npm run gen:guides`, `tarot-{suit}-{1|2}` bölümleri); 280 yeni sayfa. Ücretsiz çekim 22 kartla kalır (78 kart telefonda sıkışır).
- [x] #14 **[Sen + Ben]** (2026-12-25) Kahve falı sayfalarına fincanlı çizim (`src/assets/banners/coffee.webp`, ChatGPT çizdi); eski harita çizimi `guide.webp` adıyla ücretsiz tarotun yol gösterme açılımında kaldı.
- [ ] #24 **[Ben]** Rüya sayfaları kademeli büyür (kullanıcının kararı, 2026-12-22): kendi sayfası olan 178 rüya × 5 dil ile
      başladık; kalan ~1.030 rüya harf sayfalarında kısa anlamıyla durur. Hepsine birden sayfa açılmaz (≈6.000 sayfa:
      Google seri üretim yapay zekâ içeriğini bütün siteye ceza olarak yansıtabilir). Search Console'da sitemize arama
      getiren ya da aranıp sayfası olmayan rüyalara ayda 50–100 yeni sayfa (`list.json` → `featured`).
- [x] **[Ben]** (2026-12-22) Rüya sayfaları, dış SEO değerlendirmesinden: konuya göre ilgili rüyalar, "ne anlama gelir"
      başlık ve açıklama, 8 durum (bekâr/evli, ikiz, korkmak/sevinmek gibi aranan haller), güncelleme tarihi.
      Yapılmayacak: "Mien inceledi" yazmak (metinleri okumadıkça), dile göre adresler (getirisi küçük).
- [x] **[Ben]** (2026-12-22) Üye olmayanlar için e-posta listesi: her sayfanın altında form, onay e-postası (5 dil),
      çıkış bağlantısı, izin kaydı; gizlilik politikası (5 dil) güncellendi.
- [x] **[Ben]** (2026-12-22) Bülten tek liste: alttaki form, üyenin menüdeki anahtarı, üyelik, e-postadaki çıkış bağlantısı
      ve hesap silme aynı kaydı değiştirir (migration 0018); abone olana form bir daha gösterilmez.
- [x] #26 **[Ben]** (2026-12-26) Panelde WizyClub → Bülten: abone listesi, beş dilde yazma, deneme, planlama; gönderen `api/src/newsletter.ts`
      (migration 0032, panel D89), her bültende çıkış bağlantısı, getirdiği satış sayısı.
- [x] #12 **[Sen]** (bitti 2026-12-24) Bülten kutusuna tarayıcının kayıtlı e-postasını doldurt: kutu koyu kalıyor mu.
- [x] **[Ben]** (2026-12-22) Wizy'nin tanımı baştan yazıldı (karakter, sohbet, durumlar, 5 dilde örnekler: `api/src/wizy.ts`);
      sınır üye olmayana günde 100, üyeye 200 mesaj.

## 6. Marka, sosyal, ölçüm

- [x] **[Ben]** (2026-12-22) Menüler: Okumalar, Astroloji (12 burç), Keşfet (rehberler, soru biçiminde adlarla), listeleri
      oklu. Alt bilgi yeniden: yasal sayfalar logonun altında, en çok açılan okumalar, burçlar ve Keşfet (sıra Cloudflare
      Web Analytics'ten, günde bir), bülten, 8 sosyal ikon, yukarı açılan diller; telefonda listeler açılıp kapanır.
- [x] **[Ben]** (2026-12-22) Ana sayfada fazla boşluklar kapandı; Mien'in metninden restorasyon mezuniyeti çıktı (5 dil).
- [ ] #13 **[Sen]** Sosyal hesaplar (isim önerisi ve sıra: `docs/SOSYAL-MEDYA.md`), dile göre (WizyClub ana hesap, WizyClub Türkiye, WizyClub Spain…): önce Pinterest, Instagram,
      TikTok; sonra Facebook, X, YouTube, Snapchat, Telegram. İkonlar alt bilgide bağlantısız duruyor. **[Ben]** bağlantıları `SOCIAL`'a yazmak (`src/config/site.ts`: footer ikonları ve schema.org sameAs).
- [ ] #79 **[Sen + Ben]** Yeni Pinterest pinleri, 10 Ocak 2027'den itibaren (ilk 34'ü 9 Ocak'ta biter). Ayrıntı: `docs/SOSYAL-MEDYA.md` bölüm 8.
- [ ] #18 DMARC, önce rapor sonra sıkılaştırma (kullanıcı kararı, 2026-12-26; yarın doğrudan `quarantine` yapılmaz):
      1. Bitti (2026-12-26): Cloudflare DMARC Management açık, ana alan adının kaydında rapor adresi (`rua`) var, `p=none`.
      2. Bitti (2026-12-26): aynı `rua` `_dmarc.mail` kaydında da, `p=reject`. Cloudflare'in ekranı yalnız ana alan adını
         destekler; mail'in raporları orada görünmeyebilir, bakılacak.
      3. **[Ben]** En az bir hafta rapor (~5 Ocak; az posta varsa daha uzun), sorun yoksa ana alan adı `p=quarantine; pct=10`, sonra
         %100. Sipariş ve kod e-postaları `mail.wizyclub.com`'dan gider, bundan etkilenmez; etkilenen Google Workspace postasıdır.
- [x] **[Ben]** (2026-12-22) Teknik SEO kontrolü (canlı): canonical, hreflang (5 dil + x-default), tek H1, yapısal
      bilgi (Product, Article, DefinedTermSet, FAQPage, BreadcrumbList), 404, yönlendirmeler, robots; site haritası
      rüya sayfalarına gerçek güncelleme günü (`list.json` "updated") verir. Kod tarafında eksik yok.
- [x] #16 **[Ben]** (2026-12-23) Search Console, Bing (AI Performance) ve Cloudflare Web Analytics birlikte okundu: sonuçlar
      `docs/SEO-GEO.md`, "First read". Bulunan hata düzeltildi: yasal sayfaların metin içi bağlantıları `{refunds}` gibi kalıyordu.
- [x] **[Ben]** (2026-12-22) Core Web Vitals (Lighthouse, telefon): ana sayfa 92, okumalar 98, burç 100, tarot kartı 99, kahve
      rehberi 98; CLS 0. Okuma kartları küçük ekranda 300 px resim alıyor. Gerçek kullanıcı verisi Search Console'da birikince bakılır. [SEO-GEO P2]
- [x] #44 **[Ben]** (2026-12-23) SEO taraması, 1.472 sayfanın hepsi: Arapça burç başlıklarına "حظك اليوم", tekrarlayan başlıklar,
      harf sayfalarının olmayan dil bağlantıları, site haritası, uzun başlık ve açıklamalar (`docs/SEO-GEO.md`, "Full check").
- [ ] #45 **[Ben]** Bing raporu: yeni anahtar kabul edildi (HTTP 200), 2026-12-28'de dizinde 0 sayfa vardı, 100 sayfa elden gönderildi. ~2027-01-05'te yeniden bak; Arapça burçların düşüşüne de. [SEO-GEO, "Second read"]
- [x] #46 **[Ben]** (2026-12-24) Aynı adda okuma kalmadı: 26 ad ve alt satır her dilde ayrı (#64).
- [x] #47 **[Sen + Ben]** (2026-12-23) Search Console MCP (`gsc`, salt okuma, `D:\mcp-gsc`, kullanıcı ayarında): Cloud projesi wizyclub-workspace'te
      Search Console API açıldı, umit@wizyclub.com mülke sahip olarak eklendi; izin `D:\mcp-gsc\izin.py` ile verilir.
- [x] #48 **[Ben]** (2026-12-23) Horoscopes on time: GitHub ran the 00:05 UTC job at 04:45-06:33 every day. Written a day ahead now, both days in the page, switched at midnight (`NextDay.astro`).
- [x] #49 **[Ben]** (2026-12-23) A sign's day in four parts (overall, love, work and money, mood) with the day's best matches, after reading horoscope.com; `/horoscope/{sign}/tomorrow/` in five languages; the sign page as one plain text, no boxes (user's choice). Next, once its effect shows: weekly and monthly.
- [ ] #41 **[Sen + Ben]** Gerçek telefon ve masaüstünde tasarım turu; geri bildirime göre düzeltmeler (sürekli).

## 7. Sonra (ayrıca karar)

- [x] #42 "Okumalarım": panelde gönderilen okumalar üyenin hesabında (kişisel veri: önce karar). *(2026-12-26: 30 gün (`order_texts`, 0036; panel e-postayla birlikte yazar, gece silinir).)*
- [x] #43 Burca göre günlük/haftalık burç e-postası (sadece izin verenlere). *(2026-12-26: Haftalık, pazartesi 08:00 TR (`api/src/weekly.ts`, `scripts/generate-weekly.ts`, 0037); hesapta ayrı düğme.)*

---

## Bitenler (son)

- 2026-12-22: İptal edildi (kullanıcının kararı): Ürünlerde "başka okumadan resim al"; her okumaya resim ayrı yüklenir.
- 2026-12-21: İptal edildi (kullanıcının kararı): PayPal (Whop son 90 günde 30.000 $ satış istiyor), Apple ile giriş,
  marka kontrolü, hesapların iletişim e-postasını wizyclub adresine taşıma. Deneme kodları WIZYTEST/2/3 kapalı
  (ilk ikisinin süresi dolmuştu, WIZYTEST3 Whop'ta arşivlendi).
- 2026-12-21: Ödemede Apple Pay alan adı doğrulandı; PayPal (30.000 $ hacim şartı) ve taksit sağlayıcıları (kategorimize kapalı)
  şimdilik yok. Okuma sayfası telefonda: yorumlar ürün bilgisinin altında. Ana sayfa yorumlarında müşterinin kısa adı
  ("Sarah M.", panelin D1'inden, salt okuma). Hesap kutuları net kenarlı cam; kod e-postası koyu modda okunur, logo ek
  değil siteden. Menüde Siparişler/Kuponlar satırı baştan yerinde (iskeletle). Sepet hatırlatma kartı (oturumda bir
  kez; telefonda tek satır). Eski kopya sayfalar kendini yeniler (/version.json), eski CSS/JS 14 gün saklanır. Sepet
  hatırlatmasında "%20 Off" kırmızı yazı, başlıkla aynı boy ve satır aralığı (hap yok). Sözleşmeler imzalı belge
  olarak: metinler ve kutudaki cümle o günkü hâliyle, ad, IP, konum, cihaz (migration 0005).

- 2026-12-20: Sözleşme onayları kanıt olarak D1'de (`consents`, `api/src/agreements.ts`, migration 0004): kayıtta
  zorunlu kutu (kullanım şartları + gizlilik), ödemedeki kutunun kabulü siparişle (`consent` metadata → webhook, ödeme
  başına bir satır, misafir dahil). Her kabul metinleri sürümüyle tutar (`terms/tr/2026-12-18 …`). Profilde
  *Hesabın › Sözleşmeler*. Önceki üyelere bir kez sorulur (kabul et ya da çıkış yap). Gizlilik politikası 5 dilde.
- 2026-12-20: Sitede Etsy adı yalnız marka bildiriminde (hakkında, teslimat, ürün notları, alt bilgi, hesap silme; ürün
  açıklamalarındaki "Etsy Mesajları" sayfada "mesajla" olur: `src/lib/etsy.ts`). Aramada favoriler ve son aramalar
  yalnız kısa adla. Favoriler, siparişler, kuponlar sepet gibi yandan açılır (`.side-drawer`). Hesap kartı
  sayfa yenilenince anında (`wz_me` çerezi), açılışta tek istek (`GET /me` + üyenin her şeyi, tek D1 batch'i).
  İzleme listesi kaldırıldı (kayıtları favorilere geçti, `0003_drop_watchlist.sql`). İstekler: favori için
  `PUT/DELETE /favorites/{id}`, sepet `PUT /cart` (hızlı dokunuşlar tek istek), ön kontrol
  (preflight) 2 saat önbellekte.
- 2026-12-20: **Üyelik canlıda, herkese açık.** Ayrı API (`wizyclub-api`, api.wizyclub.com; kendi D1 ve KV'si,
  `deploy-api.yml`), kodla giriş, isteğe bağlı şifre, Google, Turnstile, Cloudflare Email Sending
  (noreply@mail.wizyclub.com, DKIM/SPF/DMARC). Solimbic'le birebir hesap pencereleri, 5 dil, Arapça sağdan sola.
  Favoriler, takip listesi, dil ve para birimi hesapla gider. Gizli denemeden gelen düzeltmeler (anında geçişler,
  "Kod gönder" adımı, doğum tarihi kartı, sitenin tamamında kesik gölgeler). Gizlilik politikası hesaplara göre (5 dil).
- 2026-12-20: Cloudflare Workers Paid'e geçildi (ayda 5 $); panelin bütçe koruması yeni plana göre canlıda.
- 2026-12-20: Whop kategori onayı gerekmedi: ödemeler sorunsuz alınıyor.
- 2026-12-20: Ana sayfa yorum bandı içeriği kadar; sayfa içi bağlantılar adres çubuğuna `#…` yazmıyor.
- 2026-12-19: Whop ile ödeme canlıda, sepet, ödeme sayfası güven ve cila işleri, Teslimat politikası.
- 2026-12-18: Yasal sayfalar (5 dil), Mien'in kendi metni, hafif sayfalar, e-posta yönlendirme.
- 2026-12-16: SEO/GEO temeli, Search Console, Bing, ana sayfa başlığı.
- 2026-12-15: wizyclub.com yayında, ilk tam tasarım.
