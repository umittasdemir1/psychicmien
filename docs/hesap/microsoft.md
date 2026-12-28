# Microsoft ile giriş: anahtarı yenileme

İşler listesindeki **78 numaralı iş**. Microsoft ile giriş 28 Aralık 2026'da açıldı. Kullandığı anahtarın (client secret)
süresi **27 Aralık 2028'de** doluyor; dolunca Microsoft ile giriş durur. Yenisi Kasım 2028'de alınır. Facebook'tan vazgeçildi:
[docs/hesap/meta.md](meta.md).

Microsoft ekranlarını arada bir değiştiriyor; bir düğmenin adı buradakinden farklıysa en yakın olanı seç, emin olamazsan
ekran görüntüsü at.

## Bitiş tarihine bakmak

1. [portal.azure.com](https://portal.azure.com) adresini aç, panelin Outlook hesabıyla gir. (entra.microsoft.com bu hesapla
   hata veriyor: AADSTS50020.)
2. **Uygulama kayıtları → WizyClub → Sertifikalar ve gizli diziler**.
3. Satırdaki **Süre sonu**. Tarihi Claude'a söyle, 78 numaraya yazsın.

## Yeni anahtar almak (senin işin)

1. Aynı sayfada **Yeni gizli dizi** (New client secret).
2. Açıklamaya `wizyclub-api` yaz, en uzun süreyi seç (24 ay), **Ekle**'ye bas.
3. **Değer** (Value) sütununu hemen kopyala; sayfadan çıkınca bir daha gösterilmez. Yanındaki **Gizli Dizi Kimliği** (Secret ID)
   işe yaramaz.
4. `.env.local` dosyasındaki `MICROSOFT_CLIENT_SECRET=` satırında eskisinin yerine yapıştır, kaydet. Anahtarı sohbete ya da
   GitHub'a giden bir dosyaya yazma.
5. Claude'a "Microsoft tamam" yaz. Eski anahtarı, yenisiyle giriş denenene kadar silme.

## Sonrası (Claude yapar)

Yeni değeri `wizyclub-api`'nin Cloudflare'deki gizli ayarına koyar, girişi kontrol eder, yeni bitiş tarihini 78 numaraya yazar.

## Uygulamanın ayarları (sıfırdan kurmak gerekirse)

- **Ad:** `WizyClub`, müşteriler giriş ekranında görür.
- **Hesap türleri:** her kuruluş dizini ve kişisel Microsoft hesapları (Any Entra ID Tenant + Personal Microsoft accounts); yoksa
  Hotmail ve Outlook kullananlar giremez.
- **Yeniden yönlendirme adresi**, türü **Web**: `https://api.wizyclub.com/auth/microsoft/callback`
- `.env.local`: **Uygulama (istemci) kimliği** → `MICROSOFT_CLIENT_ID`, gizli dizinin değeri → `MICROSOFT_CLIENT_SECRET`.
- Düğme: `src/config/site.ts` → `ACCOUNTS.providers`.

İlk girişte e-postaya bir kez kod gider, sonrakilerde gitmez: Microsoft, verdiği e-postanın o kişiye ait olduğunu garanti
etmiyor; kod olmasa biri başkasının hesabına girebilirdi.

## Takılırsan

| Ne oluyor | Sebebi |
|---|---|
| Microsoft girişi birden durdu | Anahtarın süresi dolmuş, yenisi alınacak |
| "redirect URI" hatası | Adres birebir aynı değil ya da türü **Web** değil |
| Hotmail/Outlook hesabı kabul edilmiyor | Hesap türünde kişisel hesaplar seçilmemiş |

Kaynaklar: [uygulama kaydı](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app),
[client secret](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials),
[e-posta uyarısı](https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference)
