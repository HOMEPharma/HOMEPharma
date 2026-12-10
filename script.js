const STORAGE_KEY = "homepharma_obat_v1";
let obat = muatData();

const el = (id) => document.getElementById(id);
const form = el("medicineForm");
const list = el("daftarObat");

function muatData() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("Gagal membaca data HOMEPharma:", error);
    return [];
  }
}

function simpanData() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(obat));
  } catch (error) {
    tampilkanPesan("Data gagal disimpan. Periksa ruang penyimpanan browser.");
  }
}

function tanggalLokal(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function statusObat(tanggalED) {
  if (!tanggalED) return "aman";
  const hariIni = tanggalLokal(new Date());
  const ed = tanggalLokal(`${tanggalED}T00:00:00`);
  const selisih = Math.ceil((ed - hariIni) / 86400000);
  if (selisih < 0) return "expired";
  if (selisih <= 30) return "dekat";
  return "aman";
}

function formatTanggal(value) {
  if (!value) return "-";
  return new Date(`${value}T00:00:00`).toLocaleDateString("id-ID", {
    day: "2-digit", month: "long", year: "numeric"
  });
}

function tampilkanPesan(pesan) {
  const toast = el("toast");
  toast.textContent = pesan;
  toast.classList.add("show");
  clearTimeout(tampilkanPesan.timer);
  tampilkanPesan.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function tampilkanForm() {
  form.classList.remove("hidden");
  el("formTitle").textContent = "Tambah obat baru";
  el("medicineId").value = "";
  form.scrollIntoView({ behavior: "smooth", block: "center" });
  el("namaObat").focus();
}

function tutupForm() {
  form.reset();
  el("medicineId").value = "";
  form.classList.add("hidden");
}

function simpanObat(event) {
  event.preventDefault();
  const nama = el("namaObat").value.trim();
  const jumlah = Number(el("jumlahObat").value);
  const satuan = el("satuanObat").value;
  const tanggalED = el("tanggalED").value;
  const id = el("medicineId").value;

  if (!nama || !tanggalED || !Number.isInteger(jumlah) || jumlah < 0) {
    tampilkanPesan("Lengkapi data obat dengan benar.");
    return;
  }

  const dataObat = { id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now())), nama, jumlah, satuan, tanggalED };
  if (id) {
    const index = obat.findIndex(item => item.id === id);
    if (index !== -1) obat[index] = dataObat;
  } else {
    obat.push(dataObat);
  }

  simpanData();
  render();
  tutupForm();
  tampilkanPesan(id ? "Data obat berhasil diperbarui." : "Obat berhasil ditambahkan.");
}

function editObat(id) {
  const item = obat.find(ob => ob.id === id);
  if (!item) return;
  el("medicineId").value = item.id;
  el("namaObat").value = item.nama;
  el("jumlahObat").value = item.jumlah;
  el("satuanObat").value = item.satuan;
  el("tanggalED").value = item.tanggalED;
  el("formTitle").textContent = "Edit informasi obat";
  form.classList.remove("hidden");
  form.scrollIntoView({ behavior: "smooth", block: "center" });
}

function ubahStok(id, perubahan) {
  const item = obat.find(ob => ob.id === id);
  if (!item) return;
  if (perubahan < 0 && item.jumlah <= 0) {
    tampilkanPesan("Stok sudah 0, tidak bisa dikurangi lagi.");
    return;
  }
  item.jumlah = Math.max(0, Number(item.jumlah) + perubahan);
  simpanData();
  render();
  tampilkanPesan(perubahan > 0 ? "Stok berhasil ditambah 1." : "Stok berhasil dikurangi 1.");
}

function hapusObat(id) {
  const item = obat.find(ob => ob.id === id);
  if (!item || !confirm(`Hapus ${item.nama} dari daftar obat?`)) return;
  obat = obat.filter(ob => ob.id !== id);
  simpanData();
  render();
  tampilkanPesan("Data obat dihapus.");
}

function render() {
  const total = obat.length;
  const dekat = obat.filter(item => statusObat(item.tanggalED) === "dekat").length;
  const expired = obat.filter(item => statusObat(item.tanggalED) === "expired").length;
  el("totalObat").textContent = total;
  el("obatED").textContent = dekat;
  el("obatExpired").textContent = expired;

  const kata = el("searchObat").value.trim().toLowerCase();
  const filter = el("filterStatus").value;
  const hasil = obat.filter(item => {
    const cocokNama = item.nama.toLowerCase().includes(kata);
    const status = statusObat(item.tanggalED);
    const cocokStatus = filter === "semua" || (filter === "aman" && status === "aman") ||
      (filter === "dekat" && status === "dekat") || (filter === "expired" && status === "expired");
    return cocokNama && cocokStatus;
  });

  if (!hasil.length) {
    list.innerHTML = `<div class="empty-state"><strong>${obat.length ? "Obat tidak ditemukan" : "Belum ada obat tercatat"}</strong>${obat.length ? "Coba ubah kata kunci atau filter." : "Tekan tombol “Tambah Obat” untuk mulai mencatat persediaan."}</div>`;
    return;
  }

  list.innerHTML = hasil.map(item => {
    const status = statusObat(item.tanggalED);
    const label = status === "expired" ? "Sudah kedaluwarsa" : status === "dekat" ? "Mendekati ED (≤ 30 hari)" : "Masih aman";
    return `<article class="medicine-item">
      <div>
        <div class="medicine-name">${escapeHTML(item.nama)}</div>
        <div class="medicine-meta"><span>Stok: <strong>${item.jumlah} ${escapeHTML(item.satuan)}</strong></span><span>ED: ${formatTanggal(item.tanggalED)}</span></div>
        <span class="status ${status}">${label}</span>
      </div>
      <div class="item-actions">
        <button type="button" data-action="minus" data-id="${escapeHTML(item.id)}" aria-label="Kurangi stok">− Stok</button>
        <button type="button" data-action="plus" data-id="${escapeHTML(item.id)}" aria-label="Tambah stok">＋ Stok</button>
        <button type="button" data-action="edit" data-id="${escapeHTML(item.id)}">Edit</button>
        <button type="button" data-action="delete" data-id="${escapeHTML(item.id)}">Hapus</button>
      </div>
    </article>`;
  }).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[char]);
}

function unduhCadangan() {
  const blob = new Blob([JSON.stringify(obat, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "cadangan-homepharma.json";
  a.click();
  URL.revokeObjectURL(url);
  tampilkanPesan("Cadangan data berhasil diunduh.");
}

function pulihkanData(file) {
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const parsed = JSON.parse(reader.result);
      if (!Array.isArray(parsed) || !parsed.every(item =>
        item && typeof item.nama === "string" && Number.isFinite(Number(item.jumlah)) &&
        typeof item.tanggalED === "string"
      )) throw new Error("Format tidak sesuai");
      if (!confirm("Pulihkan data dari file ini? Data yang sekarang akan diganti.")) return;
      obat = parsed.map((item, index) => ({
        id: String(item.id || `restore-${Date.now()}-${index}`),
        nama: item.nama,
        jumlah: Number(item.jumlah),
        satuan: item.satuan || "PCS",
        tanggalED: item.tanggalED
      }));
      simpanData();
      render();
      tampilkanPesan("Data berhasil dipulihkan.");
    } catch (error) {
      tampilkanPesan("File cadangan tidak valid.");
    }
    el("importFile").value = "";
  };
  reader.readAsText(file);
}

el("showFormBtn").addEventListener("click", tampilkanForm);
el("closeFormBtn").addEventListener("click", tutupForm);
el("cancelFormBtn").addEventListener("click", tutupForm);
form.addEventListener("submit", simpanObat);
el("searchObat").addEventListener("input", render);
el("filterStatus").addEventListener("change", render);
el("exportBtn").addEventListener("click", unduhCadangan);
el("importFile").addEventListener("change", event => pulihkanData(event.target.files[0]));
list.addEventListener("click", event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;
  if (button.dataset.action === "edit") editObat(button.dataset.id);
  if (button.dataset.action === "delete") hapusObat(button.dataset.id);
  if (button.dataset.action === "plus") ubahStok(button.dataset.id, 1);
  if (button.dataset.action === "minus") ubahStok(button.dataset.id, -1);
});

const menuToggle = el("menuToggle");
const mainNav = el("mainNav");
menuToggle.addEventListener("click", () => {
  const open = mainNav.classList.toggle("open");
  menuToggle.setAttribute("aria-expanded", String(open));
});
mainNav.addEventListener("click", event => {
  if (event.target.matches("a")) {
    mainNav.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  }
});


// Animasi elemen saat masuk ke area layar
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let revealObserver = null;
if (!prefersReducedMotion && "IntersectionObserver" in window) {
  revealObserver = new IntersectionObserver(entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
}

function pasangAnimasiScroll() {
  const targets = document.querySelectorAll(
    ".section-heading, .stat-card, .medicine-form, .medicine-item, .education-card, .education-callout"
  );
  targets.forEach((target, index) => {
    if (prefersReducedMotion) {
      target.classList.add("is-visible");
      return;
    }
    if (!target.classList.contains("reveal")) target.classList.add("reveal");
    if (revealObserver && !target.classList.contains("is-visible")) revealObserver.observe(target);
  });
}

render();
pasangAnimasiScroll();


// Amati kartu baru ketika daftar obat berubah
if (!prefersReducedMotion && "MutationObserver" in window && revealObserver) {
  const listWatcher = new MutationObserver(() => pasangAnimasiScroll());
  listWatcher.observe(list, { childList: true });
}

@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap');
:root{--green:#a84370;--green-dark:#843052;--green-mid:#c15f89;--mint:#fdeaf1;--mint2:#fff7fa;--ink:#49313c;--muted:#8d7b84;--line:#f1dfe7;--white:#fff;--amber:#a66b12;--red:#b64b4b;--shadow:0 14px 36px rgba(137,54,91,.10)}
*{box-sizing:border-box;margin:0;padding:0}
html{scroll-behavior:smooth;scroll-padding-top:90px}
body{font-family:'DM Sans',Arial,sans-serif;color:var(--ink);background:#fff8fb;line-height:1.6}
button,input,select{font:inherit}
button,a{-webkit-tap-highlight-color:transparent}
a{color:inherit;text-decoration:none}
.site-header{height:78px;padding:0 max(5.5vw,24px);display:flex;align-items:center;justify-content:space-between;background:#fff;border-bottom:1px solid #f7eaf0;position:sticky;top:0;z-index:10}
.brand{display:flex;align-items:center;gap:10px;color:var(--green);font-family:Manrope,sans-serif;font-size:19px;font-weight:800;line-height:1.1}
.brand>span:last-child>span{color:#d98aaa}
.brand small{display:block;font:500 9px 'DM Sans',sans-serif;letter-spacing:1.25px;color:#a58c98;margin-top:5px}
.brand-mark{width:39px;height:39px;display:grid;place-items:center;border-radius:12px;background:var(--green);color:#fff;font-size:22px}
nav{display:flex;align-items:center;gap:34px}
.nav-link{font-size:13px;font-weight:600;color:#89727e;transition:.2s}
.nav-link:hover,.nav-link.active{color:var(--green)}
.menu-toggle{display:none;border:0;background:var(--mint);color:var(--green);border-radius:9px;padding:8px 11px;font-size:20px}
.hero{min-height:475px;padding:74px max(8vw,28px) 66px;background:linear-gradient(110deg,#fff0f5 0%,#fff8fb 58%,#fbe1eb 100%);display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:30px;overflow:hidden}
.hero-copy{max-width:600px}
.eyebrow{font-size:10px;letter-spacing:2px;font-weight:700;color:#b65a83}
.hero h1{font:800 clamp(34px,4.3vw,54px)/1.16 Manrope,sans-serif;letter-spacing:-1.8px;margin:18px 0;color:#4a2d3b}
.hero h1 em{font-style:normal;color:#b44f7d}
.hero-copy>p{max-width:525px;color:#8b7781;font-size:14px;line-height:1.9}
.hero-actions{display:flex;align-items:center;gap:24px;margin-top:27px}
.button{border:0;border-radius:9px;padding:12px 18px;display:inline-flex;justify-content:center;align-items:center;gap:12px;font-size:12px;font-weight:700;cursor:pointer;transition:.2s}
.primary{background:var(--green);color:white;box-shadow:0 5px 13px #a8437024}
.primary:hover{background:var(--green-dark);transform:translateY(-1px)}
.secondary{background:#fff1f6;color:var(--green)}
.text-link{font-size:12px;font-weight:700;color:var(--green)}
.hero-note{display:flex;align-items:center;gap:9px;margin-top:27px;color:#77857b;font-size:11px}
.note-icon{display:grid;place-items:center;background:#f9dce8;color:var(--green);border-radius:50%;width:19px;height:19px;font-weight:700}
.hero-art{height:300px;position:relative;display:grid;place-items:center}
.art-circle{width:270px;height:270px;border-radius:50%;background:#f9dce8;position:absolute}
.art-card-main{z-index:1;width:195px;height:225px;background:#fff;border-radius:23px;box-shadow:0 20px 45px #e6bfd020;display:flex;flex-direction:column;align-items:center;justify-content:center;transform:rotate(-5deg);color:var(--green)}
.medical-cross{width:74px;height:74px;display:grid;place-items:center;border-radius:23px;background:#fdeaf1;font-size:44px;margin-bottom:17px}
.art-card-main strong{font:800 19px Manrope}.art-card-main>span{font-size:10px;color:#8a9a8e;letter-spacing:1px;margin-top:4px}
.art-pill{position:absolute;width:85px;height:32px;border-radius:30px;z-index:2;border:7px solid #fff;box-shadow:0 8px 18px #e6bfd020}
.pill-one{background:#e8a8c2;transform:rotate(36deg);right:12%;top:24%}
.pill-two{background:#eac5d4;transform:rotate(-32deg);left:9%;bottom:20%}
.art-leaf{position:absolute;right:13%;bottom:13%;font-size:55px;color:#d38bab;transform:rotate(25deg)}
.art-mini{position:absolute;z-index:3;bottom:17%;right:3%;background:#fff;border-radius:12px;padding:10px 14px;box-shadow:var(--shadow);display:flex;gap:9px;align-items:center}
.art-mini>span{background:#f9e9e6;color:#c16c60;border-radius:8px;padding:7px}
.art-mini b,.art-mini small{display:block;font-size:10px}.art-mini small{color:#8b978f;font-size:9px}
.section{padding:68px max(8vw,28px)}
.section-heading{display:flex;justify-content:space-between;align-items:end;gap:25px;margin-bottom:25px}
.section-heading h2{font:800 27px Manrope,sans-serif;letter-spacing:-.7px;margin-top:7px}
.section-heading>p{max-width:390px;color:var(--muted);font-size:12px;line-height:1.8}
.dashboard-section{padding-bottom:35px}
.stats-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:17px}
.stat-card{background:#fff;border:1px solid #f7eaf0;border-radius:14px;padding:22px;display:flex;gap:15px;align-items:center;box-shadow:0 5px 20px #f0dce608}
.stat-icon{width:43px;height:43px;border-radius:13px;display:grid;place-items:center;font-size:21px;font-weight:700}
.stat-icon.green{background:#fdeaf1;color:#ad527a}.stat-icon.amber{background:#fff3dc;color:#ae7b26}.stat-icon.red{background:#fae9e7;color:#bd625b}
.stat-card p{font-size:11px;color:#77847b;font-weight:600}.stat-card strong{display:block;font:800 27px Manrope;color:#4a2d3b;line-height:1.3}.stat-card small{font-size:10px;color:#a0aaa2}
.inventory-section{padding-top:55px;background:#fff1f6}
.inventory-heading{align-items:center}
.section-desc{font-size:12px;color:var(--muted);margin-top:6px}
.medicine-form{background:#fff;padding:22px;border:1px solid var(--line);border-radius:14px;margin:20px 0;box-shadow:var(--shadow)}
.hidden{display:none}
.form-title{display:flex;justify-content:space-between;align-items:start;margin-bottom:17px}
.form-title h3{font:700 16px Manrope}.form-title p{font-size:11px;color:var(--muted)}
.icon-button{border:0;background:#fff1f6;color:#8c7180;border-radius:8px;padding:7px 10px;cursor:pointer}
.form-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:14px}
.form-grid label,.filter-label{font-size:11px;font-weight:700;color:#785b69}
.form-grid input,.form-grid select,.filter-label select{display:block;width:100%;margin-top:6px;padding:11px 12px;border:1px solid #efdce5;border-radius:8px;background:#fff;color:#5b3d4a;outline:none;font-size:12px}
.form-grid input:focus,.form-grid select:focus,.search-box:focus-within{border-color:#d47b9f;box-shadow:0 0 0 3px #f9dce8}
.form-actions{display:flex;justify-content:end;gap:10px;margin-top:18px}
.list-toolbar{display:flex;justify-content:space-between;align-items:center;gap:15px;margin:23px 0 15px}
.search-box{width:min(360px,100%);display:flex;align-items:center;gap:9px;background:#fff;border:1px solid #efdfe7;border-radius:9px;padding:0 12px;color:#829087}
.search-box input{width:100%;border:0;outline:0;padding:11px 0;font-size:12px;background:transparent}
.filter-label{display:flex;align-items:center;gap:8px;white-space:nowrap}
.filter-label select{display:inline-block;width:auto;min-width:140px;margin:0}
.medicine-list{display:grid;gap:10px}
.medicine-item{background:#fff;border:1px solid #f1e2e9;border-radius:12px;padding:16px 18px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:12px}
.medicine-name{font-weight:700;font-size:13px;color:#4a2e3c}
.medicine-meta{display:flex;gap:15px;flex-wrap:wrap;color:#907d87;font-size:11px;margin-top:5px}
.status{display:inline-flex;align-items:center;gap:5px;border-radius:20px;padding:5px 9px;font-size:10px;font-weight:700;margin-top:8px}
.status.aman{background:#fde8f0;color:#ad527a}.status.dekat{background:#fff3dd;color:#a36e17}.status.expired{background:#fae9e7;color:#b64b4b}
.item-actions{display:flex;gap:7px}
.item-actions button{border:1px solid #f1dfe7;background:#fff;border-radius:7px;padding:7px 10px;color:#8c7180;font-size:10px;cursor:pointer}
.item-actions button:hover{background:#fff1f6;color:var(--green)}
.empty-state{text-align:center;padding:35px 15px;background:#fff;border:1px dashed #d7e2d8;border-radius:12px;color:#8a978e;font-size:12px}
.empty-state strong{display:block;color:#785b69;font-size:14px;margin-bottom:5px}
.data-actions{display:flex;justify-content:space-between;gap:15px;align-items:center;margin-top:17px;color:#849087;font-size:10px}
.data-actions>div{display:flex;gap:15px}
.small-link{border:0;background:none;color:var(--green);font-size:10px;font-weight:700;cursor:pointer}
.import-label{cursor:pointer}
.privacy-note{font-size:10px;color:#9aa49c;margin-top:7px}
.education-section{background:#fff}
.education-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:13px}
.education-card{padding:20px 17px;border:1px solid #f1e3e9;border-radius:13px;background:#fff;transition:.2s}
.education-card:hover{transform:translateY(-3px);box-shadow:var(--shadow)}
.edu-icon{width:40px;height:40px;border-radius:12px;background:#fdeaf1;color:#b75b83;display:grid;place-items:center;font-size:21px;margin-bottom:16px}
.edu-tag{font-size:9px;letter-spacing:1.2px;font-weight:700;color:#bf7192}
.education-card h3{font:700 14px Manrope;margin:7px 0}
.education-card p{font-size:11px;line-height:1.8;color:#907d87}
.education-callout{margin-top:18px;padding:15px 17px;background:#fff0f5;border-radius:10px;display:flex;gap:11px;color:#8c7180;font-size:11px}
.education-callout>span{font-size:17px;color:#b45d82}
footer{padding:28px max(8vw,28px);display:flex;align-items:center;justify-content:space-between;gap:20px;background:#7e2d50;color:#f8eaf0}
.footer-brand{color:#fff;font-size:16px}.footer-brand>span:last-child>span{color:#a9c9a9}.footer-brand small{color:#a6bca9}
footer p,footer>small{font-size:10px;color:#e8cbd7}
.toast{position:fixed;bottom:22px;left:50%;transform:translate(-50%,20px);opacity:0;pointer-events:none;background:#713049;color:#fff;border-radius:9px;padding:11px 17px;font-size:12px;box-shadow:var(--shadow);transition:.25s;z-index:30}
.toast.show{opacity:1;transform:translate(-50%,0)}
@media(max-width:800px){.hero{grid-template-columns:1fr .75fr;padding-top:55px}.hero-art{transform:scale(.82)}.education-grid{grid-template-columns:repeat(2,1fr)}.section{padding-left:5vw;padding-right:5vw}.hero{padding-left:5vw;padding-right:5vw}}
@media(max-width:620px){.site-header{height:68px;padding:0 20px}.menu-toggle{display:block}nav{display:none;position:absolute;top:67px;left:0;right:0;padding:15px 22px 20px;background:#fff;border-bottom:1px solid var(--line);flex-direction:column;align-items:flex-start;gap:17px}nav.open{display:flex}.hero{display:block;padding:48px 23px 35px}.hero h1{font-size:36px}.hero-art{height:230px;margin-top:15px;transform:scale(.8)}.hero-actions{gap:15px;flex-wrap:wrap}.section{padding:48px 20px}.section-heading{display:block}.section-heading>p{margin-top:9px}.section-heading h2{font-size:24px}.stats-grid{grid-template-columns:1fr;gap:10px}.stat-card{padding:15px}.inventory-heading{display:flex;align-items:flex-start;flex-direction:column}.form-grid{grid-template-columns:1fr}.list-toolbar{align-items:stretch;flex-direction:column}.search-box{width:100%}.filter-label{justify-content:space-between}.filter-label select{flex:1}.medicine-item{grid-template-columns:1fr}.item-actions{justify-content:flex-end}.data-actions{align-items:flex-start;flex-direction:column}.education-grid{grid-template-columns:1fr}.education-card{padding:18px}.education-card p{font-size:12px}footer{align-items:flex-start;flex-direction:column;padding:25px 20px}}


/* Gerakan lembut dan interaksi */
.site-header{box-shadow:0 5px 22px rgba(137,54,91,.045);backdrop-filter:blur(12px)}
.brand-mark{box-shadow:0 7px 16px rgba(168,67,112,.2);transition:transform .35s ease}
.brand:hover .brand-mark{transform:rotate(-9deg) scale(1.06)}
.hero{position:relative;background:linear-gradient(115deg,#fff0f5 0%,#fff8fb 54%,#f9e2ec 100%)}
.hero:before,.hero:after{content:"";position:absolute;border-radius:50%;pointer-events:none;filter:blur(1px)}
.hero:before{width:210px;height:210px;right:-65px;top:-75px;background:rgba(231,166,193,.22)}
.hero:after{width:130px;height:130px;left:42%;bottom:-80px;background:rgba(243,197,215,.3)}
.hero-copy,.hero-art{position:relative;z-index:1}
.hero-copy{animation:fadeUp .85s both}
.hero-art{animation:fadeIn .9s .15s both}
.art-circle{background:radial-gradient(circle at 35% 30%,#fff5f8,#f5cbdc);animation:breathe 5s ease-in-out infinite}
.art-card-main{animation:floatCard 5s ease-in-out infinite}
.pill-one{animation:floatPill 4.2s ease-in-out infinite}
.pill-two{animation:floatPill 4.8s ease-in-out infinite reverse}
.art-mini{animation:floatMini 4.5s ease-in-out infinite}
.button{transition:transform .25s ease,box-shadow .25s ease,background .25s ease}
.button:hover{transform:translateY(-3px);box-shadow:0 10px 22px rgba(168,67,112,.2)}
.stat-card,.education-card,.medicine-item{transition:transform .28s ease,box-shadow .28s ease,border-color .28s ease}
.stat-card:hover,.education-card:hover,.medicine-item:hover{transform:translateY(-5px);box-shadow:0 15px 32px rgba(137,54,91,.10);border-color:#e9bfd0}
.education-card:hover .edu-icon{transform:rotate(-7deg) scale(1.08)}
.edu-icon{transition:transform .3s ease}
.primary{background:linear-gradient(135deg,#b64f7e,#96385f)}
.inventory-section{background:linear-gradient(180deg,#fff2f7,#fff8fb)}
.education-section{background:#fff}
footer{background:linear-gradient(110deg,#7e2d50,#a84370)}
.reveal{opacity:0;transform:translateY(22px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.7,.2,1)}
.reveal.is-visible{opacity:1;transform:translateY(0)}
@keyframes fadeUp{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}
@keyframes fadeIn{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:translateX(0)}}
@keyframes floatCard{0%,100%{transform:translateY(0) rotate(-5deg)}50%{transform:translateY(-10px) rotate(-3deg)}}
@keyframes floatPill{0%,100%{translate:0 0}50%{translate:0 -9px}}
@keyframes floatMini{0%,100%{transform:translateY(0)}50%{transform:translateY(-7px)}}
@keyframes breathe{0%,100%{transform:scale(1)}50%{transform:scale(1.045)}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;animation-iteration-count:1!important;transition-duration:.01ms!important}.reveal{opacity:1;transform:none}}
@media(max-width:620px){.hero:before{width:140px;height:140px}.hero-art{overflow:visible}.art-card-main{width:175px;height:205px}}

<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="theme-color" content="#a84370">
  <meta name="description" content="HOMEPharma membantu keluarga mengelola stok dan tanggal kedaluwarsa obat di rumah.">
  <title>HOMEPharma — Kelola Obat di Rumah</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header class="site-header">
    <a class="brand" href="#beranda" aria-label="HOMEPharma beranda">
      <span class="brand-mark">✚</span>
      <span>HOME<span>Pharma</span><small>Healthy home, better care</small></span>
    </a>
    <button class="menu-toggle" id="menuToggle" aria-label="Buka navigasi" aria-expanded="false">☰</button>
    <nav id="mainNav">
      <a class="nav-link active" href="#beranda">Beranda</a>
      <a class="nav-link" href="#stok">Stok Obat</a>
      <a class="nav-link" href="#edukasi">Penyimpanan &amp; Pembuangan</a>
    </nav>
  </header>

  <main>
    <section class="hero" id="beranda">
      <div class="hero-copy">
        <span class="eyebrow">PENGELOLAAN OBAT KELUARGA</span>
        <h1>Rawat keluarga dimulai dari <em>obat yang terkelola.</em></h1>
        <p>Catat persediaan obat di rumah, pantau tanggal kedaluwarsa, dan pelajari cara menyimpan obat dengan tepat dalam satu tempat.</p>
        <div class="hero-actions">
          <a class="button primary" href="#stok">Kelola Stok Obat <span>→</span></a>
          <a class="text-link" href="#edukasi">Pelajari panduannya</a>
        </div>
        <div class="hero-note"><span class="note-icon">✓</span> Praktis, rapi, dan mudah digunakan di rumah</div>
      </div>
      <div class="hero-art" aria-label="Ilustrasi perlengkapan kesehatan">
        <div class="art-circle"></div>
        <div class="art-card art-card-main">
          <div class="medical-cross">✚</div>
          <strong>HOMEPharma</strong>
          <span>Home medicine care</span>
        </div>
        <div class="art-pill pill-one"></div><div class="art-pill pill-two"></div>
        <div class="art-leaf">✦</div>
        <div class="art-mini"><span>♥</span><div><b>Stay healthy</b><small>Every day</small></div></div>
      </div>
    </section>

    <section class="section dashboard-section" aria-labelledby="ringkasanTitle">
      <div class="section-heading">
        <div><span class="eyebrow">RINGKASAN</span><h2 id="ringkasanTitle">Pantau persediaanmu</h2></div>
        <p>Ringkasan akan diperbarui otomatis berdasarkan data obat yang kamu simpan.</p>
      </div>
      <div class="stats-grid">
        <article class="stat-card"><span class="stat-icon green">▤</span><div><p>Total jenis obat</p><strong id="totalObat">0</strong><small>Obat tercatat</small></div></article>
        <article class="stat-card"><span class="stat-icon amber">◷</span><div><p>Mendekati kedaluwarsa</p><strong id="obatED">0</strong><small>Dalam 30 hari</small></div></article>
        <article class="stat-card"><span class="stat-icon red">!</span><div><p>Sudah kedaluwarsa</p><strong id="obatExpired">0</strong><small>Perlu diperiksa</small></div></article>
      </div>
    </section>

    <section class="section inventory-section" id="stok">
      <div class="section-heading inventory-heading">
        <div><span class="eyebrow">INVENTARIS RUMAH</span><h2>Daftar stok obat</h2><p class="section-desc">Catat dan perbarui obat yang tersedia di rumah.</p></div>
        <button class="button primary" id="showFormBtn">＋ Tambah Obat</button>
      </div>

      <form class="medicine-form hidden" id="medicineForm">
        <div class="form-title"><div><h3 id="formTitle">Tambah obat baru</h3><p>Isi informasi obat di bawah ini.</p></div><button type="button" class="icon-button" id="closeFormBtn" aria-label="Tutup formulir">✕</button></div>
        <input type="hidden" id="medicineId">
        <div class="form-grid">
          <label>Nama obat <input id="namaObat" type="text" placeholder="Contoh: Paracetamol" maxlength="70" required></label>
          <label>Jumlah stok <input id="jumlahObat" type="number" min="0" step="1" placeholder="Contoh: 10" required></label>
          <label>Satuan
            <select id="satuanObat"><option>Tablet</option><option>Kapsul</option><option>Strip</option><option>Botol</option><option>Tube</option><option>Pack</option><option>PCS</option><option>Lainnya</option></select>
          </label>
          <label>Tanggal kedaluwarsa (ED) <input id="tanggalED" type="date" required></label>
        </div>
        <div class="form-actions"><button type="button" class="button secondary" id="cancelFormBtn">Batal</button><button class="button primary" type="submit">Simpan Obat</button></div>
      </form>

      <div class="list-toolbar">
        <label class="search-box"><span>⌕</span><input id="searchObat" type="search" placeholder="Cari nama obat..."></label>
        <label class="filter-label">Tampilkan
          <select id="filterStatus"><option value="semua">Semua obat</option><option value="aman">Masih aman</option><option value="dekat">Mendekati ED</option><option value="expired">Kedaluwarsa</option></select>
        </label>
      </div>
      <div id="daftarObat" class="medicine-list"></div>
      <div class="data-actions">
        <span>Data tersimpan di browser/perangkat ini.</span>
        <div><button class="small-link" id="exportBtn" type="button">Unduh cadangan data</button><label class="small-link import-label">Pulihkan data<input type="file" id="importFile" accept="application/json" hidden></label></div>
      </div>
      <p class="privacy-note">Catatan: data lokal tidak otomatis tersinkron ke perangkat lain. Unduh cadangan jika ingin memindahkan data.</p>
    </section>

    <section class="section education-section" id="edukasi">
      <div class="section-heading">
        <div><span class="eyebrow">EDUKASI KESEHATAN</span><h2>Kenali cara mengelola obat</h2></div>
        <p>Kebiasaan sederhana membantu menjaga kualitas obat dan keselamatan keluarga.</p>
      </div>
      <div class="education-grid">
        <article class="education-card"><div class="edu-icon">⌂</div><span class="edu-tag">PENYIMPANAN</span><h3>Simpan sesuai petunjuk</h3><p>Perhatikan petunjuk pada kemasan. Simpan obat di tempat kering, terhindar dari panas dan sinar matahari langsung, kecuali label menyatakan lain.</p></article>
        <article class="education-card"><div class="edu-icon">♧</div><span class="edu-tag">KEAMANAN</span><h3>Jauhkan dari anak-anak</h3><p>Simpan obat dalam kemasan aslinya, tertutup rapat, dan di tempat yang tidak dapat dijangkau anak-anak maupun hewan peliharaan.</p></article>
        <article class="education-card"><div class="edu-icon">↻</div><span class="edu-tag">PEMERIKSAAN</span><h3>Periksa tanggal kedaluwarsa</h3><p>Periksa tanggal ED secara berkala. Jangan gunakan obat yang sudah kedaluwarsa atau berubah warna, bau, maupun bentuk.</p></article>
        <article class="education-card"><div class="edu-icon">♻</div><span class="edu-tag">PEMBUANGAN</span><h3>Buang obat dengan benar</h3><p>Jangan membuang obat sembarangan atau ke toilet kecuali petunjuk resmi menyarankannya. Tanyakan apoteker atau fasilitas kesehatan tentang layanan pengembalian/pembuangan obat.</p></article>
      </div>
      <div class="education-callout"><span>ⓘ</span><p><strong>Ingat:</strong> HOMEPharma adalah alat pencatatan persediaan, bukan pengganti konsultasi tenaga kesehatan. Untuk aturan penggunaan dan pembuangan obat tertentu, ikuti label produk dan tanyakan apoteker.</p></div>
    </section>
  </main>

  <footer><a class="brand footer-brand" href="#beranda"><span class="brand-mark">✚</span><span>HOME<span>Pharma</span><small>Healthy home, better care</small></span></a><p>Kelola obat rumah tangga dengan lebih teratur.</p><small>© 2026 HOMEPharma</small></footer>
  <div class="toast" id="toast" role="status" aria-live="polite"></div>
  <script src="scripts.js"></script>
</body>
</html>
