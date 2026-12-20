# WizyClub — plan (tek sayfa)

Son güncelleme: 2026-12-21. Açık işlerin hepsi burada, öncelik sırasıyla. Bir iş bitince `[x]` olur; bitenler ayda bir
en alttaki "Bitenler" bölümüne taşınır. Ayrıntılar bağlantılı dosyalarda; kararlar ve sitenin durumu `docs/STATUS.md`.
**[Sen]** = senin kararın ya da işin, **[Ben]** = Claude.

Ayrıntı dosyaları: [Ödeme (ilk aşama)](docs/WHOP-PLAN.md) · [Ödeme: sıradakiler](docs/WHOP-NEXT-PLAN.md) ·
[Üyelik](docs/UYELIK-PLAN.md) · [SEO / GEO](docs/SEO-GEO.md) · [Durum ve kararlar](docs/STATUS.md)

---

## 1. Şimdi: senin kararların

- [ ] **[Ben]** Ödemedeki onayın tamamı kayda: bugün yalnız üç metnin sürümü yazılıyor (şartlar, iade, teslimat);
      kutudaki cümlenin kendisi de ("dijital bir hizmet satın aldığımı, fiziksel ürün gönderilmeyeceğini onaylıyorum…",
      gösterildiği dil ve sürümüyle) saklansın, Sözleşmeler'de görünsün (cayma hakkı için önemli). Kayıttaki kutu için
      de aynısı. (`checkout.consent`, `api/src/agreements.ts`, webhook.) 2026-12-20'den önceki 2 siparişe kayıt
      eklenmez: kanıt yok.
- [ ] **[Sen]** Abonelik: fiyat (öneri aylık 10 $), haftada kaç soru, deneme süresi; haftalık soru e-postayla mı,
      sitede üye formuyla mı (üyelik artık hazır). [Ödeme-sonraki 0.1–0.2]
- [ ] **[Sen]** PayPal başvurusu yapılsın mı. [Ödeme-sonraki 0.3]
- [ ] **[Sen]** İlk kampanya kuponları: ad, oran, süre, kullanım sınırı; hangi üyelere (Kuponlarım:
      `npm run coupon -- give KOD e-posta… | --all`). [Ödeme-sonraki 0.4]
- [ ] **[Sen]** Deneme kodları WIZYTEST/2/3 kalıcı kapatılsın mı (geri alınamaz). [Ödeme-sonraki 0.5]
- [ ] **[Sen]** Okumalar sayfasının H1'i ("Tarot ve fal yorumları") ana sayfadaki gibi davet cümlesi olsun mu.

## 2. Ödeme: sepeti doğrulamak (önce bu)

- [ ] **[Sen]** 2 farklı okuma (birinden 2 adet) ile küçük gerçek ödeme, sonra iade.
      **[Ben]** Whop'ta tutar, satırlar, adetler ve müşterinin yanıtları okunaklı mı. [Ödeme-sonraki 0b.1]
- [ ] **[Ben]** Tek ürüne bağlı indirim kodu karışık sepette nasıl uygulanıyor. [0b.2]
- [ ] **[Ben]** Telefonda sepet paneli ve ödeme sayfası (iPhone Safari, Android Chrome). [0b.3]
- [ ] **[Sen]** Whop'ta sipariş e-posta bildirimleri açık mı. **[Ben]** Teslim e-postası için 5 dilde şablon, `orders@wizyclub.com`'dan. [Ödeme 4A]
- [ ] **[Ben]** İlk hafta: siparişler, reddedilen ödemeler, itirazlar, Whop'un gerçek kesinti oranı. [Ödeme 5.6]

## 3. Üyelik (canlıda) ve panel — [docs/UYELIK-PLAN.md](docs/UYELIK-PLAN.md)

- [ ] **[Sen]** Canlıda gerçek telefonlarla dene (iPhone + Android; e-posta ve Google ile kayıt, giriş, çıkış, silme;
      Arapça); gördüğünü yaz. [Üyelik 6.3]
- [ ] **[Ben]** İlk hafta günlük kontrol: D1 kullanımı, gönderilen e-posta sayısı, başarısız girişler, Turnstile'ın
      engellediği istekler; kod e-postalarının Outlook/Hotmail'de spama düşmesine yeniden bakış. [Üyelik 6.5]
- [ ] **[Ben]** "Verini indir" (`GET /me/export`); şimdilik istek legal@ adresine e-postayla. [Üyelik 3.5]
- [ ] **[Ben]** API için otomatik testler (kod süresi, deneme sınırı, Google state, başka site, silinmiş hesap). [Üyelik 3.7]
- [ ] **[Ben]** Kullanım Şartları'na hesap maddesi (gerekirse; gizlilik politikası hesapları anlatıyor).
- [ ] **[Ben]** **The Dottie paneliyle birleştirme:** panel `wizyclub` D1'ini de okur; müşteri kartında "WizyClub üyesi",
      üyeler listesi, Etsy müşterileriyle e-postadan eşleme, ortak e-posta çıkış listesi. [Üyelik 5]
- [x] **[Ben]** Menüde Siparişler / Sepet / Kuponlarım (yalnız D1'de) yayında (2026-12-20): Whop webhook'u (tüm olay
      türleri; kaydı sen açtın, API anahtarının yetkisi yoktu), `WHOP_API_KEY` ve `WHOP_WEBHOOK_SECRET` Worker'da, iki
      eski test ödemesi siparişlere yazıldı.
- [x] **[Sen]** Canlıda üye olarak bir ödeme ve iade (2026-12-21): sipariş hesaba bağlandı, iade Whop'tan; webhook 1 sn içinde "İade edildi" yazdı.
- [ ] **[Ben]** **Siparişlerim bir sayfa olur** (yan pencere yerine; 2026-12-21 kararı), bu repoda:
      - `/[lang]/orders/`: sipariş kartları (tarih, no, okuma resimleri, toplam, durum: Ödendi / Kısmen iade / İade
        edildi / İade talep edildi); karta basınca detay. Menüdeki satır bu sayfaya gider. Statik iskelet, veri
        hesaptan sonra; giriş yoksa giriş penceresi.
      - Sipariş detayı: okumalar (resim, ad, adet, fiyat), ödenen tutar ve para birimi, tarih, ödeme yöntemi,
        gönderilen bilgiler (ad, doğum, ülke, sorular), "İade talep et" ve "Destekle iletişim".
      - Webhook gönderilen bilgileri de D1'e yazar; sorular 30 gün sonra kendiliğinden silinir (gizlilik politikası).
      - "İade talep et": kısa form (neden, isteğe bağlı not) → D1'de iade talebi + `orders@wizyclub.com`'a e-posta;
        düğme her ödenmiş siparişte (teslim edildi mi, site bilmiyor).
- [ ] **[Ben]** **Panelden tek tuşla iade** (panel reposu `umittasdemir1/etsy`): panel `wizyclub` D1'indeki iade
      taleplerini gösterir, "İade et" Whop API'siyle iadeyi yapar; Whop'un webhook'u siparişi "İade edildi" yapar.
      Whop'u elle açmak gerekmez.
- [ ] **[Ben]** Sonra: teslim durumu (Hazırlanıyor / Teslim edildi) panelden sipariş sayfasına.
- [ ] **[Ben]** Whop siparişleri panelde, Etsy siparişlerinin yanında: panel `wizyclub` D1'indeki `orders` tablosunu
      okur (webhook artık wizyclub-api'de). [Ödeme 4B, sonraki 5.1]
- [ ] **[Sen + Ben]** Facebook ve Microsoft ile giriş (ücretsiz; Facebook için Meta geliştirici uygulaması). [Üyelik 7.4]

## 4. Ödeme: sıradakiler — [docs/WHOP-NEXT-PLAN.md](docs/WHOP-NEXT-PLAN.md)

- [x] Alan adı doğrulaması (2026-12-20): wizyclub.com Whop'ta Apple Pay için doğrulandı (`public/.well-known/`). [1]
- [x] Apple Pay / Google Pay ödeme sayfasında görünüyor (2026-12-20). Google Pay Türkiye'den denenince Google `OR_BIBED_10` (bölge desteklenmiyor) veriyor: Türk hesap/kart yüzünden, yurt dışı müşteride beklenmez. [1]
- [ ] Yurt dışı müşteride Google Pay / Apple Pay ile ilk ödeme Whop panelinde görülsün (ya da Whop Destek'e satıcı bölgesi sorulsun). [1]
- [ ] PayPal: Whop son 90 günde ≥ 30.000 $ işlem dökümü istiyor (2026-12-20 yok); hacim oluşunca tekrar başvur. Klarna/Afterpay vb. taksit: kategorimize kapalı. [2]
- [ ] Kuponlar: oluşturma yolu, 6 saat beklemeden tanınma, `?code=…` bağlantısıyla otomatik uygulama,
      %20 indirimle birlikte kuralı, 5 dilde kontrol. [3]
- [ ] Abonelik (haftalık okuma): Whop planı, abonelik sayfası (5 dil), haftalık soru akışı, Şartlar/İade maddeleri,
      **[Sen]** gerçek kartla deneme. [4]
- [ ] Sonra: makbuz tamamen WizyClub'ın, kartlardaki Etsy bağlantısını kaldırmak (satışlar oturunca),
      Whop ortaklık (affiliate) programı. [5, Ödeme 6.3]

## 5. İçerik (arama trafiği)

- [ ] **[Ben]** Tarot kart anlamı sayfaları: 22 kart × 5 dil (resim, düz/ters, aşk, iş, evet/hayır; ücretsiz açılıma ve
      uygun Etsy okumasına bağlantı). Önce sembol kontrolü: Ermiş'in fenerindeki yıldız, kart arkasındaki hilal-yıldız.
- [ ] **[Ben]** Burç sayfalarına kalıcı bölüm: özellikler, element, yönetici gezegen, uyum.
- [ ] **[Ben]** Türk kahvesi falı rehberi + sembol sözlüğü (önce tr, ar, ru).
- [ ] **[Ben]** "Hangi okuma sana uygun" testi.
- [ ] **[Ben]** Canlı medyum sayfası (Kasamba, Keen, Psychic Source ortaklık bağlantıları).
- [ ] **[Ben]** Üye olmayanlar için e-posta listesi kaydı (üyeler bülteni hesaplarından açıp kapatıyor; aynı izin
      kaydı kullanılır).

## 6. Marka, sosyal, ölçüm

- [ ] **[Sen]** Pinterest (önce) ve diğer sosyal hesaplar. **[Ben]** `SITE.profiles` (schema.org sameAs).
- [ ] **[Ben]** WizyClub marka kontrolü (USPTO, EUIPO) ve yaygın yanlış yazımlar.
- [ ] **[Ben]** ~27 Aralık: DMARC `p=none` → `quarantine`, raporlar bir adrese (Google Workspace postası 2026-12-20'den beri).
- [ ] **[Sen + Ben]** Hesapların iletişim e-postası wizyclub adresine (Whop, Cloudflare, …), tek tek ve her birinden sonra giriş denemesi.
- [ ] **[Ben]** ~23 Aralık: Search Console, Bing (AI Performance) ve Cloudflare Web Analytics birlikte okunur.
- [ ] **[Ben]** Core Web Vitals kontrolü. [SEO-GEO P2]
- [ ] **[Sen + Ben]** Gerçek telefon ve masaüstünde tasarım turu; geri bildirime göre düzeltmeler (sürekli).

## 7. Sonra (ayrıca karar)

- [ ] Apple ile giriş (yılda 99 $ Apple Developer). [Üyelik 7.1]
- [ ] "Okumalarım": panelde gönderilen okumalar üyenin hesabında (kişisel veri: önce karar).
- [ ] Burca göre günlük/haftalık burç e-postası (sadece izin verenlere).
- [ ] Etsy ile giriş (Etsy'nin ticari erişim onayı gerekir).

---

## Bitenler (son)

- 2026-12-21: Ödemede Apple Pay alan adı doğrulandı; PayPal (30.000 $ hacim şartı) ve taksit sağlayıcıları (kategorimize kapalı)
  şimdilik yok. Okuma sayfası telefonda: yorumlar ürün bilgisinin altında. Ana sayfa yorumlarında müşterinin kısa adı
  ("Sarah M.", panelin D1'inden, salt okuma). Hesap kutuları net kenarlı cam; kod e-postası koyu modda okunur, logo ek
  değil siteden. Menüde Siparişler/Kuponlar satırı baştan yerinde (iskeletle). Sepet hatırlatma kartı (oturumda bir
  kez; telefonda tek satır). Eski kopya sayfalar kendini yeniler (/version.json), eski CSS/JS 14 gün saklanır.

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
