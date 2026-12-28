# WizyClub ödeme planı (Whop)

Durum: canlı, 2026-12-19 (`PAYMENTS.enabled = true`). Deneme ödemeleri 2026-12-18/19: kendi kartla 2 red (suspected_fraud,
satıcı = alıcı), başka kartla 2 başarılı; metadata, telefon, indirim kodu ve teşekkür sayfası doğrulandı. Sepet
2026-12-19. Bu plan ilk aşamanın kaydıdır; sıradaki işler `docs/plan/odeme-sonraki.md`'de.
Etiketler: **[Sen]** = senin yapman ya da onaylaman gereken, **[Ben]** = Claude'un yaptığı.

## Özet

```
wizyclub.com (statik)   → okuma sayfası (soru formu, "Sepete ekle") → sepet → /[lang]/checkout/ (sepetin tamamı,
                          Whop gömülü ödeme formu) └─ ödeme Whop'ta (cdn.whop.com), sonra /[lang]/checkout/thanks/
Whop                    → satıcı kaydı (Merchant of Record): kartı çeker, vergiyi hesaplar, iade/itiraz, Türkiye'ye ödeme
sipariş bildirimi       → 4A: Whop paneli + e-posta (sunucu yok)
                          4B: payment.succeeded webhook → panel Worker (thedottiefamily), Etsy siparişlerinin yanında
```

- Müşteri ve vitrin bizim, kasa Whop'un. Statik siteye Worker eklenmez; ödeme sayfası sunucu kodu ve API anahtarı
  olmadan çalışır (plan kimliği fiyatı belirler).
- Dönüş adresindeki `status=succeeded` kanıt değildir (herkes yazabilir). Sipariş yalnızca Whop panelinden ya da imzalı
  webhook'tan kesinleşir.
- Etsy kuralı: Etsy mesajlarında ya da Etsy siparişlerinde müşteri Whop'a/siteye yönlendirilmez.
- Her şey `PAYMENTS.enabled` ayarının arkasında başladı; 2026-12-19'dan beri `true`.

### Araştırma notları (Whop belgeleri, 2026-12-18)

- Ücretler: yurt içi kart %2,7 + 0,30 $; yabancı kart +%1,5; döviz çevrimi +%1; itiraz 15 $; aylık ücret yok.
  Para çekme: ülkeye göre değişir (Türkiye rakamı hesap açılınca görülecek). Kaynak: docs.whop.com/payments-and-billing/fees/fees
- Vergi: "Whop toplar, sen ödersin" %0,5 (90+ ülke); "Whop toplar ve öder" %2 (yalnız ABD/AB/İngiltere); ya da kendin.
- Türkiye para çekme ülkeleri arasında, yaptırım listesinde değil. Kimlik + banka doğrulaması (KYC) gerekir.
- Yasaklılar listesinde tarot/astroloji/fal yok; ama "terapi, ruh sağlığı hizmetleri" ve "dini kuruluşlar" yasak ve Whop
  her kategoriyi kendi kararıyla kapatabilir → önce yazılı onay.
- Gömülü form: `<script src="https://cdn.whop.com/elements/amber/elements.js" data-whop-elements>`,
  `WhopElements().checkout.create({ plan, metadata, returnUrl, locale, appearance })`. `metadata` en çok 40 alan.
- Webhook: Standard Webhooks imzası (HMAC-SHA256, `webhook-id`/`webhook-timestamp`/`webhook-signature`), 5 sn içinde
  2xx, en az bir kez teslim (tekrarlar `webhook-id` ile ayıklanır), sıra garanti değil.

---

## Aşama 0: Kararlar

- [x] 0.1 **[Sen]** Whop'ta ne satılacak: (a) Etsy'deki okumaların aynısı, (b) sadece yeni ürünler (abonelik, paket),
      (c) ikisi.
- [x] 0.2 **[Sen]** Fiyat: Etsy ile aynı mı, daha düşük mü? `SALE.percent` Whop fiyatlarına da uygulanacak mı?
- [x] 0.3 **[Sen]** Kartlarda butonlar: öneri "Sitede satın al" ana buton, "Etsy'de gör" ikinci seçenek.
      Kararlar (2026-12-18): 0.1 sitedeki okumaların aynısı (Etsy'deki ürünler; Whop'ta vitrin yok, yalnız gizli
      fiyat kayıtları). 0.2 sitedeki fiyat: Etsy fiyatı, `SALE.percent` düşülmüş (şu an %20, son gün 2026-12-31);
      fiyat yalnız Etsy'de değişir, Whop otomatik eşitlenir. 0.3 kartlardaki Etsy bağlantısı kalkacak, ama en son
      aşamada (Whop satışı çalışınca).
- [x] 0.4 **[Sen]** Satıcı kimliği: şahıs mı, şirket mi (Whop hesabı, fatura ve yasal sayfalar buna göre yazılır).
      Karar (2026-12-18): şahıs, kendi adına; kendi kimliği ve kendi adına Türkiye banka hesabı.

## Aşama 1: Hesap ve onay

- [x] 1.1 **[Sen]** Whop hesabı aç; KYC (kimlik + Türkiye banka hesabı). **[Ben]** Ekran ekran tarif ederim.
      Türkiye'ye para çekme yöntemini ve ücretini not ederiz.
      Yapıldı 2026-12-18: hesap ve işletme "Wizy Club" açıldı; şahıs kimlik doğrulaması (vergi no olarak TC) tamam,
      Payout recipient ve Payouts "Active". Banka hesabı ve Türkiye'ye çekme ücreti ilk para çekmede görülecek.
- [x] 1.2 **[Ben]** Whop Destek'e kategori onayı için taslak mesaj (ne satıldığı, "eğlence amaçlı" çerçevesi, terapi/
      sağlık/finans tavsiyesi olmadığı). **[Sen]** Gönder; yazılı onay gelmeden Aşama 3 yayına alınmaz.
      Kapandı 2026-12-20: ayrı onay gerekmedi, ödemeler sorunsuz alınıyor (kullanıcı).
- [x] 1.3 **[Sen]** Vergi ayarı ve mali müşavirle Türkiye'deki gelir beyanı.
      Karar (2026-12-18): "Whop collects and remits" (Whop toplar ve öder, %2) kalır. "Whop toplar, sen ödersin"
      seçilmedi: ABD/AB/İngiltere'de vergi kaydı ve ödeme bize kalırdı. Gelir beyanı için mali müşavir: açık.
      Whop işletme adı "WizyClub" yapıldı. Destek cevabı PDF olarak masaüstünde (Whop-destek-tarot-onayi-2026-12-18.pdf).
- [x] 1.4 **[Sen]** Whop API anahtarlarını (sandbox + canlı) `.env.local` dosyasına koy; sohbete yapıştırma.

## Aşama 2: Ürünler

- [x] 2.1 **[Ben]** Her okuma için ürün ve fiyat (plan); `scripts/sync-whop.ts` ile (sandbox yerine canlıda gizli kayıtlar).
- [x] 2.2 **[Ben]** Eşleme dosyası `src/data/whop/plans.json`: Etsy ilan kimliği → `plan_…` (yalnız canlı).
- [x] 2.3 **[Ben]** Fiyatlar otomatik eşitlenir: 6 saatlik Etsy senkronu (sync job) Whop plan fiyatlarını da günceller
      (Whop API anahtarı GitHub secret olarak). Kullanıcı fiyatı yalnız Etsy'de değiştirir (karar 2026-12-18).
      Site ve Whop fiyatı yine de tutmazsa o okumanın satın al düğmesi kapanır (müşteri farklı fiyat ödemez).
      Yapıldı 2026-12-18: sandbox yok, doğrudan canlı hesapta gizli kayıtlar. API anahtarı `wizyclub-sync` ("Sell and
      manage subscriptions", süresiz) `.env.local` ve GitHub secret `WHOP_API_KEY`. `scripts/sync-whop.ts`
      (`npm run sync:whop`, `--dry`, `--only=<id>`): her okumaya gizli ürün + gizli tek seferlik plan, eşleme
      `src/data/whop/plans.json`. Etsy senkronu işinde çalışır; `src/config/site.ts` değişince de hemen çalışır.
      26 okuma oluşturuldu. Fiyat tutmazsa düğmenin kapanması 3. aşamada (düğme yapılınca).
      2026-12-19: fiyatlar vergi dahil (kullanıcının kararı): her planda `override_tax_type: "inclusive"` (`tax_type`
      salt okunur, onu yazmak sessizce yok sayılır); sync-whop yeni planları böyle açar, eskilerini bir kez düzeltir
      (`taxIncluded` bayrağı). Whop vergi alırsa fiyatın içinden ayırır, müşteri sitedeki fiyatı öder.
      Kur: Whop'ta yerel para birimi (adaptive pricing) açık; Whop'un kur API'si yok, kuru yalnızca ödemelerden
      görülür (`presentment_total / usd_total`, 2026-12-19'da TRY'de site kurundan ~%2 yüksek, çevirme ücretiyle).
      Karar: senkron değil, ödeme sayfasında açıklama ("döviz dönüşümü" penceresi: fiyatlar burada ve dolarda, bizim
      kurumuz, neden farklı olabileceği).
- [x] 2.4 **[Ben]** Canlıda aynı ürünler, onaydan sonra. (2.3 ile birlikte doğrudan canlıda yapıldı.)

## Aşama 3: Site (Astro)

- [x] 3.1 **[Ben]** `src/config/site.ts` içine `PAYMENTS.enabled` (false ile başlar).
- [x] 3.2 **[Ben]** Ödeme sayfası `/[lang]/checkout/[okuma]/`: okuma özeti, soru formu (soru, ad, doğum tarihi,
      isteğe bağlı fotoğraf yok), sonra Whop gömülü formu (`locale` dile göre, `appearance` site temasına göre).
      Form verisi `metadata` ile siparişe eklenir; uzunluk sınırı sandbox'ta denenir. 5 dil, Arapça sağdan sola,
      "her bölüm bir ekran" kuralı.
- [x] 3.3 **[Ben]** Teşekkür sayfası `/[lang]/checkout/thanks/`: "Siparişin alındı, e-postanı kontrol et" (ödendi
      demez); teslim süresi FAQ'daki kurala göre (12:00–22:00 TR saati içinde 1 saat, yoksa ertesi çalışma günü).
- [x] 3.4 **[Ben]** Whop betiği yalnızca ödeme sayfalarında yüklenir; diğer sayfalar bugünkü kadar hafif kalır.
- [x] 3.5 **[Ben]** `public/_headers`: CSP'ye `cdn.whop.com` ve Whop iframe/bağlantı adresleri, sadece gerekenler.
- [x] 3.6 **[Ben]** Okuma kartları ve okuma sayfası: ayar açıkken "Sitede satın al" butonu; Etsy bağlantısı ve Etsy
      atıf notu kalır.
- [x] 3.7 **[Ben]** Ödeme sayfaları `noindex`, site haritasında yok.
      Yapıldı 2026-12-18 (ayar kapalı, `PAYMENTS.enabled = false`): `/[lang]/checkout/[id]/` (soru, ad, isteğe bağlı
      doğum tarihi → "Ödemeye geç" → Whop formu; soru 450 karakterlik parçalar halinde `question_1..3` metadata'sı,
      ayrıca `listing_id`, `lang`, `name`, `birth_date`), `/[lang]/checkout/thanks/` (`status`a göre teşekkür /
      başarısız / kontrol ediliyor). Whop formu yalnız tr/es/en konuşuyor: ar ve ru sayfalarında form İngilizce.
      Whop betiği yalnız "Ödemeye geç"e basılınca yüklenir. Sitede CSP yok, 3.5'te eklenecek bir şey çıkmadı.
      Fiyat Whop'takiyle tutmazsa ödeme sayfası Etsy'ye yönlendirir, okuma sayfası düğmesi Etsy'de kalır (`sitePlan()`).
      Açık: gizli plan gömülü formda satılabiliyor mu, metadata Whop panelinde görünüyor mu (5.2'de gerçek ödemeyle).
- [x] 3.8 **[Ben]** Sepet, 2026-12-19: okuma sayfasında adet (1-10) ve "Sepete ekle", başlıkta sepet (Lucide paper-bag,
      kırmızı noktada adet), sağdan açılan sepet paneli; tek ödeme sayfası `/[lang]/checkout/` (Whop Elements `items`,
      sepetin tamamı tek ödeme). `/[lang]/checkout/[id]/` kaldırıldı. 26 planda `allow_multiple_quantity` açık
      (`sync-whop.ts`, `plans.json` içinde `multi: true`). Metadata artık satır satır: `lang`, `1_reading`
      ("<Etsy id> x<adet>"), `1_name`, `1_birth`, `1_country`, `1_questions` (uzunsa `1_questions_1`, `_2`),
      `1_second`, sonra `2_...`. Whop sınırları denenerek ölçüldü: en çok 40 alan, değer başına en çok 512 karakter;
      bu yüzden sepette en çok 4 farklı okuma (en uzun yanıtlarla 33 alan). Ödeme başarılıysa teşekkür sayfası
      sepeti boşaltır.

## Aşama 4: Sipariş takibi

- [ ] 4A.1 **[Sen]** Whop'ta sipariş e-posta bildirimlerini aç. Siparişler Whop panelinde; okuma müşterinin e-postasına
      gönderilir. Sunucu yok.
- [ ] 4A.2 **[Ben]** Teslim e-postası için 5 dilde şablon metinler (sen kopyalayıp kullanırsın).
- [ ] 4B.1 (birkaç gerçek siparişten sonra) **[Ben]** Panel reposunda `POST /webhooks/whop`: imza doğrulama, 5 dakikadan
      eski bildirimi reddetme, `webhook-id` ile tekrar ayıklama, 5 sn içinde yanıt.
- [ ] 4B.2 **[Ben]** Panelde Whop siparişleri Etsy siparişlerinin yanında (kaynak: Whop); `payment.succeeded`,
      `refund` ve `dispute.*` olayları işlenir. D1 bütçe kuralları (D29/D34) geçerli.
- [ ] 4B.3 **[Ben]** Whop'ta webhook kaydı, gizli anahtar panel Worker'ının gizli değerlerine.

## Aşama 5: Deneme ve açılış

- [x] 5.1 Sandbox yok (Whop gizli kayıtları doğrudan canlıda); yerine 5.2.
- [x] 5.2 **[Sen]** Canlıda gerçek ödemeler (2026-12-18/19): kendi kartla 2 red (satıcı = alıcı), başka kartla 2
      başarılı. Sepetle gerçek ödeme: `docs/plan/odeme-sonraki.md` 0b.1.
- [ ] 5.3 **[Sen]** Gerçek telefonda deneme (iPhone + Android, Apple Pay / Google Pay) → `docs/plan/odeme-sonraki.md` 0b.3 ve 1.
- [x] 5.4 Ön koşul: Gizlilik, Şartlar, Sorumluluk reddi ve İade koşulları yayında (docs/durum.md yapılacaklar 6.5).
      2026-12-19: Teslimat politikası da eklendi (`/[lang]/delivery/`, 5 dil); ödeme sayfasında üçü onay cümlesinde.
- [x] 5.5 **[Sen]** Açılış onayı. **[Ben]** `PAYMENTS.enabled = true`, yayın, docs/durum.md güncellemesi.
- [ ] 5.6 **[Ben]** İlk hafta: siparişler, reddedilen ödemeler, itirazlar, Whop ücretlerinin gerçek oranı.

## Aşama 6: Sonra (ayrıca karar verilecek)

- [ ] 6.1 Abonelik ürünleri (aylık okuma) → `docs/plan/odeme-sonraki.md` 4.
- [ ] 6.2 Üyelikle bağlantı: üyelik 2026-12-20'den beri canlı (`docs/plan/uyelik.md`); üye hesabında "Siparişlerim"
      için siparişin üyeye bağlanması (Whop metadata'sına üye kimliği ya da e-postayla eşleme) gerekir.
- [ ] 6.3 Whop affiliate kodları (`affiliateCode`) ile ortaklık programı.
