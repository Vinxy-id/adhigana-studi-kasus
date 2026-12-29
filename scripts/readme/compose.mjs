// Menyusun screenshot menjadi gambar README dengan warna dan font dari style.css.
import { readFile } from "node:fs/promises";
import path from "node:path";

const CSS = `
  :root { --red:#ff1a4a; --cyan:#2cd4e0; --yellow:#fcee0a; --green:#00ff88; --base:#080d14;
          --mono:Consolas,"Courier New",monospace; --sans:"Segoe UI",Roboto,sans-serif; }
  * { box-sizing:border-box; margin:0; padding:0; }
  body { position:relative; overflow:hidden; color:#f1f5f9; font-family:var(--sans); background:
    linear-gradient(to right,rgba(44,212,224,.045) 1px,transparent 1px) 0 0/40px 40px,
    linear-gradient(to bottom,rgba(44,212,224,.045) 1px,transparent 1px) 0 0/40px 40px,
    radial-gradient(1100px 800px at 12% 20%,rgba(255,26,74,.24),transparent 70%),
    radial-gradient(1100px 800px at 95% 95%,rgba(44,212,224,.13),transparent 70%), var(--base); }
  img { display:block; width:100%; }
  .browser { border:2px solid #2a3f5e; border-radius:12px; overflow:hidden; background:#0e1724; box-shadow:0 36px 80px rgba(0,0,0,.65); }
  .bar { display:flex; align-items:center; gap:10px; height:46px; padding:0 18px; border-bottom:2px solid #162438; }
  .bar i { width:13px; height:13px; border-radius:50%; background:#33496a; }
  .bar span { margin-left:12px; padding:4px 16px; border-radius:6px; background:#080d14; color:#a9b8cc; font:18px var(--mono); }
  .phone { padding:12px; border-radius:46px; border:2px solid #3a4f70; background:#05080d; box-shadow:0 36px 70px rgba(0,0,0,.8); }
  .phone img { border-radius:34px; }
  .note { font:22px var(--mono); color:#a9b8cc; }
`;

const browserFrame = (src, address, style = "") =>
  `<div class="browser" style="${style}"><div class="bar"><i></i><i></i><i></i><span>${address}</span></div><img src="${src}"></div>`;

const banner = (img) => ({
  file: "banner.png", width: 2000, height: 1000,
  body: `<style>
    .copy { position:absolute; left:90px; top:170px; width:600px; }
    .copy .logo { width:132px; border-radius:50%; border:3px solid var(--red); box-shadow:0 0 34px rgba(255,26,74,.5); }
    .copy h1 { margin:38px 0 22px; font-size:104px; line-height:.98; font-weight:900; text-shadow:4px 4px 0 rgba(255,26,74,.55); }
    .copy .badge { display:inline-block; padding:8px 30px; background:var(--red); font:700 36px var(--mono); clip-path:polygon(18px 0,100% 0,calc(100% - 18px) 100%,0 100%); }
    .copy p { margin-top:34px; font-size:30px; line-height:1.45; color:#d5deea; }
    .copy .note { margin-top:26px; }
  </style>
  <div class="copy">
    <img class="logo" src="${img.logo}">
    <h1>DIGITAL<br>FRONTIER</h1>
    <span class="badge">THE LOGIC ESCAPE</span>
    <p>Minigame studi kasus Adhigana 2026:<br>empat pos, masing-masing<br>dua menit dan 100 poin.</p>
    <div class="note">Tampilan asli dengan data contoh</div>
  </div>
  ${browserFrame(img.konsol, "pos2.html", "position:absolute;left:740px;top:90px;width:1140px")}
  <div class="phone" style="position:absolute;left:1624px;top:310px;width:306px"><img src="${img["hp-sambutan"]}"></div>`,
});

const flow = (img) => {
  const steps = [
    ["alur-1-sambutan", "Sambutan", "Peserta membaca tujuan misi, durasi, dan format soal."],
    ["alur-2-pilih-tim", "Pilih tim", "Satu kartu untuk tiap kelompok."],
    ["alur-3-memuat", "Memuat misi", "Terminal memeriksa identitas tim, sekitar dua detik."],
    ["alur-4-konsol", "Investigasi", "Bukti di kiri, pilihan ganda di kanan, waktu dua menit."],
  ];
  return {
    file: "alur-permainan.png", width: 2000, height: 1610,
    body: `<style>
      .grid { display:grid; grid-template-columns:1fr 1fr; gap:56px 60px; padding:70px 80px; }
      .step h2 { display:flex; align-items:center; gap:18px; font-size:38px; font-weight:900; }
      .step h2 b { padding:2px 16px; background:var(--red); font:700 30px var(--mono); clip-path:polygon(9px 0,100% 0,calc(100% - 9px) 100%,0 100%); }
      .step p { margin:6px 0 20px; font-size:25px; color:#c3cfde; }
    </style>
    <div class="grid">${steps.map(([key, title, text], i) => `
      <div class="step"><h2><b>${i + 1}</b>${title}</h2><p>${text}</p>${browserFrame(img[key], "pos2.html")}</div>`).join("")}
    </div>`,
  };
};

const leaderboard = (img) => ({
  file: "skor-dan-klasemen.png", width: 2000, height: 790,
  body: `<style>
    h2 { font-size:38px; font-weight:900; }
    p { margin:6px 0 24px; font-size:25px; color:#c3cfde; }
    .col { position:absolute; top:90px; }
  </style>
  <div class="col" style="left:80px;width:560px">
    <h2>Skor keluar di pos</h2><p>Setelah jawaban dikirim dan dikunci.</p>
    <img src="${img["kartu-hasil"]}" style="box-shadow:0 30px 70px rgba(0,0,0,.6)">
  </div>
  <div class="col" style="left:710px;width:1210px">
    <h2>Klasemen di layar proyektor</h2><p>Poin web dan nilai kertas dijumlahkan per kelompok.</p>
    ${browserFrame(img.klasemen, "index.html")}
    <div class="note" style="margin-top:28px">Nama tim dan skor adalah data contoh</div>
  </div>`,
});

export async function composeAll(browser, { root, shots, output }) {
  const names = ["konsol", "hp-sambutan", "kartu-hasil", "klasemen", "alur-1-sambutan", "alur-2-pilih-tim", "alur-3-memuat", "alur-4-konsol"];
  const files = { logo: path.join(root, "assets/swirl_logo.png"), ...Object.fromEntries(names.map((n) => [n, path.join(shots, `${n}.png`)])) };
  const img = Object.fromEntries(await Promise.all(Object.entries(files).map(async ([name, file]) =>
    [name, `data:image/png;base64,${(await readFile(file)).toString("base64")}`])));

  await Promise.all([banner(img), flow(img), leaderboard(img)].map(async ({ file, width, height, body }) => {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<!doctype html><meta charset="utf-8"><style>${CSS} body{width:${width}px;height:${height}px}</style>${body}`);
    await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())));
    await page.screenshot({ path: path.join(output, file) });
    await page.close();
    console.log(`Docs/readme/${file}`);
  }));
}
