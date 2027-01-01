# Sosyal medya hesapları (#13)

25 Aralık 2026. **Öneri**, son karar Ümit'in.

## 1. İsimler

Kural: `wizyclub` + dilin ya da ülkenin adı. Bitişik, küçük harf; nokta, alt çizgi, Türkçe karakter yok. Böylece aynı isim her ağda yazılabilir.

| Site dili | Kullanıcı adı | Görünen ad | Profildeki bağlantı |
|---|---|---|---|
| İngilizce (ana hesap) | `wizyclub` | WizyClub | wizyclub.com |
| Türkçe | `wizyclubturkiye` | WizyClub Türkiye | wizyclub.com/tr/ |
| İspanyolca | `wizyclubespanol` | WizyClub Español | wizyclub.com/es/ |
| Arapça | `wizyclubarabic` | WizyClub بالعربية | wizyclub.com/ar/ |
| Rusça | `wizyclubrussian` | WizyClub на русском | wizyclub.com/ru/ |

- **En dar sınır 15 harf** (X ve Snapchat). `wizyclubturkiye` tam 15, hepsine sığar.
- **"Spain" değil "español":** İspanyolca okuyanların çoğu İspanya'da değil, Latin Amerika'da ve ABD'de. Arapça ve Rusça da tek ülke değil, bu yüzden dil adı.
- `wizyclub` bir ağda doluysa ana hesabın yedeği: `wizyclubcom`.

## 2. Bugünkü durum (herkese açık sayfalardan bakıldı)

| Ağ | Bulunan |
|---|---|
| Instagram | `wizyclub` var: "PsychicMien" Pinterest hesabına bağlı görünüyor. **Ümit'in hesabı mı?** |
| Pinterest | `pinterest.com/wizyclub`, "PsychicMien" hesabını açıyor (6 pin, 1 takipçi). Adı `psychicmien`, bağlantısı Etsy mağazası. |
| YouTube | `@WizyClub` dolu: "Wizy Club", 1-2 video. **Bizim mi, başkasının mı?** Diğer dört isim için sayfa yok, boş görünüyor. |
| TikTok, X, Facebook, Snapchat, Telegram | Dışarıdan anlaşılmıyor; isim kayıt sırasında denenecek. |

"Sayfa yok" ismin kesin alınabileceği anlamına gelmez (kapatılmış ya da ayrılmış olabilir).

## 3. Kaç hesap

5 dil × 8 ağ = 40 hesap; bir kişi bakamaz, boş duran hesap güven kırar. Sırayla:

1. **Şimdi, paylaşım yapılacak 6 hesap:** `wizyclub` ve `wizyclubturkiye`; Instagram, TikTok, Pinterest.
2. **Şimdi, yalnız adı ayırmak için:** ana hesap YouTube, X, Facebook'ta; `wizyclubespanol` Instagram ve TikTok'ta. Resim ve bağlantı konur, siteye eklenmez.
3. **İlk 6 hesap düzenli yürüyünce:** İspanyolca açılır. Arapça (Instagram, TikTok, Snapchat) ve Rusça (Telegram) en son.

Kendi hesabı olmayan dilde site ana hesabın bağlantısını gösterir, eksik görünmez.

## 4. Açarken

- **E-posta:** kişisel adres değil, `social@wizyclub.com`. Aynı ağda ikinci hesap için `social+tr@wizyclub.com` denenir; kabul etmezse ayrı adres.
- **Hesap türü:** işletme (Pinterest'te site doğrulaması için şart). **İki adımlı giriş** açık, şifreler şifre kasasında.
- **Resim:** her hesapta logonun sarmal işareti.
- **Etsy'ye bağlantı yok**, Etsy adı geçmez.

Tanıtım yazıları (80 harfin altında, TikTok'a da sığar):

| Hesap | Yazı |
|---|---|
| `wizyclub` | Tarot, coffee cup readings and daily horoscopes by Mien. 18+ |
| `wizyclubturkiye` | Mien'den tarot, kahve falı ve günlük burç yorumu. 18+ |
| `wizyclubespanol` | Tarot, lectura del café y horóscopo diario con Mien. 18+ |

## 5. Kararlar

- [ ] İsimler bu tablodaki gibi mi?
- [x] Instagram `wizyclub` ve YouTube `@WizyClub` bizim mi? İkisi de bizim (1 Ocak 2027).
- [x] (28 Aralık: çevrildi, wizyclub.com onaylandı) Pinterest: "PsychicMien" hesabı WizyClub'a mı çevrilsin, yoksa yeni hesap mı? Öneri: çevrilsin (ad, resim, bağlantı); `wizyclub` adresi zaten oraya gidiyor. Etsy için kullanılıyorsa yeni hesap.
- [ ] Haftada kaç paylaşım, kim hazırlıyor? Otomatik sistem (#80): `docs/plan/sosyal-otomatik.md`.

## 6. Açılan hesaplar

Açtıkça bağlantıyı buraya yaz; Claude siteye ekler (`SOCIAL`, `src/config/site.ts`).

| Hesap | Bağlantı |
|---|---|
| Pinterest `wizyclub` (İngilizce) | https://www.pinterest.com/wizyclub/ (e-posta social@wizyclub.com; 28 Aralık'ta sitede) |
| Instagram `wizyclub` (İngilizce) | https://www.instagram.com/wizyclub/ (28 Aralık'ta sitede) |
| TikTok `wizyclub` (İngilizce) | https://www.tiktok.com/@wizyclub (1 Ocak 2027'de sitede) |
| YouTube `@wizyclub` (İngilizce) | https://www.youtube.com/@wizyclub (1 Ocak 2027'de sitede; Ümit'in eski kanalı, Google hesabıyla açılıyor; Buffer'da değil, ücretsiz üç yer dolu) |

Instagram profilindeki bağlantı `https://wizyclub.com/ig`: siteye gider, satışta "instagram, bio" yazar (`astro.config.ts` → `shortLinks`). Hesap `wizyclub` (28 Aralık: profil düzenlendi, paylaşım yoktu). İlk 9 gönderi ve açıklamaları: `social/instagram/posts/captions.md`, çizen `scripts/make-posts.mjs`. 1-3 28 Aralık'ta, 4 29 Aralık'ta, 5 30 Aralık'ta, 6 31 Aralık'ta, 7 1 Ocak'ta paylaşıldı; 8 ve 9, 2 ve 3 Ocak'ta. Pinterest'in Instagram'dan otomatik pinlemesi 29 Aralık'ta kapatıldı (pinler panosuz ve Instagram bağlantılı çıkıyordu).

## 7. Pinterest pinleri

34 pin (22 büyük kart, 12 burç): `social/pinterest/pins/`, toplu yükleme dosyası `social/pinterest/pins.csv`, ikisi de
`scripts/make-pins.mjs` ile yapılır. Yükleme: Pinterest → Ayarlar → İçeriği içe aktar → .csv yükle (yalnız bilgisayardan).
Günde 3 pin, 29 Aralık 2026 - 9 Ocak 2027; bağlantılarda `utm_source=pinterest`. Resimler bu repodan okunur: hepsi
yayınlanana kadar silinmez, yeri değişmez.

**Yükleme (29 Aralık):** 28 Aralık'ta yüklenen `pins.csv` (34) ve `lists.csv` (12) için Pinterest "Yükleme başarılı" dedi ama hiç pin
oluşturmadı, hata da bildirmedi; sebebi bilinmiyor (şüphe: aynı anda en çok 10 zamanlanmış pin). İkisi yeniden yüklenmez. 2 ve 8 pinlik
dosyalar dakikalar içinde çalıştı. Kalanlar `sira-N.csv`: sırada hiçbir zaman 10'dan çok pin beklemez, saatler UTC, sütun adları tırnak içinde.
`sira-1` 29 Aralık'ta yüklendi (9 pin zamanlı göründü); `sira-2` 31 Aralık'ta yüklendi; sırada `sira-3` 2 Ocak, `sira-4` 4 Ocak, `sira-5` 6 Ocak, `sira-6` 8 Ocak,
hepsi 17:00-22:00 arası. Kontrol: profil → Oluşturulanlar.

**Konu etiketleri (31 Aralık):** yalnız pin elle oluşturulurken eklenebiliyor; yükleme dosyasında sütunu yok, pin sonradan düzenlenirken de
kutusu çıkmıyor (kullanıcı baktı). Dosyadaki `Keywords` etiket olarak görünmez. Yüklenen pinler etiketsiz kalır.

Zengin pinler (28 Aralık): kart, burç, rüya ve kahve sayfaları Pinterest'e "makale" olarak kendini anlatıyor (`Base.astro` → `article`),
okumalar fiyatıyla "ürün" olarak (zaten vardı). Pinterest etiketi ve Dönüşüm API'si kurulmadı: ikisi de reklam ölçümü için, ziyaretçi verisi
gönderir ve gizlilik politikasındaki "reklam ya da izleme çerezi yok" sözüne ters düşer. Reklam verilirse yeniden bakılır.

## 8. Sıradaki pinler (#79)

İlk 34 pin 9 Ocak 2027'de bitiyor; yenileri 10 Ocak'tan başlar, günde 2-3.

**Pinterest Trends'in söylediği** (28 Aralık 2026, Amerika, son bir yıl):
- "zodiac signs" "tarot"tan fazla aranıyor: aynı grafikte aralık sonunda yaklaşık 75'e 47. Burçlar haziran-temmuzda en yüksekte;
  tarot yıl boyunca arttı ve aralıkta en yüksek yerinde.
- Arayanlar genç kadınlar: tarotta %73 kadın, %78'i 18-34 yaş; burçlarda %84 kadın, %67'si 18-34 yaş.
- "dream meaning" ve "dream interpretation" önerilerde çıkmıyor: rüya pinleri yapılmaz, rüya sayfaları Google için.
- Popüler pinler: burçlarda neredeyse hepsi **on iki burcu tek resimde** gösteren listeler (en kötü huy, elde etmesi ve tutması zor olan, kim
  kiminle, "The Dreamer" gibi lakaplar); tarotta kart resimlerinin yanında özet tablolar (22 kart, açılımlar, dört grubun evet/hayır'ı).
- İlgili aramalar: zodiac signs ships (burç çiftleri), tarot wallpaper, tarot aesthetic, 2027 vision board. Yaklaşan ilk gün Sevgililer Günü.

**Hazır (28 Aralık):** 1 ve 2. sıra, 12 pin: `social/pinterest/lists/`, yükleme dosyası `social/pinterest/lists.csv`, çizen
`scripts/make-lists.mjs`. İlk pinlerin yanında günde bir, 30 Aralık - 10 Ocak, 19:00. Bu dosya yeniden yüklenmez: pinleri `sira-N.csv` dosyalarında (7. bölüm).

**Sıra** (hepsini Claude çizer):
1. **On iki burç tek resimde (6-8 pin):** en zor huyu, kim kiminle, sevince ne yapar, kızınca ne yapar, neyi affetmez, bir kelimeyle.
2. **Tarot özetleri (5-6 pin):** 22 büyük kart, 78 kartın evet/hayırı (`src/data/tarot.ts`), dört grup, aşkta en iyi ve en zor kartlar.
3. **Aşk pinleri:** Sevgililer Günü için, ocak ortasından itibaren.
4. **56 küçük kart:** çizimleri hazır (`src/assets/tarot/22-…77-…`), `scripts/make-pins.mjs`'e eklenir.

**Hazır (31 Aralık):** 3 ve 4. sıra, 84 pin, `scripts/make-next-pins.mjs`: 56 küçük kart (`social/pinterest/minors/`), 14 aşk listesi ve 14 burç çifti
(`social/pinterest/love/`). 10 Ocak - 6 Şubat, günde 3 (17:00 kart, 22:00 aşk, 02:00 kart; Türkiye). Dosyalar `sira-7.csv` … `sira-16.csv`, her biri üç gün,
9 pin (sonuncusu 3); her dosya ilk gününde 02:00-17:00 arası yüklenir, bir öncekinin pinleri o zamana kadar çıkmış olur: 10, 13, 16, 19, 22, 25, 28, 31 Ocak, 3 ve 6 Şubat.

Sonra denenebilir: telefon duvar kâğıdı. Yazılar sitedeki metinlerden, başkasının pini kopyalanmaz. Bakılacak: Pinterest istatistikleri ve
panelde Kaynak: pinterest. Her yüklemede yalnız yeni pinlerin olduğu ayrı bir CSV; eski dosya yeniden yüklenirse pinler çift çıkar.
