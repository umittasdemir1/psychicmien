# Meta kayıt: Facebook ile giriş

İşler listesindeki **38 numaralı işin** Facebook kısmı. Son güncelleme: 28 Aralık 2026.

Bu repo herkese açık. Buraya gizli anahtar, telefon, adres, kişisel e-posta ya da belge **yazılmaz**.

## Karar: vazgeçildi (28 Aralık 2026, kullanıcının kararı)

Meta yayın için işletme belgesi istediği için Facebook ile giriş açılmayacak. Kod ve anahtarlar duruyor, düğme kapalı.
İleride vergi levhası olursa aşağıdan devam edilebilir.

## O gün ne durumdaydı

**Giriş çalışıyor, müşterilere kapalı.** Uygulama Meta'da yayınlanmadığı için yalnızca uygulamanın yöneticisi girebiliyor.
Sitede Facebook düğmesi yok; Google, Microsoft ve e-posta koduyla giriş açık.

**Takıldığımız yer:** Meta'nın **Yayın** sayfasındaki **Publish** düğmesi soluk. Üstüne gelince "Unable to publish this app
because not all requirements are complete" diyor.

## Devam edilirse ilk adım

Meta, deneme verisinin görünmesinin 24 saat sürebileceğini söylüyor. Deneme girişi 28 Aralık'ta yapıldı.

1. [developers.facebook.com/apps](https://developers.facebook.com/apps) → **WizyClub**.
2. **Kullanım durumları → Özelleştir → Permissions and features**: `email` ve `public_profile` yanındaki "API Çağrıları"
   0'dan büyük mü? (Girişten önce ikisi de 0'dı.)
3. **Yayın** sayfası: **Publish** maviyse bas.
4. Hâlâ soluksa geriye işletme doğrulaması kalıyor (aşağıda).

## Uygulama

| | |
|---|---|
| Ad | WizyClub |
| Uygulama kodu (App ID) | `1749865896506952` (gizli değil, giriş adresinde görünür) |
| Kullanım durumu | Authenticate and request data from users with Facebook Login |
| İzinler | `email`, `public_profile`; başkası eklenmez |
| Geri dönüş adresi | `https://api.wizyclub.com/auth/facebook/callback` |
| Gizlilik ve veri silme | `https://wizyclub.com/en/privacy/` |
| Hizmet koşulları | `https://wizyclub.com/en/terms/` |
| Kategori | Yaşam Tarzı (Lifestyle) |
| Simge | `social/facebook/wizyclub_facebook_app_1024x1024.png` (Meta beyaz zemini kabul etmedi; şeffaf, renkli kıvrım) |
| İşletme hesabı | magicofmien (doğrulanmamış) |
| Durum | Unpublished / In development |

**Anahtarlar:** `FACEBOOK_CLIENT_ID` ve `FACEBOOK_CLIENT_SECRET`, Codespace'teki `.env.local` dosyasında ve Cloudflare'da
`wizyclub-api`'nin gizli ayarlarında. 28 Aralık'ta Meta'ya karşı denendi, geçerli.

## 28 Aralık 2026'da yapılanlar

- [x] Geliştirici kaydı ve uygulama açıldı; geri dönüş adresi, izinler, adresler, simge ve kategori girildi.
- [x] Anahtarlar Cloudflare'a kondu; `api.wizyclub.com/auth/facebook` Facebook'un giriş sayfasına gidiyor.
- [x] Yönetici hesabıyla baştan sona deneme: Facebook izni, e-postaya gelen kod, yeni WizyClub hesabı. Çalıştı.
- [ ] Yayın.

## Yayın için denenenler

| Denenen | Sonuç |
|---|---|
| İşletme hesabını uygulamadan ayırmak | Publish yine soluk. (Doğrulama başlatılınca hesap yeniden bağlandı.) |
| İki izni inceleme talebinden çıkarmak (**Review → Uygulama İncelemesi**, çöp kutusu) | İzinler uygulamada kaldı, Publish yine soluk; Yayın sayfasına "Data handling questions" maddesi eklendi |
| Veri sorularını açmak | İlk adımda "Business verification is required" diyor |
| İşletme bağlamadan yeni uygulama açmak (oluşturulmadı) | Şartlar ekranı aynı: işletme doğrulaması ve uygulama incelemesi |
| İşletme doğrulamasında e-posta ya da domain yöntemi | İkisinden sonra da belge istiyor |

## İşletme doğrulaması

**Hiçbir belge yüklenmedi, doğrulama gönderilmedi.** Meta girilen bilgilerle resmi bir kayıt bulamadığı için belge istiyor:

- İşletme Vergi Belgesi (vergi levhası; en sağlamı)
- İşletme Sicil veya Ruhsat Belgesi
- Kuruluş Belgesi
- İşletme Banka Hesap Özeti (kişisel hesap kabul edilir mi, bilinmiyor)

Belgedeki ad, formdaki işletme adıyla; adres ya da telefon da formdakiyle aynı olmalı. Türkçe belge geçerli. Gereksiz kişisel
bilgiler (TC kimlik numarası gibi) kapatılır. En kolay onay yolu **E-posta**: bir @wizyclub.com adresine kod gelir ve
belgede telefon numarası aranmaz.

Doğrulamadan sonra veri soruları, belki uygulama incelemesi gelir. Veri soruları Meta'ya verilen resmi beyandır; sitenin
gerçekte yaptığına göre cevaplanır.

## Kesin bilinmeyen

Meta'nın Facebook Login belgesi `email` ve `public_profile` için inceleme gerekmediğini yazıyor; uygulama paneli ise işletme
doğrulaması istiyor. Hangisinin geçerli olduğu, deneme sayacı güncellenince belli olacak.

## Yayınlanınca (Claude yapar)

1. Uygulamada görevi olmayan birinin Facebook hesabıyla `https://api.wizyclub.com/auth/facebook?back=/tr/&lang=tr` denenir.
   Bu çalışmadan düğme açılmaz.
2. `src/config/site.ts` → `ACCOUNTS.providers` listesine `"facebook"` eklenir.
3. Beş dilde gizlilik politikasına (`src/content/legal/*/privacy.md`) Facebook eklenir, tarihi yenilenir.
4. 38 numara `PLAN.md` ve `ISLER.md`'de kapatılır.

## Kaynaklar

- [Meta: Facebook Login, incelemesiz izinler](https://developers.facebook.com/docs/facebook-login/overview/)
- [Meta: uygulama yayınlama](https://developers.facebook.com/docs/development/release/)
- [Meta: işletme doğrulaması](https://developers.facebook.com/docs/development/release/business-verification/)
- [Meta: kabul edilen belgeler](https://business.facebook.com/business/help/159334372093366)
