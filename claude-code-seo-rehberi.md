# Claude Code için SEO Araçları Rehberi

Öneri: **Claude SEO** eklentisi + ücretsiz **Google Search Console MCP**.

## 1. Claude SEO (ana araç)

Ücretsiz ve açık kaynak (MIT). Teknik SEO, içerik, schema, sitemap, görseller, backlink ve yapay zekâ aramalarında görünürlüğü (GEO) inceler.

Kaynak: https://github.com/AgriciDaniel/claude-seo

### Gereksinimler

- Claude Code 1.0.33 veya üzeri
- Python 3.11–3.14
- Node.js

### Kurulum

Claude Code içinde sırayla yaz:

```
/plugin marketplace add AgriciDaniel/claude-seo
/plugin install claude-seo@agricidaniel-claude-seo
/seo setup
```

### En yararlı komutlar

| Komut | Ne yapar |
|---|---|
| `/seo audit https://siten.com` | Tüm siteyi tarar, öncelikli yapılacaklar listesi çıkarır |
| `/seo page <url>` | Tek sayfayı inceler |
| `/seo technical <url>` | Teknik sorunları bulur |
| `/seo schema <url>` | Schema işaretlemesini inceler |
| `/seo geo <url>` | Yapay zekâ aramalarına uygunluğu ölçer |

### Sorunları düzeltme

Eklenti esas olarak analiz edip raporlar; düzeltmeyi Claude Code yapar. Proje klasöründe audit bittikten sonra şunu yaz:

```
Audit raporundaki kritik ve yüksek öncelikli sorunları bu projenin
kodunda düzelt. Title, meta description, canonical, Open Graph, schema,
sitemap.xml, robots.txt, alt metinleri ve hız sorunlarını kapsa.
Tasarımı ve işlevleri bozma. Bitince değişen dosyaları listele.
```

## 2. MCP'ler (gerçek veri için)

| MCP | Ne sağlar | Ücret |
|---|---|---|
| Google Search Console (mcp-gsc) | Hangi aramalarda çıktığın, tıklama sayıları | Ücretsiz; topluluk yapımı, Google'ın resmî ürünü değil |
| DataForSEO | Anahtar kelime ve rakip verisi; Claude SEO'ya uzantı olarak bağlanır | Kullandıkça öde |
| Ahrefs | Backlink ve rakip analizi | Aylık 129 dolardan başlıyor |

## 3. Uygulama sırası

1. Claude SEO'yu kur.
2. Bir sitende `/seo audit` çalıştır.
3. Yukarıdaki düzeltme komutunu ver.
4. Netlify'a deploy et ve audit'i tekrar çalıştır.
5. Google Search Console MCP'yi ekle.
6. Anahtar kelime araştırması gerekirse DataForSEO'ya geç.

> Not: Bu araçlar web siteleri içindir; Etsy'nin kendi arama sıralamasını kapsamaz.

---

Bilgiler Aralık 2026 itibarıyladır.
