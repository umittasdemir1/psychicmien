# WizyClub üyelik planı (giriş, kayıt, üye verisi, panel bağlantısı)

Durum: **canlıda, herkese açık (2026-12-20)**. Taslak 2026-12-18, kararlar ve yapım 2026-12-20. Açık işler: panel
bağlantısı (Aşama 5), gerçek telefon denemesi ve ilk hafta kontrolü (Aşama 6), verini indir ve otomatik testler (3.5, 3.7).
Etiketler: **[Sen]** = senin yapman ya da onaylaman gereken, **[Ben]** = Claude'un yaptığı.

## Özet

```
wizyclub.com          → statik site (aynen kalır, Worker kodu yok)
api.wizyclub.com      → yeni Worker "wizyclub-api": giriş, üyelik, favoriler
                          └─ D1 "wizyclub" (sadece üye verisi)
thedottiefamily.com   → panel Worker
                          ├─ D1 "psychicmien-panel" (bugünkü gibi)
                          └─ D1 "wizyclub" (ikinci bağlantı: üyeleri görür, Etsy müşterileriyle eşler)
```

- Giriş (karar 2026-12-20): Canva gibi şifresiz, e-postaya gelen 6 haneli kod; isteyen hesabına şifre de ekler.
  Google ile giriş; ücretsiz olan diğerleri (Facebook, Microsoft) de eklenebilir; Apple ücretli (yılda 99 $), sonraya.
- Kaynak: Solimbic'in canlıda çalışan hesap sistemi (repo `umittasdemir1/solimbic`, `handoff/psychicmien/README.md`,
  `site/v1.js` / `site/v1.css`). **Ekranlar Solimbic'inkilerle birebir aynı tasarımda** (kullanıcının kesin isteği).
- Hesap özellikleri bitene kadar sitede gizli kaldı (`ACCOUNTS.enabled` ayarı); 2026-12-20'de herkese açıldı.
  Ayar yeniden `false` yapılırsa kart gizlenir; `?accounts=1` o tarayıcıda yine gösterir (gizli deneme).
- Hesapların topladığı veri değişirse gizlilik politikası da değişir (`src/content/legal/*/privacy.md`, 5 dil).
- Giriş yapmamış ziyaretçi API'ye hiç istek atmaz. Statik sayfalar bugünkü gibi ücretsiz kalır.

---

## Aşama 0: Kararlar

- [x] 0.1 **[Sen]** Cloudflare hesabını Workers Paid planına geçirmeyi onayla (ayda 5 $). Sebebi: ücretsiz plandaki
      günlük D1 sınırları tüm hesapta ortak ve iki kere aşıldı (panel D29, D34). Herkese açık bir kayıt formu varken
      bot saldırısı paneli de durdurabilir.
- [x] 0.2 **[Sen]** Giriş yöntemleri (karar 2026-12-20):
      - Şifresiz, Canva gibi: e-posta → 6 haneli kod → giriş. Kayıt da aynı yoldan.
      - İsteğe bağlı şifre: üye isterse hesabına şifre ekler; sonra e-posta + şifre ile de girer. Solimbic'teki
        "kod ne zaman istensin" kuralı aynen: yeni tarayıcıda ya da yanlış şifreden sonra kod istenir ("Gerektiğinde"),
        ya da üye seçerse her girişte ("Her seferinde").
      - Google ile giriş. Ücretsiz olan diğer sağlayıcılar da eklenir: Facebook (Meta geliştirici uygulaması, ücretsiz;
        gizlilik politikası ve veri silme adresi ister), Microsoft (ücretsiz). Apple ile giriş ücretli (Apple Developer
        Program, yılda 99 $) → şimdilik yok, Aşama 7.
- [x] 0.3 **[Sen]** Gönderici adresi `noreply@mail.wizyclub.com` (karar 2026-12-20). Gönderim Resend değil,
      Cloudflare Email Sending (Workers Paid'de herkese; ayda 3.000 dahil, sonra 1.000'i 0,35 $; beta), ayrı alt alan adı
      (panel D36 ile aynı kural).
      İletişim adresi `hello@wizyclub.com` (kurulu).
- [x] 0.4 **[Sen]** Kayıtta istenecekler (karar 2026-12-20):
      - E-posta ve **doğum tarihi zorunlu** (yasal zorunluluk: 18 yaş altı üye olamaz; Solimbic'teki `TOO_YOUNG`
        kuralı). Google/Facebook ile gelen üye de hesabı tamamlanmadan doğum tarihini girer (sağlayıcılar vermiyor).
        Burç doğum tarihinden hesaplanır (API'de `zodiacOf`, üye bilgisinde `sign`).
      - Ülke, avatar, dil, para birimi isteğe bağlı (Solimbic'in profil ekranı gibi). Ad ve soyad: API'de isteğe bağlı,
        sitedeki son bilgiler ekranında Solimbic'teki gibi istenir.
- [x] 0.5 **[Sen]** Hesap silme kesinlikle olacak (karar 2026-12-20): Solimbic'teki "Delete account" ekranı; hesap,
      profil, avatar ve bağlı hesaplar kalıcı silinir, her yerde çıkış yapılır. Şifresi olan şifresiyle, olmayan
      e-posta koduyla onaylar.
- [x] 0.6 **[Sen]** İletişim tercihleri (karar 2026-12-20): Solimbic'teki "Contact preferences" ekranı: giriş kodu
      ne zaman istensin (Gerektiğinde / Her seferinde; sadece şifresi olanlar için anlamlı), iletişim dili (5 dil
      bayraklı), e-posta bülteni açık/kapalı (izin kaydı `consents` tablosuna). Kodların Telegram'a gelmesi şimdilik
      yok (Telegram bağlama sonra).
- [x] 0.7 **[Sen]** Tasarım (karar 2026-12-20): Solimbic'in hesap ekranlarıyla **birebir aynı**: giriş/kayıt
      sekmeleri, sağlayıcı düğmeleri, kod kutuları ve 60 sn sayaç, profil, avatar seçimi, iletişim tercihleri, bağlı
      hesaplar, hesap silme; aynı pencereler, aynı geçişler. Yazılar 5 dile çevrilir (Solimbic'te ekran yazıları sadece
      İngilizce), Arapça sağdan sola.

## Aşama 1: Altyapı

- [x] 1.1 **[Sen]** Cloudflare panelinden Workers Paid planına geç (2026-12-20) (ödeme senin hesabından yapılmalı).
      **[Ben]** Planın değiştiğini doğrularım.
- [x] 1.2 **[Ben]** Panel reposunda D1 bütçe korumasının (D34) sınırlarını ücretli plana göre güncellerim. Koruma
      kalır ama artık günlük 5M/100k sınırına göre değil, aylık havuza göre çalışır.
- [x] 1.3 **[Ben]** (2026-12-20, KV de) `wizyclub` D1 veritabanını oluştururum (bölge weur, panel ile aynı).
- [x] 1.4 **[Ben]** (2026-12-20, iskelet: wrangler.jsonc, 0001_init.sql, /health) Bu repoda `api/` klasörü açarım: kendi `wrangler.jsonc` dosyası, `workers_dev: false`, önizleme
      adresleri kapalı, custom domain `api.wizyclub.com`. Statik sitenin `wrangler.jsonc` dosyasına dokunulmaz.
- [x] 1.5 **[Ben]** AGENTS.md'yi güncellerim: "Worker kodu yok, D1 yok" kuralı statik site için aynen kalır;
      `api/` için kendi kuralları yazılır (sadece kendi D1'i, panel verisine erişim yok).
- [x] 1.6 **[Sen]** (2026-12-20: proje `wizyclub`, istemci "WizyClub web", uygulama yayında) Google Cloud Console'da
      OAuth istemcisi oluştur (yönlendirme adresi: `https://api.wizyclub.com/auth/google/callback`). İstemci kimliği ve
      gizli anahtar `.env.local` dosyasında. 2026-12-20 akşam: wizyclub.com kuruluşuna taşındı, sıfırdan: proje
      `wizyclub-site` (umit@wizyclub.com, External, yayında), istemci "WizyClub site"; Worker'daki
      `GOOGLE_CLIENT_ID`/`SECRET` yenisiyle değişti, Google ile giriş denendi. Eski kişisel hesaptaki `wizyclub`
      projesi silinecek. Ayrıca `wizyclub-workspace` (Internal): Workspace yönetimi, `npm run gws`.
- [x] 1.7 **[Ben]** (2026-12-20, widget "wizyclub check": wizyclub.com, www, localhost) Turnstile site anahtarı oluştururum (ücretsiz bot koruması, `wizyclub.com` için).
- [x] 1.8 **[Ben]** (2026-12-20) `mail.wizyclub.com` Cloudflare Email Sending'e eklendi (panelden; API yok): DKIM, SPF,
      DMARC `p=reject`; ana alan adında DMARC `p=none`. Outlook/Hotmail'de kod e-postası spama düşüyor (yeni alan adı,
      itibar); 6.5'te yeniden bakılır.
- [x] 1.9 **[Ben]** (2026-12-20) Worker gizli değerlerini girerim: `SESSION_SECRET` (yerelde `.env.local`
      `API_SESSION_SECRET`), `TURNSTILE_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Resend yok).
- [x] 1.10 **[Ben]** (2026-12-20) GitHub Actions: `deploy-api.yml` (sadece `api/` değişince çalışır, önce veritabanı
      değişikliklerini uygular, sonra Worker'ı yayına alır).

## Aşama 2: Veritabanı (`api/migrations/0001_init.sql`)

Solimbic'in şeması temel alındı; taslaktaki tablo adları değişti. Kod ve deneme süresi gibi kısa ömürlü adımlar D1'de
değil, süreli KV kayıtlarında.

- [x] 2.1 **[Ben]** `users`: e-posta (benzersiz, küçük harf), ad, soyad, doğum tarihi (zorunlu), ülke, kullanıcı adı
      (benzersiz), avatar, şifre özeti (PBKDF2, isteğe bağlı), "kod her seferinde", bülten, site dili, iletişim dili,
      para birimi, oluşturma ve son giriş zamanı. Silinen hesap satırıyla birlikte gider (silinme zamanı tutulmaz).
- [x] 2.2 **[Ben]** `oauth_links`: Google hesabı ↔ üye (Google `sub` kimliği ve e-postası). Facebook ve Microsoft
      aynı tabloya eklenir.
- [x] 2.3 **[Ben]** `auth_sessions`: çerezdeki rastgele anahtarın yalnızca SHA-256 özeti, süre 30 gün.
- [x] 2.4 **[Ben]** E-posta kodları KV'de: kodun özeti, 10 dakika geçerli, en çok 5 deneme, tek kullanımlık; bir
      e-postaya günde en çok 10 kod.
- [x] 2.5 **[Ben]** Deneme sınırları KV'de: IP başına dakikalık sınırlar (kod, giriş, doğrulama, avatar, kişi
      doğrulaması), yanlış şifrede kilit.
- [x] 2.6 **[Ben]** `member_items`: favoriler ve takip listesi (üye, ilan kimliği, tür).
- [x] 2.7 **[Ben]** `consents`: bülten izni; ne zaman, hangi dilde, hangi metinle verildi ya da geri alındı. Hiçbir
      kayıt silinmez; hesap silinince e-posta yerine özeti kalır.
- [x] 2.8 **[Ben]** Her sorgu bir indeks kullanır, hiçbir sayfa tabloyu baştan sona taramaz (panel D29 dersi).

## Aşama 3: API (`api.wizyclub.com`, `api/src/`)

- [x] 3.1 **[Ben]** E-posta kodu (`account.ts`, `auth.ts`): `POST /auth/start` (kod gönderir, 5 dil), `/auth/verify`,
      `/auth/finish` (yeni hesabın son bilgileri), `/auth/resend`, `/auth/login` (şifreyle), `/auth/reset/code` ve
      `/auth/reset/finish` (şifre ekle/değiştir), `POST /human` (Turnstile, günde bir).
- [x] 3.2 **[Ben]** Google (`oauth.ts`): `GET /auth/google`, `GET /auth/google/callback` (PKCE + state);
      `GET /account/links`, `POST /account/unlink`.
- [x] 3.3 **[Ben]** `POST /auth/logout`.
- [x] 3.4 **[Ben]** Hesap (`profile.ts`, `username.ts`): `GET /me`, `POST /profile`, `GET /username/suggest`,
      `POST /account/{avatar,news,contact,twofa,lang,currency}`, `GET/POST /items`, `POST /items/merge`.
- [ ] 3.5 **[Ben]** Kişisel veri hakları: hesabı sil yapıldı (`POST /account/delete/code`, `/account/delete`:
      oturumlar hemen kapanır, veri silinir, izin kayıtlarında yalnız e-postanın özeti kalır). **Açık:** "verini indir"
      (`GET /me/export`) yok; şimdilik istek legal@ adresine e-postayla (gizlilik sayfası böyle yazıyor).
- [x] 3.6 **[Ben]** Güvenlik: oturum çerezi `HttpOnly; Secure; SameSite=Lax`; menünün okuyabildiği "giriş yaptı"
      işareti `wz_in` (`Domain=.wizyclub.com`, içinde bilgi yok); CORS ve Origin kontrolü yalnız `https://wizyclub.com`;
      her POST JSON gövdesi ister (başka sitenin form isteği geçemez).
- [ ] 3.7 **[Ben]** Otomatik testler (kod süresi/tekrar kullanımı, deneme sınırı, Google state uyuşmazlığı, başka
      sitenin isteği, silinen hesabın oturumu). Şimdilik yerelde tarayıcıyla uçtan uca denendi (5 dil, Arapça, telefon
      boyu); test dosyası yok.
- [x] 3.8 **[Ben]** Yayında (2026-12-20), `curl` ve tarayıcıyla denendi.

## Aşama 4: Site (Astro)

- [x] 4.1 **[Ben]** `src/config/site.ts` içine `ACCOUNTS.enabled` ayarı; 2026-12-20'den beri `true`.
- [x] 4.2–4.3 **[Ben]** (2026-12-20) Sayfa değil, Solimbic'teki gibi pencereler: giriş/kayıt (e-posta kodu, isteğe
      bağlı şifre, Google, Turnstile), kod, son bilgiler (ad, doğum tarihi, ülke), hesabın, profil (kullanıcı adı ve
      zar, avatar), iletişim tercihleri (giriş kodu, iletişim dili, bülten), bağlı hesaplar, hesabı sil. 5 dil, Arapça
      sağdan sola. Kod `src/scripts/account/` (yalnızca giriş yapmış ya da hesap kartına dokunan ziyaretçide
      yüklenir), stiller `src/styles/account.css`, sözcükler `src/i18n/account.ts` → `/data/account-{lang}.json`.
      Geri ve ileri adımlar pencereyi yerinde değiştirir; şifre ve hesap silme kodu yalnızca "Kod gönder"le gider.
- [x] 4.4 **[Ben]** Menüdeki hesap kartı: "giriş yaptı" işareti varsa `GET /me` çağrılır, yoksa hiç istek gitmez.
- [x] 4.5 **[Ben]** Favoriler ve takip listesi: girişte tarayıcıdakiler hesaba eklenir (birleştirilir, silinmez);
      girişten sonra hesaptan okunur. 2026-12-20'den beri tarayıcıda hiç kopya tutulmaz (4.7). Dil
      (`wizy.lang`, wizyclub.com son seçilen dilde açılır) ve para birimi de hesapla gider.
- [x] 4.7 **[Ben]** (2026-12-20) Menüde Siparişler, Sepet, Kuponlarım. Üyenin favorileri, takip listesi, sepeti,
      siparişleri ve kuponları yalnız D1'de (`GET /me` hepsini tek istekte, tek D1 batch'inde getirir; `POST /store/merge`,
      `PUT|DELETE /favorites/{id}`, `PUT /cart` (hızlı dokunuşlar 0,4 sn'de tek istek); `GET /store` yalnız hata
      sonrası). Menüdeki hesap kartı `wz_me` çerezinden (kullanıcı adı, ad, resim) her sayfada anında çizilir; misafirin
      listeleri ve sepeti tarayıcıda, girişte hesaba taşınır ve tarayıcıdan silinir. Siparişler Whop webhook'undan
      (`POST /webhooks/whop`), kuponlar panelden (WizyClub → İndirimler ve kuponlar, 2026-12-21).
- [x] 4.6 **[Ben]** `public/_headers` dosyasında CSP: `api.wizyclub.com`, Turnstile ve Google adreslerine izin.
      (2026-12-20: sitede CSP yok, engelleyen bir şey yok; CSP eklenirse bu üç adres eklenmeli.)
- [x] 4.7 **[Ben]** Gizlilik politikası 5 dilde hesaplara göre güncellendi (2026-12-20): hesapta tutulanlar, Google
      ile giriş, üye çerezleri, Turnstile, hesabı silme, saklama. Şartlar sayfası hesaplardan söz etmiyor; gerekirse
      eklenir.

## Aşama 5: Panel bağlantısı (etsy reposu)

- [ ] 5.1 **[Ben]** Panelin `wrangler.jsonc` dosyasına ikinci D1 bağlantısı: `WIZY_DB` → `wizyclub`.
- [ ] 5.2 **[Ben]** Müşteri kartında "WizyClub üyesi" rozeti, üyelik tarihi ve e-posta izni durumu. Eşleme e-posta
      ile, `customer_index` üzerinden.
- [ ] 5.3 **[Ben]** Panelde "Üyeler" listesi: yeni üyeler, Etsy müşterisi olanlar ve olmayanlar, izin verenler.
      Okuma maliyeti düşük kalsın diye özetler önbellekte tutulur (D37/D38 yöntemi).
- [ ] 5.4 **[Ben]** Geri kazanma e-postaları (D36): davet bağlantısı kayıt penceresini açar (kaynak etiketiyle; böyle bir
      bağlantı henüz yok, yapılacak);
      sonraki e-postalar sadece sitede izin veren üyelere gider; e-posta listesinden çıkanlar iki projede de ortak
      bir listede tutulur.
- [ ] 5.5 **[Ben]** Bütçe ölçümüne (`npm run db:usage`) `wizyclub` veritabanı da eklenir.

## Aşama 6: Deneme ve açılış

- [x] 6.1 **[Ben]** Yerel deneme: `npm run api:dev` (yerel D1/KV, `DEV=1`: kodlar terminale yazılır, Turnstile'ın
      her zaman geçen test anahtarı) + `npm run dev`; otomatik tarayıcıyla uçtan uca.
- [x] 6.2 **[Sen]** Canlıda gizli deneme `?accounts=1` ile (2026-12-20); geri bildirimle düzeltildi: anında geçişler,
      "Kod gönder" adımı, doğum tarihi kartı, kesik gölgeler, hesapla giden listeler ve dil.
- [ ] 6.3 **[Sen]** Gerçek telefonda deneme (iPhone + Android, 5 dil, Arapça).
- [x] 6.4 **[Sen]** Açılış onayı (2026-12-20). **[Ben]** `ACCOUNTS.enabled = true`, gizlilik politikası 5 dilde
      hesaplara göre güncellendi, yayın, docs/durum.md güncellemesi.
- [ ] 6.5 **[Ben]** İlk hafta günlük kontrol: D1 kullanımı, gönderilen e-posta sayısı, başarısız girişler,
      Turnstile'ın engellediği istekler.

## Aşama 7: Sonra (ayrıca karar verilecek)

- [x] 7.1 Apple ile giriş: iptal (2026-12-21, kullanıcının kararı).
- [ ] 7.2 "Okumalarım": panelde gönderildi diye işaretlenen okumalar üyenin hesabında da görünür. Panel `WIZY_DB`'ye
      yazar; okuma metni müşterinin kişisel verisi olduğu için önce ayrı bir karar gerekir.
- [ ] 7.3 Burca göre günlük ya da haftalık burç e-postası (sadece izin verenlere).
- [x] 7.4 Microsoft ile giriş açık (2026-12-28). Facebook'tan vazgeçildi (kullanıcının kararı, 2026-12-28): Meta işletme
      belgesi istiyor, `docs/hesap/meta.md`.
- [ ] 7.5 "Etsy ile giriş" (Etsy'nin ticari erişim onayı gerekir).
