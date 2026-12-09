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

render();
