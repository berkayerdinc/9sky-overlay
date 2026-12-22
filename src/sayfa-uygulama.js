// Shared pieces of the tool pages (key caps, choosing a hotkey), then Geri bildirim and Güvenlik in the Alem look.

const simge = I; // the icon, for modules that use the name I for something else
/* ---------- key caps and hotkeys ---------- */
const tusAd = (k) => String(k ?? "").replace("Control", "Ctrl").replace(/\+num(\w)$/, "+Num $1");
const tuslar = (k, c = "") => `<span class="tuss ${c}">${tusAd(k).split("+").map((x) => `<kbd>${esc(x.trim())}</kbd>`).join("<i>+</i>")}</span>`;
let tusBekle = null; // the hotkey being chosen: { id, tab, bit(key) }
const tusSec = (id, bit) => { tusBekle = { id, tab, bit }; render(); };
const tusBekler = (id) => tusBekle?.id === id && tusBekle.tab === tab;
const tusYazi = () => `<span class="tusb" role="status">${T("Yeni kısayola bas, vazgeçmek için Esc")}</span>`;
/** A page's own hotkey: the key itself, change and reset (data-<a>="sec|def"), and which keys are safe. */
const tusKutu = (id, key, a) => `<div class="tusk">${tusBekler(id) ? tusYazi() : tuslar(key, "by")}<span class="tusd"><button class="dg" data-${a}="sec">${T("Değiştir")}</button><button class="dg yalin" data-${a}="def">${T("Varsayılana dön")}</button></span></div>`;
const TUS_NOT = "Oyunun kullandığı bir tuşu seçme: o tuş oyuna gitmez. Ctrl+Alt ile başlayan kısayollar güvenlidir.";
// The next key with a modifier (or an F key) becomes the hotkey; leaving the page cancels.
document.addEventListener("keydown", (e) => {
  if (!tusBekle) return; if (tusBekle.tab !== tab) { tusBekle = null; return; }
  e.preventDefault(); e.stopImmediatePropagation();
  if (e.key === "Escape") { tusBekle = null; return render(); }
  if (["Control", "Alt", "Shift", "Meta"].includes(e.key)) return;
  const m = [e.ctrlKey && "Control", e.altKey && "Alt", e.shiftKey && "Shift"].filter(Boolean); if (!m.length && !/^F\d+$/.test(e.key)) return;
  const k = e.code.startsWith("Key") ? e.code.slice(3) : e.code.startsWith("Digit") ? e.code.slice(5) : e.code.startsWith("Numpad") ? `num${e.code.slice(6).toLowerCase()}` : e.key === " " ? "Space" : e.key, { bit } = tusBekle;
  tusBekle = null; bit([...m, k].join("+"));
}, true);
/** The band of a tool page: its name, one line, and what belongs beside them. */
const bant = (ad, alt, sag = "") => `<div class="ygb tbn"><div><h1>${ad}</h1>${alt ? `<p class="y2">${alt}</p>` : ""}</div><span class="bos"></span>${sag}</div>`;

/* ---------- Geri bildirim ---------- */
SAYFALAR_ALEM.feedback = {
  ciz() {
    sfKur("feedback", `<div class="yan gbl" data-sf="feedback"><section class="sah"><div class="adb"></div></section><section class="yor"><div class="govde kyd" tabindex="-1"></div></section></div>`);
    const f = FB, tur = [["bug", T("Hata")], ["idea", T("Öneri")], ["other", T("Diğer")]];
    sfYaz($("#main .adb"), `<h1>${T("Geri bildirim")}</h1><p class="y2 gba">${T("Bir hata mı buldun, bir fikrin mi var? Yaz, ekran görüntüsü ekle; doğrudan bize gelir.")}</p><div class="sat"><button class="dg" data-open="${DISCORD}">${I("discord-fill", 20)}${T("Discord'da sor")}</button></div>`);
    // The form keeps what was typed (FB, ui.js); fields are written with their values on every state change.
    sfYaz($("#main .govde"), f.sent ? `<div class="gbs">${I("checkbox-circle-fill", 48)}<h2>${T("Teşekkürler, mesajın bize ulaştı.")}</h2><p class="ack">${T("Kayıt numarası: {id}. Gerekirse e-postayla dönüş yapacağız.", { id: `<b class="num">${esc(f.sent)}</b>` })}</p><div class="sat"><button class="dg buyuk ana" id="fbnew">${T("Yeni mesaj yaz")}</button></div></div>`
      : `<div class="gbf"><div class="sec" role="group" aria-label="${T("Mesajın türü")}">${tur.map(([k, l]) => `<button data-fbkind="${k}" aria-pressed="${f.kind === k}">${l}</button>`).join("")}</div>
        <label for="fbmsg">${T("Mesajın")}</label><textarea id="fbmsg" class="gbm kyd" rows="8" maxlength="4000" placeholder="${T("Ne oldu, ne bekliyordun? Hata ise hangi sekmede ve ne yaparken oldu?")}">${esc(f.message)}</textarea>
        <div class="gbk"><div><label for="fbname">${T("Ad soyad")}</label><input id="fbname" class="aln" maxlength="80" value="${esc(f.name)}" autocomplete="off"></div><div><label for="fbemail">${T("E-posta")}</label><input id="fbemail" type="email" class="aln" maxlength="120" value="${esc(f.email)}" autocomplete="off"></div></div>
        <div class="gbr">${f.shot ? `<img src="${f.shot.preview}" alt="${T("Ekran görüntüsü")}"><span><b>${esc(f.shot.name)}</b><span class="y2 num">${Math.round(f.shot.size / 1024)} KB</span></span><button class="dg yalin" id="fbclear">${T("Kaldır")}</button>` : `<div class="sat"><button class="dg" id="fbpick">${I("image-line", 18)}${T("Ekran görüntüsü seç")}</button><button class="dg yalin" id="fbpaste">${T("Panodan yapıştır")}</button></div><p class="y2">${T("Win+Shift+S ile ekranın bir kısmını kopyalayıp yapıştırabilirsin. En fazla 5 MB.")}</p>`}</div>
        ${f.error ? `<p class="gbh" role="alert">${I("spam-fill", 20)}<span>${esc(f.error)}</span></p>` : ""}<div class="sat"><button class="dg buyuk ana" id="fbsend"${f.busy ? " disabled" : ""}>${f.busy ? T("Gönderiliyor…") : T("Gönder")}</button></div>
        <p class="y2 gbn">${T("Gönderince adın, e-postan, mesajın, ekran görüntüsü, uygulama ve Windows sürümün 9SKY'ye iletilir. Yalnızca sana dönüş yapmak ve uygulamayı düzeltmek için kullanılır.")}</p></div>`);
    this.yer();
  },
  yer() { SAYFALAR_ALEM.build.yer(); },
};
// What is typed survives a visit to another page.
document.addEventListener("input", (e) => { if (/^fb(name|email|msg)$/.test(e.target.id)) fbKeep(); });

/* ---------- Güvenlik: every line is a promise to the player, its meaning stays ---------- */
const GUV = [
  ["user-line", "Şifren bizde değil", "Trade için giriş, pathofexile.com'un kendi giriş sayfasında yapılır; bu sayfa uygulamanın içinde ayrı bir pencerede açılır. Şifreni biz görmeyiz ve kaydetmeyiz."],
  ["shield-check-line", "Oturum yalnızca senin bilgisayarında", "Giriş isteğe bağlıdır. Oturum çerezi o pencerenin yerel deposunda, senin bilgisayarında durur ve yalnızca o pencerede açtığın sitede kullanılır. Fiyat sorguları ve Market aramaları bu çerezi göndermez. Ayarlar, Trade bölümündeki Çıkış yap ile istediğin an silebilirsin."],
  ["book-open-line", "Neyi okuyoruz?", "Oyunun log dosyasını (Client.txt: bölge, seviye ve trade fısıltıları) ve oyunda bir eşyanın üstünde Ctrl+C yaptığında kopyalanan eşya metnini. Loot filtre dosyanı ve oyunun Build Planner klasörünü yalnızca o özellikleri kullandığında okur ve yazarız. Oyunun belleğine dokunmayız. Oyuna yalnızca sen bir butona ya da kendi kurduğun sohbet kısayoluna bastığında tek bir sohbet satırı yazarız (ör. /invite)."],
  ["arrow-right-up-line", "Nereye ne gidiyor?", "Trade aramaları pathofexile.com'a, currency fiyatları poe.ninja'ya gider; rehber verisi ve görseller ninthskygames.com'dan gelir. Geri bildirim formu yalnızca sen Gönder'e basınca gönderilir."],
  ["focus-3-line", "Reklam ve takip yok", "Uygulamada reklam, takip kodu ya da kullanım analitiği yok."],
  ["information-line", "Resmî değildir, GGG onayı yoktur", "9SKY Overlay bağımsız bir hayran aracıdır; Grinding Gear Games ile bağlantılı değildir ve onların onayını ya da iznini taşımaz. Her buton ya da kısayol oyuna tek bir sohbet satırı yazar; otomatik alım satım, tıklama ya da zamanlı komut yok. Hideout'a gitmek resmî sitede senin tıklamanla olur. Fiyatlar trade sitesinin belgelenmemiş aramasından gelir. Hiçbir üçüncü parti araç için sıfır risk sözü verilemez."],
  ["download-line", "Güncellemeler güvenli kaynaktan", "Yeni sürümler yalnızca ninthskygames.com'dan iner. Bizden geldiği doğrulanmayan hiçbir güncelleme kurulmaz."],
  ["delete-bin-line", "Verilerini silmek", "Uygulamayı Windows Ayarlar → Uygulamalar'dan kaldırabilirsin. Build'lerin ve ayarların %APPDATA%\\9SKY Overlay klasöründe durur; tamamen silmek için bu klasörü de sil."],
];
SAYFALAR_ALEM.security = {
  ciz() {
    sfKur("security", `<div class="yg sayfa" data-sf="security"><div class="gvb"></div><div class="syg kyd gvs" tabindex="-1"></div></div>`); const L = trMi() ? "tr" : "en";
    sfYaz($("#main .gvb"), bant(T("Güvenlik"), `<b>${T("Hesabın ve verilerin")}.</b> ${T("9SKY Overlay ücretsiz, Grinding Gear Games ile bağlantısı olmayan bir topluluk aracıdır.")}`));
    sfYaz($("#main .gvs"), `<div class="gvl">${GUV.map(([i, h, p]) => `<section><span class="gvi">${I(i, 26)}</span><div><h2>${T(h)}</h2><p>${T(p)}</p></div></section>`).join("")}${ACIK_KAYNAK ? `<section><span class="gvi">${I("github-fill", 26)}</span><div><h2>${T("Kaynak kodu açık")}</h2><p>${T("Uygulamanın kaynak kodu GitHub'da: yazdıklarımızı koddan kontrol edebilirsin.")}</p><button class="dg yalin sola" data-open="${GITHUB}">berkayerdinc/9sky-overlay${I("external-link-line", 18)}</button></div></section>` : ""}</div><div class="sat gvk">${disDg(`https://ninthskygames.com/${L}/overlay/${L === "en" ? "security" : "guvenlik"}`, T("Ayrıntılar sitede"))}</div>`);
    bantTablo();
  },
  yer: () => bantTablo(),
};
Object.assign(EN, {
  "Yeni kısayola bas, vazgeçmek için Esc": "Press the new hotkey, Esc to cancel", "Değiştir": "Change", "Varsayılana dön": "Reset to default", [TUS_NOT]: "Don't pick a key the game uses: that key won't reach the game. Shortcuts starting with Ctrl+Alt are safe.",
  "Discord'da sor": "Ask on Discord", "Mesajın türü": "Kind of message", "Ekran görüntüsü": "Screenshot", "Ayrıntılar sitede": "Details on the site",
  [GUV[1][2]]: "Signing in is optional. The session cookie stays in that window's local storage on your computer and is only used for the site you open there. Price checks and Market searches never send it. Delete it any time with Sign out in Settings, Trade.",
  "Kaynak kodu açık": "The source code is open", "Uygulamanın kaynak kodu GitHub'da: yazdıklarımızı koddan kontrol edebilirsin.": "The app's source code is on GitHub: you can check what we say here against the code.",
});
