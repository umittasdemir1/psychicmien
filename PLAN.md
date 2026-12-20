# WizyClub — plan (tek sayfa)

Son güncelleme: 2026-12-20. Açık işlerin hepsi burada, öncelik sırasıyla. Bir iş bitince `[x]` olur; bitenler ayda bir
en alttaki "Bitenler" bölümüne taşınır. Ayrıntılar bağlantılı dosyalarda; kararlar ve sitenin durumu `docs/STATUS.md`.
**[Sen]** = senin kararın ya da işin, **[Ben]** = Claude.

Ayrıntı dosyaları: [Ödeme (ilk aşama)](docs/WHOP-PLAN.md) · [Ödeme: sıradakiler](docs/WHOP-NEXT-PLAN.md) ·
[Üyelik](docs/UYELIK-PLAN.md) · [SEO / GEO](docs/SEO-GEO.md) · [Durum ve kararlar](docs/STATUS.md)

---

## 1. Şimdi: senin kararların

- [x] **[Sen]** Üyelik kararları (2026-12-20): Canva gibi şifresiz (e-posta kodu), isteyen şifre de ekler; Google +
      ücretsiz diğerleri (Facebook, Microsoft), Apple ücretli olduğu için sonra; doğum tarihi zorunlu (18+); hesap silme
      kesin; Solimbic'in iletişim tercihleri; **ekranlar Solimbic'le birebir aynı tasarım**. [Üyelik 0.2, 0.4–0.7]
- [ ] **[Sen]** Abonelik: fiyat (öneri aylık 10 $), haftada kaç soru, deneme süresi; haftalık soru e-postayla mı,
      sitede üye formuyla mı (üyelik ister). [Ödeme-sonraki 0.1–0.2]
- [ ] **[Sen]** PayPal başvurusu yapılsın mı. [Ödeme-sonraki 0.3]
- [ ] **[Sen]** İlk kampanya kuponları: ad, oran, süre, kullanım sınırı. [Ödeme-sonraki 0.4]
- [ ] **[Sen]** Deneme kodları WIZYTEST/2/3 kalıcı kapatılsın mı (geri alınamaz). [Ödeme-sonraki 0.5]
- [ ] **[Sen]** Okumalar sayfasının H1'i ("Tarot ve fal yorumları") ana sayfadaki gibi davet cümlesi olsun mu.

## 2. Ödeme: sepeti doğrulamak (önce bu)

- [ ] **[Sen]** 2 farklı okuma (birinden 2 adet) ile küçük gerçek ödeme, sonra iade.
      **[Ben]** Whop'ta tutar, satırlar, adetler ve müşterinin yanıtları okunaklı mı. [Ödeme-sonraki 0b.1]
- [ ] **[Ben]** Tek ürüne bağlı indirim kodu karışık sepette nasıl uygulanıyor. [0b.2]
- [ ] **[Ben]** Telefonda sepet paneli ve ödeme sayfası (iPhone Safari, Android Chrome). [0b.3]
- [ ] **[Sen]** Whop'ta sipariş e-posta bildirimleri açık mı. **[Ben]** Teslim e-postası için 5 dilde şablon. [Ödeme 4A]
- [ ] **[Ben]** İlk hafta: siparişler, reddedilen ödemeler, itirazlar, Whop'un gerçek kesinti oranı. [Ödeme 5.6]

## 3. Altyapı ve üyelik (5 $ planından sonra) — [docs/UYELIK-PLAN.md](docs/UYELIK-PLAN.md)

- [x] **[Sen]** Cloudflare panelinden Workers Paid'e geç (2026-12-20).
- [x] **[Ben]** Paneldeki D1 bütçe korumasını yeni plana göre ayarla (panel D65, canlıda 2026-12-20).
- [x] **[Ben]** `api/` iskeleti: ayrı Worker `wizyclub-api`, veritabanı şeması, e-posta Cloudflare'den
      (`noreply@mail.wizyclub.com`, Resend yok). (2026-12-20)
- [x] **[Sen]** Cloudflare anahtarına (wizyclub-deploy) üç yetki: D1, Email Sending, Workers KV Storage. (2026-12-20)
- [x] **[Ben]** D1 `wizyclub` (weur) ve KV oluşturuldu, tablolar kuruldu. (2026-12-20)
- [x] **[Sen]** `mail.wizyclub.com` Cloudflare Email Sending'e tanıtıldı (DKIM, SPF, DMARC p=reject; 2026-12-20).
      Deneme e-postası Outlook'ta spama düştü: SPF, DKIM, DMARC hepsi geçti, sebep itibar ve içerik (SCL 5).
- [x] **[Ben]** `wizyclub.com` ana alan adına DMARC `p=none` (izleme; 2026-12-20).
- [x] **[Ben]** Kod e-postası şablonu (`api/src/email.ts`): Solimbic'in şablonu, 5 dil (Arapça sağdan sola), gömülü
      logo, metin sürümü, altbilgi, Reply-To hello@, kod konuda; kayıt, giriş, şifre ve hesap silme için. (2026-12-20)
- [x] **[Sen]** Şablon onaylandı (2026-12-20). Hotmail'de yine spama düştü (yeni alan adı, itibar zamanla oluşur);
      açılıştan önce bir kez daha bakılır, gerekirse Gmail ile karşılaştırılır.
- [x] **[Ben]** Adım 1, kodla kayıt ve giriş (`api/src/account.ts`, `auth.ts`): e-posta → kod → giriş ya da doğum tarihiyle
      kayıt (18+); isteğe bağlı şifre (tanınan tarayıcıda kodsuz, yeni tarayıcıda kod, 5 yanlışta 1 saat kilit);
      şifre ekleme/sıfırlama; çıkış; bülten izni kaydı. Yerelde uçtan uca denendi. Henüz yayında değil. (2026-12-20)
- [x] **[Ben]** Adım 2 (`api/src/profile.ts`): profil (doğum tarihi yine zorunlu), kullanıcı adı ve zar önerisi, avatar
      (24 hazır çizim ya da fotoğraf), bülten (her değişiklik izin kaydı), iletişim dili, "kod her seferinde", site dili
      ve para birimi, favoriler/takip listesi (girişte tarayıcıdakiler eklenir), hesap silme (şifre ya da e-posta kodu;
      izin kayıtları kişisiz kalır). Yerelde uçtan uca denendi. (2026-12-20)
- [x] **[Ben]** Adım 3, Google ile giriş (`api/src/google.ts`, PKCE): hesap varsa doğrudan giriş, yoksa doğum tarihi
      sorulup hesap açılır ve Google bağlanır; bağlama/kaldırma. **[Sen]** Google Cloud projesi `wizyclub`, istemci
      "WizyClub web", uygulama yayında (Publish); anahtarlar `.env.local`'da (Google'a karşı doğrulandı). (2026-12-20)
- [x] **[Ben]** Adım 4 (2026-12-20): sitedeki ekranlar Solimbic'le birebir (giriş/kayıt, kod, son bilgiler, hesabın,
      profil, avatar, iletişim tercihleri, bağlı hesaplar, hesabı sil), 5 dil, Arapça sağdan sola; yalnızca gerekince
      yüklenir (`src/scripts/account/`, `src/styles/account.css`, sözcükler `src/i18n/account.ts`). Favoriler ve takip
      listesi hesaba aktarılır. Turnstile anahtarı ("wizyclub check"), `api.wizyclub.com` yayında, gizli değerler
      girildi, `deploy-api.yml` kuruldu.
- [x] **[Ben]** Deneme düzeltmeleri (2026-12-20): geri anında (pencere yerinde değişir); şifre değiştir/ekle ve hesabı
      sil önce "Kod gönder" sorar (yanlış dokunuşta e-posta gitmez), şifre ekranında Vazgeç; doğum tarihi seçilince
      kart kendi kapanır; favoriler ve takip listesi hesaptan gelir, oturum bitince tarayıcıdan silinir; dil seçimi
      hatırlanır ve hesaba yazılır (wizyclub.com son seçilen dilde açılır), para birimi zaten hesapta.
- [x] **[Ben]** Deneme düzeltmeleri 2 (2026-12-20): kaydırılan kutuların kestiği gölgeler (kare görünüyordu) sitenin
      tamamında ölçülüp düzeltildi (hesap pencereleri, ana sayfa kart sırası, okuma sayfası küçük resimleri ve
      yorumları); doğum tarihi kartı her açılışta sıfırdan, gün-ay-yıl seçilince kapanır; şifre ekranında kod
      kutuları baştan soluk görünür, kod yalnızca "Kod gönder"le gider (hesabı silde de).
- [x] **[Sen]** Gizli deneme ve açılış onayı (2026-12-20: "komple canlıya aç").
- [x] **[Ben]** Üyelik herkese açık (2026-12-20, `ACCOUNTS.enabled = true`). Gizlilik politikası 5 dilde hesaplara göre
      güncellendi: hesapta tutulanlar, Google ile giriş, üye çerezleri, Turnstile, hesabı silme, saklama süresi.
      Şartlar sayfası hesaptan söz etmiyor; gerekirse eklenir.
- [ ] **[Sen]** Canlıda gerçek telefonlarla dene (e-posta ve Google ile kayıt, giriş, çıkış, silme); gördüğünü yaz.
- [ ] **[Ben]** Kod e-postalarının Outlook'ta spama düşmesini yeniden kontrol (DMARC'tan sonra).
- [ ] **[Ben]** **The Dottie paneliyle birleştirme:** panel `wizyclub` D1'ini de okur; müşteri kartında "WizyClub üyesi",
      üyeler listesi, Etsy müşterileriyle e-postadan eşleme, ortak e-posta çıkış listesi. [Üyelik 5]
- [ ] **[Ben]** Whop siparişleri panelde, Etsy siparişlerinin yanında (webhook → panel Worker). [Ödeme 4B, sonraki 5.1]

## 4. Ödeme: sıradakiler — [docs/WHOP-NEXT-PLAN.md](docs/WHOP-NEXT-PLAN.md)

- [ ] Apple Pay / Google Pay telefonlarda görünüyor mu; gerekirse alan adı doğrulaması. [1]
- [ ] PayPal (başvuru onaylanırsa). [2]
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
- [ ] **[Ben]** E-posta listesi kaydı (üyelikteki izin kaydıyla birlikte).

## 6. Marka, sosyal, ölçüm

- [ ] **[Sen]** Pinterest (önce) ve diğer sosyal hesaplar. **[Ben]** `SITE.profiles` (schema.org sameAs).
- [ ] **[Ben]** WizyClub marka kontrolü (USPTO, EUIPO) ve yaygın yanlış yazımlar.
- [ ] **[Ben]** ~23 Aralık: Search Console, Bing (AI Performance) ve Cloudflare Web Analytics birlikte okunur.
- [ ] **[Ben]** Core Web Vitals kontrolü. [SEO-GEO P2]
- [ ] **[Sen + Ben]** Gerçek telefon ve masaüstünde tasarım turu; geri bildirime göre düzeltmeler (sürekli).

## 7. Sonra (ayrıca karar)

- [ ] Apple ile giriş (yılda 99 $ Apple Developer).
- [ ] "Okumalarım": panelde gönderilen okumalar üyenin hesabında (kişisel veri: önce karar).
- [ ] Burca göre günlük/haftalık burç e-postası (sadece izin verenlere).
- [ ] Etsy ile giriş (Etsy'nin ticari erişim onayı gerekir).

---

## Bitenler (son)

- 2026-12-20: Cloudflare Workers Paid'e geçildi (ayda 5 $); panelin bütçe koruması yeni plana göre canlıda.
- 2026-12-20: Whop kategori onayı gerekmedi: ödemeler sorunsuz alınıyor.
- 2026-12-20: Ana sayfa yorum bandı içeriği kadar; sayfa içi bağlantılar adres çubuğuna `#…` yazmıyor.
- 2026-12-19: Whop ile ödeme canlıda, sepet, ödeme sayfası güven ve cila işleri, Teslimat politikası.
- 2026-12-18: Yasal sayfalar (5 dil), Mien'in kendi metni, hafif sayfalar, e-posta yönlendirme.
- 2026-12-16: SEO/GEO temeli, Search Console, Bing, ana sayfa başlığı.
- 2026-12-15: wizyclub.com yayında, ilk tam tasarım.
