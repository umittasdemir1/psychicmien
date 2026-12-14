# Panelden (thedottiefamily / umittasdemir1/etsy) alınanlar

14 Aralık 2026'da kopyalandı. Kaynak repoda hiçbir şey değiştirilmedi. Bu klasör yeni Astro sitesi kurulurken başvuru
için var; site kurulunca kullanılan parçalar asıl yerlerine taşınıp bu klasör silinir.

## Kod (`etsy/`)

| Dosya | Ne işe yarar | Yeni sitede |
| --- | --- | --- |
| `client.ts` | Etsy v3 istekleri, 429'da bekleyip yeniden deneme, hız limiti başlıkları, sayfalama | OAuth (`getAccessToken`, `authorization` başlığı) çıkarılarak kullanılır |
| `types.ts` | Etsy'nin ham yanıt tipleri (listing, review, shop) | Aynen |
| `money.ts` | Etsy fiyat formatı (amount/divisor) | Aynen |
| `text.ts` | HTML entity çözme | Aynen |
| `listings-sync.ts`, `reviews-sync.ts` | Panelin senkron mantığı (D1'e yazar) | Yalnızca örnek; D1 kısmı kullanılmaz |

## Veri (`data/`)

- `listings.json`: 39 aktif okuma (başlık, açıklama, fiyat, etiket, görsel). Tasarım taslakları için örnek veri. Canlı
  sitede veri Etsy API'den gelir.
- `shop.json`: mağaza adı, logo, banner, duyuru.
- Yorumlar kopyalanmadı (alıcı adı ve sipariş numarası içeriyor). Canlı sitede API'den gelir.

## Kurallar (panelin `docs/research.md` ve `docs/decisions.md` dosyalarından)

- Ürün içeriği en fazla **6 saat**, diğer Etsy içeriği en fazla **24 saat** eski gösterilebilir → senkron 6 saatte bir.
- Etsy ibaresi her sayfada, kelimesi kelimesine: "The term 'Etsy' is a trademark of Etsy, Inc. This application uses
  the Etsy API but is not endorsed or certified by Etsy, Inc."
- **Panelin OAuth token'ı kullanılmaz.** Token'ı yalnızca panelin canlı Worker'ı yeniler; ikinci bir yenileyici panelin
  bağlantısını bozar. Yeni site yalnızca API anahtarıyla (`x-api-key: keystring:shared_secret`) herkese açık uç
  noktaları okur. Hangi uç noktanın token istemediği kurulumda Etsy dokümanından doğrulanacak.
- Yeni site D1 kullanmaz: Cloudflare ücretsiz plan D1 limitleri hesap genelinde ortak ve panel bunları iki kez aştı.

## Mağaza gerçekleri (panelin `docs/magaza-analizi.md`, 21 Kasım 2026)

- Ziyaret 2023'te 23.762, 2026'da ~700. Dönüşüm %7,4 → %4,1. Sorun trafik.
- 2.634 sipariş, 576 yorum (ortalama 4,8), 415 tekrar müşteri, 60 ülke.
- Share & Save: 1.148 tık, 32 sipariş, 516 TL tasarruf.
- Fiyatlar 2,5–22,5 $. 12 burç için ayrı 9 $'lık tarot okuması var.
- Etsy aramaları "turkish coffee reading" gibi net niyetlere kayıyor.
