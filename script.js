(() => {
  "use strict";
  const STORAGE_KEY = "homepharma_obat_v1";
  let medicines = [];
  let activeFilter = "semua";
  const $ = (id) => document.getElementById(id);
  const form = $("medicineForm");
  const list = $("medicineList");

  function safeText(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(medicines)); }
    catch (e) { showToast("Data tidak bisa disimpan di browser ini."); }
  }
  function load() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      medicines = Array.isArray(parsed) ? parsed : [];
    } catch { medicines = []; }
  }
  function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
  }
  function daysUntil(dateString) {
    if (!dateString) return null;
    const now = new Date(); now.setHours(0,0,0,0);
    const date = new Date(dateString + "T00:00:00");
    if (Number.isNaN(date.getTime())) return null;
    return Math.ceil((date - now) / 86400000);
  }
  function statusFor(item) {
    const days = daysUntil(item.ed);
    if (days === null) return {label:"ED belum diisi", cls:""};
    if (days < 0) return {label:"Lewat ED", cls:"danger"};
    if (days <= 90) return {label: days === 0 ? "ED hari ini" : `ED ${days} hari lagi`, cls:"danger"};
    return {label:"Belum dekat ED", cls:"safe"};
  }
  function render() {
    $("totalJenis").textContent = medicines.length;
    $("totalStok").textContent = medicines.reduce((sum, item) => sum + (Number(item.jumlah) || 0), 0);
    $("totalPerhatian").textContent = medicines.filter(item => {
      const d = daysUntil(item.ed); return d !== null && d <= 90;
    }).length;
    const query = $("searchInput").value.trim().toLowerCase();
    const filtered = medicines.filter(item => {
      const status = statusFor(item);
      const matchesQuery = item.nama.toLowerCase().includes(query);
      const matchesFilter = activeFilter === "semua" ||
        (activeFilter === "aman" && status.cls === "safe") ||
        (activeFilter === "dekat" && status.cls === "danger" && daysUntil(item.ed) >= 0) ||
        (activeFilter === "lewat" && daysUntil(item.ed) < 0);
      return matchesQuery && matchesFilter;
    });
    $("listCount").textContent = `${filtered.length} dari ${medicines.length} obat`;
    if (!filtered.length) {
      list.innerHTML = `<div class="empty"><span>♡</span><b>${medicines.length ? "Obat tidak ditemukan" : "Belum ada obat yang dicatat"}</b><small>${medicines.length ? "Coba kata kunci atau filter lain." : "Isi formulir di samping untuk mulai membuat daftar stok."}</small></div>`;
      return;
    }
    list.innerHTML = filtered.map(item => {
      const st = statusFor(item);
      const edText = item.ed ? new Date(item.ed + "T00:00:00").toLocaleDateString("id-ID",{day:"2-digit",month:"long",year:"numeric"}) : "Belum diisi";
      return `<article class="medicine-item">
        <div><h4>${safeText(item.nama)}</h4>
          <p>${safeText(item.kategori)} · ED: ${safeText(edText)}</p>
          <div class="medicine-meta"><span class="tag ${st.cls}">${safeText(st.label)}</span><span class="tag">Stok: ${Number(item.jumlah)} ${safeText(item.satuan)}</span>${item.lokasi ? `<span class="tag">⌂ ${safeText(item.lokasi)}</span>` : ""}</div>
          ${item.catatan ? `<p>${safeText(item.catatan)}</p>` : ""}
        </div>
        <div class="item-actions">
          <button type="button" data-action="minus" data-id="${safeText(item.id)}" aria-label="Kurangi stok">−1</button>
          <button type="button" data-action="plus" data-id="${safeText(item.id)}" aria-label="Tambah stok">+1</button>
          <button type="button" data-action="edit" data-id="${safeText(item.id)}">Edit</button>
          <button type="button" class="delete" data-action="delete" data-id="${safeText(item.id)}">Hapus</button>
        </div>
      </article>`;
    }).join("");
  }
  function clearForm() {
    form.reset(); $("editId").value = ""; $("submitBtn").textContent = "Simpan obat"; $("formMessage").textContent = "";
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const nama = $("namaObat").value.trim();
    const jumlahRaw = $("jumlah").value;
    if (!nama) { $("formMessage").textContent = "Nama obat harus diisi."; $("namaObat").focus(); return; }
    if (jumlahRaw === "" || !Number.isFinite(Number(jumlahRaw)) || Number(jumlahRaw) < 0) {
      $("formMessage").textContent = "Masukkan jumlah stok 0 atau lebih."; $("jumlah").focus(); return;
    }
    const id = $("editId").value;
    const item = {
      id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
      nama, kategori: $("kategori").value, jumlah: Math.floor(Number(jumlahRaw)),
      satuan: $("satuan").value, ed: $("tanggalEd").value,
      lokasi: $("lokasi").value.trim(), catatan: $("catatan").value.trim()
    };
    if (id) {
      const index = medicines.findIndex(m => m.id === id);
      if (index >= 0) medicines[index] = item;
      showToast("Data obat berhasil diperbarui.");
    } else {
      medicines.unshift(item);
      showToast("Obat berhasil ditambahkan.");
    }
    save(); render(); clearForm();
  });
  $("resetBtn").addEventListener("click", clearForm);
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    const item = medicines.find(m => m.id === button.dataset.id);
    if (!item) return;
    const action = button.dataset.action;
    if (action === "plus") { item.jumlah = Number(item.jumlah) + 1; showToast("Stok ditambah 1."); }
    if (action === "minus") {
      if (Number(item.jumlah) <= 0) { showToast("Stok sudah 0."); return; }
      item.jumlah = Number(item.jumlah) - 1; showToast("Stok dikurangi 1.");
    }
    if (action === "delete") {
      if (!confirm(`Hapus ${item.nama} dari daftar obat?`)) return;
      medicines = medicines.filter(m => m.id !== item.id); showToast("Obat berhasil dihapus.");
    }
    if (action === "edit") {
      $("editId").value = item.id; $("namaObat").value = item.nama;
      $("kategori").value = item.kategori; $("jumlah").value = item.jumlah;
      $("satuan").value = item.satuan; $("tanggalEd").value = item.ed || "";
      $("lokasi").value = item.lokasi || ""; $("catatan").value = item.catatan || "";
      $("submitBtn").textContent = "Simpan perubahan";
      $("formMessage").textContent = "Mode edit: ubah data lalu tekan Simpan perubahan.";
      $("namaObat").focus(); $("medicineForm").scrollIntoView({behavior:"smooth",block:"center"});
      return;
    }
    save(); render();
  });
  $("searchInput").addEventListener("input", render);
  document.querySelectorAll(".filter").forEach(button => button.addEventListener("click", () => {
    activeFilter = button.dataset.filter;
    document.querySelectorAll(".filter").forEach(b => b.classList.toggle("active", b === button));
    render();
  }));
  $("exportBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(medicines, null, 2)], {type:"application/json"});
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = "cadangan-obat-homepharma.json"; a.click(); URL.revokeObjectURL(url);
    showToast("Cadangan data berhasil diunduh.");
  });
  $("importFile").addEventListener("change", async (event) => {
    const file = event.target.files[0]; if (!file) return;
    try {
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed) || !parsed.every(x => x && typeof x.nama === "string")) throw new Error("Format tidak sesuai");
      if (!confirm("Pulihkan data dari file? Data yang ada saat ini akan diganti.")) { event.target.value = ""; return; }
      medicines = parsed.map(x => ({id:String(x.id || Date.now()+Math.random()),nama:String(x.nama),kategori:String(x.kategori||"Lainnya"),jumlah:Math.max(0,Number(x.jumlah)||0),satuan:String(x.satuan||"Buah"),ed:String(x.ed||""),lokasi:String(x.lokasi||""),catatan:String(x.catatan||"")}));
      save(); render(); showToast("Data berhasil dipulihkan.");
    } catch { showToast("File cadangan tidak valid."); }
    event.target.value = "";
  });
  $("menuToggle").addEventListener("click", () => $("mainNav").classList.toggle("open"));
  document.querySelectorAll("#mainNav a").forEach(a => a.addEventListener("click", () => $("mainNav").classList.remove("open")));
  load(); render();
})();
@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Playfair+Display:wght@600;700&display=swap');
:root{--pink:#d85f91;--pink-dark:#a83e70;--pink-light:#fff0f6;--pink-mid:#f8d7e5;--ink:#352631;--muted:#81717b;--line:#f0dce5;--white:#fff;--shadow:0 14px 40px rgba(130,65,94,.09)}
*{box-sizing:border-box}html{scroll-behavior:smooth;scroll-padding-top:84px}body{margin:0;background:#fffafd;color:var(--ink);font-family:'DM Sans',sans-serif;line-height:1.6}a{color:inherit;text-decoration:none}.topbar{height:76px;padding:0 max(5vw,22px);display:flex;align-items:center;justify-content:space-between;background:rgba(255,255,255,.94);border-bottom:1px solid #f7e7ee;position:sticky;top:0;z-index:20;backdrop-filter:blur(12px)}.brand{display:flex;align-items:center;gap:10px;font-weight:700;line-height:1.1}.brand>span:last-child{font-size:17px}.brand>span:last-child>span{color:var(--pink)}.brand small{display:block;color:var(--muted);font-size:10px;font-weight:500;letter-spacing:.04em;margin-top:5px}.brand-mark{width:38px;height:38px;border-radius:13px;background:var(--pink-light);display:grid;place-items:center;color:var(--pink);font-size:24px}nav{display:flex;gap:32px;color:#725d68;font-size:13px;font-weight:600}nav a:hover,.text-link:hover{color:var(--pink)}.menu-toggle{display:none;border:0;background:var(--pink-light);color:var(--pink-dark);padding:8px 12px;border-radius:9px;font-size:20px}.hero{min-height:440px;padding:70px max(8vw,24px);display:grid;grid-template-columns:1.1fr .9fr;align-items:center;gap:30px;background:linear-gradient(115deg,#fff4f8,#fffafd 60%,#fdeaf2);overflow:hidden}.eyebrow{color:var(--pink-dark);font-size:10px;font-weight:700;letter-spacing:.17em}.hero h1{font-family:'Playfair Display',serif;font-size:clamp(38px,5vw,59px);line-height:1.12;margin:16px 0;color:#432b39}.hero h1 em{color:var(--pink);font-style:normal}.hero-copy p{max-width:510px;color:#776671;font-size:14px}.hero-actions{display:flex;align-items:center;gap:23px;margin-top:28px}.btn{border:0;border-radius:10px;padding:12px 17px;font:600 12px 'DM Sans',sans-serif;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:10px;transition:.2s}.btn:hover{transform:translateY(-2px);filter:brightness(.98)}.primary{background:var(--pink);color:white;box-shadow:0 8px 18px #d85f9133}.secondary{background:#fff1f6;color:var(--pink-dark);border:1px solid #f3d5e2}.text-link{font-size:12px;font-weight:700;color:#805c70}.hero-art{height:290px;position:relative;display:grid;place-items:center}.art-circle{position:absolute;width:280px;height:280px;border-radius:50%;background:#f9dce8}.medicine-card{position:relative;width:230px;height:205px;background:white;border-radius:23px;box-shadow:0 20px 55px #9b557322;padding:28px;transform:rotate(-5deg);display:flex;flex-direction:column}.pill-icon{width:43px;height:43px;border-radius:14px;background:var(--pink-light);color:var(--pink);display:grid;place-items:center;font-size:25px;margin-bottom:17px}.medicine-card b{font-size:18px}.medicine-card small{color:var(--muted);font-size:10px}.art-lines{display:grid;gap:8px;margin-top:18px}.art-lines i{height:6px;border-radius:5px;background:#f8e5ed;width:100%}.art-lines i:nth-child(2){width:75%}.art-lines i:nth-child(3){width:55%}.art-heart{position:absolute;right:25px;bottom:22px;color:var(--pink);font-size:26px}.spark{position:absolute;color:var(--pink);font-size:28px}.s1{top:28px;right:18%}.s2{bottom:25px;left:12%;font-size:35px}.stats{max-width:1100px;margin:-27px auto 0;padding:0 22px;position:relative;display:grid;grid-template-columns:repeat(3,1fr);gap:16px}.stat-card{background:#fff;border:1px solid #f5e5ec;border-radius:15px;padding:18px 22px;box-shadow:var(--shadow);display:flex;gap:14px;align-items:center}.stat-icon{width:42px;height:42px;display:grid;place-items:center;border-radius:13px;background:var(--pink-light);color:var(--pink);font-size:20px}.stat-icon.warning{background:#fff5e9;color:#cb8a3d}.stat-card small{display:block;color:var(--muted);font-size:11px}.stat-card strong{font-size:24px}.section{max-width:1100px;margin:86px auto;padding:0 22px}.section-heading{display:flex;justify-content:space-between;align-items:end;margin-bottom:25px}.section h2{font-family:'Playfair Display',serif;font-size:34px;margin:7px 0;color:#432b39}.section-heading p{color:var(--muted);font-size:13px;margin:0}.workspace{display:grid;grid-template-columns: .88fr 1.12fr;gap:20px;align-items:start}.panel,.edu-card{background:white;border:1px solid #f1e1e8;border-radius:17px;padding:23px;box-shadow:var(--shadow)}.panel h3,.edu-card h3{font-size:16px;margin:0 0 20px}.heading-icon{color:var(--pink);font-size:21px;margin-right:6px}label{display:block;font-size:11px;font-weight:700;margin:13px 0 6px;color:#66515d}label b{color:var(--pink)}input,select,textarea{width:100%;border:1px solid #eadde3;border-radius:9px;padding:11px 12px;background:#fffdfE;color:var(--ink);font:12px 'DM Sans',sans-serif;outline:none;min-height:40px}textarea{resize:vertical}input:focus,select:focus,textarea:focus{border-color:var(--pink);box-shadow:0 0 0 3px #d85f911a}.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:0 12px}.form-actions{display:flex;gap:9px;margin-top:17px}.form-note,.source-note{font-size:10px;color:#94838d}.message{font-size:11px;color:var(--pink-dark);min-height:17px;margin-top:8px}.list-head{display:flex;justify-content:space-between;gap:12px;align-items:center}.list-head h3{margin:0}.list-head small{font-size:10px;color:var(--muted)}.search{max-width:190px}.filter-row{display:flex;gap:7px;flex-wrap:wrap;margin:17px 0}.filter{border:1px solid var(--line);border-radius:20px;background:white;padding:7px 11px;color:#806b77;font:600 10px 'DM Sans';cursor:pointer}.filter.active{background:var(--pink);color:white;border-color:var(--pink)}.medicine-list{display:grid;gap:10px}.empty{border:1px dashed #eccbd9;border-radius:12px;padding:35px 12px;text-align:center;display:grid;justify-items:center;color:var(--muted)}.empty span{font-size:30px;color:var(--pink)}.empty b{font-size:12px;color:#5d4653}.empty small{font-size:10px}.medicine-item{border:1px solid #f1e4ea;border-radius:12px;padding:13px;display:grid;grid-template-columns:1fr auto;gap:10px;animation:appear .25s ease}.medicine-item h4{margin:0;font-size:13px}.medicine-item p{margin:3px 0;color:var(--muted);font-size:10px}.medicine-meta{display:flex;gap:6px;flex-wrap:wrap;margin-top:7px}.tag{font-size:9px;padding:4px 7px;border-radius:20px;background:#fff0f6;color:#a44872}.tag.danger{background:#fff0ec;color:#b65340}.tag.safe{background:#eef8f0;color:#45835a}.item-actions{display:flex;gap:5px;flex-wrap:wrap;align-content:center;justify-content:end}.item-actions button{border:1px solid var(--line);background:white;border-radius:7px;padding:6px 8px;color:#76596a;font:600 10px 'DM Sans';cursor:pointer}.item-actions button:hover{background:var(--pink-light);color:var(--pink-dark)}.item-actions .delete{color:#b34d4d}.data-actions{display:flex;gap:8px;margin-top:15px;flex-wrap:wrap}.small{padding:9px 11px;font-size:10px}.import-label{cursor:pointer}.import-label input{display:none}.education{margin-top:95px}.education-grid{display:grid;grid-template-columns:1fr 1fr;gap:18px}.edu-card{padding:27px}.edu-icon{width:45px;height:45px;border-radius:14px;background:var(--pink-light);display:grid;place-items:center;color:var(--pink);font-size:23px;margin-bottom:15px}.edu-card h3{font-family:'Playfair Display',serif;font-size:22px;margin-bottom:13px}.edu-card ul,.edu-card ol{padding-left:20px;margin:0;color:#6f6069;font-size:12px}.edu-card li{padding:5px 0}.edu-intro{font-size:12px;color:#6f6069}.tip{background:#fff3f7;border-left:3px solid var(--pink);padding:12px;border-radius:0 9px 9px 0;margin-top:16px;font-size:11px;color:#795b6c}.tip.alert{background:#fff7ed;border-color:#d69a54;color:#795f42}.source-note{margin-top:16px}footer{padding:35px max(8vw,22px);background:#fff0f6;text-align:center;color:#806d78;font-size:11px}.footer-brand{justify-content:center;margin-bottom:12px}.toast{position:fixed;bottom:22px;left:50%;transform:translate(-50%,20px);background:#493442;color:white;padding:11px 17px;border-radius:10px;font-size:12px;opacity:0;pointer-events:none;transition:.25s;z-index:50}.toast.show{opacity:1;transform:translate(-50%,0)}@keyframes appear{from{opacity:0;transform:translateY(7px)}to{opacity:1;transform:translateY(0)}}@media(max-width:800px){.hero{grid-template-columns:1fr;padding-top:55px}.hero-art{height:240px}.workspace{grid-template-columns:1fr}.section{margin:65px auto}.education-grid{grid-template-columns:1fr}}@media(max-width:560px){.topbar{height:65px}.menu-toggle{display:block}nav{display:none;position:absolute;top:64px;left:0;right:0;background:white;padding:18px 25px;box-shadow:var(--shadow);flex-direction:column;gap:16px}nav.open{display:flex}.hero{padding:45px 23px 35px}.hero h1{font-size:39px}.hero-art{height:210px}.art-circle{width:205px;height:205px}.medicine-card{transform:scale(.86) rotate(-5deg)}.stats{grid-template-columns:1fr;margin-top:0;padding-top:16px}.stat-card{padding:13px 17px}.section{padding:0 15px;margin:58px auto}.section h2{font-size:29px}.panel,.edu-card{padding:17px}.form-grid{grid-template-columns:1fr 1fr}.list-head{align-items:flex-start;flex-direction:column}.search{max-width:none}.medicine-item{grid-template-columns:1fr}.item-actions{justify-content:flex-start}.hero-actions{gap:14px;flex-wrap:wrap}}

/* HOMEPharma visual refinement: consistent spacing, calmer hierarchy, responsive layout */
:root{--pink:#d65b91;--pink-dark:#a93f70;--pink-light:#fff1f6;--pink-mid:#f7d8e5;--ink:#382936;--muted:#7e7079;--line:#f0dfe7;--shadow:0 10px 28px rgba(111,57,83,.07)}
body{background:#fffafd;color:var(--ink);font-size:14px}
.topbar{height:72px;padding:0 max(calc((100vw - 1160px)/2),24px);border-bottom:1px solid #f4e7ed}
.brand-mark{border-radius:12px}
nav{gap:30px}
nav a{padding:9px 0;transition:color .18s ease}
.hero{max-width:none;min-height:410px;padding:58px max(calc((100vw - 1080px)/2),5.5vw);grid-template-columns:minmax(0,1.1fr) minmax(280px,.9fr);gap:54px}
.hero-copy{max-width:570px}
.hero h1{font-size:clamp(40px,4.5vw,56px);letter-spacing:-.7px}
.hero-copy p{font-size:14px;line-height:1.85;max-width:490px}
.hero-art{max-width:440px;width:100%;justify-self:center}
.art-circle{background:radial-gradient(circle at 40% 35%,#fdeaf2,#f7d6e5)}
.medicine-card{border:1px solid #f7e8ee}
.stats{max-width:1080px;gap:18px;margin-top:-24px}
.stat-card{min-height:86px;padding:17px 20px;border-radius:14px}
.stat-icon{flex:0 0 42px}
.section{max-width:1080px;margin:78px auto;padding:0 22px}
.section-heading{margin-bottom:24px}
.section h2{font-size:clamp(28px,3vw,34px);letter-spacing:-.3px}
.section-heading p{line-height:1.7;max-width:680px}
.workspace{grid-template-columns:minmax(300px,.9fr) minmax(0,1.1fr);gap:18px}
.panel,.edu-card{border-radius:16px;padding:24px;box-shadow:0 8px 24px rgba(111,57,83,.055)}
.panel h3{margin-bottom:17px}
input,select,textarea{min-height:43px;padding:11px 12px;border-color:#e9dce3;background:#fff}
label{margin-top:14px;font-size:11px}
.form-grid{column-gap:14px}
.form-actions{gap:10px;flex-wrap:wrap}
.btn{min-height:40px;padding:11px 16px;border-radius:9px}
.btn.primary{background:linear-gradient(135deg,#d65b91,#c94e85)}
.btn:focus-visible,.filter:focus-visible,.item-actions button:focus-visible,a:focus-visible{outline:3px solid #e9a9c5;outline-offset:2px}
.list-head{align-items:flex-start}
.list-head>div{padding-top:3px}
.search{max-width:205px}
.filter-row{gap:7px;margin:15px 0}
.filter{padding:8px 11px;font-size:10px;white-space:nowrap}
.medicine-list{gap:9px}
.medicine-item{padding:14px;border-radius:12px;gap:12px;align-items:center}
.medicine-item h4{font-size:13px;line-height:1.5}
.medicine-item p{line-height:1.6;overflow-wrap:anywhere}
.item-actions{max-width:150px}
.item-actions button{min-height:31px;padding:6px 9px}
.empty{min-height:190px;align-content:center;gap:5px;padding:28px 16px}
.data-actions{padding-top:3px}
.education{margin-top:86px}
.education-grid{gap:18px;align-items:stretch}
.edu-card{padding:25px 26px}
.edu-card h3{font-size:21px;line-height:1.35}
.edu-card ul,.edu-card ol{font-size:12px;line-height:1.75;color:#685b64;padding-left:19px}
.edu-card li{padding:6px 0}
.edu-intro{line-height:1.8}
.tip{line-height:1.7;border-radius:0 9px 9px 0}
.source-note{line-height:1.8}
footer{margin-top:78px;padding:36px 22px 40px;line-height:1.8}
.toast{max-width:calc(100vw - 32px);text-align:center}
@media(max-width:900px){.hero{padding-left:6vw;padding-right:6vw;gap:25px}.workspace{grid-template-columns:1fr}.form-panel{max-width:none}.list-head{align-items:center}}
@media(max-width:640px){
 .topbar{height:64px;padding:0 17px}.brand>span:last-child{font-size:16px}.brand-mark{width:35px;height:35px}
 nav{top:63px;padding:17px 22px}
 .hero{padding:39px 22px 28px;grid-template-columns:1fr;gap:8px;min-height:0}
 .hero h1{font-size:clamp(36px,10vw,43px);margin:12px 0}
 .hero-copy p{font-size:13px;line-height:1.8}
 .hero-art{height:205px;max-width:340px}
 .art-circle{width:195px;height:195px}.medicine-card{transform:scale(.83) rotate(-5deg)}
 .stats{grid-template-columns:1fr;gap:9px;margin:0;padding:14px 17px 0}
 .stat-card{min-height:68px;padding:11px 14px}.stat-icon{width:38px;height:38px;flex-basis:38px}
 .section{padding:0 16px;margin:55px auto}.section h2{font-size:28px;line-height:1.2}.section-heading{margin-bottom:19px}.section-heading p{font-size:12px}
 .panel,.edu-card{padding:18px;border-radius:14px}
 .form-grid{grid-template-columns:1fr 1fr;gap:0 10px}
 .form-grid>div{min-width:0}
 input,select,textarea{font-size:13px;min-width:0}
 .form-actions .btn{flex:1}
 .list-head{display:grid;grid-template-columns:1fr;gap:10px}.search{max-width:none;width:100%}
 .filter-row{gap:6px}.filter{font-size:9px;padding:7px 9px}
 .medicine-item{grid-template-columns:1fr;gap:8px}.item-actions{max-width:none;justify-content:flex-start}
 .education{margin-top:62px}.education-grid{grid-template-columns:1fr;gap:13px}.edu-card{padding:20px}.edu-card h3{font-size:20px}
 footer{margin-top:58px;padding:30px 18px}
}
@media(max-width:380px){.form-grid{grid-template-columns:1fr}.hero-actions{align-items:flex-start;flex-direction:column;gap:13px}.filter{font-size:9px;padding:7px 8px}}

<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="theme-color" content="#fff1f6">
  <title>HOMEPharma — Kelola Obat Rumah Tangga</title>
  <link rel="stylesheet" href="style.css">
  <script src="scripts.js" defer></script>
</head>
<body>
<header class="topbar">
  <a class="brand" href="#beranda"><span class="brand-mark">✿</span><span>HOME<span>Pharma</span><small>Teman kelola obat keluarga</small></span></a>
  <button class="menu-toggle" id="menuToggle" type="button" aria-label="Buka navigasi">☰</button>
  <nav id="mainNav">
    <a href="#beranda">Beranda</a><a href="#stok">Stok Obat</a><a href="#edukasi">Edukasi</a>
  </nav>
</header>

<main>
<section class="hero" id="beranda">
  <div class="hero-copy">
    <span class="eyebrow">PENGELOLAAN OBAT RUMAH TANGGA</span>
    <h1>Obat tertata,<br><em>keluarga lebih terjaga.</em></h1>
    <p>Catat persediaan obat di rumah, pantau tanggal kedaluwarsa, dan pelajari cara menyimpan serta membuang obat dengan benar.</p>
    <div class="hero-actions"><a class="btn primary" href="#stok">Kelola stok obat <span>→</span></a><a class="text-link" href="#edukasi">Baca panduan ↓</a></div>
  </div>
  <div class="hero-art" aria-hidden="true"><div class="art-circle"></div><div class="medicine-card"><span class="pill-icon">✚</span><b>HOMEPharma</b><small>Catatan obat keluarga</small><div class="art-lines"><i></i><i></i><i></i></div><span class="art-heart">♡</span></div><span class="spark s1">✦</span><span class="spark s2">✿</span></div>
</section>

<section class="stats" aria-label="Ringkasan stok">
  <article class="stat-card"><span class="stat-icon">▤</span><div><small>Total jenis obat</small><strong id="totalJenis">0</strong></div></article>
  <article class="stat-card"><span class="stat-icon">＋</span><div><small>Total stok</small><strong id="totalStok">0</strong></div></article>
  <article class="stat-card"><span class="stat-icon warning">!</span><div><small>Perlu diperhatikan</small><strong id="totalPerhatian">0</strong></div></article>
</section>

<section class="section" id="stok">
  <div class="section-heading"><div><span class="eyebrow">CATATAN PERSEDIAAN</span><h2>Kelola stok obat</h2><p>Isi formulir di bawah untuk menambahkan obat ke daftar persediaan.</p></div></div>
  <div class="workspace">
    <section class="panel form-panel">
      <h3><span class="heading-icon">＋</span> Tambah / edit obat</h3>
      <form id="medicineForm">
        <input type="hidden" id="editId">
        <label for="namaObat">Nama obat <b>*</b></label>
        <input id="namaObat" name="namaObat" type="text" placeholder="Contoh: Parasetamol" required maxlength="80">
        <div class="form-grid">
          <div><label for="kategori">Kategori</label><select id="kategori"><option value="Obat bebas">Obat bebas</option><option value="Obat bebas terbatas">Obat bebas terbatas</option><option value="Obat resep">Obat resep</option><option value="Vitamin/suplemen">Vitamin/suplemen</option><option value="Lainnya">Lainnya</option></select></div>
          <div><label for="jumlah">Jumlah stok <b>*</b></label><input id="jumlah" type="number" min="0" step="1" placeholder="Contoh: 10" required></div>
          <div><label for="satuan">Satuan</label><select id="satuan"><option>Tablet</option><option>Kapsul</option><option>Strip</option><option>Botol</option><option>Tube</option><option>Pack</option><option>Buah</option><option>Lainnya</option></select></div>
          <div><label for="tanggalEd">Tanggal kedaluwarsa</label><input id="tanggalEd" type="date"></div>
        </div>
        <label for="lokasi">Lokasi penyimpanan</label>
        <input id="lokasi" type="text" placeholder="Contoh: Kotak obat ruang keluarga" maxlength="80">
        <label for="catatan">Catatan (opsional)</label>
        <textarea id="catatan" rows="2" placeholder="Contoh: Ikuti aturan pakai pada kemasan"></textarea>
        <div class="form-actions"><button class="btn primary" id="submitBtn" type="submit">Simpan obat</button><button class="btn secondary" id="resetBtn" type="button">Bersihkan</button></div>
        <p class="form-note">Kolom bertanda * wajib diisi. Data tersimpan pada browser/perangkat ini.</p>
        <div id="formMessage" class="message" role="status" aria-live="polite"></div>
      </form>
    </section>

    <section class="panel list-panel">
      <div class="list-head"><div><h3>Daftar obat</h3><small id="listCount">Belum ada data obat</small></div><input id="searchInput" class="search" type="search" placeholder="Cari nama obat..." aria-label="Cari nama obat"></div>
      <div class="filter-row"><button class="filter active" data-filter="semua" type="button">Semua</button><button class="filter" data-filter="aman" type="button">Belum dekat ED</button><button class="filter" data-filter="dekat" type="button">Segera ED</button><button class="filter" data-filter="lewat" type="button">Lewat ED</button></div>
      <div id="medicineList" class="medicine-list"><div class="empty"><span>♡</span><b>Belum ada obat yang dicatat</b><small>Isi formulir di samping untuk mulai membuat daftar stok.</small></div></div>
      <div class="data-actions"><button class="btn secondary small" id="exportBtn" type="button">Unduh cadangan data</button><label class="btn secondary small import-label" for="importFile">Pulihkan data<input id="importFile" type="file" accept="application/json"></label></div>
    </section>
  </div>
</section>

<section class="section education" id="edukasi">
  <div class="section-heading"><div><span class="eyebrow">INFORMASI KEFARMASIAN</span><h2>Kenali cara menyimpan dan membuang obat</h2><p>Materi edukasi dirangkum dari pedoman resmi BPOM dan Kementerian Kesehatan RI.</p></div></div>
  <div class="education-grid">
    <article class="edu-card">
      <div class="edu-icon">⌂</div><h3>Cara penyimpanan obat</h3>
      <p class="edu-intro">Penyimpanan yang tepat membantu menjaga mutu, keamanan, dan khasiat obat.</p>
      <ul>
        <li><b>Ikuti petunjuk pada etiket dan kemasan.</b> Kebutuhan suhu setiap obat dapat berbeda; jangan menganggap semua obat harus masuk kulkas.</li>
        <li><b>Simpan dalam kemasan asli</b> dan wadah tertutup rapat. Jangan melepas etiket karena memuat nama obat, aturan pakai, dan informasi penting.</li>
        <li><b>Jauhkan dari panas, cahaya matahari langsung, dan kelembapan.</b> Pilih tempat kering, sejuk sesuai petunjuk, dan tidak mudah dijangkau anak-anak.</li>
        <li><b>Jangan menyimpan obat di mobil</b> dalam waktu lama karena suhu di dalam mobil dapat berubah.</li>
        <li><b>Obat cair tidak otomatis perlu didinginkan.</b> Simpan di lemari pendingin hanya jika tertulis pada etiket/kemasan. Hindari sampai membeku.</li>
        <li><b>Periksa kondisi dan tanggal kedaluwarsa secara berkala.</b> Jangan gunakan obat yang berubah warna, bau, bentuk, mengental, memisah, kemasannya rusak, atau menunjukkan tanda kerusakan lain.</li>
        <li><b>Perhatikan batas penggunaan setelah dibuka (BUD).</b> Tanggal ED pada kemasan tidak selalu sama dengan batas penggunaan setelah kemasan dibuka atau diracik. Ikuti petunjuk produk dan tenaga kefarmasian.</li>
      </ul>
      <div class="tip">Catatan: suhu penyimpanan dan masa pakai setelah dibuka berbeda antarproduk. Jangan memakai angka umum untuk semua obat; ikuti label, brosur, atau arahan apoteker.</div>
    </article>
    <article class="edu-card disposal">
      <div class="edu-icon">♻</div><h3>Cara pembuangan obat</h3>
      <p class="edu-intro">Jangan gunakan kembali atau membagikan obat yang kedaluwarsa, rusak, atau tidak diperlukan. Untuk obat yang memiliki petunjuk pembuangan khusus, ikuti petunjuk tersebut.</p>
      <ol>
        <li><b>Tablet, pil, puyer, salep, dan krim:</b> pedoman BPOM menjelaskan agar obat dikeluarkan dari kemasan asli, dibuat tidak utuh, dicampur bahan yang tidak menarik seperti ampas kopi atau tanah, dimasukkan ke wadah tertutup, lalu dibuang bersama sampah rumah tangga. Lakukan hanya untuk obat rumah tangga dalam jumlah sedikit dan bila tidak ada instruksi khusus.</li>
        <li><b>Sirup dan cairan obat luar:</b> ikuti petunjuk BPOM untuk penanganan sediaan cair. Jangan menuangkannya ke wastafel atau toilet. Bila ragu, minta arahan apoteker atau fasilitas kesehatan.</li>
        <li><b>Kemasan dan wadah:</b> hapus informasi pribadi pada label. Tangani wadah kosong agar tidak disalahgunakan; ikuti pedoman setempat untuk pemilahan kemasan.</li>
        <li><b>Antibiotik:</b> jangan dibuang ke saluran air atau ditimbun di tanah. Ikuti tata cara pembuangan obat rumah tangga dalam pedoman BPOM atau serahkan ke fasilitas kesehatan/apotek yang menerima pengembalian.</li>
        <li><b>Inhaler/aerosol:</b> jangan dilubangi, digepengkan, atau dibakar. Inhaler yang belum kosong dan tidak diperlukan perlu dikembalikan ke fasilitas kesehatan untuk penanganan aman.</li>
        <li><b>Obat kanker/sitotoksik:</b> jangan dibuang bersama sampah rumah tangga biasa. Kembalikan ke rumah sakit tempat obat diperoleh sesuai pedoman BPOM.</li>
        <li><b>Jarum dan benda tajam:</b> masukkan ke wadah khusus benda tajam yang tahan tusuk, lalu serahkan ke fasilitas kesehatan yang menerima limbah medis. Jangan dicampur dengan sampah biasa.</li>
      </ol>
      <div class="tip alert">Jangan membakar obat. Jangan membuang obat ke toilet, wastafel, atau saluran air. Jika jenis obat memiliki instruksi khusus atau kamu tidak yakin cara membuangnya, tanyakan kepada apoteker atau fasilitas kesehatan.</div>
    </article>
  </div>
  <p class="source-note"><b>Referensi:</b> Badan POM. (2019). <i>Pedoman Mengenal Obat Kedaluwarsa dan/atau Rusak di Rumah Tangga dan Cara Penanganannya</i>, khususnya bagian penyimpanan setelah dibuka serta penanganan/pemusnahan obat (hlm. 8–14). Kementerian Kesehatan RI, Direktorat Jenderal Kesehatan Lanjutan. <i>Penyimpanan Obat di Rumah</i> (2023) dan <i>Cara Penyimpanan Obat</i>. Baca sumber asli untuk ketentuan lengkap.</p>
  <p class="source-note"><a href="https://standarobat.pom.go.id/sisobat/storage/book/Pedoman_Mengenal_Obat_Kedaluwarsa_danatau_rusak.pdf" target="_blank" rel="noopener">Buka pedoman BPOM (PDF)</a> · <a href="https://keslan.kemkes.go.id/view_artikel/2785/penyimpanan-obat-di-rumah" target="_blank" rel="noopener">Buka panduan Kemenkes</a></p>
</section>
</main>
<footer><a class="brand footer-brand" href="#beranda"><span class="brand-mark">✿</span><span>HOME<span>Pharma</span><small>Teman kelola obat keluarga</small></span></a><p>Kelola obat rumah tangga dengan lebih teratur.</p><small>Informasi ini bersifat edukasi dan tidak menggantikan petunjuk pada kemasan atau saran tenaga kesehatan.</small></footer>
<div id="toast" class="toast" role="status" aria-live="polite"></div>
</body>
</html>
