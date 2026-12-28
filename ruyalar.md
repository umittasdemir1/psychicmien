# Rüya metinleri: neyi, neyden, nasıl yazıyoruz

Rüya sözlüğündeki metinlerin tek rehberi (#23). Kim yazarsa yazsın (Claude, başka bir araç ya da elle) buna uyar.
Karar (2026-12-23): metinler **gerçek tabirdir**, psikolojik yorum değil. Gelenek ne diyorsa o yazılır; iyiyse iyi, kötüyse kötü.
Claude'un yazması ve bu biçim 2026-12-28'de ilk 53 rüyayla onaylandı.

## 1. Neredeyiz

| Sıra | İş | Durum |
|---|---|---|
| 1 | Harf sayfalarındaki 1.029 kısa rüya | Sürüyor. Güncel sayı: `node scripts/dreams.mjs next 0` |
| 2 | Kendi sayfası olan 178 rüya (başlık, giriş, durumlar, sorular ve kısa metin) | 1 bitince |
| 3 | Kullanıcı Türkçelere göz atar (#15), sonra yeni sayfalar açılır (#24) | 2 bitince |

**Nerede kaldık (2026-12-28, kullanıcı burada ara verdi):**

- Kısa rüyaların **153'ü yazıldı**, 876'sı kaldı. Son yazılan `blossom` (Ağaç çiçeği), **sıradaki `blue` (Mavi)**.
- İlk 53'ünü kullanıcı okudu ve beğendi. Sonraki 100'ü (`abandonment` → `blossom`) araçla denetlendi ama kullanıcı okumadı, 8. bölüme göre tek tek puanlanmadı.

**Devam ederken, sırayla:**

1. `git pull`, sonra `node scripts/dreams.mjs next 50`: sıradaki 50 rüyayı beş dilde adıyla gösterir.
2. 3. bölümdeki adımlar: kaynaklara bak (`look`), yaz, `check`, baştan oku, 8. bölüme göre puanla, `save`, siteyi derle, commit ve push. Her 50'de bir yayınla.
3. Bu bölümdeki sayıları, `plan.md` #23'ü ve `isler.md` 23'ü aynı commit'te güncelle.
4. 876 bitince: kendi sayfası olan 178 rüya. `dreams.mjs` yalnız kısa metni yazar; sayfaların başlık, giriş, durum ve sorularını da yazacak biçimde önce araç genişletilir, 3 sayfa örnek yazılıp kullanıcıya gösterilir.
5. En sonda Rusça ve İspanyolcaya baştan sona ikinci bakış: bu iki dilin kaynakları daha zayıf.

Yazılan her rüyanın adı `src/data/dreams/list.json` → `written` içinde durur; sıra oradan bilinir, aynı rüya iki kez yazılmaz.
Rüya listesi, adları (`name`), kimlikleri (`id`) ve sayfa adresleri değişmez; yalnız `meaning` yazılır.

## 2. Kaynaklar

Kaynaklar yalnız **rüyanın ne anlama geldiğini** öğrenmek içindir. Cümle alınmaz, çevrilmez; sitede kitap, kişi, kurum ya da site adı geçmez.

| Dil | Neye bakılır | Güven |
|---|---|---|
| Türkçe | Anadolu halk tabirleri ve aşağıdaki iki klasik kitap; emin olunmayanda Türkçe web araması | Yüksek |
| Arapça | *Müntehabü'l-kelâm fî tefsîri'l-ahlâm* (İbn Sîrîn'e nispet edilir) ve İbn Şâhin, *el-İşârât fî ilmi'l-ibârât* | Yüksek |
| İngilizce | G. H. Miller, *Ten Thousand Dreams Interpreted* (1901) ve halkın "rüya tersine çıkar" geleneği | Yüksek |
| Rusça | Sonnik geleneği; web araması | Orta: açık tam metin bulunamadı |
| İspanyolca | "Significado de los sueños" geleneği ve halk inanışı; web araması | Orta: açık tam metin bulunamadı |

Kitapların telifi yok, tam metinleri açıkta:

- Miller: Project Gutenberg, 926 numaralı kitap (`gutenberg.org/ebooks/926`).
- İbn Sîrîn: GitHub `OpenITI/0125AH` → `0110IbnSirin.MuntakhabKalamFiTafsirAhlam`.
- İbn Şâhin: GitHub `OpenITI/0875AH` → `0873IbnShahinZahiri.Isharat`.

Araç bunları ilk aramada kendisi indirir ve `node_modules/.cache/dreams` içinde saklar (Git'e girmez).

Webdeki rüya siteleri birbirinden kopyadır. Onlara yalnız "halk en çok neyi arıyor, en yaygın yorum hangisi" diye bakılır; tek bir sitede geçen tuhaf yorum alınmaz.
Kaynaklar çelişirse en yaygın olan yazılır; iki zıt yorum da yaygınsa ikisi de yazılır. Kitapta olmayan modern şeyde en yakın eski sembolün anlamı kullanılır (madde 5).

## 3. Adım adım

1. `node scripts/dreams.mjs next 50` → sıradaki 50 rüya, beş dildeki adlarıyla.
2. `node scripts/dreams.mjs look bell الجرس` → kitapların o rüya için dediği: önce İngilizce kelime (yoksa `-`), sonra Arapça kelimeler.
   Bulunan parçanın gerçekten o şeyi anlattığına bakılır: Arapçada aynı yazılan kelimeler var (الفراش hem yatak hem kelebek, الحمام hem hamam hem güvercin).
3. Metinler bir dosyaya yazılır: `@id` satırı, altında dil başına bir satır (`tr …`, `en …`, `es …`, `ar …`, `ru …`). Dosya çalışma dosyasıdır, repoya konmaz.
4. `node scripts/dreams.mjs check dosya` → yasak kelime, uzunluk, cümle sayısı, işaret ve eksik dil denetimi.
5. Metinler baştan sona bir kez okunur ve madde 8'e göre puanlanır. 9,5'in altındaki düzeltilir.
6. `node scripts/dreams.mjs save dosya` → denetler, beş dile kaydeder, `written` listesine ve tarihe işler. Yanlış varsa hiçbir şey kaydetmez.
7. Commit ve push. Site kendiliğinden yenilenir.

Her seferde yaklaşık 50 rüya yazılır; birbirine yakın rüyalar (sakal, tıraş, berber) birlikte düşünülür ki çelişmesin.

## 4. Biçim

- Tek akan paragraf. Liste, başlık, soru, emoji, tırnak, parantez, uzun çizgi ve kısaltma yok.
- 3-5 cümle, 250-560 karakter (Arapça en az 230; kısa ünlüler yazılmaz). Çok aranan rüya uzun, sıradan olan kısa olur.

**Kuruluş:**

1. **Hüküm ilk cümlede.** Rüyanın adını söyler ve ne demek olduğunu hemen verir.
2. **En çok aranan hâller:** eylem (görmek, almak, vermek, yemek, bulmak, kaybetmek, kırmak, kovalamak, öldürmek), durum (temiz-kirli, yeni-eski, dolu-boş, ölü-diri), anlamı değiştiriyorsa renk ve yer.
3. **Gören kim:** bekâr, evli, hamile, hasta, borçlu, yolcu, tüccar; geleneğin ayırdığı yerde.
4. **Zıt yorum:** yaygınsa.

Dördü de her metinde şart değildir; o rüya için gelenekte ne varsa o yazılır.

## 5. İçerik

- **Olduğu gibi söyle.** Ölüm, hastalık, ayrılık, ihanet, düşman, iftira, kavga, borç, miras, para, evlilik, çocuk açıkça yazılır. Kötüye teselli eklenmez, iyi şişirilmez.
- Psikoloji yok: duygu, bilinçaltı, iç dünya, kendini tanıma.
- Uyarı yok: "yalnız bir yorumdur", "uzmana danış". Tıbbi, hukuki ya da yatırım talimatı da verilmez.
- Somut ol: "güzel gelişmeler" yerine para, haber, nikâh, iş, yolculuk, çocuk, mevki, barışma, şifa.
- Gelenekte olmayan modern şey, en yakın eski sembolün anlamını alır ve benzetme açıklanmaz: asansör yükselip alçalma, telefon haber, araba binek ve itibar.
- Yakın rüyalar çelişmez; ama aynı metin de tekrarlanmaz.
- Kutsal kişiler ve inançlar saygıyla yazılır; bir halk ya da din kötülenmez, eski kitaplar öyle yapsa bile.

## 6. Dil ve üslup

- Kesin konuş: işaret eder, yorulur, demektir, delalet eder; is a sign of, foretells, means; anuncia, trae, significa; يدل على; снится к, предвещает, сулит.
- **Yasak yumuşatmalar:** olabilir, yansıtabilir, düşündürebilir, belki, sanki; may, might, suggests, reflects; puede, quizá; ربما; возможно, может быть.
- Rüyayı gören üçüncü kişidir ("bunu gören kişi"), "sen" değil.
- Kalıp tekrarlanmaz: ardışık iki metin aynı açılışla başlamaz, aynı fiille bitmez.
- **Her dil kendi geleneğinden yazılır, çeviri değildir.** Aynı rüya dilden dile farklı çıkabilir (ayna Türkçede evlilik ve makam, İngilizcede hastalık ve kayıptır).
  - **Türkçe:** Anadolu ve İslam geleneği; rızık, nasip, hayır, bereket, murat, kısmet, ferahlık, fitne, haset.
  - **Arapça:** klasik tefsîrü'l-ahlâm, sade ve doğru fasih Arapça.
  - **Rusça:** sonnik; kısa ve kesin hükümler (к деньгам, к ссоре, к дороге), akan cümle içinde.
  - **İspanyolca:** İspanya'da da Latin Amerika'da da anlaşılan İspanyolca.
  - **İngilizce:** eski rüya kitaplarının dili.

## 7. Örnekler

**Böyle değil (eski tarz):** "Tıraş olmak, başkalarına nasıl görünmek istediğinle ilgili duygularını yansıtabilir."

**Böyle (kullanıcının onayladıkları):**

- **Tıraş olmak:** Rüyada tıraş olmak, para ve itibar kaybına işaret eder; sakalını kestiğini gören kişi borca girer, zor
  duruma düşer. Kimi tabirlerde ise borçlunun borcunu ödemesi, dertlinin derdinden kurtulmasıdır. Berberde tıraş olmak
  beklenen dileğin gerçekleşeceğini, bir başkasını tıraş etmek sevinçli bir haber geleceğini bildirir.
- **Karga:** Rüyada karga görmek, yalancı ve kötü niyetli bir insana işaret eder. Karganın ötmesi kötü haber, eve girmesi
  aileye fitne sokacak birinin varlığı demektir. Karga kovaladığını gören kişi düşmanından kurtulur, karga yakalayan ise
  hayırsız bir kazanç elde eder.
- **Ağlama:** Rüyada sessizce ağlamak ferahlık ve sevinç demektir; gözyaşı döken kişinin sıkıntısı biter, beklediği iyi
  haber gelir. Bağıra çağıra, dövünerek ağlamak ise tam tersine çıkar ve o eve musibet getirir. Gözü dolduğu hâlde yaşı
  akmayan helal para kazanır, gözünden kan gelen yaptığı bir işe pişman olur. Ölmüş birinin ardından ağıt yakmak ailede
  yeni bir üzüntüye yorulur.

## 8. Puanlama (en az 9,5)

Her soru iki puandır; tam karşılanmıyorsa puan kırılır, puan şişirilmez.

1. İlk cümle rüyanın adını ve hükmünü veriyor mu?
2. İnsanların gerçekten aradığı hâller var mı?
3. Yumuşatma, psikoloji, uyarı, teselli kalmış mı?
4. Somut mu ve o dilin geleneğine uygun mu? Uydurma ayrıntı var mı?
5. Doğal, hatasız bir dil mi; bir önceki metinle aynı kalıptan mı çıkmış?

## 9. Sitede nerede

- `src/data/dreams/{tr,en,es,ar,ru}.json`: `ui` sayfa sözleri, `entries` kısa metinler, `pages` 178 sayfanın metinleri.
- `src/data/dreams/list.json`: rüyaların listesi, `featured` kendi sayfası olanlar, `written` yeni tarzda yazılanlar, `updated` Google'a bildirilen tarih.
- `src/lib/dreams.ts` okur; İngilizce sayfa sözleri `src/lib/dreams-source.ts` içindedir.
- `scripts/dreams.mjs`: bu işin aracı. `scripts/write-dreams.ts`: ilk metinleri OpenAI ile yazan eski araç; içindeki kurallar (`RULES`) bu belgeye aykırıdır, düzeltilmeden metin yazdırılmaz.
