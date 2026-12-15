// ============================================================
// KONFIGURASI GLOBAL & STATE APLIKASI
// ============================================================
const SUKU_BUNGA = 0.02; // Bunga 2% per periode -> basis (1 + r) = 1.02
const BATAS_STACK_NAIF = 5000; // Cegah Maximum call stack size exceeded pada Naif Rekursif

let modeAlgoritma = "bth"; // Default: "bth" (Semua), opsi lain: "itr" | "rkr"
let skalaLogaritmik = true; // Default skala Y grafik: Logaritmik agar O(log n) & O(n) terlihat jelas
let chartInstance = null;
let dataHasilTerakhir = null;

// ============================================================
// 1. EMPAT VARIAN ALGORITMA PERPANGKATAN: O(n) vs O(log n)
// ============================================================

// 1A. Naif Iteratif — O(n)
function naifIteratif(base, exp) {
    let hasil = 1.0;
    for (let i = 0; i < exp; i++) {
        hasil *= base;
    }
    return hasil;
}

// 1B. Naif Rekursif — O(n)
function naifRekursif(base, exp) {
    if (exp === 0) return 1.0;
    return base * naifRekursif(base, exp - 1);
}

// 1C. Fast Exponentiation Iteratif — O(log n)
function fastIteratif(base, exp) {
    let hasil = 1.0;
    let b = base;
    let e = exp;
    while (e > 0) {
        if (e % 2 === 1) {
            hasil *= b;
        }
        b *= b;
        e = Math.floor(e / 2);
    }
    return hasil;
}

// 1D. Fast Exponentiation Rekursif — O(log n)
function fastRekursif(base, exp) {
    if (exp === 0) return 1.0;
    if (exp % 2 === 0) {
        const half = fastRekursif(base, exp / 2);
        return half * half;
    }
    return base * fastRekursif(base, exp - 1);
}

// ============================================================
// 2. INISIALISASI TOMBOL OPSI, STYLE HASIL, & LIBRARY CHART.JS
// ============================================================
function inisialisasiAplikasi() {
    // Tambahkan CSS khusus untuk state tombol aktif & wadah halaman output
    const styleTambahan = document.createElement("style");
    styleTambahan.textContent = `
        #sec_opsi button.opsi-aktif {
            background-color: #ff0291 !important;
            border: 3px solid #ffffff !important;
            box-shadow: 0 0 15px rgba(255, 255, 255, 0.85) !important;
            transform: scale(1.02);
        }
        #sec_hasil {
            display: none;
            max-width: 960px;
            margin: 25px auto;
            padding: 25px;
            background: rgba(24, 12, 30, 0.92);
            border: 2px solid #ff0291;
            border-radius: 14px;
            color: #ffffff;
            font-family: 'Franklin Gothic Medium', 'Arial Narrow', Arial, sans-serif;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6);
        }
        .ringkasan-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 12px;
            margin-bottom: 20px;
        }
        .kartu-info {
            background: rgba(160, 28, 114, 0.45);
            border: 1px solid rgba(255, 255, 255, 0.25);
            border-radius: 10px;
            padding: 12px;
            text-align: center;
        }
        .kartu-info span {
            display: block;
            font-size: 13px;
            color: #ffd1ec;
        }
        .kartu-info strong {
            font-size: 18px;
            color: #ffffff;
        }
        .wadah-grafik {
            background: #140b1a;
            padding: 16px;
            border-radius: 10px;
            margin-bottom: 22px;
            border: 1px solid rgba(255, 255, 255, 0.15);
        }
        .wadah-tabel {
            overflow-x: auto;
            margin-bottom: 20px;
        }
        .tabel-aka {
            width: 100%;
            border-collapse: collapse;
            text-align: center;
            font-size: 14px;
        }
        .tabel-aka th, .tabel-aka td {
            padding: 10px 12px;
            border: 1px solid rgba(255, 255, 255, 0.2);
        }
        .tabel-aka th {
            background-color: #a01c72;
            color: #ffffff;
        }
        .tabel-aka tr:nth-child(even) {
            background-color: rgba(255, 255, 255, 0.05);
        }
        .aksi-output {
            display: flex;
            flex-wrap: wrap;
            gap: 12px;
            justify-content: center;
        }
        .aksi-output button {
            padding: 12px 24px;
            font-size: 16px;
        }
    `;
    document.head.appendChild(styleTambahan);

    // Hubungkan klik pada 3 tombol pilihan algoritma (#itr, #rkr, #bth)
    const btnItr = document.getElementById("itr");
    const btnRkr = document.getElementById("rkr");
    const btnBth = document.getElementById("bth");

    function setTombolAktif(mode, tombolTerpilih) {
        modeAlgoritma = mode;
        [btnItr, btnRkr, btnBth].forEach(btn => {
            if (btn) btn.classList.remove("opsi-aktif");
        });
        if (tombolTerpilih) tombolTerpilih.classList.add("opsi-aktif");
    }

    if (btnItr) btnItr.addEventListener("click", () => setTombolAktif("itr", btnItr));
    if (btnRkr) btnRkr.addEventListener("click", () => setTombolAktif("rkr", btnRkr));
    if (btnBth) btnBth.addEventListener("click", () => setTombolAktif("bth", btnBth));

    // Tandai tombol perbandingan (#bth) sebagai aktif secara default
    setTombolAktif("bth", btnBth);

    // Buat section output di dalam <main> jika belum ada di HTML
    const mainEl = document.querySelector("main");
    if (mainEl && !document.getElementById("sec_hasil")) {
        const secHasil = document.createElement("div");
        secHasil.id = "sec_hasil";
        secHasil.innerHTML = `
            <h2 style="text-align:center; margin-top:0;">Hasil Analisis Kompleksitas: O(n) Naif vs O(log n) Fast</h2>
            <div class="ringkasan-grid" id="ringkasan-simulasi"></div>

            <div class="wadah-grafik">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:10px; flex-wrap:wrap; gap:8px;">
                    <strong>Kurva Pertumbuhan Waktu Eksekusi</strong>
                    <button type="button" id="btn-skala" style="padding:6px 14px; font-size:13px;">Skala Y: Logaritmik</button>
                </div>
                <canvas id="grafikRunningTime"></canvas>
            </div>

            <div class="wadah-tabel">
                <table class="tabel-aka">
                    <thead id="head-tabel-aka"></thead>
                    <tbody id="body-tabel-aka"></tbody>
                </table>
            </div>

            <div class="aksi-output">
                <button type="button" id="btn-kembali">← Kembali ke Input</button>
            </div>
        `;
        mainEl.appendChild(secHasil);

        document.getElementById("btn-kembali").addEventListener("click", kembaliKeInput);
        document.getElementById("btn-skala").addEventListener("click", toggleSkalaGrafik);
    }
}

// Muat Chart.js otomatis dari CDN jika belum terpasang di <head> index.html
function pastikanChartJS() {
    return new Promise((resolve) => {
        if (typeof window.Chart !== "undefined") {
            resolve(true);
            return;
        }
        const scriptChart = document.createElement("script");
        scriptChart.src = "https://cdn.jsdelivr.net/npm/chart.js";
        scriptChart.onload = () => resolve(true);
        scriptChart.onerror = () => resolve(false);
        document.head.appendChild(scriptChart);
    });
}

// ============================================================
// 3. PEMBACA FILE CSV KAGGLE (POTONGAN 60 KB AGAR ANTI-FREEZE)
// ============================================================
function bacaFileCSV() {
    const elemenFile = document.getElementById("file");
    const fileTerpilih = elemenFile.files[0];
    if (!fileTerpilih) return;

    // Ambil hanya 60 KB pertama agar dataset Kaggle (~150 MB) langsung terbaca instan
    const potonganFile = fileTerpilih.slice(0, 60000);
    const reader = new FileReader();

    reader.onload = function (e) {
        const baris = e.target.result.split(/\r?\n/);
        if (baris.length < 2) {
            alert("File CSV kosong atau format tidak sesuai.");
            return;
        }

        const header = baris[0].split(",");
        let indeksAmount = header.findIndex(
            col => col.replace(/"/g, "").trim().toLowerCase() === "amount"
        );

        // Fallback jika nama kolom bukan "Amount": cari kolom angka pertama dari belakang
        if (indeksAmount === -1) {
            const sampelKolom = baris[1].split(",");
            for (let c = sampelKolom.length - 1; c >= 0; c--) {
                const uji = parseFloat(sampelKolom[c].replace(/"/g, ""));
                if (!isNaN(uji) && uji > 0) {
                    indeksAmount = c;
                    break;
                }
            }
        }

        if (indeksAmount === -1) {
            alert("Kolom nominal transaksi ('Amount') tidak ditemukan pada file CSV.");
            return;
        }

        const dropdown = document.getElementById("nominal");
        dropdown.innerHTML = "";

        let jumlahMuat = 0;
        // Berhenti 1 baris sebelum akhir potongan agar baris yang terpotong di tengah tidak ikut terbaca
        for (let i = 1; i < baris.length - 1 && jumlahMuat < 100; i++) {
            const kolom = baris[i].split(",");
            if (kolom.length > indeksAmount) {
                const nilai = parseFloat(kolom[indeksAmount].replace(/"/g, "").trim());
                if (!isNaN(nilai) && nilai > 0) {
                    const opt = document.createElement("option");
                    opt.value = nilai;
                    opt.textContent = `Transaksi #${i} — $${nilai.toFixed(2)}`;
                    dropdown.appendChild(opt);
                    jumlahMuat++;
                }
            }
        }

        if (jumlahMuat > 0) {
            alert(`Berhasil memuat ${jumlahMuat} sampel transaksi dari CSV!`);
        } else {
            alert("Tidak ada nilai transaksi valid (> 0) yang ditemukan.");
        }
    };

    reader.readAsText(potonganFile);
}

// ============================================================
// 4. PENGUKURAN WAKTU EKSEKUSI & EKSEKUSI SIMULASI UTAMA
// ============================================================
function ukurRataRataMikrodetik(fn, base, n, jumlahUlang) {
    let hasil = 1.0;
    const t0 = performance.now();
    for (let u = 0; u < jumlahUlang; u++) {
        hasil = fn(base, n);
    }
    const t1 = performance.now();
    const rataRataUs = ((t1 - t0) * 1000) / jumlahUlang;
    return { hasil, waktuUs: rataRataUs };
}

function formatUang(nilai) {
    if (!isFinite(nilai)) return "Infinity (> 10³⁰⁸)";
    if (nilai >= 1e12) return `$${nilai.toExponential(2)}`;
    return `$${nilai.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

async function jalankanSimulasi() {
    const pokok = parseFloat(document.getElementById("nominal").value);
    const nMaks = parseInt(document.getElementById("n").value, 10);

    if (isNaN(pokok) || pokok <= 0) {
        alert("Silakan pilih nominal transaksi terlebih dahulu!");
        return;
    }
    if (isNaN(nMaks) || nMaks < 1) {
        alert("Masukkan ukuran input n berupa bilangan bulat minimal 1!");
        return;
    }

    // Susun titik uji bertingkat dari kecil (1, 10, ...) sampai nMaks
    const titikStandar = [1, 5, 10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 7500, 10000];
    const daftarN = titikStandar.filter(x => x < nMaks);
    if (nMaks > 10000) {
        daftarN.push(Math.floor(nMaks / 2));
    }
    daftarN.push(nMaks);

    const basis = 1 + SUKU_BUNGA;
    const labelN = [];
    const dataNaifIter = [];
    const dataNaifRek = [];
    const dataFastIter = [];
    const dataFastRek = [];

    const thead = document.getElementById("head-tabel-aka");
    const tbody = document.getElementById("body-tabel-aka");
    tbody.innerHTML = "";

    // Atur kolom header tabel sesuai mode yang dipilih user
    let headerHTML = `<tr><th>Periode (n)</th><th>Tagihan Akhir</th>`;
    if (modeAlgoritma === "itr" || modeAlgoritma === "bth") {
        headerHTML += `<th>Naif Iteratif — O(n) (µs)</th><th>Fast Iteratif — O(log n) (µs)</th>`;
    }
    if (modeAlgoritma === "rkr" || modeAlgoritma === "bth") {
        headerHTML += `<th>Naif Rekursif — O(n) (µs)</th><th>Fast Rekursif — O(log n) (µs)</th>`;
    }
    headerHTML += `</tr>`;
    thead.innerHTML = headerHTML;

    // Jalankan pengukuran pada setiap titik n
    daftarN.forEach(n => {
        labelN.push(n);

        // Sesuaikan jumlah pengulangan per titik n agar akurat tanpa membuat browser hang jika n sangat besar
        const ulang = n <= 1000 ? 3000 : (n <= 10000 ? 1000 : 100);
        let faktorBunga = 1.0;

        let teksNaifIter = "-";
        let teksFastIter = "-";
        let teksNaifRek = "-";
        let teksFastRek = "-";

        if (modeAlgoritma === "itr" || modeAlgoritma === "bth") {
            const rNaifIter = ukurRataRataMikrodetik(naifIteratif, basis, n, ulang);
            const rFastIter = ukurRataRataMikrodetik(fastIteratif, basis, n, ulang);

            dataNaifIter.push(rNaifIter.waktuUs);
            dataFastIter.push(rFastIter.waktuUs);

            teksNaifIter = rNaifIter.waktuUs.toFixed(3);
            teksFastIter = rFastIter.waktuUs.toFixed(3);
            faktorBunga = rFastIter.hasil;
        }

        if (modeAlgoritma === "rkr" || modeAlgoritma === "bth") {
            const rFastRek = ukurRataRataMikrodetik(fastRekursif, basis, n, ulang);
            dataFastRek.push(rFastRek.waktuUs);
            teksFastRek = rFastRek.waktuUs.toFixed(3);
            faktorBunga = rFastRek.hasil;

            if (n <= BATAS_STACK_NAIF) {
                try {
                    const rNaifRek = ukurRataRataMikrodetik(naifRekursif, basis, n, ulang);
                    dataNaifRek.push(rNaifRek.waktuUs);
                    teksNaifRek = rNaifRek.waktuUs.toFixed(3);
                } catch (err) {
                    dataNaifRek.push(null);
                    teksNaifRek = "Stack Overflow";
                }
            } else {
                dataNaifRek.push(null);
                teksNaifRek = "Stack Limit (>5.000)";
            }
        }

        const totalTagihan = pokok * faktorBunga;

        let rowHTML = `<tr><td><strong>${n.toLocaleString()}</strong></td><td>${formatUang(totalTagihan)}</td>`;
        if (modeAlgoritma === "itr" || modeAlgoritma === "bth") {
            rowHTML += `<td>${teksNaifIter}</td><td>${teksFastIter}</td>`;
        }
        if (modeAlgoritma === "rkr" || modeAlgoritma === "bth") {
            rowHTML += `<td>${teksNaifRek}</td><td>${teksFastRek}</td>`;
        }
        rowHTML += `</tr>`;
        tbody.innerHTML += rowHTML;
    });

    // Isi kartu ringkasan di bagian atas hasil
    const namaMode = {
        itr: "Iteratif: O(n) vs O(log n)",
        rkr: "Rekursif: O(n) vs O(log n)",
        bth: "Semua Varian (Iteratif & Rekursif)"
    }[modeAlgoritma];

    document.getElementById("ringkasan-simulasi").innerHTML = `
        <div class="kartu-info"><span>Nominal Transaksi (P)</span><strong>$${pokok.toFixed(2)}</strong></div>
        <div class="kartu-info"><span>Suku Bunga (r)</span><strong>${(SUKU_BUNGA * 100).toFixed(0)}% / periode</strong></div>
        <div class="kartu-info"><span>Periode Maksimal (n)</span><strong>${nMaks.toLocaleString()}</strong></div>
        <div class="kartu-info"><span>Mode Analisis</span><strong>${namaMode}</strong></div>
    `;

    // Simpan data untuk fitur toggle skala grafik
    dataHasilTerakhir = { labelN, dataNaifIter, dataNaifRek, dataFastIter, dataFastRek };

    // Pindah tampilan ke halaman hasil
    document.getElementById("sec_data").style.display = "none";
    document.getElementById("sec_opsi").style.display = "none";
    document.getElementById("sec_n").style.display = "none";
    document.getElementById("sec_hasil").style.display = "block";
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Muat Chart.js lalu gambar grafik
    const chartSiap = await pastikanChartJS();
    if (chartSiap) {
        renderGrafik();
    } else {
        document.querySelector(".wadah-grafik").innerHTML =
            "<p style='text-align:center; color:#ffb3d9;'>Grafik membutuhkan koneksi internet untuk memuat Chart.js, namun tabel perhitungan di bawah sudah siap digunakan.</p>";
    }
}

// ============================================================
// 5. RENDER GRAFIK CHART.JS & NAVIGASI KEMBALI
// ============================================================
function renderGrafik() {
    if (!dataHasilTerakhir || typeof window.Chart === "undefined") return;

    const ctx = document.getElementById("grafikRunningTime").getContext("2d");
    if (chartInstance) chartInstance.destroy();

    const { labelN, dataNaifIter, dataNaifRek, dataFastIter, dataFastRek } = dataHasilTerakhir;
    const datasets = [];

    if (modeAlgoritma === "itr" || modeAlgoritma === "bth") {
        datasets.push(
            {
                label: "Naif Iteratif — O(n)",
                data: dataNaifIter,
                borderColor: "#ff2a6d",
                backgroundColor: "rgba(255, 42, 109, 0.2)",
                borderWidth: 3,
                tension: 0.2
            },
            {
                label: "Fast Iteratif — O(log n)",
                data: dataFastIter,
                borderColor: "#05ffa1",
                backgroundColor: "rgba(5, 255, 161, 0.2)",
                borderWidth: 3,
                tension: 0.2
            }
        );
    }

    if (modeAlgoritma === "rkr" || modeAlgoritma === "bth") {
        datasets.push(
            {
                label: "Naif Rekursif — O(n)",
                data: dataNaifRek,
                borderColor: "#ffbe0b",
                backgroundColor: "rgba(255, 190, 11, 0.2)",
                borderWidth: 3,
                borderDash: [6, 4],
                tension: 0.2
            },
            {
                label: "Fast Rekursif — O(log n)",
                data: dataFastRek,
                borderColor: "#00d4ff",
                backgroundColor: "rgba(0, 212, 255, 0.2)",
                borderWidth: 3,
                borderDash: [6, 4],
                tension: 0.2
            }
        );
    }

    chartInstance = new Chart(ctx, {
        type: "line",
        data: { labels: labelN, datasets },
        options: {
            responsive: true,
            plugins: {
                legend: { labels: { color: "#ffffff", font: { size: 13 } } }
            },
            scales: {
                x: {
                    title: { display: true, text: "Ukuran Input (n)", color: "#ffffff" },
                    ticks: { color: "#ffffff" },
                    grid: { color: "rgba(255,255,255,0.12)" }
                },
                y: {
                    type: skalaLogaritmik ? "logarithmic" : "linear",
                    title: {
                        display: true,
                        text: `Rata-rata Waktu Eksekusi (µs) [${skalaLogaritmik ? "Skala Log" : "Skala Linear"}]`,
                        color: "#ffffff"
                    },
                    ticks: { color: "#ffffff" },
                    grid: { color: "rgba(255,255,255,0.12)" }
                }
            }
        }
    });
}

function toggleSkalaGrafik() {
    skalaLogaritmik = !skalaLogaritmik;
    document.getElementById("btn-skala").textContent =
        `Skala Y: ${skalaLogaritmik ? "Logaritmik" : "Linear"}`;
    renderGrafik();
}

function kembaliKeInput() {
    document.getElementById("sec_hasil").style.display = "none";
    document.getElementById("sec_data").style.display = "";
    document.getElementById("sec_opsi").style.display = "";
    document.getElementById("sec_n").style.display = "";
}

// Jalankan inisialisasi saat halaman siap
if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inisialisasiAplikasi);
} else {
    inisialisasiAplikasi();
}


function spawnEfekPartikel(pusatX, pusatY, isReverse) {
    const warnaList = ["#ff0291", "#ff9100", "#00d4ff", "#e878ff", "#ffffff"];

    // 1. Shockwave
    const gelombang = document.createElement("div");
    gelombang.className = isReverse ? "shockwave-reverse" : "shockwave";
    gelombang.style.left = `${pusatX}px`;
    gelombang.style.top = `${pusatY}px`;
    document.body.appendChild(gelombang);
    setTimeout(() => gelombang.remove(), 700);

    // 2. 45 Partikel
    for (let i = 0; i < 45; i++) {
        const p = document.createElement("div");
        p.className = isReverse ? "partikel-reverse" : "partikel-ledakan";

        const sudut = Math.random() * Math.PI * 2;
        const jarak = 120 + Math.random() * 380;
        const ukuran = 6 + Math.random() * 14;
        const warna = warnaList[Math.floor(Math.random() * warnaList.length)];

        p.style.left = `${pusatX}px`;
        p.style.top = `${pusatY}px`;
        p.style.width = `${ukuran}px`;
        p.style.height = `${ukuran}px`;
        p.style.backgroundColor = warna;
        p.style.boxShadow = `0 0 12px ${warna}`;
        p.style.setProperty("--tx", `${Math.cos(sudut) * jarak}px`);
        p.style.setProperty("--ty", `${Math.sin(sudut) * jarak}px`);

        document.body.appendChild(p);
        setTimeout(() => p.remove(), 700);
    }
}

function masukKeAplikasi() {
    const landing = document.getElementById("landing-page");
    const btnMasuk = document.getElementById("btn-masuk");
    if (!landing || !btnMasuk) return;

    const rect = btnMasuk.getBoundingClientRect();
    spawnEfekPartikel(rect.left + rect.width / 2, rect.top + rect.height / 2, false);

    landing.classList.remove("rewind");
    landing.classList.add("meledak");
    setTimeout(() => { landing.style.display = "none"; }, 650);
}

function kembaliKeLanding() {
    const landing = document.getElementById("landing-page");
    const btnMasuk = document.getElementById("btn-masuk");
    if (!landing || !btnMasuk) return;

    landing.classList.remove("meledak");
    landing.style.display = "flex";
    void landing.offsetWidth;
    landing.classList.add("rewind");

    const rect = btnMasuk.getBoundingClientRect();
    spawnEfekPartikel(rect.left + rect.width / 2, rect.top + rect.height / 2, true);

    setTimeout(() => { landing.classList.remove("rewind"); }, 700);
}
