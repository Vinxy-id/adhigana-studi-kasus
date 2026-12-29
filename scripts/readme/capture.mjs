// Mengambil screenshot asli dari game, dengan data contoh dan TANPA jaringan.
//
// Pengaman (jangan dilonggarkan):
// 1. Semua permintaan selain ke server lokal digugurkan. SDK Firebase ikut
//    gugur, jadi app.js jatuh ke mode lokal dan Firestore tidak pernah disentuh.
// 2. Berkas di repo tidak diubah. app.js dan HTML dibersihkan di memori saat
//    disajikan: tim diganti tim contoh, nilai resmi dikosongkan, dan semua opsi
//    jawaban diberi bobot sama sehingga layar tidak bisa membocorkan kunci.
// 3. Server hanya menyajikan berkas yang ada di daftar SERVED.
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";

const TEAMS = [
  { id: "alfa", name: "Tim Alfa", color: "#b05cfb", shape: '<path d="M12 3 22 20H2Z"/>' },
  { id: "bravo", name: "Tim Bravo", color: "#00ff88", shape: '<path d="M12 2 22 12 12 22 2 12Z"/>' },
  { id: "citra", name: "Tim Citra", color: "#fcee0a", shape: '<circle cx="12" cy="12" r="9.5"/>' },
  { id: "delta", name: "Tim Delta", color: "#2cd4e0", shape: '<path d="M7 3h10l5 9-5 9H7l-5-9Z"/>' },
  { id: "eka", name: "Tim Eka", color: "#ff758f", shape: '<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6Z"/>' },
];

// Skor karangan per pos, urutannya sama dengan TEAMS.
const SAMPLE_SCORES = [
  [90, 80, 85, 95],
  [85, 90, 70, 80],
  [80, 75, 80, 65],
  [80, 60, 75],
  [65, 70],
];

const SERVED = new Map([
  ["index.html", "text/html"],
  ["pos1.html", "text/html"],
  ["pos2.html", "text/html"],
  ["pos3.html", "text/html"],
  ["style.css", "text/css"],
  ["app.js", "text/javascript"],
  ["assets/swirl_logo.png", "image/png"],
  ["assets/favicon.png", "image/png"],
]);

// Gagal keras bila pola tidak ketemu, supaya data asli tidak lolos diam-diam
// setelah app.js berubah.
function swap(source, pattern, replacement, label) {
  if (!new RegExp(pattern.source, pattern.flags).test(source)) {
    throw new Error(`Pola "${label}" tidak ditemukan. Sesuaikan capture.mjs dengan kode game terbaru.`);
  }
  return source.replace(pattern, () => replacement);
}

function sanitizeApp(js) {
  const teams = TEAMS.map(({ id, name, color }) => ({
    id, name, color, ip: "Contoh", label: `[${name.toUpperCase()}]`,
  }));
  const icons = Object.fromEntries(TEAMS.map((t) => [
    t.id,
    `<svg viewBox="0 0 24 24" class="team-glass-icon" fill="currentColor" xmlns="http://www.w3.org/2000/svg">${t.shape}</svg>`,
  ]));
  js = swap(js, /const TEAMS = \[[\s\S]*?\n  \];/, `const TEAMS = ${JSON.stringify(teams)};`, "TEAMS");
  js = swap(js, /const TEAM_ICONS = \{[\s\S]*?\n  \};/, `const TEAM_ICONS = ${JSON.stringify(icons)};`, "TEAM_ICONS");
  js = swap(js, /const OFFICIAL_EVENT_SUBMISSIONS = \[[\s\S]*?\n  \];/, "const OFFICIAL_EVENT_SUBMISSIONS = [];", "OFFICIAL_EVENT_SUBMISSIONS");
  js = swap(js, /const firebaseConfig = \{[\s\S]*?\n  \};/, 'const firebaseConfig = { apiKey: "" };', "firebaseConfig");
  js = swap(js, /\bscore: \d+(, isCorrect: true)?/g, "score: 40", "bobot opsi");
  return js;
}

function sanitizeHtml(html) {
  const options = TEAMS.map((t, i) => `<option value="${t.id}">${i + 1}. ${t.name.toUpperCase()}</option>`).join("");
  return html
    .replace(/<script src="https:[^>]*><\/script>/g, "")
    .replace(/(<select id="teamSelect"[^>]*>)[\s\S]*?(<\/select>)/, (_, open, close) => open + options + close);
}

export function startServer(root, port) {
  const server = http.createServer(async (req, res) => {
    const name = new URL(req.url, "http://x").pathname.slice(1) || "index.html";
    const type = SERVED.get(name);
    if (!type) return res.writeHead(404).end();
    try {
      let body = await readFile(path.join(root, name));
      if (name === "app.js") body = sanitizeApp(body.toString("utf8"));
      if (type === "text/html") body = sanitizeHtml(body.toString("utf8"));
      res.writeHead(200, { "content-type": `${type}; charset=utf-8`, "cache-control": "no-store" }).end(body);
    } catch (error) {
      console.error(error.message);
      res.writeHead(500).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve(server));
  });
}

export async function openContext(browser, origin, options) {
  const context = await browser.newContext({ deviceScaleFactor: 2, serviceWorkers: "block", ...options });
  await context.route((url) => url.origin !== origin && url.protocol !== "data:", (route) => {
    console.warn(`Diblokir: ${route.request().url()}`);
    return route.abort();
  });
  await context.routeWebSocket(/.*/, (ws) => ws.close());
  const submissions = SAMPLE_SCORES.flatMap((scores, t) => scores.map((score, p) => ({
    id: `${TEAMS[t].id}_pos${p + 1}`, team: TEAMS[t].id, teamName: TEAMS[t].name, pos: p + 1,
    webScore: score, paperScore: [4, 5, 3, 4][(t + p) % 4], totalScore: score, code: "CONTOH", time: "10:00",
  })));
  await context.addInitScript((data) => {
    localStorage.setItem("adhigana_submissions", data);
    localStorage.setItem("adhigana_official_seeded_2026", "true");
  }, JSON.stringify(submissions));
  return context;
}

const settle = (page, ms = 700) => page.waitForTimeout(ms);

async function newPage(context, origin, file) {
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  await page.clock.install();
  await page.goto(`${origin}/${file}`);
  if (await page.evaluate(() => typeof window.firebase !== "undefined")) {
    throw new Error("SDK Firebase termuat. Dihentikan demi keamanan data.");
  }
  await settle(page);
  return page;
}

// Bidikan layar overlay dipotong ke tengah supaya dialognya terbaca di mockup.
const centerCrop = (width) => ({ x: (1440 - width) / 2, y: (900 - width * 0.625) / 2, width, height: width * 0.625 });

const openTeamSelect = async (page) => {
  await page.click("#btnEnterConsole");
  await settle(page);
};

// Dipantau dari Node karena jam halaman sedang berhenti.
async function waitUntilFaded(page, selector) {
  for (let i = 0; i < 50; i++) {
    const gone = await page.locator(selector).evaluate((el) => {
      const style = getComputedStyle(el);
      return style.display === "none" || style.visibility === "hidden" || Number(style.opacity) === 0;
    });
    if (gone) return settle(page, 400);
    await settle(page, 100);
  }
  throw new Error(`${selector} tidak kunjung hilang.`);
}

async function enterConsole(page, teamIndex, onLoading) {
  // Layar memuat hanya tampil sekitar dua detik. Jam halaman dihentikan lalu
  // dimajukan manual supaya bidikannya selalu di titik yang sama.
  if (onLoading) await page.clock.pauseAt(Date.now() + 1000);
  await page.locator(".team-glass-card").nth(teamIndex).click();
  if (onLoading) {
    await page.clock.runFor(2100);
    await waitUntilFaded(page, "#teamSelectOverlay");
    await onLoading();
    await page.clock.resume();
  }
  await page.locator("#btnSkipTour").click();
  await page.mouse.move(0, 0);
  await settle(page);
  await page.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await settle(page, 200);
}

// Teks soal 2 sering membocorkan jawaban soal 1, jadi hanya soal 1 yang boleh
// terlihat. Gagal keras kalau kartu soal lain masuk ke area foto.
async function assertOnlyFirstQuestion(page) {
  const leaked = await page.evaluate(() => {
    const panel = document.querySelector(".crt-screen-scrollable").getBoundingClientRect();
    const bottom = Math.min(innerHeight, panel.bottom);
    return [...document.querySelectorAll(".mcq-question-card")].slice(1)
      .some((card) => card.getBoundingClientRect().top < bottom);
  });
  if (leaked) throw new Error("Soal 2 terlihat di area foto dan bisa membocorkan jawaban soal 1.");
}

// Hanya konsol Pos 2 yang boleh difoto. Konsol lain menampilkan bahan yang cukup
// untuk menjawab: Pos 1 menandai email yang aman, Pos 3 menjajarkan petunjuk
// dengan data brankas, dan Pos 4 memuat log penyebabnya. Portal utama hanya
// difoto tabel klasemennya karena kartu Pos 4 di sana juga menyebut jawabannya.
export async function captureAll(browser, origin, outDir) {
  const desktop = { viewport: { width: 1440, height: 900 } };
  const phone = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
  // Satu context per halaman, karena jam Playwright berlaku untuk seluruh context.
  const open = async (device, file) => newPage(await openContext(browser, origin, device), origin, file);
  const shoot = (target, name, options) => target.screenshot({ path: path.join(outDir, `${name}.png`), ...options });

  const flow = async () => {
    const page = await open(desktop, "pos2.html");
    await shoot(page, "alur-1-sambutan", { clip: centerCrop(960) });
    await openTeamSelect(page);
    // Kursor di atas kartu membuka dek, jadi semua nama tim terbaca.
    await page.locator(".team-glass-card").nth(1).hover();
    await settle(page, 1500);
    await shoot(page, "alur-2-pilih-tim", { clip: centerCrop(1120) });
    await enterConsole(page, 1, () => shoot(page, "alur-3-memuat", { clip: centerCrop(880) }));
    await assertOnlyFirstQuestion(page);
    await shoot(page, "alur-4-konsol");
  };

  // Konsol untuk banner: misi sedang berjalan, waktu tersisa 01:24.
  const activeConsole = async () => {
    const page = await open(desktop, "pos2.html");
    await openTeamSelect(page);
    await enterConsole(page, 3);
    await page.clock.pauseAt(Date.now() + 60000);
    // Tombol ini berdenyut terus, jadi klik biasa tidak pernah menganggapnya diam.
    await page.locator("#btnStartTimer").dispatchEvent("click");
    await page.click("#btnDismissGlitch");
    await page.clock.runFor(36000);
    await page.mouse.move(0, 0);
    await settle(page);
    await assertOnlyFirstQuestion(page);
    await shoot(page, "konsol");
  };

  const result = async () => {
    const page = await open(desktop, "pos3.html");
    await openTeamSelect(page);
    await enterConsole(page, 2);
    for (const list of await page.locator(".mcq-options-list").all()) {
      await list.locator(".mcq-option-item").first().click();
    }
    await page.click("#btnSubmitMcq");
    await page.locator("#mcqCodeDisplay").evaluate((el) => { el.textContent = "CITRA-P3-CONTOH"; });
    await settle(page);
    // Hanya kartu skornya. Daftar opsi sengaja tidak ikut difoto.
    await shoot(page.locator("#mcqResultBox"), "kartu-hasil");
  };

  const leaderboard = async () => {
    const page = await open(desktop, "index.html");
    await shoot(page.locator(".hub-leaderboard-section"), "klasemen");
  };

  const phoneWelcome = async () => {
    const page = await open(phone, "pos3.html");
    await shoot(page, "hp-sambutan");
  };

  await Promise.all([flow(), activeConsole(), result(), leaderboard(), phoneWelcome()]);
  await Promise.all(browser.contexts().map((context) => context.close()));
}
