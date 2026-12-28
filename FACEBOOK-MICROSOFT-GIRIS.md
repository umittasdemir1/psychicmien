# Facebook ve Microsoft ile giriş: anahtarları alma

Bu, işler listesindeki **38 numaralı iş**. Microsoft 28 Aralık 2026'da açıldı; Facebook'un
anahtarları da alındı, Meta'nın yayın onayı bekleniyor: `META-KAYIT.md`. Aşağıdaki adımlar senin, gerisi Claude'un.

Son güncelleme: 28 Aralık 2026. Microsoft ve Meta ekranlarını arada bir değiştiriyor; bir düğmenin adı burada yazandan
farklıysa en yakın olanı seç, emin olamazsan ekran görüntüsü at.

## Kısaca

| | Microsoft | Facebook |
|---|---|---|
| Nereden | entra.microsoft.com | developers.facebook.com |
| Sıra | Önce bu, daha kolay | Sonra bu |
| Alacağın iki şey | Application (client) ID ve secret **Value** | App ID ve App Secret |
| Geri dönüş adresi | `https://api.wizyclub.com/auth/microsoft/callback` | `https://api.wizyclub.com/auth/facebook/callback` |

İkisini birden bitirmen gerekmiyor. Biri hazır olunca o açılır.

## Açılınca nasıl çalışacak

- Giriş penceresinde Google'ın yanına Facebook ve Microsoft düğmeleri gelir. Hesap penceresindeki "Bağlı hesaplar"da da
  görünürler.
- Bu ikisiyle **ilk girişte** e-postaya bir kez kod gider, sonraki girişlerde istenmez. (Her girişte kod isteyen üyeye
  yine her seferinde gider.)
- Kodun sebebi güvenlik: Microsoft, verdiği e-postanın gerçekten o kişiye ait olduğunu garanti etmiyor. Kod olmasa biri
  başkasının hesabına girebilirdi. Facebook'ta da aynı önlem var.

---

## 1. Microsoft (tamam, 28 Aralık 2026)

**Anahtarın bitiş tarihi** not edilmedi. Bakmak için: [portal.azure.com](https://portal.azure.com) (panelin Outlook
hesabıyla) → **Uygulama kayıtları → WizyClub → Sertifikalar ve gizli diziler**, satırdaki **Süre sonu**. En geç Aralık
2028; o gün gelmeden yenisi alınır (iş 78). Aşağıdaki adımlar kayıt olsun diye duruyor. entra.microsoft.com bu hesapla
hata veriyor (AADSTS50020), portal.azure.com çalışıyor.

### Uygulamayı oluştur

1. [entra.microsoft.com](https://entra.microsoft.com) adresini aç. Paneldeki Outlook bağlantısını kurduğun hesapla gir.
2. Soldan **Entra ID → App registrations → New registration**.
3. **Name:** `WizyClub`. Bu adı müşteriler giriş ekranında görür.
4. **Supported account types:** **Any Entra ID Tenant + Personal Microsoft accounts**.
   Yanlış seçilirse Hotmail ve Outlook kullananlar giremez. Eski ekranda aynı seçenek "Accounts in any organizational
   directory and personal Microsoft accounts" diye yazar.
5. **Redirect URI** bölümü varsa türü **Web** seç, şu adresi yapıştır:

   ```
   https://api.wizyclub.com/auth/microsoft/callback
   ```

6. **Register**'a bas.

Bu ekranda Redirect URI yoksa sorun değil: kayıttan sonra uygulamanın içinde **Authentication** sayfasına gir, **Web**
türünde yeni bir adres olarak ekle.

### Anahtarları al

1. Açılan **Overview** sayfasındaki **Application (client) ID**'yi kopyala. Bu `MICROSOFT_CLIENT_ID`.
2. Soldan **Certificates & secrets → Client secrets → New client secret**.
3. Açıklamaya `wizyclub-api` yaz, bir süre seç (en fazla 24 ay) ve **Add**'e bas.
4. **Value** sütununu hemen kopyala. Bu `MICROSOFT_CLIENT_SECRET`. Sayfadan çıkınca bir daha gösterilmez.
   Yanındaki **Secret ID** işe yaramaz, onu alma.
5. **Expires** tarihini not et. O gün geçince Microsoft ile giriş durur, yeni bir secret almak gerekir.

---

## 2. Facebook (anahtarlar tamam, yayın bekliyor)

Güncel durum ve sıradaki adım: [META-KAYIT.md](META-KAYIT.md). Aşağıdaki adımlar kayıt olsun diye duruyor.

### Uygulamayı oluştur

1. [developers.facebook.com](https://developers.facebook.com) adresine Facebook hesabınla gir. İlk kez giriyorsan önce
   geliştirici olarak kaydolmanı ister.
2. **My Apps → Create App**.
3. **Ad:** `WizyClub`. **İletişim e-postası:** sürekli baktığın bir adres; Meta uyarılarını oraya yollar.
4. **Use case:** **Authenticate and request data from users with Facebook Login**.
5. **Business:** işletme hesabın varsa onu seç. Yoksa **I don't want to connect a business portfolio yet**; sonradan da
   bağlanabilir.
6. Özeti kontrol et, **Go to dashboard**'a bas.

### Ayarları yap

1. Uygulamanın Facebook Login ayarlarına gir (**Facebook Login → Settings**; yeni ekranda **Use cases** altındaki
   Facebook Login'in içinde olabilir).
2. **Valid OAuth Redirect URIs** kutusuna şunu yapıştır ve kaydet:

   ```
   https://api.wizyclub.com/auth/facebook/callback
   ```

3. İzinlerde **email** ve **public_profile** olsun. Meta'nın belgesine göre bu ikisi için ayrıca inceleme gerekmiyor.
   Başka izin ekleme.
4. **App settings → Basic** sayfasında:
   - **Privacy Policy URL:** `https://wizyclub.com/en/privacy/`
   - **User data deletion:** adres (URL) seçeneğiyle yine `https://wizyclub.com/en/privacy/`
   - Simge ve kategori isterse simge için WizyClub logosunu yükle, sana en yakın kategoriyi seç.

### Anahtarları al ve yayına geçir

1. Aynı **Basic** sayfasından **App ID**'yi kopyala. Bu `FACEBOOK_CLIENT_ID`.
2. **App Secret**'ın yanındaki **Show**'a basıp onu da kopyala. Bu `FACEBOOK_CLIENT_SECRET`.
3. Uygulamayı yayına geçir (**Publish** ya da **App Mode: Live**). Geçmezse Facebook ile yalnızca sen ve uygulamaya
   eklediğin kişiler girebilir, müşteriler giremez.

Meta bu adımda işletme doğrulaması isteyebilir; isteyip istemeyeceği belgelerinden kesin anlaşılmıyor. İsterse bir şey
doldurmadan ekran görüntüsü at.

---

## 3. Anahtarları nereye yazacaksın

`D:\PsychicMien\.env.local` dosyasını aç, sonuna ekle, eşittirden sonra boşluk bırakmadan yapıştır ve kaydet:

```
MICROSOFT_CLIENT_ID=
MICROSOFT_CLIENT_SECRET=
FACEBOOK_CLIENT_ID=
FACEBOOK_CLIENT_SECRET=
```

**Anahtarları sohbete, bu dosyaya ya da başka bir yere yazma.** `.env.local` GitHub'a gitmez, bu dosya gider.

Sonra "Microsoft tamam" ya da "Facebook tamam" yaz.

## 4. Sonrası (Claude yapar)

1. Anahtarları Cloudflare'a, `wizyclub-api`'nin gizli ayarlarına koyar.
2. Düğmeyi sitede açar (`src/config/site.ts` → `ACCOUNTS.providers`) ve yayına alır.
3. Giriş ekranının doğru açıldığını kontrol eder, işi listelerde kapatır.

Son deneme sende: kendi Facebook ya da Microsoft hesabınla bir kez gir, kodu yaz, çıkıp tekrar gir. İkincisinde kod
istememesi gerekir (hesabında "her girişte kod" açıksa ister).

## Takılırsan

| Ne oluyor | Sebebi |
|---|---|
| Microsoft "redirect URI" hatası veriyor | Geri dönüş adresi birebir aynı değil ya da türü **Web** seçilmemiş |
| Hotmail/Outlook hesabı kabul edilmiyor | Hesap türünde kişisel hesaplar seçilmemiş |
| Facebook "URL Blocked" diyor | Adres **Valid OAuth Redirect URIs** kutusunda yok ya da kaydedilmemiş |
| Facebook'la yalnızca sen girebiliyorsun | Uygulama yayına geçirilmemiş |
| Microsoft girişi aylar sonra birden durdu | Secret'ın süresi dolmuş, yenisi alınacak |

## Kaynaklar

- [Microsoft: uygulama kaydı](https://learn.microsoft.com/en-us/entra/identity-platform/quickstart-register-app)
- [Microsoft: client secret](https://learn.microsoft.com/en-us/entra/identity-platform/how-to-add-credentials)
- [Microsoft: e-posta bilgisi uyarısı](https://learn.microsoft.com/en-us/entra/identity-platform/optional-claims-reference)
- [Meta: uygulama oluşturma](https://developers.facebook.com/documentation/development/create-an-app/)
- [Meta: Facebook Login ve geri dönüş adresi](https://developers.facebook.com/documentation/facebook-login/web)
- [Meta: veri silme adresi](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback)
