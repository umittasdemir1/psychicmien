/**
 * The 22 Major Arcana for the free tarot reading (/{lang}/free-tarot/): each card's number, its Lucide icon, and in
 * every language its name, three keywords and a short meaning (upright; reversed: tarot-reversed.json). Written for this site.
 *
 * A card's picture is found by its number: src/assets/tarot/NN-name.png (e.g. 00-fool.png, 17-star.png), our own deck
 * made from docs/tarot-art-prompts.md. A card without a picture yet shows its icon.
 */
import type { Locale } from "../i18n/locales";
import { RANKS, SUITS, type Suit } from "../lib/guides-source";

export type TarotIcon =
  | "book-open" | "flower-2" | "crown" | "key" | "heart" | "shield" | "infinity" | "lamp" | "ship-wheel" | "scale"
  | "hourglass" | "sprout" | "droplets" | "link" | "zap" | "moon" | "sun" | "bell";

export interface TarotCard {
  n: number;
  /** Shown while the card has no picture in src/assets/tarot/. */
  icon: TarotIcon;
  name: Record<Locale, string>;
  keys: Record<Locale, [string, string, string]>;
  meaning: Record<Locale, string>;
}

/** The deck's pictures by card number, from the files in src/assets/tarot/ named NN-….png (majors) or .webp (minors). */
const pictures = import.meta.glob<{ default: ImageMetadata }>("../assets/tarot/[0-9][0-9]-*.{png,webp}", { eager: true });
export const tarotPicture = (n: number): ImageMetadata | undefined =>
  Object.entries(pictures).find(([path]) => path.split("/").pop()!.startsWith(`${String(n).padStart(2, "0")}-`))?.[1].default;

/**
 * What each card answers in the yes-or-no reading (upright, as the cards are commonly read): the Sun, the Star, the
 * World and the like say yes; Death, the Devil and the Tower say no; the cards of waiting and hidden things say maybe.
 * Three cards are drawn: more yes than no is yes, more no than yes is no, otherwise not yet clear.
 */
export type TarotAnswer = "yes" | "no" | "maybe";
export const YES_NO: Record<number, TarotAnswer> = {
  0: "yes", 1: "yes", 2: "maybe", 3: "yes", 4: "yes", 5: "yes", 6: "yes", 7: "yes", 8: "yes", 9: "maybe", 10: "yes",
  11: "maybe", 12: "maybe", 13: "no", 14: "yes", 15: "no", 16: "no", 17: "yes", 18: "maybe", 19: "yes", 20: "yes",
  21: "yes",
  ...Object.fromEntries([
    //          ace    two     three  four    five   six     seven    eight  nine     ten    page     knight   queen    king
    /* wands */ "yes", "maybe", "yes", "yes", "no", "yes", "yes", "yes", "maybe", "no", "yes", "yes", "yes", "yes",
    /* cups */ "yes", "yes", "yes", "maybe", "no", "yes", "maybe", "no", "yes", "yes", "yes", "yes", "yes", "yes",
    /* swords */ "yes", "maybe", "no", "maybe", "no", "maybe", "no", "no", "no", "no", "maybe", "maybe", "maybe", "maybe",
    /* pentacles */ "yes", "maybe", "yes", "maybe", "no", "yes", "maybe", "yes", "yes", "yes", "yes", "yes", "yes", "yes",
  ].map((a, i) => [22 + i, a as TarotAnswer])),
};

/** The Minor Arcana's names (22-77, in the order of TAROT_SLUGS): rank and suit put together as each language says it. */
const NAMES: Record<Locale, { ranks: string; suits: Record<Suit, string>; name: (rank: string, suit: string) => string }> = {
  en: { ranks: "Ace Two Three Four Five Six Seven Eight Nine Ten Page Knight Queen King", suits: { wands: "Wands", cups: "Cups", swords: "Swords", pentacles: "Pentacles" }, name: (r, s) => `${r} of ${s}` },
  es: { ranks: "As Dos Tres Cuatro Cinco Seis Siete Ocho Nueve Diez Sota Caballero Reina Rey", suits: { wands: "Bastos", cups: "Copas", swords: "Espadas", pentacles: "Oros" }, name: (r, s) => `${r} de ${s}` },
  tr: { ranks: "Ası İkilisi Üçlüsü Dörtlüsü Beşlisi Altılısı Yedilisi Sekizlisi Dokuzlusu Onlusu Prensi Şövalyesi Kraliçesi Kralı", suits: { wands: "Değnek", cups: "Kupa", swords: "Kılıç", pentacles: "Tılsım" }, name: (r, s) => `${s} ${r}` },
  ar: { ranks: "آس اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة غلام فارس ملكة ملك", suits: { wands: "العصي", cups: "الكؤوس", swords: "السيوف", pentacles: "الخماسيات" }, name: (r, s) => (/^(آس|غلام|فارس|ملك)/.test(r) ? `${r} ${s}` : `${r} من ${s}`) },
  ru: { ranks: "Туз Двойка Тройка Четвёрка Пятёрка Шестёрка Семёрка Восьмёрка Девятка Десятка Паж Рыцарь Королева Король", suits: { wands: "Жезлов", cups: "Кубков", swords: "Мечей", pentacles: "Пентаклей" }, name: (r, s) => `${r} ${s}` },
};

/** A card's name by its number, of all 78. */
export function tarotName(n: number, lang: Locale): string {
  if (n < 22) return MAJOR_ARCANA.find((c) => c.n === n)!.name[lang];
  const w = NAMES[lang], i = n - 22;
  return w.name(w.ranks.split(" ")[i % RANKS.length]!, w.suits[SUITS[Math.floor(i / RANKS.length)]!]);
}

export const MAJOR_ARCANA: TarotCard[] = [
  {
    n: 0, icon: "sun",
    name: { en: "The Fool", es: "El Loco", tr: "Deli", ar: "الأحمق", ru: "Шут" },
    keys: {
      en: ["new start", "trust", "freedom"], es: ["nuevo comienzo", "confianza", "libertad"],
      tr: ["yeni başlangıç", "güven", "özgürlük"], ar: ["بداية جديدة", "ثقة", "حرية"], ru: ["новое начало", "доверие", "свобода"],
    },
    meaning: {
      en: "A fresh chapter is opening. Step forward with an open heart, even if you cannot see the whole road yet.",
      es: "Se abre un capítulo nuevo. Da el paso con el corazón abierto, aunque todavía no veas todo el camino.",
      tr: "Yeni bir sayfa açılıyor. Yolun tamamını henüz göremesen de açık bir kalple adımını at.",
      ar: "فصل جديد يبدأ. تقدّم بقلب منفتح حتى لو لم ترَ الطريق كله بعد.",
      ru: "Открывается новая глава. Сделайте шаг с открытым сердцем, даже если весь путь пока не виден.",
    },
  },
  {
    n: 1, icon: "infinity",
    name: { en: "The Magician", es: "El Mago", tr: "Büyücü", ar: "الساحر", ru: "Маг" },
    keys: {
      en: ["willpower", "skill", "action"], es: ["voluntad", "habilidad", "acción"],
      tr: ["irade", "beceri", "eylem"], ar: ["إرادة", "مهارة", "فعل"], ru: ["воля", "мастерство", "действие"],
    },
    meaning: {
      en: "You already hold what you need. Focus your energy and turn your ideas into something real.",
      es: "Ya tienes lo que necesitas. Enfoca tu energía y convierte tus ideas en algo real.",
      tr: "İhtiyacın olan her şey zaten elinde. Enerjini topla ve fikirlerini gerçeğe dönüştür.",
      ar: "لديك بالفعل ما تحتاجه. ركّز طاقتك وحوّل أفكارك إلى واقع.",
      ru: "У вас уже есть всё необходимое. Соберите силы и превратите идеи в реальность.",
    },
  },
  {
    n: 2, icon: "book-open",
    name: { en: "The High Priestess", es: "La Sacerdotisa", tr: "Başrahibe", ar: "الكاهنة العليا", ru: "Верховная Жрица" },
    keys: {
      en: ["intuition", "mystery", "inner voice"], es: ["intuición", "misterio", "voz interior"],
      tr: ["sezgi", "gizem", "iç ses"], ar: ["حدس", "غموض", "صوت داخلي"], ru: ["интуиция", "тайна", "внутренний голос"],
    },
    meaning: {
      en: "Not everything is said out loud. Be still and listen to what your intuition already knows.",
      es: "No todo se dice en voz alta. Haz silencio y escucha lo que tu intuición ya sabe.",
      tr: "Her şey yüksek sesle söylenmiyor. Sessizleş ve sezgilerinin zaten bildiğini dinle.",
      ar: "ليس كل شيء يُقال بصوت عالٍ. اهدأ واستمع إلى ما يعرفه حدسك بالفعل.",
      ru: "Не всё говорится вслух. Замедлитесь и прислушайтесь к тому, что уже знает ваша интуиция.",
    },
  },
  {
    n: 3, icon: "flower-2",
    name: { en: "The Empress", es: "La Emperatriz", tr: "İmparatoriçe", ar: "الإمبراطورة", ru: "Императрица" },
    keys: {
      en: ["abundance", "care", "growth"], es: ["abundancia", "cuidado", "crecimiento"],
      tr: ["bolluk", "şefkat", "büyüme"], ar: ["وفرة", "رعاية", "نمو"], ru: ["изобилие", "забота", "рост"],
    },
    meaning: {
      en: "What you nurture is ready to grow. Make room for comfort, beauty and love, starting with yourself.",
      es: "Lo que cuidas está listo para crecer. Haz espacio para el bienestar, la belleza y el amor, empezando por ti.",
      tr: "Özen gösterdiğin şey büyümeye hazır. Rahatlığa, güzelliğe ve sevgiye yer aç; önce kendinden başla.",
      ar: "ما ترعاه مستعد للنمو. أفسح المجال للراحة والجمال والحب، وابدأ بنفسك.",
      ru: "То, о чём вы заботитесь, готово расти. Дайте место уюту, красоте и любви, начиная с себя.",
    },
  },
  {
    n: 4, icon: "crown",
    name: { en: "The Emperor", es: "El Emperador", tr: "İmparator", ar: "الإمبراطور", ru: "Император" },
    keys: {
      en: ["structure", "stability", "leadership"], es: ["estructura", "estabilidad", "liderazgo"],
      tr: ["düzen", "istikrar", "liderlik"], ar: ["نظام", "استقرار", "قيادة"], ru: ["порядок", "стабильность", "лидерство"],
    },
    meaning: {
      en: "Clear plans and steady boundaries will serve you now. Take charge calmly and build on solid ground.",
      es: "Planes claros y límites firmes te ayudarán ahora. Toma el mando con calma y construye sobre suelo firme.",
      tr: "Şimdi net planlar ve sağlam sınırlar işine yarar. Sakince kontrolü al ve sağlam bir zemin üzerine inşa et.",
      ar: "الخطط الواضحة والحدود الثابتة ستفيدك الآن. تولَّ زمام الأمور بهدوء وابنِ على أرض صلبة.",
      ru: "Сейчас помогут чёткие планы и твёрдые границы. Спокойно возьмите управление и стройте на прочной основе.",
    },
  },
  {
    n: 5, icon: "key",
    name: { en: "The Hierophant", es: "El Sumo Sacerdote", tr: "Aziz", ar: "الكاهن الأعظم", ru: "Иерофант" },
    keys: {
      en: ["tradition", "guidance", "values"], es: ["tradición", "guía", "valores"],
      tr: ["gelenek", "rehberlik", "değerler"], ar: ["تقاليد", "إرشاد", "قيم"], ru: ["традиция", "наставничество", "ценности"],
    },
    meaning: {
      en: "Wisdom from those who walked before you can help. Lean on what you believe in and ask for good advice.",
      es: "La sabiduría de quienes caminaron antes puede ayudarte. Apóyate en tus valores y pide un buen consejo.",
      tr: "Senden önce bu yoldan geçenlerin bilgisi yardımcı olabilir. İnandığın değerlere yaslan ve iyi bir öğüt iste.",
      ar: "حكمة من سبقوك قد تساعدك. استند إلى ما تؤمن به واطلب نصيحة صادقة.",
      ru: "Вам может помочь мудрость тех, кто прошёл этот путь раньше. Опирайтесь на свои ценности и попросите хорошего совета.",
    },
  },
  {
    n: 6, icon: "heart",
    name: { en: "The Lovers", es: "Los Enamorados", tr: "Aşıklar", ar: "العاشقان", ru: "Влюблённые" },
    keys: {
      en: ["love", "connection", "choice"], es: ["amor", "conexión", "elección"],
      tr: ["aşk", "bağ", "seçim"], ar: ["حب", "ارتباط", "اختيار"], ru: ["любовь", "связь", "выбор"],
    },
    meaning: {
      en: "A meaningful bond or an important choice is in front of you. Choose what is true to your heart.",
      es: "Tienes delante un vínculo importante o una elección decisiva. Elige lo que sea fiel a tu corazón.",
      tr: "Önünde anlamlı bir bağ ya da önemli bir seçim var. Kalbine sadık olanı seç.",
      ar: "أمامك علاقة ذات معنى أو اختيار مهم. اختر ما هو صادق مع قلبك.",
      ru: "Перед вами важная связь или значимый выбор. Выбирайте то, что верно вашему сердцу.",
    },
  },
  {
    n: 7, icon: "shield",
    name: { en: "The Chariot", es: "El Carro", tr: "Savaş Arabası", ar: "العربة", ru: "Колесница" },
    keys: {
      en: ["determination", "progress", "control"], es: ["determinación", "avance", "control"],
      tr: ["kararlılık", "ilerleme", "kontrol"], ar: ["عزيمة", "تقدّم", "سيطرة"], ru: ["решимость", "движение", "контроль"],
    },
    meaning: {
      en: "Keep your eyes on the goal. With focus and a firm hand, you can move past what holds you back.",
      es: "No pierdas de vista la meta. Con enfoque y mano firme puedes superar lo que te frena.",
      tr: "Gözünü hedeften ayırma. Odaklanarak ve kararlı davranarak seni durduranı aşabilirsin.",
      ar: "ركّز على هدفك. بالتركيز واليد الثابتة يمكنك تجاوز ما يعيقك.",
      ru: "Не теряйте цель из виду. Сосредоточенность и твёрдая рука помогут преодолеть то, что вас сдерживает.",
    },
  },
  {
    n: 8, icon: "infinity",
    name: { en: "Strength", es: "La Fuerza", tr: "Güç", ar: "القوة", ru: "Сила" },
    keys: {
      en: ["courage", "patience", "compassion"], es: ["valor", "paciencia", "compasión"],
      tr: ["cesaret", "sabır", "şefkat"], ar: ["شجاعة", "صبر", "رحمة"], ru: ["смелость", "терпение", "сострадание"],
    },
    meaning: {
      en: "Real strength is gentle. Meet the challenge with patience and kindness, and you will stay in control.",
      es: "La verdadera fuerza es suave. Afronta el reto con paciencia y amabilidad y mantendrás el control.",
      tr: "Gerçek güç yumuşaktır. Zorluğu sabır ve nezaketle karşıla, kontrol sende kalır.",
      ar: "القوة الحقيقية لطيفة. واجه التحدي بالصبر واللطف وستبقى متماسكًا.",
      ru: "Настоящая сила мягка. Встречайте трудность с терпением и добротой, и вы сохраните контроль.",
    },
  },
  {
    n: 9, icon: "lamp",
    name: { en: "The Hermit", es: "El Ermitaño", tr: "Ermiş", ar: "الناسك", ru: "Отшельник" },
    keys: {
      en: ["reflection", "solitude", "insight"], es: ["reflexión", "soledad", "comprensión"],
      tr: ["içe dönüş", "yalnızlık", "kavrayış"], ar: ["تأمل", "عزلة", "بصيرة"], ru: ["размышление", "уединение", "понимание"],
    },
    meaning: {
      en: "Time alone will bring the answer. Step back from the noise and follow your own inner light.",
      es: "Un tiempo a solas te traerá la respuesta. Aléjate del ruido y sigue tu propia luz interior.",
      tr: "Cevap, kendine ayırdığın zamanda gelecek. Gürültüden uzaklaş ve kendi iç ışığını takip et.",
      ar: "الوقت الذي تقضيه وحدك سيحمل الجواب. ابتعد عن الضجيج واتبع نورك الداخلي.",
      ru: "Ответ придёт в уединении. Отойдите от шума и следуйте своему внутреннему свету.",
    },
  },
  {
    n: 10, icon: "ship-wheel",
    name: { en: "Wheel of Fortune", es: "La Rueda de la Fortuna", tr: "Kader Çarkı", ar: "عجلة الحظ", ru: "Колесо Фортуны" },
    keys: {
      en: ["change", "cycles", "luck"], es: ["cambio", "ciclos", "suerte"],
      tr: ["değişim", "döngüler", "şans"], ar: ["تغيير", "دورات", "حظ"], ru: ["перемены", "циклы", "удача"],
    },
    meaning: {
      en: "Life is turning. A new phase is arriving, and you can ride the change instead of fighting it.",
      es: "La vida está girando. Llega una nueva etapa y puedes acompañar el cambio en lugar de resistirte.",
      tr: "Hayat dönüyor. Yeni bir dönem geliyor; değişime direnmek yerine onunla birlikte ilerleyebilirsin.",
      ar: "الحياة تدور. مرحلة جديدة قادمة، ويمكنك أن تسير مع التغيير بدل مقاومته.",
      ru: "Жизнь поворачивается. Наступает новый этап, и перемены можно принять, а не бороться с ними.",
    },
  },
  {
    n: 11, icon: "scale",
    name: { en: "Justice", es: "La Justicia", tr: "Adalet", ar: "العدالة", ru: "Справедливость" },
    keys: {
      en: ["truth", "fairness", "balance"], es: ["verdad", "equidad", "equilibrio"],
      tr: ["doğruluk", "hakkaniyet", "denge"], ar: ["حقيقة", "إنصاف", "توازن"], ru: ["правда", "честность", "равновесие"],
    },
    meaning: {
      en: "What is fair will find its way. Be honest with yourself and others, and decisions will become clear.",
      es: "Lo justo encontrará su camino. Sé honesto contigo y con los demás y las decisiones se aclararán.",
      tr: "Adil olan kendine yol bulacak. Kendine ve başkalarına karşı dürüst ol, kararlar netleşecek.",
      ar: "العدل سيجد طريقه. كن صادقًا مع نفسك ومع الآخرين وستتضح القرارات.",
      ru: "Справедливое найдёт свой путь. Будьте честны с собой и другими, и решения станут ясными.",
    },
  },
  {
    n: 12, icon: "hourglass",
    name: { en: "The Hanged Man", es: "El Colgado", tr: "Asılan Adam", ar: "المعلَّق", ru: "Повешенный" },
    keys: {
      en: ["pause", "surrender", "new view"], es: ["pausa", "entrega", "otra mirada"],
      tr: ["duraklama", "teslimiyet", "yeni bakış"], ar: ["توقف", "تسليم", "نظرة جديدة"], ru: ["пауза", "принятие", "новый взгляд"],
    },
    meaning: {
      en: "Waiting is not wasted time. Look at the situation from a different angle and the way forward will show itself.",
      es: "Esperar no es perder el tiempo. Mira la situación desde otro ángulo y el camino se mostrará.",
      tr: "Beklemek boşa geçen zaman değil. Duruma farklı bir açıdan bak, ilerlemenin yolu kendini gösterecek.",
      ar: "الانتظار ليس وقتًا ضائعًا. انظر إلى الموقف من زاوية أخرى وسيظهر الطريق.",
      ru: "Ожидание — не потерянное время. Посмотрите на ситуацию под другим углом, и путь откроется.",
    },
  },
  {
    n: 13, icon: "sprout",
    name: { en: "Death", es: "La Muerte", tr: "Ölüm", ar: "الموت", ru: "Смерть" },
    keys: {
      en: ["ending", "transformation", "renewal"], es: ["final", "transformación", "renovación"],
      tr: ["son", "dönüşüm", "yenilenme"], ar: ["نهاية", "تحوّل", "تجدّد"], ru: ["завершение", "трансформация", "обновление"],
    },
    meaning: {
      en: "Not a literal ending, but a closing door. Let go of what is finished so something new can begin.",
      es: "No es un final literal, sino una puerta que se cierra. Suelta lo que terminó para que algo nuevo empiece.",
      tr: "Gerçek bir son değil, kapanan bir kapı. Yeni bir şeyin başlaması için biten şeyi bırak.",
      ar: "ليست نهاية حرفية، بل باب يُغلق. دع ما انتهى يرحل ليبدأ شيء جديد.",
      ru: "Это не буквальный конец, а закрывающаяся дверь. Отпустите завершённое, чтобы началось новое.",
    },
  },
  {
    n: 14, icon: "droplets",
    name: { en: "Temperance", es: "La Templanza", tr: "Denge", ar: "الاعتدال", ru: "Умеренность" },
    keys: {
      en: ["harmony", "moderation", "healing"], es: ["armonía", "moderación", "sanación"],
      tr: ["uyum", "ölçülülük", "iyileşme"], ar: ["انسجام", "اعتدال", "شفاء"], ru: ["гармония", "мера", "исцеление"],
    },
    meaning: {
      en: "Find the middle path. Small, patient steps and a calm mix of feelings will bring things into balance.",
      es: "Busca el punto medio. Pasos pequeños y pacientes y la calma devolverán el equilibrio.",
      tr: "Orta yolu bul. Küçük, sabırlı adımlar ve sakin bir tutum her şeyi dengeye getirecek.",
      ar: "ابحث عن الطريق الوسط. الخطوات الصغيرة الصبورة والهدوء سيعيدان التوازن.",
      ru: "Ищите золотую середину. Маленькие терпеливые шаги и спокойствие вернут равновесие.",
    },
  },
  {
    n: 15, icon: "link",
    name: { en: "The Devil", es: "El Diablo", tr: "Şeytan", ar: "الشيطان", ru: "Дьявол" },
    keys: {
      en: ["attachment", "temptation", "release"], es: ["apego", "tentación", "liberación"],
      tr: ["bağımlılık", "ayartı", "özgürleşme"], ar: ["تعلّق", "إغراء", "تحرّر"], ru: ["привязанность", "искушение", "освобождение"],
    },
    meaning: {
      en: "Notice what keeps you stuck: a habit, a fear or a tie. The chains are looser than they look.",
      es: "Observa qué te mantiene atrapado: un hábito, un miedo o un vínculo. Las cadenas están más sueltas de lo que parecen.",
      tr: "Seni neyin bağladığını fark et: bir alışkanlık, bir korku ya da bir bağ. Zincirler göründüğünden daha gevşek.",
      ar: "لاحظ ما يقيّدك: عادة أو خوف أو تعلّق. القيود أضعف مما تبدو.",
      ru: "Заметьте, что держит вас на месте: привычка, страх или связь. Цепи слабее, чем кажутся.",
    },
  },
  {
    n: 16, icon: "zap",
    name: { en: "The Tower", es: "La Torre", tr: "Kule", ar: "البرج", ru: "Башня" },
    keys: {
      en: ["sudden change", "revelation", "breakthrough"], es: ["cambio repentino", "revelación", "ruptura"],
      tr: ["ani değişim", "aydınlanma", "kırılma"], ar: ["تغيير مفاجئ", "كشف", "انطلاقة"], ru: ["внезапные перемены", "откровение", "прорыв"],
    },
    meaning: {
      en: "Something built on shaky ground is shifting. It may feel sudden, but it clears the way for the truth.",
      es: "Algo construido sobre bases débiles se mueve. Puede parecer repentino, pero abre paso a la verdad.",
      tr: "Sağlam olmayan bir zemin üzerine kurulan bir şey sarsılıyor. Ani gelebilir ama gerçeğe yol açıyor.",
      ar: "شيء بُني على أساس ضعيف يتغيّر. قد يبدو مفاجئًا، لكنه يفتح الطريق للحقيقة.",
      ru: "То, что построено на зыбкой почве, рушится. Это может быть внезапно, но освобождает место для правды.",
    },
  },
  {
    n: 17, icon: "droplets",
    name: { en: "The Star", es: "La Estrella", tr: "Yıldız", ar: "النجمة", ru: "Звезда" },
    keys: {
      en: ["hope", "healing", "inspiration"], es: ["esperanza", "sanación", "inspiración"],
      tr: ["umut", "şifa", "ilham"], ar: ["أمل", "شفاء", "إلهام"], ru: ["надежда", "исцеление", "вдохновение"],
    },
    meaning: {
      en: "After a hard time, hope returns. Trust that you are being guided and let yourself heal.",
      es: "Después de un tiempo difícil, vuelve la esperanza. Confía en que te guían y permítete sanar.",
      tr: "Zor bir dönemin ardından umut geri dönüyor. Yolunun aydınlandığına güven ve iyileşmene izin ver.",
      ar: "بعد وقت صعب يعود الأمل. ثق بأنك تُرشَد واسمح لنفسك بالشفاء.",
      ru: "После трудного времени возвращается надежда. Доверьтесь тому, что вас ведут, и позвольте себе исцелиться.",
    },
  },
  {
    n: 18, icon: "moon",
    name: { en: "The Moon", es: "La Luna", tr: "Ay", ar: "القمر", ru: "Луна" },
    keys: {
      en: ["uncertainty", "dreams", "intuition"], es: ["incertidumbre", "sueños", "intuición"],
      tr: ["belirsizlik", "rüyalar", "sezgi"], ar: ["غموض", "أحلام", "حدس"], ru: ["неопределённость", "сны", "интуиция"],
    },
    meaning: {
      en: "Things are not fully clear yet. Move slowly, pay attention to your dreams and do not let fear lead.",
      es: "Las cosas aún no están del todo claras. Avanza despacio, presta atención a tus sueños y no dejes que el miedo guíe.",
      tr: "Her şey henüz tam net değil. Yavaş ilerle, rüyalarına dikkat et ve korkunun yön vermesine izin verme.",
      ar: "الأمور ليست واضحة تمامًا بعد. تقدّم ببطء، وانتبه لأحلامك، ولا تدع الخوف يقودك.",
      ru: "Пока не всё ясно. Двигайтесь медленно, прислушивайтесь к снам и не позволяйте страху вести вас.",
    },
  },
  {
    n: 19, icon: "sun",
    name: { en: "The Sun", es: "El Sol", tr: "Güneş", ar: "الشمس", ru: "Солнце" },
    keys: {
      en: ["joy", "success", "warmth"], es: ["alegría", "éxito", "calidez"],
      tr: ["neşe", "başarı", "sıcaklık"], ar: ["فرح", "نجاح", "دفء"], ru: ["радость", "успех", "тепло"],
    },
    meaning: {
      en: "Brighter days are here. Enjoy the warmth, share your good news and let yourself shine.",
      es: "Llegan días más luminosos. Disfruta del calor, comparte tus buenas noticias y déjate brillar.",
      tr: "Aydınlık günler geldi. Sıcaklığın tadını çıkar, güzel haberlerini paylaş ve parlamana izin ver.",
      ar: "أيام أكثر إشراقًا وصلت. استمتع بالدفء، وشارك أخبارك الجيدة، ودع نفسك تتألق.",
      ru: "Пришли светлые дни. Наслаждайтесь теплом, делитесь хорошими новостями и позвольте себе сиять.",
    },
  },
  {
    n: 20, icon: "bell",
    name: { en: "Judgement", es: "El Juicio", tr: "Mahkeme", ar: "الحكم", ru: "Суд" },
    keys: {
      en: ["awakening", "calling", "second chance"], es: ["despertar", "llamada", "segunda oportunidad"],
      tr: ["uyanış", "çağrı", "ikinci şans"], ar: ["صحوة", "نداء", "فرصة ثانية"], ru: ["пробуждение", "призвание", "второй шанс"],
    },
    meaning: {
      en: "A wake-up call is ringing. Learn from the past, forgive what you can and answer what calls you now.",
      es: "Suena una llamada de atención. Aprende del pasado, perdona lo que puedas y responde a lo que te llama ahora.",
      tr: "Bir uyanış çağrısı var. Geçmişten ders al, affedebildiğini affet ve seni şimdi çağırana kulak ver.",
      ar: "نداء للاستيقاظ يرنّ. تعلّم من الماضي، واغفر ما تستطيع، واستجب لما يناديك الآن.",
      ru: "Звучит призыв к пробуждению. Извлеките уроки из прошлого, простите что можете и откликнитесь на то, что зовёт сейчас.",
    },
  },
  {
    n: 21, icon: "crown",
    name: { en: "The World", es: "El Mundo", tr: "Dünya", ar: "العالم", ru: "Мир" },
    keys: {
      en: ["completion", "wholeness", "fulfilment"], es: ["culminación", "plenitud", "logro"],
      tr: ["tamamlanma", "bütünlük", "doyum"], ar: ["اكتمال", "تكامل", "تحقّق"], ru: ["завершение", "целостность", "исполнение"],
    },
    meaning: {
      en: "A cycle comes full circle. Celebrate how far you have come before you start the next journey.",
      es: "Un ciclo se completa. Celebra todo lo que has avanzado antes de empezar el próximo viaje.",
      tr: "Bir döngü tamamlanıyor. Yeni yolculuğa çıkmadan önce ne kadar yol aldığını kutla.",
      ar: "دورة تكتمل. احتفل بما قطعته من طريق قبل أن تبدأ الرحلة التالية.",
      ru: "Цикл завершается. Отметьте, как далеко вы зашли, прежде чем начать новый путь.",
    },
  },
];
