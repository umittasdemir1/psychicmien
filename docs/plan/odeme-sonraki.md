# WizyClub ödeme: sıradaki işler (Apple Pay / Google Pay, PayPal, kuponlar, abonelik)

Durum: taslak 2026-12-19, gözden geçirildi 2026-12-20; hiçbir madde başlamadı. Öncelik sırası yukarıdan aşağı. **[Sen]** = senin karar ya da işin, **[Ben]** = Claude.
Ödeme 2026-12-19'da canlıya açıldı (`docs/plan/odeme.md`); bu plan onun üstüne kurulur.

## 0. Kararlar (bekliyor)

- [ ] 0.1 **[Sen]** Abonelik: fiyat (öneri aylık 10 $), içerik (haftada 1 yazılı okuma, kaç soru), deneme süresi var mı.
- [ ] 0.2 **[Sen]** Abonelikte haftalık soru nasıl gelsin: (a) e-postayla cevap, (b) sitede üye formu (üyelik
      2026-12-20'den beri canlı, `docs/plan/uyelik.md`; form ona eklenebilir).
- [x] 0.3 İptal (2026-12-21, kullanıcının kararı): PayPal yok; Whop son 90 günde 30.000 $ satış istiyor.
- [ ] 0.4 **[Sen]** İlk kampanya kuponları: ad, oran, süre, kullanım sınırı.
- [x] 0.5 Deneme kodları WIZYTEST/2/3 kapalı (2026-12-21: ilk ikisinin süresi dolmuştu, WIZYTEST3 arşivlendi).

## 0b. Sepet: gerçek ödemeyle kontrol (önce bu)

- [ ] 0b.1 **[Sen]** 2 farklı okuma (birinden 2 adet) ile küçük bir gerçek ödeme, sonra iade.
      **[Ben]** Whop panelinde bak: çekilen tutar sepet toplamı mı, satırlar ve adetler doğru mu, metadata
      (`1_reading`, `1_name`, ...) siparişte okunaklı mı. Okunaksızsa yanıtlar için başka yol (e-posta formu) konuşulur.
- [ ] 0b.2 **[Ben]** Tek ürüne bağlı bir indirim kodu karışık sepette nasıl uygulanıyor (Whop belgeleri yazmıyor);
      sitenin gösterdiği indirimle Whop'un uyguladığı aynı mı.
- [ ] 0b.3 **[Ben]** Telefonda sepet paneli ve ödeme sayfası (iPhone Safari, Android Chrome).

## 1. Apple Pay ve Google Pay

- [x] 1.1 (2026-12-20: düğmeler çıkıyor; Google Pay Türk hesapla `OR_BIBED_10` = bölge desteklenmiyor, Google tarafı, "VPN değiştirmez" notu yanlıştı: 2026-12-27'de kullanıcı ABD VPN'i + gizli sekmeyle denedi, hata çıkmadı, Google Pay kart eklemeyi istedi; ödeme henüz tamamlanmadı. Teyit: yurt dışı müşterinin ilk cüzdan ödemesi ya da Whop Destek) **[Ben]** iPhone Safari ve Android Chrome'da ödeme sayfasında düğmeler çıkıyor mu, kontrol listesi.
      **[Sen]** Telefonlardan bak (Windows'ta Apple Pay hiç görünmez).
- [x] 1.2 (2026-12-20, Whop → Websites → wizyclub.com → Apple Pay; Google Pay ayrı adım istemedi) **[Ben]** Çıkmıyorsa: wizyclub.com alan adını Whop'a Apple Pay için doğrulat (Domains API, beta).
      **[Sen]** Bunun için `domain:create` yetkili ayrı bir Whop anahtarı ya da Whop Destek'e yazı.
- [x] 1.3 (2026-12-20, `public/.well-known/apple-developer-merchantid-domain-association`, canlıda 200) **[Ben]** Gerekirse doğrulama dosyası `public/.well-known/` altına; `public/_headers` uygun mu, bak.
- [ ] 1.4 **[Ben]** Cüzdan düğmeleri ödeme kutusunda görünür kalsın (gizlediğimiz parçalar onları etkilemesin), dene.

## 2. PayPal (iptal, 2026-12-21: kullanıcının kararı)

- [ ] 2.1 (2026-12-20 denendi: Whop son 90 günde ≥ 30.000 $ işlem dökümü istiyor, yok; hacim oluşunca tekrar. Taksit sağlayıcıları (Klarna, Afterpay, Tabby, ... 13 tane) da kapalı: "Financing isn't available for businesses in your category") **[Sen]** Whop → Ayarlar → Payments → "Apply for PayPal" başvurusu (ben ekran ekran eşlik ederim).
- [ ] 2.2 **[Ben]** Onaydan sonra 26 plandaki ödeme yöntemi ayarında PayPal açık mı (kripto kapalı kalır), kontrol.
- [ ] 2.3 **[Ben]** PayPal ücretini kesinti hesabına ekle; ödeme sayfasında PayPal düğmesi görünüyor mu, dene.

## 3. Kuponlar

- [ ] 3.1 **[Ben]** Kupon oluşturma yolu: Whop panelinde Promo codes (sen) ya da istersen `scripts/` ile toplu oluşturma.
- [ ] 3.2 **[Ben]** Site yeni kodu 6 saat beklemeden tanısın: kod eklenince senkronu elle başlatma komutu / düğmesi.
- [ ] 3.3 **[Ben]** Bağlantıyla kupon: `?code=YILBASI` ile gelen müşteride kod saklanır ve ödeme sayfasında
      (`/[lang]/checkout/`, sepetin tamamı) kendiliğinden uygulanır (e-posta ve sosyal medya kampanyaları için).
- [ ] 3.4 **[Ben]** Sitedeki %20 indirimle birlikte kullanım kuralı (üst üste mi, en fazla ne kadar) netleşsin.
- [ ] 3.5 Not: başarısız ödeme de kodun bir kullanımını harcıyor → gerçek kodlarda kullanım sınırı geniş tutulur.
- [ ] 3.6 **[Ben]** Kupon girilince toplam doğru mu, kod geçersizse uyarı, 5 dilde kontrol.

## 4. Abonelik (haftalık okuma)

- [ ] 4.1 **[Ben]** Whop'ta abonelik ürünü ve planı (`billing_type: renewal`, aylık fiyat, kripto kapalı), kod ile.
      Etsy'de karşılığı yok: fiyat Whop'tan yönetilir, `sync-whop.ts` buna dokunmaz.
      Not: Whop'ta yenilenen (abonelik) planlar sepete giremez ve birden fazla adet alamaz; abonelik sepetten
      ayrı, kendi ödeme sayfasıyla satılır.
- [ ] 4.2 **[Ben]** Sitede abonelik sayfası (5 dil): ne alınır, nasıl iptal edilir; aynı ödeme sayfası düzeni.
- [ ] 4.3 **[Ben]** Haftalık soru akışı, 0.2'deki karara göre: (a) her hafta e-posta şablonu, (b) üye formu.
- [ ] 4.4 **[Ben]** Abonelikte Whop hesabı adımı gerekli (müşteri iptali Whop'tan yapar): teşekkür sayfasında açıklama,
      "kodu gir" adımı bu üründe atlanmaz.
- [ ] 4.5 **[Ben]** Şartlar ve İade sayfalarına abonelik maddeleri (yenileme, iptal, iade), 5 dil.
- [ ] 4.6 **[Ben]** Whop'ta yenileme hatırlatma, başarısız ödeme, iptal e-postaları açık mı, kontrol.
- [ ] 4.7 **[Sen]** Gerçek kartla 1 abonelik denemesi + iptal + iade.

## 5. Sonra

- [ ] 5.1 Panel bağlantısı (Whop webhook → thedottiefamily paneli): siparişler ve aboneler Etsy siparişlerinin yanında.
- [ ] 5.2 Makbuzu tamamen WizyClub'a ait yapmak: Whop makbuzunu kapatıp kendi e-postamız (panel üzerinden).
- [ ] 5.3 Kartlardaki Etsy bağlantısını kaldırmak (satışlar oturunca).
