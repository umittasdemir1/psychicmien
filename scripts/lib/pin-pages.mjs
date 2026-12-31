// The pages our Pinterest pins are drawn from, 1000 × 1500 (make-pins.mjs, make-lists.mjs, make-next-pins.mjs).
import { SIGNS, artUrl, cardUrl, faces, family, logo } from "./social.mjs";

/** One card or one sign: its picture, its name and a line. */
export const onePage = (card, [, art, name, line]) => {
  const pic = artUrl(card, art);
  return `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};text-align:center;position:relative}
.pic{position:absolute;${card ? "inset:0;width:1000px;height:1500px" : "left:90px;top:322px;width:820px;height:820px;border-radius:50%;box-shadow:0 22px 60px #0002"}}
.top{position:absolute;inset-inline:70px;top:${card ? 1106 : 62}px}
.kind{font-size:${card ? 34 : 36}px;font-weight:600;color:#a81d12}
h1{display:inline-block;white-space:nowrap;font-size:${card ? 100 : 112}px;line-height:1.15;font-weight:700;font-variation-settings:"FLAR" 100}
p{font-size:41px;line-height:1.32;font-weight:500;text-wrap:balance;${card ? "margin-top:12px;font-size:39px;line-height:1.28" : "position:absolute;inset-inline:80px;top:1240px"}}
.logo{position:absolute;inset-inline:0;top:${card ? 1420 : 1394}px}.logo svg{height:${card ? 58 : 66}px;width:auto}.logo path{stroke:none}
</style><img class="pic" src="${pic}"><div class="top">${card ? `<h1>${name}</h1><div class="kind">Tarot card meaning</div><p>${line}</p>` : `<div class="kind">Zodiac sign</div><h1>${name}</h1>`}</div>
${card ? "" : `<p>${line}</p>`}<div class="logo">${logo}</div>
<script>document.fonts.ready.then(()=>{const h=document.querySelector("h1");for(let s=${card ? 100 : 112};h.offsetWidth>860;s-=2)h.style.fontSize=s+"px"})</script>`;
};

/** The upper part of a card's picture, by its number. */
export const crop = (n) => `<i class="crop" style="background-image:url('${cardUrl(n)}')"></i>`;

/** A card with its name and a sentence, four to a page. */
export const big = (n, name, line) => `<div class="big">${crop(n)}<div><b>${name}</b><span>${line}</span></div></div>`;

/** A page with a title over a list or a table. */
export const listPage = (title, body) => `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};padding:44px 56px 0;display:flex;flex-direction:column}
h1{font-size:74px;line-height:1.1;font-weight:700;font-variation-settings:"FLAR" 100;text-align:center;text-wrap:balance;margin-bottom:26px}
main{flex:1;display:grid;min-height:0}
.logo{text-align:center;padding:16px 0 26px;line-height:0}.logo svg{height:58px;width:auto}.logo path{stroke:none}
.yes{color:#1d6b5f}.no{color:#a81d12}.maybe{color:#8a5a00}
.signs{display:grid;grid-template-rows:repeat(12,1fr)}
.sign{display:flex;align-items:center;gap:26px;border-top:2px solid #1c161518}.sign:first-child{border:0}
.sign img{width:80px;height:80px;border-radius:50%}
.sign>b{width:210px;font-size:37px}.sign span{flex:1;font-size:33px;line-height:1.2;font-weight:500}.sign span b{display:inline-block;width:86px}.pairs .sign span{font-size:32px}
.crop{display:block;background-size:cover;background-position:top;border-radius:14px;flex:none}
.two{display:grid;grid-template:repeat(11,1fr)/1fr 1fr;grid-auto-flow:column;gap:0 24px}
.mini{display:flex;align-items:center;gap:16px}.mini .crop{width:82px;height:92px}.mini b{display:block;font-size:31px;line-height:1.15}.mini span{font-size:25px;line-height:1.2;font-weight:500;display:block}
.groups{display:flex;flex-direction:column;justify-content:space-evenly}
h2{font-size:50px;line-height:1.2;text-align:center;margin-bottom:12px}
.faces{display:flex;flex-wrap:wrap;justify-content:center;gap:12px 14px}.faces>div{width:136px;text-align:center}.faces .crop{height:126px;margin-bottom:6px}.faces b{display:block;font-size:22px;line-height:1.15}
.love .faces{gap:14px 20px}.love .faces>div{width:280px}.love .crop{width:168px;height:158px;margin-inline:auto}.love b{font-size:32px}.love .faces span{font-size:25px;font-weight:500}
table{border-collapse:collapse;width:100%;height:100%;font-size:36px;text-align:center;font-weight:600}th{font-weight:700}tr>th:first-child{text-align:left}tr+tr{border-top:2px solid #1c161518}tr:first-child th{font-size:33px;padding-bottom:8px}table .crop{width:110px;height:120px;margin:0 auto 6px}
.col{display:grid;grid-template-rows:repeat(4,1fr);gap:26px}.big{display:flex;align-items:center;gap:40px}.big .crop{width:270px;height:270px;border-radius:26px}.big b{display:block;font-size:58px;line-height:1.2}.big span{font-size:37px;line-height:1.3;font-weight:500;display:block}
.couple{gap:0}.couple img+img{margin-inline:-14px 26px}.couple div{flex:1}.sign.couple b{display:block;font-size:34px;line-height:1.2}.sign.couple span{display:block;font-size:30px}
.six{grid-template-rows:repeat(6,1fr)}.six .sign img{width:156px;height:156px}.six .couple img+img{margin-inline:-30px 34px}.six .sign.couple b{font-size:50px}.six .sign.couple span{font-size:37px;line-height:1.25}
</style><h1>${title}</h1><main>${body}</main><div class="logo">${logo}</div>`;
/** The twelve signs under one another, a line for each. */
export const signRows = (lines, pairs = false) => `<div class="signs ${pairs ? "pairs" : ""}">${SIGNS.map(([, art, name], i) => `<div class="sign"><img src="${artUrl(false, art)}"><b>${name}</b><span>${lines[i]}</span></div>`).join("")}</div>`;

/** Couples under one another: [[a, b, line]], a and b the signs' slugs; six of them are drawn larger. */
export const coupleRows = (couples, six = false) => `<div class="signs ${six ? "six" : ""}">${couples.map(([a, b, line]) => { const [x, y] = [a, b].map((s) => SIGNS.find(([slug]) => slug === s)); return `<div class="sign couple"><img src="${artUrl(false, x[1])}"><img src="${artUrl(false, y[1])}"><div><b>${x[2]} & ${y[2]}</b><span>${line}</span></div></div>`; }).join("")}</div>`;

/** Two signs side by side, their names and a line. */
export const couplePage = (a, b, line) => {
  const [x, y] = [a, b].map((s) => SIGNS.find(([slug]) => slug === s));
  return `<!doctype html><meta charset="utf-8"><style>${faces}
*{box-sizing:border-box;margin:0}
body{width:1000px;height:1500px;background:#fad9bd;color:#1c1615;font-family:${family};text-align:center;position:relative}
.kind{position:absolute;inset-inline:0;top:84px;font-size:38px;font-weight:600;color:#a81d12}
h1{position:absolute;inset-inline:60px;top:138px;font-size:108px;line-height:1.12;font-weight:700;font-variation-settings:"FLAR" 100}
img{position:absolute;width:520px;height:520px;border-radius:50%;box-shadow:0 22px 60px #0002}.x{left:36px;top:430px}.y{right:36px;top:640px}
p{position:absolute;inset-inline:80px;top:1196px;height:170px;display:grid;place-items:center;font-size:40px;line-height:1.3;font-weight:500;text-wrap:balance}
.logo{position:absolute;inset-inline:0;top:1400px}.logo svg{height:62px;width:auto}.logo path{stroke:none}
</style><div class="kind">Zodiac compatibility</div><h1>${x[2]}<br>& ${y[2]}</h1><img class="x" src="${artUrl(false, x[1])}"><img class="y" src="${artUrl(false, y[1])}"><p>${line}</p><div class="logo">${logo}</div>`;
};
