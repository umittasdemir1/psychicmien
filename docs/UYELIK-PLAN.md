# WizyClub üyelik planı (giriş, kayıt, üye verisi, panel bağlantısı)

Durum: taslak, 2026-12-18; kararlar 2026-12-20. Onaylanınca adımlar sırayla yapılır; her adım bitince `[x]` ile işaretlenir.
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
      Cloudflare Email Sending (Workers Paid'de herkese; ayda 3.000 dahil, sonra 1.000'i 0,35 $; beta). Eski öneri: (ayrı alt alan adı, panel D36 ile aynı kural).
      İletişim adresi `hello@wizyclub.com` (kurulu).
- [x] 0.4 **[Sen]** Kayıtta istenecekler (karar 2026-12-20):
      - E-posta ve **doğum tarihi zorunlu** (yasal zorunluluk: 18 yaş altı üye olamaz; Solimbic'teki `TOO_YOUNG`
        kuralı). Google/Facebook ile gelen üye de hesabı tamamlanmadan doğum tarihini girer (sağlayıcılar vermiyor).
        Burç doğum tarihinden hesaplanır.
      - Ad, ülke, avatar, dil, para birimi isteğe bağlı (Solimbic'in profil ekranı gibi).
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
- [ ] 1.6 **[Sen]** Google Cloud Console'da OAuth istemcisi oluştur (yönlendirme adresi:
      `https://api.wizyclub.com/auth/google/callback`). İstemci kimliği ve gizli anahtarı `.env.local` dosyasına koy;
      sohbete yapıştırma. **[Ben]** Adım adım ekran tarifini veririm.
- [x] 1.7 **[Ben]** (2026-12-20, widget "wizyclub check": wizyclub.com, www, localhost) Turnstile site anahtarı oluştururum (ücretsiz bot koruması, `wizyclub.com` için).
- [x] 1.8 **[Ben]** (2026-12-20, alt alan adı destekleniyor; panelden eklendi, API yok) `mail.wizyclub.com` Cloudflare Email Sending'e eklenir (Resend yok; alt alan adı desteklenmezse
      `wizyclub.com`). Eski metin: alt alan adını Resend'e eklerim; SPF, DKIM ve DMARC kayıtlarını Cloudflare
      DNS'e yazarım. Resend anahtarı panelinkinden ayrı olur.
- [x] 1.9 **[Ben]** (2026-12-20) Worker gizli değerlerini girerim: `SESSION_SECRET` (yerelde `.env.local`
      `API_SESSION_SECRET`), `TURNSTILE_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (Resend yok).
- [x] 1.10 **[Ben]** (2026-12-20) GitHub Actions: `deploy-api.yml` (sadece `api/` değişince çalışır, önce veritabanı
      değişikliklerini uygular, sonra Worker'ı yayına alır).

## Aşama 2: Veritabanı (`api/migrations/`)

- [ ] 2.1 **[Ben]** `members`: id, e-posta (benzersiz, küçük harf), ad, dil, para birimi, doğum tarihi, burç,
      oluşturma ve son giriş zamanı, silinme zamanı.
- [ ] 2.2 **[Ben]** `member_identities`: Google hesabı ↔ üye (Google `sub` kimliği). Aynı e-postayla gelen Google
      girişi mevcut üyeye bağlanır.
- [ ] 2.3 **[Ben]** `sessions`: çerezdeki rastgele anahtarın sadece SHA-256 özeti (panelle aynı yöntem), süre 30 gün.
- [ ] 2.4 **[Ben]** `login_codes`: e-posta kodunun özeti, 10 dakika geçerli, en çok 5 deneme, tek kullanımlık.
- [ ] 2.5 **[Ben]** `login_failures`: IP ve e-posta başına deneme sınırı.
- [ ] 2.6 **[Ben]** `member_items`: favoriler ve takip listesi (üye, ilan kimliği, tür).
- [ ] 2.7 **[Ben]** `consents`: e-posta izni; ne zaman, hangi dilde, hangi metinle verildi ya da geri alındı. Hiçbir
      kayıt silinmez, sadece yenisi eklenir (kanıt için).
- [ ] 2.8 **[Ben]** Her sorgu bir indeks kullanır, hiçbir sayfa tabloyu baştan sona taramaz (panel D29 dersi).

## Aşama 3: API (`api.wizyclub.com`)

- [ ] 3.1 **[Ben]** E-posta kodu: `POST /auth/email/start` (Turnstile + deneme sınırı, kodu 5 dilde e-postayla
      gönderir), `POST /auth/email/verify` (oturum açar).
- [ ] 3.2 **[Ben]** Google: `GET /auth/google/start`, `GET /auth/google/callback` (PKCE + state kontrolü).
- [ ] 3.3 **[Ben]** `POST /auth/logout`.
- [ ] 3.4 **[Ben]** Hesap: `GET /me`, `PATCH /me` (profil), `GET/PUT /me/items` (favoriler, takip listesi),
      `POST /me/consent`.
- [ ] 3.5 **[Ben]** Kişisel veri hakları: `GET /me/export` (bütün verini indir), `DELETE /me` (hesabı sil;
      oturumlar hemen kapanır, veri silinir, sadece izin kayıtlarında anonim bir iz kalır).
- [ ] 3.6 **[Ben]** Güvenlik: oturum çerezi `HttpOnly; Secure; SameSite=Lax; Domain=.wizyclub.com`; menünün
      okuyabildiği ayrı bir "giriş yaptı" işareti (içinde bilgi yok); CORS ve Origin kontrolü sadece
      `https://wizyclub.com`; değişiklik yapan her istekte CSRF koruması.
- [ ] 3.7 **[Ben]** Testler: kod süresi/tekrar kullanımı, deneme sınırı, Google state uyuşmazlığı, başka sitenin
      isteğini reddetme, silinen hesabın oturumu.
- [ ] 3.8 **[Ben]** Yayına alırım ama site henüz API'yi çağırmaz. `curl` ile uçtan uca denerim.

## Aşama 4: Site (Astro)

- [x] 4.1 **[Ben]** `src/config/site.ts` içine `ACCOUNTS.enabled` ayarı (false ile başlar). Kapalıyken menüdeki
      hesap kartı bugünkü gibi kalır.
- [x] 4.2–4.3 **[Ben]** (2026-12-20) Sayfa değil, Solimbic'teki gibi pencereler: giriş/kayıt (e-posta kodu, isteğe
      bağlı şifre, Google, Turnstile), kod, son bilgiler (ad, doğum tarihi, ülke), hesabın, profil (kullanıcı adı ve
      zar, avatar), iletişim tercihleri (giriş kodu, iletişim dili, bülten), bağlı hesaplar, hesabı sil. 5 dil, Arapça
      sağdan sola. Kod `src/scripts/account/` (yalnızca giriş yapmış ya da hesap kartına dokunan ziyaretçide
      yüklenir), stiller `src/styles/account.css`, sözcükler `src/i18n/account.ts` → `/data/account-{lang}.json`.
      Gizli deneme: `?accounts=1` (tarayıcıda kalır), `?accounts=0` kapatır.
- [x] 4.4 **[Ben]** Menüdeki hesap kartı: "giriş yaptı" işareti varsa `GET /me` çağrılır, yoksa hiç istek gitmez.
- [x] 4.5 **[Ben]** Favoriler ve takip listesi: girişte tarayıcıdakiler hesaba eklenir (birleştirilir, silinmez);
      girişten sonra hesaptan okunur.
- [x] 4.6 **[Ben]** `public/_headers` dosyasında CSP: `api.wizyclub.com`, Turnstile ve Google adreslerine izin.
      (2026-12-20: sitede CSP yok, engelleyen bir şey yok; CSP eklenirse bu üç adres eklenmeli.)
- [ ] 4.7 **[Ben]** Taslak metinler; **[Sen]** onay: Gizlilik ve Şartlar sayfaları (STATUS.md'deki yapılacaklar 6.5).
      Bu sayfalar yayınlanmadan üyelik açılmaz.

## Aşama 5: Panel bağlantısı (etsy reposu)

- [ ] 5.1 **[Ben]** Panelin `wrangler.jsonc` dosyasına ikinci D1 bağlantısı: `WIZY_DB` → `wizyclub`.
- [ ] 5.2 **[Ben]** Müşteri kartında "WizyClub üyesi" rozeti, üyelik tarihi ve e-posta izni durumu. Eşleme e-posta
      ile, `customer_index` üzerinden.
- [ ] 5.3 **[Ben]** Panelde "Üyeler" listesi: yeni üyeler, Etsy müşterisi olanlar ve olmayanlar, izin verenler.
      Okuma maliyeti düşük kalsın diye özetler önbellekte tutulur (D37/D38 yöntemi).
- [ ] 5.4 **[Ben]** Geri kazanma e-postaları (D36): davet bağlantısı kayıt sayfasına gider (kaynak etiketiyle);
      sonraki e-postalar sadece sitede izin veren üyelere gider; e-posta listesinden çıkanlar iki projede de ortak
      bir listede tutulur.
- [ ] 5.5 **[Ben]** Bütçe ölçümüne (`npm run db:usage`) `wizyclub` veritabanı da eklenir.

## Aşama 6: Deneme ve açılış

- [ ] 6.1 **[Ben]** Yerel deneme: `wrangler dev` + yerel D1, site geliştirme sunucusu yerel API'ye bağlı.
- [ ] 6.2 **[Ben]** Canlıda gizli deneme: ayar kapalıyken giriş sayfası sadece doğrudan adresle açılır;
      **[Sen]** kendi e-postanla ve Google ile kayıt olup gir, çık, hesabı sil.
- [ ] 6.3 **[Sen]** Gerçek telefonda deneme (iPhone + Android, 5 dil, Arapça).
- [x] 6.4 **[Sen]** Açılış onayı (2026-12-20). **[Ben]** `ACCOUNTS.enabled = true`, gizlilik politikası 5 dilde
      hesaplara göre güncellendi, yayın, STATUS.md güncellemesi.
- [ ] 6.5 **[Ben]** İlk hafta günlük kontrol: D1 kullanımı, gönderilen e-posta sayısı, başarısız girişler,
      Turnstile'ın engellediği istekler.

## Aşama 7: Sonra (ayrıca karar verilecek)

- [ ] 7.1 Apple ile giriş (Apple Developer hesabı gerekir, yılda 99 $).
- [ ] 7.2 "Okumalarım": panelde gönderildi diye işaretlenen okumalar üyenin hesabında da görünür. Panel `WIZY_DB`'ye
      yazar; okuma metni müşterinin kişisel verisi olduğu için önce ayrı bir karar gerekir.
- [ ] 7.3 Burca göre günlük ya da haftalık burç e-postası (sadece izin verenlere).
- [ ] 7.4 Resend'in ücretsiz sınırı dar gelirse Cloudflare Email Service'e geçiş (şu an beta, ücretli plan gerekiyor).
- [ ] 7.5 "Etsy ile giriş" (Etsy'nin ticari erişim onayı gerekir).
