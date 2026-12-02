let obat = [];

function tampilkanForm() {
    const form = document.getElementById("formObat");

    if (form.style.display === "none") {
        form.style.display = "block";
    } else {
        form.style.display = "none";
    }
}

function simpanObat() {

    const nama = document.getElementById("namaObat").value;
    const jumlah = document.getElementById("jumlahObat").value;
    const tanggalED = document.getElementById("tanggalED").value;

    if (nama === "" || jumlah === "" || tanggalED === "") {
        alert("Semua data harus diisi!");
        return;
    }

    const dataObat = {
        nama: nama,
        jumlah: Number(jumlah),
        tanggalED: tanggalED
    };

    obat.push(dataObat);

    tampilkanObat();

    document.getElementById("namaObat").value = "";
    document.getElementById("jumlahObat").value = "";
    document.getElementById("tanggalED").value = "";

    document.getElementById("formObat").style.display = "none";
}

function tampilkanObat() {

    const daftar = document.getElementById("daftarObat");

    daftar.innerHTML = "";

    let mendekatiED = 0;
    let expired = 0;

    const hariIni = new Date();
    hariIni.setHours(0, 0, 0, 0);

    obat.forEach(function(item) {

        const tanggal = new Date(item.tanggalED + "T00:00:00");

        const selisih = Math.ceil(
            (tanggal - hariIni) / (1000 * 60 * 60 * 24)
        );

        let status = "Aman";

        if (selisih < 0) {
            status = "Kedaluwarsa";
            expired++;
        } else if (selisih <= 30) {
            status = "Mendekati Kedaluwarsa";
            mendekatiED++;
        }

        const elemen = document.createElement("div");

        elemen.className = "obat-item";

        elemen.innerHTML = `
            <h3>${item.nama}</h3>
            <p>Jumlah stok: ${item.jumlah}</p>
            <p>Tanggal kedaluwarsa: ${item.tanggalED}</p>
            <p>Status: ${status}</p>
        `;

        daftar.appendChild(elemen);

    });

    document.getElementById("totalObat").textContent = obat.length;
    document.getElementById("obatED").textContent = mendekatiED;
    document.getElementById("obatExpired").textContent = expired;
}