/**
 * The email with a code, in the member's language: Solimbic's code email (lib/auth.ts there), the same plain shape as
 * the big services' code emails: white, one column, the title, one line with the 10 minutes, the code large, a line,
 * why this email came (not marketing, so no unsubscribe link), the logo, the site and the privacy page. Dark mode has
 * its own colours; the logo is loaded from the site (public/images/email/), not attached.
 * The code is in the subject, so it can be read from the notification without opening the email.
 * Sent by Cloudflare Email Sending from noreply@mail.wizyclub.com; replies go to hello@wizyclub.com.
 */

export type Purpose = "signup" | "login" | "reset" | "delete";
type Text = { subject: string; title: string; lead: string; ignore: string; why: string };
type Lang = Record<Purpose, Text> & { never: string; notAd: string; newsOff: string; privacy: string };

const WORDS: Record<string, Lang> = {
  en: {
    signup: { subject: "Your {brand} confirmation code: {code}", title: "Confirm your email", lead: "Type this code within 10 minutes to create your {brand} account.", ignore: "If you did not try to create a {brand} account, ignore this email. Nothing happens without the code.", why: "You received this email because someone started creating a {brand} account with this address." },
    login: { subject: "Your {brand} sign-in code: {code}", title: "Sign in to {brand}", lead: "Type this code within 10 minutes to sign in to your {brand} account.", ignore: "If this was not you, ignore this email. Without this code nobody can get in.", why: "You received this email because you have a {brand} account." },
    reset: { subject: "Your {brand} password code: {code}", title: "Choose a new password", lead: "Type this code within 10 minutes to choose a new password for your {brand} account.", ignore: "If you did not ask for a new password, ignore this email. Your password stays the same.", why: "You received this email because you have a {brand} account." },
    delete: { subject: "Your {brand} account deletion code: {code}", title: "Delete your account", lead: "Type this code within 10 minutes to delete your {brand} account for good.", ignore: "If you did not ask to delete your account, ignore this email. Your account stays as it is.", why: "You received this email because you have a {brand} account." },
    never: "Never share this code with anyone, not even with someone who says they are from {brand}.",
    notAd: "This is not a marketing email, so it has no unsubscribe link.",
    newsOff: "You get it even if you have turned off the {brand} newsletter.",
    privacy: "Privacy",
  },
  tr: {
    signup: { subject: "{brand} onay kodun: {code}", title: "E-postanı onayla", lead: "{brand} hesabını açmak için bu kodu 10 dakika içinde gir.", ignore: "{brand} hesabı açmaya çalışmadıysan bu e-postayı yok say. Kod olmadan hiçbir şey olmaz.", why: "Bu e-postayı, bu adresle bir {brand} hesabı açılmak istendiği için aldın." },
    login: { subject: "{brand} giriş kodun: {code}", title: "{brand} hesabına giriş yap", lead: "{brand} hesabına giriş yapmak için bu kodu 10 dakika içinde gir.", ignore: "Bu sen değilsen bu e-postayı yok say. Bu kod olmadan kimse giremez.", why: "Bu e-postayı {brand} hesabın olduğu için aldın." },
    reset: { subject: "{brand} şifre kodun: {code}", title: "Yeni şifreni belirle", lead: "{brand} hesabına yeni şifre belirlemek için bu kodu 10 dakika içinde gir.", ignore: "Şifre değiştirmek istemediysen bu e-postayı yok say. Şifren aynı kalır.", why: "Bu e-postayı {brand} hesabın olduğu için aldın." },
    delete: { subject: "{brand} hesap silme kodun: {code}", title: "Hesabını sil", lead: "{brand} hesabını kalıcı olarak silmek için bu kodu 10 dakika içinde gir.", ignore: "Hesabını silmek istemediysen bu e-postayı yok say. Hesabın olduğu gibi kalır.", why: "Bu e-postayı {brand} hesabın olduğu için aldın." },
    never: "Bu kodu kimseyle paylaşma; {brand}’dan olduğunu söyleyen biriyle bile.",
    notAd: "Bu bir pazarlama e-postası değil, bu yüzden abonelikten çıkma bağlantısı yok.",
    newsOff: "{brand} bültenini kapatmış olsan da bu e-postayı alırsın.",
    privacy: "Gizlilik",
  },
  es: {
    signup: { subject: "Tu código de confirmación de {brand}: {code}", title: "Confirma tu correo", lead: "Escribe este código en los próximos 10 minutos para crear tu cuenta de {brand}.", ignore: "Si no intentaste crear una cuenta en {brand}, ignora este correo. Sin el código no pasa nada.", why: "Recibiste este correo porque alguien empezó a crear una cuenta de {brand} con esta dirección." },
    login: { subject: "Tu código para entrar en {brand}: {code}", title: "Entra en {brand}", lead: "Escribe este código en los próximos 10 minutos para entrar en tu cuenta de {brand}.", ignore: "Si no fuiste tú, ignora este correo. Sin este código nadie puede entrar.", why: "Recibiste este correo porque tienes una cuenta de {brand}." },
    reset: { subject: "Tu código de contraseña de {brand}: {code}", title: "Elige una contraseña nueva", lead: "Escribe este código en los próximos 10 minutos para elegir una contraseña nueva para tu cuenta de {brand}.", ignore: "Si no pediste una contraseña nueva, ignora este correo. Tu contraseña sigue igual.", why: "Recibiste este correo porque tienes una cuenta de {brand}." },
    delete: { subject: "Tu código para eliminar tu cuenta de {brand}: {code}", title: "Elimina tu cuenta", lead: "Escribe este código en los próximos 10 minutos para eliminar tu cuenta de {brand} para siempre.", ignore: "Si no pediste eliminar tu cuenta, ignora este correo. Tu cuenta sigue igual.", why: "Recibiste este correo porque tienes una cuenta de {brand}." },
    never: "No compartas este código con nadie, ni siquiera con quien diga ser de {brand}.",
    notAd: "Este no es un correo de marketing, por eso no tiene enlace para darse de baja.",
    newsOff: "Lo recibes aunque hayas desactivado el boletín de {brand}.",
    privacy: "Privacidad",
  },
  ar: {
    signup: { subject: "رمز تأكيد {brand}: {code}", title: "أكّد بريدك الإلكتروني", lead: "أدخل هذا الرمز خلال 10 دقائق لإنشاء حسابك في {brand}.", ignore: "إذا لم تحاول إنشاء حساب في {brand}، فتجاهل هذه الرسالة. لا يحدث شيء دون الرمز.", why: "وصلتك هذه الرسالة لأن أحدًا بدأ إنشاء حساب في {brand} بهذا العنوان." },
    login: { subject: "رمز الدخول إلى {brand}: {code}", title: "الدخول إلى {brand}", lead: "أدخل هذا الرمز خلال 10 دقائق للدخول إلى حسابك في {brand}.", ignore: "إذا لم تكن أنت، فتجاهل هذه الرسالة. لا يستطيع أحد الدخول دون هذا الرمز.", why: "وصلتك هذه الرسالة لأن لديك حسابًا في {brand}." },
    reset: { subject: "رمز كلمة المرور في {brand}: {code}", title: "اختر كلمة مرور جديدة", lead: "أدخل هذا الرمز خلال 10 دقائق لاختيار كلمة مرور جديدة لحسابك في {brand}.", ignore: "إذا لم تطلب كلمة مرور جديدة، فتجاهل هذه الرسالة. تبقى كلمة مرورك كما هي.", why: "وصلتك هذه الرسالة لأن لديك حسابًا في {brand}." },
    delete: { subject: "رمز حذف حسابك في {brand}: {code}", title: "احذف حسابك", lead: "أدخل هذا الرمز خلال 10 دقائق لحذف حسابك في {brand} نهائيًا.", ignore: "إذا لم تطلب حذف حسابك، فتجاهل هذه الرسالة. يبقى حسابك كما هو.", why: "وصلتك هذه الرسالة لأن لديك حسابًا في {brand}." },
    never: "لا تشارك هذا الرمز مع أي أحد، حتى مع من يقول إنه من {brand}.",
    notAd: "هذه ليست رسالة تسويقية، لذلك لا تحتوي على رابط لإلغاء الاشتراك.",
    newsOff: "تصلك حتى لو أوقفت النشرة البريدية من {brand}.",
    privacy: "الخصوصية",
  },
  ru: {
    signup: { subject: "Ваш код подтверждения {brand}: {code}", title: "Подтвердите почту", lead: "Введите этот код в течение 10 минут, чтобы создать аккаунт {brand}.", ignore: "Если вы не создавали аккаунт {brand}, просто проигнорируйте письмо. Без кода ничего не произойдёт.", why: "Вы получили это письмо, потому что с этим адресом начали создавать аккаунт {brand}." },
    login: { subject: "Ваш код для входа в {brand}: {code}", title: "Вход в {brand}", lead: "Введите этот код в течение 10 минут, чтобы войти в аккаунт {brand}.", ignore: "Если это были не вы, проигнорируйте письмо. Без этого кода никто не войдёт.", why: "Вы получили это письмо, потому что у вас есть аккаунт {brand}." },
    reset: { subject: "Ваш код для пароля {brand}: {code}", title: "Выберите новый пароль", lead: "Введите этот код в течение 10 минут, чтобы выбрать новый пароль для аккаунта {brand}.", ignore: "Если вы не просили новый пароль, проигнорируйте письмо. Пароль останется прежним.", why: "Вы получили это письмо, потому что у вас есть аккаунт {brand}." },
    delete: { subject: "Ваш код для удаления аккаунта {brand}: {code}", title: "Удаление аккаунта", lead: "Введите этот код в течение 10 минут, чтобы навсегда удалить аккаунт {brand}.", ignore: "Если вы не просили удалить аккаунт, проигнорируйте письмо. Аккаунт останется как есть.", why: "Вы получили это письмо, потому что у вас есть аккаунт {brand}." },
    never: "Никому не сообщайте этот код, даже тем, кто называет себя сотрудником {brand}.",
    notAd: "Это не рекламное письмо, поэтому в нём нет ссылки для отписки.",
    newsOff: "Оно приходит, даже если вы отключили рассылку {brand}.",
    privacy: "Конфиденциальность",
  },
};
export const LANGS = Object.keys(WORDS);

export const esc = (s: string) => s.replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]!);

export interface Brand {
  name: string; // "WizyClub"
  site: string; // "https://wizyclub.com"
  contact: string; // "hello@wizyclub.com"
}

const FONT = "'Helvetica Neue',Helvetica,Arial,sans-serif";

/**
 * The frame every WizyClub email shares (codes, orders, refunds; the panel's reading email has the same look): white,
 * one column, the title, the email's own rows, a line, why it came, the logo, the site, the privacy page and the
 * contact address. Dark mode has its own colours by class; the logo is loaded from the site, not attached.
 */
export function frame(lang: string, brand: Brand, o: { subject: string; preheader: string; title: string; rows: string; why: string; privacy: string; width?: number }) {
  const lg = lang;
  const rtl = lg === "ar";
  const dir = rtl ? "rtl" : "ltr", align = rtl ? "right" : "left";
  const host = brand.site.replace(/^https?:\/\//, "");
  const privacy = `${brand.site}/${lg}/privacy/`;
  // The logo is a picture on the site, not an attachment: Apple Mail listed the inline (cid:) logos as two
  // "mime-attachment.png" files under the email, which looked untrustworthy (2026-12-21).
  const logo = `${brand.site}/images/email/logo.png`, logoOnDark = `${brand.site}/images/email/logo-on-dark.png`;
  // Dark mode: the email says it handles dark itself (color-scheme), so every colour has a dark twin below, by class.
  // Without them Apple Mail painted the page black and left the code dark navy on it, hard to read.
  return `<!doctype html><html lang="${lg}" dir="${dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${esc(o.subject)}</title>
<style>:root{color-scheme:light dark;supported-color-schemes:light dark}
.logo-light{display:none!important;max-height:0!important;overflow:hidden!important;mso-hide:all}
@media (prefers-color-scheme:dark){
body,.bg{background:#121212!important}
.ink{color:#f2f2f2!important}.soft{color:#c4cbd1!important}.faint,.faint a{color:#9aa3ab!important}.rule{background:#3a3f44!important}
.logo-dark{display:none!important}.logo-light{display:block!important;max-height:none!important}}
[data-ogsc] .ink{color:#f2f2f2!important}[data-ogsc] .soft{color:#c4cbd1!important}[data-ogsc] .faint,[data-ogsc] .faint a{color:#9aa3ab!important}
[data-ogsb] .bg{background:#121212!important}[data-ogsb] .rule{background:#3a3f44!important}
[data-ogsc] .logo-dark{display:none!important}[data-ogsc] .logo-light{display:block!important;max-height:none!important}</style></head>
<body class="bg" style="margin:0;padding:0;background:#ffffff;-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden">${esc(o.preheader)}</div>
<table class="bg" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ffffff"><tr><td class="bg" align="center" style="padding:48px 24px;background:#ffffff">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" dir="${dir}" style="max-width:${o.width ?? 560}px;font-family:${FONT};color:#101c2b;text-align:${align}">
<tr><td><h1 class="ink" style="margin:0;font-size:32px;line-height:1.25;font-weight:700;letter-spacing:${rtl ? "0" : "-.02em"};color:#101c2b">${esc(o.title)}</h1></td></tr>
${o.rows}
<tr><td style="padding:32px 0"><div class="rule" style="height:1px;line-height:1px;font-size:1px;background:#d3dbe1">&nbsp;</div></td></tr>
<tr><td align="center"><p class="faint" style="margin:0;font-size:14px;line-height:1.6;color:#66717a;text-align:center">${esc(o.why)}</p></td></tr>
<tr><td align="center" style="padding:32px 0 20px"><img class="logo-dark" src="${logo}" width="140" height="35" alt="${esc(brand.name)}" style="display:block;width:140px;height:auto;border:0;margin:0 auto"><div class="logo-light" style="display:none;max-height:0;overflow:hidden;mso-hide:all"><img src="${logoOnDark}" width="140" height="35" alt="${esc(brand.name)}" style="display:block;width:140px;height:auto;border:0;margin:0 auto"></div></td></tr>
<tr><td align="center"><p class="faint" style="margin:0;font-size:13px;line-height:1.7;color:#66717a;text-align:center"><a href="${brand.site}" style="color:#66717a">${esc(host)}</a> · <a href="${privacy}" style="color:#66717a">${esc(o.privacy)}</a> · <a href="mailto:${brand.contact}" style="color:#66717a">${esc(brand.contact)}</a></p></td></tr>
</table></td></tr></table></body></html>`;
}

/** The email itself: subject, HTML and plain text, in the member's language (unknown → English). */
export function codeEmail(lang: string, purpose: Purpose, code: string, brand: Brand) {
  const lg = WORDS[lang] ? lang : "en";
  const L = WORDS[lg], w = L[purpose];
  const b = (s: string) => s.replaceAll("{brand}", brand.name);
  const subject = b(w.subject).replace("{code}", code);
  // why it came: the newsletter line only for people who have an account (while making one there is no newsletter yet)
  const why = b(purpose === "signup" ? `${w.why} ${L.notAd}` : `${w.why} ${L.notAd} ${L.newsOff}`);
  const rows = `<tr><td style="padding-top:20px"><p class="ink" style="margin:0;font-size:16px;line-height:1.6;color:#101c2b">${esc(b(w.lead))}</p></td></tr>
<tr><td align="center" style="padding:36px 0"><div class="ink" dir="ltr" style="font-family:${FONT};font-size:36px;line-height:1.2;font-weight:700;letter-spacing:.08em;color:#101c2b">${esc(code)}</div></td></tr>
<tr><td><p class="soft" style="margin:0;font-size:14px;line-height:1.6;color:#3d4852">${esc(b(w.ignore))} ${esc(b(L.never))}</p></td></tr>`;
  const html = frame(lg, brand, { subject, preheader: b(w.lead), title: b(w.title), rows, why, privacy: L.privacy, width: 520 });
  const host = brand.site.replace(/^https?:\/\//, "");
  const text = `${b(w.title)}\n\n${b(w.lead)}\n\n${code}\n\n${b(w.ignore)} ${b(L.never)}\n\n—\n${why}\n\n${brand.name} · ${host} · ${brand.contact}`;
  return { subject, html, text };
}
