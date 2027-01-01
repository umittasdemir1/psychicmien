# Otomatik sosyal medya sistemi (#80)

29 Aralık 2026. Plan iş listesinde; Buffer hesabı açıldı (31 Aralık), Pinterest, Instagram ve TikTok bağlandı (1 Ocak 2027), günlük burç carousel'i aynı gün denendi (bölüm 11); günlük iş henüz kurulmadı. Hesap adları ve bağlantılar: `docs/hesap/sosyal-medya.md`.

Bu repo herkese açık: buraya anahtar, şifre ya da kişisel e-posta **yazılmaz**.

## 1. İstenen

- Elle dosya yüklemek ve hesapları durmadan açmak yok: hazırlık da paylaşım da kendiliğinden.
- Ümit'in bilgisayarı ve Claude'un sohbeti kapalıyken de çalışır.
- Zamanla bütün hesaplar; önce İngilizce üç hesap.

## 2. Kısaca

**İçeriği bizim sistem üretir, paylaşımı Buffer yapar.**

| Bizim sistem (GitHub Actions) | Buffer |
|---|---|
| Konuyu seçer, yazıyı yazar | Hazır olanı alır |
| Resmi ve videoyu çizer, her ağın ölçüsüne getirir | Günü ve saati gelince paylaşır |
| Kontrol eder, sorun olursa e-posta atar | |

İçerik bizde kaldığı için Buffer fiyatını ya da kurallarını değiştirirse başka servise geçilebilir.

## 3. Her gün ne olur

1. GitHub'daki iş günde bir kez çalışır, Buffer'da hangi paylaşımların beklediğine bakar.
2. Eksik günlerin yazısını, resmini ve videosunu hazırlar.
3. Kontrol eder: ölçü, yazı uzunluğu, kesik harf, tekrar, saçma cümle, doğru bağlantı. Geçmeyen paylaşılmaz.
4. Resim ve video Cloudflare'a (R2, img.wizyclub.com) konur; repoya eklenmez.
5. Buffer'a gün, saat, pano ve bağlantıyla gönderilir. Bağlantılarda `utm_source` olur.
6. Buffer zamanı gelince paylaşır.
7. Paylaşılamayan bir sonraki çalışmada görülür ve e-postayla bildirilir.

## 4. Ne paylaşılır

Malzeme sitede hazır: günlük burçlar, haftalık yorumlar, 78 tarot kartı, burç ve kart listeleri.

| Ağ | Biçim | Sıklık |
|---|---|---|
| Instagram | Gönderi, bazı günler Reels | Günde 1 |
| TikTok | 10-15 saniyelik dik video | Günde 1 |
| Pinterest | Dik resim (1000 × 1500), siteye bağlantılı | Günde 3-4 |

- Az ve iyi: otomatik paylaşım tek başına takipçi getirmez.
- Rüya pini yapılmaz (Pinterest'te aranmıyor).
- Yazılar sitenin sesiyle: gerçekçi, doğrudan. Fal satışı her gönderide değil, ara sıra.
- Günlük burç en çok 3 gün önceden hazır olur; kartlar ve listeler daha önceden sıraya girer.

## 5. Buffer

29 Aralık 2026'da Buffer'ın kendi sayfalarından okundu.

| | Ücretsiz paket |
|---|---|
| Hesap | 3 |
| Bekleyen paylaşım | Hesap başına 10; çıktıkça yeri açılır |
| Sistemden yönetme (API) | Dahil |
| İstek | 15 dakikada 150, günde 600, ayda 3.000'e kadar |

- Ücretli paket (Essentials): hesap başına ayda 5 dolar, yıllık ödemeyle.
- Desteklediği ağlardan bize gerekenler: Instagram, Facebook sayfası, TikTok, Pinterest, YouTube Shorts, X. **Snapchat ve Telegram yok**; Telegram ayrıca bağlanabilir.
- 10 sınırı: Instagram ve TikTok'ta 10 güne, günde 4 pinle Pinterest'te 2-3 güne yeter.
- Resim ve video önce Buffer'a yüklenir (açık adresten kendisi indirir), sonra paylaşıma eklenir.

**Tam otomatik için hesap türleri:** Instagram işletme ya da içerik üretici (kişiselde yalnız telefona hatırlatma gelir); TikTok işletme; Pinterest şimdiki haliyle uygun.

### Nasıl yönetilir

| | Ne işe yarar |
|---|---|
| **API** | Asıl sistem: GitHub'daki günlük iş paylaşımları bununla gönderir; bilgisayar ve sohbet kapalıyken de çalışır. |
| **MCP** | Claude'u sohbetten Buffer'a bağlar ("bu hafta ne çıkacak?"). Yalnız sohbet açıkken; şart değil, sonra eklenebilir. Sınırları API ile ortak. |

- **Claude:** paylaşım ekler, gün ve saat verir, bekleyen ve çıkanları görür, bekleyeni siler, gerekirse düzeltip yeniden ekler.
- **Yalnız Ümit:** Buffer hesabını açar, ağlara giriş yapıp bağlar, anahtarı oluşturur, kopan bağlantıyı yeniler.
- Anahtar yalnız gizli ayarlarda durur; sohbete ve repoya yazılmaz. İlk deneme paylaşımı Ümit'e sorularak gönderilir.

### Bağlantı koparsa

Hesap bağlanırken ağ, Buffer'a o hesap adına paylaşma **izni** verir (şifre verilmez). Kopmak, bu iznin geçersiz olmasıdır.

- **Neden:** ağın şifresi değişir; Buffer'ın izni ayarlardan kaldırılır; hesap türü değişir; ağ şüpheli giriş görüp izinleri iptal eder; iznin süresi dolar.
- **Ne olur:** yalnız o ağda paylaşım durur. Hesaba, eski paylaşımlara ve takipçilere bir şey olmaz. Çıkmayan içerik bizde kalır, yeniden gönderilebilir.
- **Nasıl anlaşılır:** günlük iş çıkmayan paylaşımı görür, Ümit'e e-posta atar; en geç bir gün içinde.
- **Nasıl düzelir:** Ümit Buffer'da o hesabı yeniden bağlar, ağa giriş yapıp izin verir. Claude yapamaz.
- **Azaltmak için:** işletme hesabına geçiş Buffer'a bağlamadan **önce** yapılır; sonra şifre ve hesap türü gereksiz yere değiştirilmez.

## 6. Neden bütünüyle kendi sistemimiz değil

VPS yalnız bir bilgisayar verir; engel **ağların paylaşım izni**. Postiz gibi ücretsiz bir programda da izinleri bizim almamız gerekir.

| Ağ | Doğrudan bağlanmak |
|---|---|
| Instagram | Mümkün görünüyor: Meta, yalnız kendi hesabını yöneten uygulamadan inceleme ve işletme doğrulaması istemiyor. Uygulamanın yayında olması gerekiyor mu, belli değil; denenmedi. |
| Pinterest | Mümkün: onay için çalışan sistemin videosu istenir (onaysız pinleri yalnız biz görürüz). Diğer yol RSS: onaylı site ve işletme hesabı yeter, günde en çok 200 pin, saati Pinterest seçer. |
| TikTok | **Olmaz:** "yalnız kendi hesaplarına yükleme yapan araç" denetimde kabul edilmiyor; denetimsiz paylaşım gizli kalır. |

- Tarayıcıya otomatik tıklatmak yapılmaz: hesap kapanabilir.
- VPS bu iş için gerekmiyor; aylık ücreti ve bakımı var. Başka iş için alınırsa sistem oraya taşınabilir.
- **İleride:** hesap sayısı artınca Instagram ve Pinterest doğrudan bağlanır, Buffer'ın ücretsiz yerleri TikTok gibi ağlara kalır.

## 7. GitHub sınırları

Herkese açık repoda çalıştırmak ücretsiz, aylık dakika sınırı yok. 23-29 Aralık'ta 200 iş toplam yaklaşık 6,5 saat sürdü, hepsi hatasız.

| Dikkat | Önlem |
|---|---|
| Zamanlı iş geç başlayabilir, bazen hiç başlamaz | Paylaşımlar günler önceden Buffer'da bekler |
| 60 gün hareketsiz repoda zamanlı işler durur | Günlük burçlar her gün repoya yazılıyor |
| Resim ve video repoyu şişirir | R2'ye konur |
| Kurallar projeyle ilgisiz ve aşırı kullanımı yasaklıyor; sosyal medyadan söz etmiyor | Günde bir kısa iş, yalnız sitenin içeriği. Sorun olursa Cloudflare'a taşınır |

## 8. Müzik

- **Popüler şarkı kullanılmaz:** işletme hesapları ticari kullanıma açık müzikle sınırlı; izinsiz şarkıda ses kapatılabilir ya da video engellenebilir.
- TikTok'un ticari müzik kütüphanesi yalnız TikTok'ta geçerli ve Buffer'dan seçilemiyor.
- Buffer'ın Instagram Reels için müzik alanı var; işletme hesabına hangi parçaların açık olduğu doğrulanmadı.

**Yol:** müzik videonun içine konur. 10-15 sakin parça; her birinin lisansı ticari kullanıma ve Instagram, TikTok, YouTube, Pinterest'in
hepsine izin vermeli. Parçanın adı, kaynağı ve lisansı listelenir ve saklanır. Aynı video her ağa gider.

Bedeli: popüler seslerin getirebileceği ek izlenme kaçar. Çok tutan bir video istenirse telefondan TikTok'un müziğiyle elle paylaşılır.

## 9. Elle kalanlar

- Hesapları açmak, Buffer'a bir kez bağlamak, bağlantı koparsa yenilemek.
- Ara sıra yorum ve mesajlara bakmak (otomatik cevap yok).

## 10. Sıra

1. [x] Plan iş listesine alındı (29 Aralık).
2. [ ] **[Claude]** Örnekler. Günlük burç carousel'i yapıldı, beğenildi ve paylaşıldı (1 Ocak, bölüm 11). Kalan: bir müzikli video. **Sen beğenmeden hiçbir şey paylaşılmaz.**
3. [x] **[Sen]** TikTok `wizyclub` (eski hesap güncellendi, 1 Ocak 2027). TikTok web sitesi bağlantısı için işletme evrakı istedi; öneri kişisel hesap, bağlantı alanı 1.000 takipçide. Instagram işletme hesabı.
4. [x] **[Sen]** buffer.com'da ücretsiz hesap aç, Instagram, Pinterest ve TikTok'u bağla. Hesap açıldı (31 Aralık, ücretsiz paket); üçü de bağlandı (1 Ocak 2027, 3/3). TikTok'ta otomatik paylaşım da çalıştı (1 Ocak).
5. [x] **[Sen + Claude]** Buffer anahtarı GitHub'ın gizli ayarlarında: `BUFFER_API_KEY` (1 Ocak 2027; 1 Ocak 2028'de doluyor, #88). Denendi: üç hesap da bağlı görünüyor.
6. [ ] **[Claude]** Günlük işi kur (carousel'i her gün çizip Buffer'a veren GitHub işi). Elle deneme tamam; kurulumu Ümit'le konuşulacak, onayı henüz yok.
7. [ ] İki hafta düzgün giderse Türkçe hesaplar, YouTube ve Facebook; sonra İspanyolca; en son Arapça ve Rusça.

Sistem açılana kadar Pinterest'te `sira-N.csv` dosyaları, Instagram'da hazır 9 gönderi sürer. Açılırken bekleyenlere bakılır, aynı şey iki kez çıkmasın.

## 11. Günlük burç carousel'i (1 Ocak 2027'de denendi)

**Düzen (Ümit'in seçimi):** günde 4 gönderi, her biri 5 resim: kapak, üç burç (her burca bir sayfa), WizyClub tanıtımı. Sırayla Koç-İkizler, Yengeç-Başak, Terazi-Yay,
Oğlak-Balık. Kapak Ümit'in resmi (`social/carousel/cover.webp`); tarihi ve burç adlarını betik yazar.

- **Ek API harcaması yok (Ümit'in kuralı):** yazılar `daily.json`'daki İngilizce yorumun ilk cümleleri, olduğu gibi; çizimler sitenin kendi çizimleri.
- **Çizmek:** `npm run build`, sonra `CHROME=… node scripts/make-horoscope-carousel.mjs 2027-01-01` → `social/carousel/<gün>/` (repoya girmez).
- **Göndermek:** `BUFFER_API_KEY=… node scripts/post-carousel.mjs 2027-01-01 1 instagram,tiktok` (1-4: hangi gönderi). **Hemen yayınlar.** Gidenler `<gün>/sent.json`'da, aynısı iki kez gitmez.
- **Açıklama:** burçlar ve tarih, "Swipe to read yours…", wizyclub.com, beş etiket.

| Ağ | Nasıl | Öğrenilen |
|---|---|---|
| Instagram | Kendisi yayınlanır | Buffer carousel'e müzik koyamıyor (yalnız Reels). Yayından sonra telefonda Düzenle ile müzik eklenebiliyor: Ümit yaptı, oldu. |
| TikTok | Telefona bildirim (`notification`) | Otomatik de çıkıyor ama müziksiz. Bildirimde Ümit müziği seçip kendisi paylaşır; telefonda Buffer uygulaması kurulu olmalı. Açıklama tek parça, başlık kutusu boş. "Kendi markan" ayarı elle açılır. |
| Pinterest | Gönderilmiyor | Buffer pinde tek resim kabul ediyor; günlük yorum zaten ertesi gün eskiyor. |

- Yayına çıkan gönderiyi Buffer ağdan silemez; uygulamadan elle silinir.
- **Deneme:** dördü de iki ağda yayında. Instagram: [1](https://www.instagram.com/p/DhqcBVflBkW/), [2](https://www.instagram.com/p/DhqeP9olIff/), [3](https://www.instagram.com/p/DhqeQu0lJFd/), [4](https://www.instagram.com/p/DhqeR-8FHNJ/).
- **Konuşulacak:** her gün kendiliğinden çıksın mı; önerilen saatler 14:00, 16:00, 18:00, 20:00 (Türkiye). Günde dört TikTok bildirimi çok gelirse TikTok müziksiz ve tam otomatik olabilir.
- **Ümit'in kuralı:** paylaşmadan önce resim, açıklama, etiket ve müzik ona gösterilip sorulur.

## 12. Kaynaklar

- Buffer: [fiyatlar](https://buffer.com/pricing), [zamanlama](https://developers.buffer.com/guides/posts-and-scheduling.html), [sınırlar](https://developers.buffer.com/guides/api-limits.html), [resim ve video](https://developers.buffer.com/guides/hosting-media.html), [API](https://buffer.com/api)
- [Instagram izinleri](https://developers.facebook.com/documentation/instagram-platform/app-review), [TikTok kuralları](https://developers.tiktok.com/doc/content-sharing-guidelines), [Pinterest erişimi](https://developers.pinterest.com/docs/key-concepts/access-tiers/), [Pinterest RSS](https://help.pinterest.com/en-gb/node/1616), [Postiz](https://github.com/gitroomhq/postiz-app)
- Müzik: [TikTok ticari kütüphane](https://ads.tiktok.com/resources/help/article/commercial-music-library?lang=en), [Instagram](https://help.instagram.com/ipad-app/402084904469945)
- GitHub: [ücret](https://docs.github.com/en/billing/concepts/product-billing/github-actions), [sınırlar](https://docs.github.com/en/actions/reference/limits), [kurallar](https://docs.github.com/en/site-policy/github-terms/github-terms-for-additional-products-and-features)
