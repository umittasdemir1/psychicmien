# WizyClub profil görselleri

**Ana sürüm için ilgili platform klasöründeki `brand` dosyasını yükle.** Dört sürümü yan yana görmek için `preview.png` dosyasını aç. Yükleme ekranında kareyi tam boy bırak. Yakınlaştırmak veya konumu değiştirmek ikonun çevresindeki boşluğu azaltır.

| Dosya adındaki sürüm | Görünüm |
|---|---|
| `brand` | Beyaz ikon. Sol üstte #C82418 ile başlayan zemin sağ altta #722F38 ile biter. |
| `rainbow` | Beyaz (#FFFFFF) zeminde yedi renkli orijinal ikon. |
| `dark` | Siyah (#0A0A0A) zeminde beyaz ikon. |
| `light` | Beyaz (#FFFFFF) zeminde siyah (#000000) ikon. |

## Yükleme ölçüleri

27 Aralık 2026 tarihinde kontrol edildi. Tüm ölçüler piksel cinsindendir. **†** işareti ikincil kaynaktan alınan bilgiyi gösterir. **—** incelenen resmî profil belgelerinde ilgili değerin belirtilmediği anlamına gelir. İkincil kaynakların biçim önerileri tüm kabul edilen biçimlerin kapsamlı listesi olmayabilir.

| Platform | Dosya ölçüsü | Öneri | En az | En çok | Biçimler | Kaynak |
|---|---:|---:|---:|---:|---|---|
| Instagram | 1080 × 1080 | 320 × 320 † | — | — | JPG, PNG † | [Instagram][ig] · [Tailor Brands][tailor] † |
| Facebook Sayfası | 1080 × 1080 | 320 × 320 † | 320 × 320 | — | JPG, PNG † | [Meta][fb] · [Sprout Social][sprout] † |
| Pinterest | 1080 × 1080 | 280 × 280 † | — | 10 MB † | JPG, PNG † | [Pinterest][pin] · [Sprout Social][sprout] † |
| X | 400 × 400 | 400 × 400 | — | 2 MB | JPEG, PNG, sabit GIF | [X Yardım Merkezi][x] |
| TikTok | 1080 × 1080 | — | 20 × 20 | — | JPG, PNG, GIF † | [TikTok][tt] · [Sprout Social][sprout] † |
| YouTube | 800 × 800 | 800 × 800 | — | 15 MB | JPG, PNG, BMP, sabit GIF | [YouTube kanal simgesi][yt-icon] · [YouTube Studio][yt] |
| Snapchat Public Profile | 1080 × 1080 | 320 × 320 † | 320 × 320 | 2 MB | PNG, JPG, JPEG | [Snapchat Business][snap] · [Sprout Social][sprout] † |
| Telegram | 1080 × 1080 | 640 × 640 † | — | — | JPG, PNG † | [Telegram][tg] · [Pixohub][pix] † · [GifSizer][gif] † |
| Master | 1600 × 1600 | — | — | — | PNG | Yüksek çözünürlüklü arşiv |

Instagram, Pinterest ve Telegram için incelenen yardım ve geliştirici sayfalarında resmî ölçü belirtilmemiş. Facebook, TikTok ve Snapchat için resmî kaynaklarda yalnızca alt sınır doğrulandı. Bu altı platform için 1080 × 1080 kullanıldı. YouTube’un 98 × 98 değeri ekrandaki görüntüleme ölçüsüdür. Telegram’ın [640 × 640 sohbet fotoğrafı][tg-photo] sunucudan alınabilen büyük kopyadır.

**Dosya sınırları** yalnızca profil fotoğrafına ilişkin kaynaklarda doğrulanabildiği ölçüde verildi. Genel paylaşımlar, reklamlar, kapaklar ve botlar için tanımlanan sınırlar kişisel profil yüklemelerine uygulanmadı. Tüm platform dosyaları 1 MB altında. Profil fotoğrafı için bir üst sınır yayımlanmadığında platformun kabulü canlı yüklemeyle sınanmadı.

## Hangi dosya nereye yüklenir?

Aşağıdaki ana dosyaların her biriyle aynı klasörde üç alternatif bulunur. Alternatif seçerken dosya adındaki `brand` bölümünün yerinde `rainbow`, `dark` veya `light` yazan dosyayı kullan.

| Profil alanı | Ana dosya |
|---|---|
| Instagram → Profili düzenle → Profil fotoğrafı | `instagram/wizyclub_instagram_brand_1080x1080.png` |
| Facebook → Sayfaya geç → Profil resmi | `facebook/wizyclub_facebook_brand_1080x1080.png` |
| Pinterest → Profili düzenle → Fotoğraf | `pinterest/wizyclub_pinterest_brand_1080x1080.png` |
| X → Profili düzenle → Profil fotoğrafı | `x/wizyclub_x_brand_400x400.png` |
| TikTok → Profili düzenle → Fotoğrafı değiştir | `tiktok/wizyclub_tiktok_brand_1080x1080.png` |
| YouTube Studio → Özelleştirme → Profil → Resim | `youtube/wizyclub_youtube_brand_800x800.png` |
| Snapchat → Public Profile → Edit Profile → Profile Photo | `snapchat/wizyclub_snapchat_brand_1080x1080.png` |
| Telegram → Ayarlar → Profil fotoğrafı | `telegram/wizyclub_telegram_brand_1080x1080.png` |

## Üretim ve kontrol

Her dosya opak RGB PNG olarak gömülü sRGB profiliyle kaydedildi. Daire kırpması yalnızca önizlemede kullanıldı. Kaynaklar beyaz ikon için `1000153183.png`, renkli ikon için `1000153182.png`. Light sürümünde orijinal siyah ikon `1000153180.png` kullanıldı. Üç kaynağın alfa kanalları birebir eşleşiyor. Kullanılan [marka paleti][palette] yedi renkten oluşur.

Alfa kırpmasından sonra ikon alanı 809 × 927 piksel. Her çıktı için ikon doğrudan kaynaktan Pillow LANCZOS ile küçültüldü. İkon yüksekliği tuvalin %56’sına en yakın tam pikseldir. Oran korunarak kırpılmış sınırlar merkeze yerleştirildi. 1600 × 1600 master dosyalarında bile ikon yüksekliği 896 piksel olduğu için büyütme gerekmedi.

[ig]: https://help.instagram.com/557544397610546
[fb]: https://en-gb.facebook.com/business/learn/lessons/facebook-creator-page
[pin]: https://help.pinterest.com/en/article/edit-your-profile
[x]: https://help.x.com/tr/managing-your-account/common-issues-when-uploading-profile-photo
[tt]: https://support.tiktok.com/vi/getting-started/setting-up-your-profile/adding-a-profile-photo-or-video
[yt-icon]: https://help.youtube.com/nonprofits/resources/how-to-guide/get-your-nonprofit-on-youtube/
[yt]: https://support.google.com/youtube/answer/10456525?hl=tr
[snap]: https://businesshelp.snapchat.com/s/article/public-profiles-business?language=en_GB
[tg]: https://core.telegram.org/method/photos.uploadProfilePhoto
[tg-photo]: https://core.telegram.org/bots/api#chatphoto
[sprout]: https://sproutsocial.com/insights/social-media-image-sizes-guide/
[tailor]: https://www.tailorbrands.com/blog/using-logo-on-social-media
[pix]: https://pixohub.com/resize/telegram-profile
[gif]: https://gifsizer.com/telegram-pfp-resizer
[palette]: https://github.com/umittasdemir1/psychicmien/blob/main/src/lib/spectrum.ts
