# WizyClub — plan (tek sayfa)

Son güncelleme: 2026-12-29. Yalnız açık işler burada. Biten iş `[x]` olarak [docs/bitenler.md](docs/bitenler.md)'ye, kendi
bölümüne taşınır. Ayrıntılar bağlantılı dosyalarda; kararlar ve sitenin durumu `docs/durum.md`.
**[Sen]** = senin kararın ya da işin, **[Ben]** = Claude.
**#numara** = işin [isler.md](isler.md)'deki numarası (kısa liste, kullanıcı oradan takip eder); iki dosya birlikte güncellenir.

Ayrıntı dosyaları: [Ödeme (ilk aşama)](docs/plan/odeme.md) · [Ödeme: sıradakiler](docs/plan/odeme-sonraki.md) ·
[Üyelik](docs/plan/uyelik.md) · [SEO / GEO](docs/icerik/seo.md) · [Durum ve kararlar](docs/durum.md)

---

**Ödeme denemeleri (Ümit, 2026-12-25):** deneme ortamında (Whop sandbox) yapılabilen her şeyi **[Ben]** orada denerim; kural ve sınırları `AGENTS.md`'de.
Sıradaki: #35 ilk yenileme (1 Ocak 2027). Orada denenemeyenler: #7 canlı anahtarın iade yetkisi, #20 gerçek kesinti, #22 Apple/Google Pay.

## 2. Ödeme: ilk hafta

- [ ] #20 **[Ben]** İlk hafta: siparişler, reddedilen ödemeler, itirazlar, Whop'un gerçek kesinti oranı. [Ödeme 5.6] 28 Aralık: gerçek satış ve itiraz yok; yalnız 18-20 Aralık denemeleri (7 ödeme, 3'ü geçti). Kesinti 1,20 $'da 0,45 $, 2,40 $'da 0,47-0,50 $; gerçek oran ilk normal satışta.

## 3. Üyelik (canlıda) — [docs/plan/uyelik.md](docs/plan/uyelik.md)

- [ ] #62 **[Sen + Ben]** Gelecek planı (kullanıcı, 2026-12-24): Roamless üzerinden +1 ABD telefon numarası; müşteri destek aramaları, SMS ve
      doğrulama işlemleri için. WhatsApp Cloud API ayrıca değerlendirilecek.
- [ ] #78 **[Sen + Ben]** Microsoft client secret'ını bitmeden yenile (28 Aralık 2026'da alındı, **27 Aralık 2028'de** dolar; Kasım 2028'de yenilenir): portal.azure.com → Uygulama kayıtları → WizyClub → Sertifikalar ve gizli diziler → Süre sonu. Yenisi `.env.local` ve Cloudflare'a (`wizyclub-api`, `MICROSOFT_CLIENT_SECRET`).

## 3b. WizyClub paneli (thedottiefamily.com içinde) — öncelikli

Kullanıcının kararı (2026-12-21): WizyClub'ın yönetimi panelde. Sağ üstteki WizyClub düğmesi paneli **WizyClub
moduna** çevirir (sekmeler WizyClub'ınki olur, tekrar basınca Etsy paneline dönülür); panelin stili aynı kalır.
Ürünler artık Etsy'den çekilmez: sitenin kataloğu panelden yönetilir, **Etsy'den tamamen ayrı** (Etsy'den yalnız
yorumlar okunur). Panel `wizyclub` D1'ine bağlı (`WIZY`); şema ve migration'lar bu repoda (`api/migrations/`).
Panelde karar: D66 (`umittasdemir1/etsy`, `docs/decisions.md`).

- [ ] #7 **[Sen]** Panelde WizyClub düğmesine bas, dört sayfaya bak; gördüğünü yaz. İlk gerçek iadede "İade et" düğmesini dene
      (iade kodu deneme ortamında çalıştı, 2026-12-25; canlı anahtara `payment:manage` izni aynı gün eklendi ve para oynatmadan doğrulandı).
- [ ] #67 **[Ben]** (~2027-01-20) Türkçe okuma sayfalarının Google başlık ve açıklamaları: 24 Aralık metinlerinin Search Console rakamlarına bak, zayıf kalanları yenile. [SEO, "Reading texts"]
- [ ] #30 **[Ben]** Müşteriler: WizyClub üyesi Etsy müşterisiyle e-postadan eşlenir (müşteri kartında "WizyClub üyesi"),
      ortak e-posta çıkış listesi.

## 3c. Yeni adresler (Etsy'den ayrıldıktan sonra)

Site Etsy'ye hiçbir şeyle bağlı değil: API çağrısı, bağlantı, resim, ad, kod yok. Alt bilgideki Etsy marka notu da
kalktı (kullanıcının kararı, 2026-12-22).

- [ ] #17 **[Ben]** Search Console'da yeni adresler ve yönlendirmeler (2026-12-23'te bakıldı: dizin raporu
      hâlâ 18 Aralık'a ait, adresler 22'sinde değişti; ~30 Aralık'ta yeniden). Eski adresler 301 ile yenilerine gidiyor.

## 4. Ödeme: sıradakiler — [docs/plan/odeme-sonraki.md](docs/plan/odeme-sonraki.md)

**Whop'tan daha çok yararlanma** (Whop belgeleri ve paneli incelendi, 2026-12-25):

- [ ] #22 Yurt dışı müşteride Google Pay / Apple Pay ile ilk ödeme Whop panelinde görülsün. Whop Destek'e soruldu (2026-12-25, whop.com/support, "Whop Apple Pay and Google Pay…" sohbeti): yapay zekâ yanıtı, belgelerde satıcının ülkesine göre engel yok ama Türkiye için kesin söylenemiyor; temsilci 26 Aralık 08:00-15:00 (Türkiye) ya da 28 Aralık'ta. Sandbox'ta denenemez. [1] Hesaba bakan yanıt (2026-12-26, yapay zekâ): kısıtlı ödeme yöntemi ya da uyarı yok, satıcının ülkesi cüzdanları kapatmıyor, açılacak ayar yok; `OR_BIBED_10` büyük olasılıkla deneyenin Türk Google hesabı/kartı yüzünden. Kalan: ilk yurt dışı cüzdan ödemesi. Whop kaydı (2026-12-26): wizyclub.com `apple_pay: ready`, ilişkilendirme dosyası Whop'unkiyle aynı; canlı anahtara `domain:read` eklendi. Şimdiye kadarki 7 ödemenin hepsi Türkiye'den, kartla. Kullanıcının denemesi (2026-12-27): ABD VPN'i + gizli sekmede Google Pay `OR_BIBED_10` vermedi, kart eklemeyi istedi; yani Google Pay ABD'den açılıyor. Aynı gün VPN'le kart eklemeyi de denedi, Google eklettirmedi (nedeni bilinmiyor; kullanıcıya göre VPN'i fark etti). Kullanıcının kanısı: sorun Türkiye'den bağlanmaktı, ödeme tarafı tamam. İlan açıldı, başvuru bekleniyor (2026-12-27). Kalan: tamamlanmış bir Google Pay ödemesi ve Apple Pay. Whop belgesine göre `ready` = Apple alan adını onayladı, Google Pay'i de kapsar; hazır test servisleri bu iş için uygun değil (araştırıldı, 2026-12-26). **[Sen]** Deneme: Upwork ya da Fiverr'dan (ilan ~5 $) önce ABD'den iPhone + Apple Pay, sonra gerekirse İngiltere/Almanya'dan Android + Google Pay; "Yes or No Tarot Reading" (indirimle 2,50 $), kupon yok, yorum istenmez, okuma gönderilmeden panelden iade (#7'nin iade denemesi de olur).
- [ ] #35 Abonelik (`docs/plan/abonelik.md`; herkese açık, 2026-12-25; deneme ortamında baştan sona çalıştı: üyelik, Pusula Okuması, %15 indirim, paket değişikliği, iptal, iade; kalan: ilk yenileme): Whop planı, abonelik sayfası (5 dil), haftalık soru akışı, Şartlar/İade maddeleri,
      **[Sen]** gerçek kartla deneme. [4]
- [ ] #85 *(askıda: kullanıcının kararı, 2026-12-30)* Sabah burç bildirimi: `HOROSCOPE_PUSH` (`src/config/site.ts`) false, `push_auto` 'daily' kapalı (0039). Yazdırma en pahalı işti: bir dilde 4 tura kadar yazma + kontrol, eksik kalan her çalışmada yeniden. Açılırsa önce örnek sözler onaylanır, tur ve tekrar sınırlanır, kontrol ucuz modele verilir.
- [ ] #36 *(en sona: kullanıcının kararı, 2026-12-26)* Whop ortaklık (affiliate) programı: bağlantı, takip ve ödeme Whop'tan. Whop'un varsayılan payı %30; öneri ilk satıştan %15, **[Sen]** oran. [5, Ödeme 6.3]
- Şimdilik yok: Whop reklamları ve reklam takibi (bütçe olunca), ücretsiz deneme, PayPal (30.000 $ satış şartı), taksit (kategoriye kapalı). Erken itiraz uyarısı olduğu gibi kalır: uyarı başına 29 $, 500 $ altını otomatik iade eder, ama yeni hesabı korur; satış geçmişi oluşunca yeniden bakılır.

## 5. İçerik (arama trafiği)

- [ ] #82 **[Sen + Ben]** OpenAI bakiyesi (29 Aralık 2026'da `credit_balance_exhausted`): 31 Aralık'tan önce yüklenir, `daily.json` 31 Aralık'ta bitiyor.
      Sonra **[Ben]** "Daily horoscopes" işini elle çalıştırır, bildirim sözlerini, haftalık burçları, ürün çevirilerini ve Wizy'yi (`POST /dream`) kontrol ederim.
- [ ] #83 **[Ben]** (~2027-01-26) Burç uyumu: 78 eşleşme sayfası 140-230 kelime. Search Console'da en çok gösterilen eşleşmeler önce uzatılır
      (`src/data/sign-guides/{lang}.json`, beş dil).
- [ ] #25 **[Ben]** Canlı medyum sayfası (Kasamba, Keen, Psychic Source ortaklık bağlantıları).
- [ ] #39 **[Sen + Ben]** RoxyAPI (roxyapi.com), bir kerelik (kullanıcının kararı, 2026-12-22): **[Sen]** bir ay Starter
      (39 $, 50.000 istek); **[Ben]** o ay içinde işimize yarayan her şeyi (önce 2.200+ rüya sembolü, dillerinde; sonra melek
      sayıları, kristaller, numeroloji anlamları vb.) WizyClub'ın kendi veritabanına kaydederim; **[Sen]** ay bitmeden
      üyeliği iptal edersin. Şartları (18 Aralık 2026): ücretli dönemde alınan sonuçlar kalıcı ve geri alınamaz lisansla
      bizde kalır (5.2), çevirebilir, kısaltabilir, yeniden yazabiliriz (5.3); deneme anahtarıyla alınanlar kullanılamaz,
      toplu veri seti olarak dağıtılamaz (5.5: indirilebilir dosya ya da API olarak sunmayız), model eğitiminde
      kullanılamaz. Ödeme iade edilmez. Sitede metinleri olduğu gibi değil, kendi sözlerimizle yeniden yazarak
      kullanırız (aynı metni gösteren başka siteler var; Google özgün metni öne çıkarır).
- [ ] #23 **[Ben]** Rüya metinleri baştan, **gerçek tabir** olarak (başladı 2026-12-28; Claude yazıyor). Nasıl, neye bakarak, hangi araçla: [ruyalar.md](ruyalar.md).
      Önce harf sayfalarındaki 1.029 kısa rüya: 153'ü yazıldı (ilk 53'ünü kullanıcı onayladı), 876'sı kaldı; 2026-12-28'de ara verildi, sıradaki `blue`. Nasıl sürdürüleceği `ruyalar.md` bölüm 1'de (güncel sayı: `node scripts/dreams.mjs next 0`).
      Sonra ayrı sayfası olan 178 rüya. Rüya listesi, adlar ve sayfalar aynı kalır. Bitince Rusça ve İspanyolcaya bir kez daha bakılır (kaynakları daha zayıf).
- [ ] #15 **[Sen]** Rüya metinlerine yeniden yazılınca göz at (özellikle Türkçe); `src/data/dreams/`.
- [ ] #24 **[Ben]** Rüya sayfaları kademeli büyür (kullanıcının kararı, 2026-12-22): kendi sayfası olan 178 rüya × 5 dil ile
      başladık; kalan ~1.030 rüya harf sayfalarında kısa anlamıyla durur. Hepsine birden sayfa açılmaz (≈6.000 sayfa:
      Google seri üretim yapay zekâ içeriğini bütün siteye ceza olarak yansıtabilir). Search Console'da sitemize arama
      getiren ya da aranıp sayfası olmayan rüyalara ayda 50–100 yeni sayfa (`list.json` → `featured`).

## 6. Marka, sosyal, ölçüm

- [ ] #13 **[Sen]** Sosyal hesaplar (isim önerisi ve sıra: `docs/hesap/sosyal-medya.md`), dile göre (WizyClub ana hesap, WizyClub Türkiye, WizyClub Spain…): önce Pinterest, Instagram,
      TikTok; sonra Facebook, X, YouTube, Snapchat, Telegram. İkonlar alt bilgide bağlantısız duruyor. **[Ben]** bağlantıları `SOCIAL`'a yazmak (`src/config/site.ts`: footer ikonları ve schema.org sameAs).
- [ ] #79 **[Sen + Ben]** Yeni Pinterest pinleri, 10 Ocak 2027'den itibaren (ilk 34'ü 9 Ocak'ta biter). Ayrıntı: `docs/hesap/sosyal-medya.md` bölüm 8.
- [ ] #80 **[Sen + Ben]** Otomatik sosyal medya: içerik GitHub Actions'ta hazırlanır, Buffer paylaşır; önce İngilizce Instagram, Pinterest, TikTok. Sırası: [plan](docs/plan/sosyal-otomatik.md) bölüm 10.
- [ ] #18 DMARC, önce rapor sonra sıkılaştırma (kullanıcı kararı, 2026-12-26; yarın doğrudan `quarantine` yapılmaz):
      1. Bitti (2026-12-26): Cloudflare DMARC Management açık, ana alan adının kaydında rapor adresi (`rua`) var, `p=none`.
      2. Bitti (2026-12-26): aynı `rua` `_dmarc.mail` kaydında da, `p=reject`. Cloudflare'in ekranı yalnız ana alan adını
         destekler; mail'in raporları orada görünmeyebilir, bakılacak.
      3. **[Ben]** En az bir hafta rapor (~5 Ocak; az posta varsa daha uzun), sorun yoksa ana alan adı `p=quarantine; pct=10`, sonra
         %100. Sipariş ve kod e-postaları `mail.wizyclub.com`'dan gider, bundan etkilenmez; etkilenen Google Workspace postasıdır.
- [ ] #45 **[Ben]** Bing raporu: yeni anahtar kabul edildi (HTTP 200), 2026-12-28'de dizinde 0 sayfa vardı, 100 sayfa elden gönderildi. ~2027-01-05'te yeniden bak; Arapça burçların düşüşüne de. [SEO, "Second read"]
- [ ] #41 **[Sen + Ben]** Gerçek telefon ve masaüstünde tasarım turu; geri bildirime göre düzeltmeler (sürekli).
