const GAS_URL = "https://script.google.com/macros/s/AKfycbwrlsqrGYDso6-6etIxiD_KkYBnhxodSsLR7fFpaCp9Zkm4Gy3dS8BZetXO-btVwgDNPA/exec";
const PIN_RAHASIA = "998877";

let oldK = JSON.parse(localStorage.getItem('keuangan'));
let keuangan = oldK ? (oldK.total !== undefined ? oldK : { total: (oldK.cash || 0) + (oldK.atm || 0) }) : { total: 0 };
let riwayat = JSON.parse(localStorage.getItem('riwayatClean')) || [];
let tugas = JSON.parse(localStorage.getItem('tugasPro')) || [];
let cicilan = JSON.parse(localStorage.getItem('cicilanPro')) || [];
let akunPenting = JSON.parse(localStorage.getItem('akunPenting')) || [];
let joki = JSON.parse(localStorage.getItem('jokiPro')) || [];
let jokiLogOmset = JSON.parse(localStorage.getItem('jokiLogOmsetPro')) || [];
let catatanKilat = JSON.parse(localStorage.getItem('catatanKilatPro')) || [];

let chartInstance = null;
let kasFilter = 'all';
let revealedPasswords = {};

let currentTheme = localStorage.getItem('theme_pastel_v1') || 'pastel';
document.body.setAttribute('data-theme', currentTheme);
updateThemeIcon();

function updateThemeIcon() {
  const icon = document.getElementById('theme-icon');
  if (icon) icon.className = currentTheme === 'dark' ? 'fa-solid fa-sun text-amber-300' : 'fa-solid fa-moon';
}

function toggleTheme() {
  currentTheme = currentTheme === 'pastel' ? 'dark' : 'pastel';
  document.body.setAttribute('data-theme', currentTheme);
  localStorage.setItem('theme_pastel_v1', currentTheme);
  updateThemeIcon();
  renderChart();
}

function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const toast = document.createElement('div');
  const icon = type === 'success' ? 'fa-circle-check text-emerald-500' : type === 'error' ? 'fa-circle-exclamation text-rose-500' : 'fa-circle-info text-sky-500';
  toast.className = 'glass-card px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-bold animate-pop pointer-events-auto';
  toast.innerHTML = `<i class="fa-solid ${icon} text-sm"></i><span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-6px)';
    toast.style.transition = 'all 0.25s ease';
    setTimeout(() => toast.remove(), 260);
  }, 3000);
}

function copyText(txt) {
  navigator.clipboard.writeText(txt).then(() => showToast('Disalin: ' + txt, 'info'));
}

setInterval(() => {
  const clockEl = document.getElementById('live-clock');
  if (clockEl) {
    clockEl.innerText = new Date().toLocaleDateString('id-ID', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    }) + " WITA";
  }
}, 1000);

function toggleAddMenu() { document.getElementById('fab-menu').classList.toggle('hidden'); }
function openTelegramGuide() { document.getElementById('tg-guide-modal').classList.remove('hidden'); }
function closeTelegramGuide() { document.getElementById('tg-guide-modal').classList.add('hidden'); }

function nav(sectionId) {
  document.querySelectorAll('.content-section').forEach(sec => sec.classList.add('hidden'));
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(btn => btn.classList.remove('active-nav'));

  const targetSec = document.getElementById(`sec-${sectionId}`);
  if (targetSec) targetSec.classList.remove('hidden');

  document.querySelectorAll(`[data-nav="${sectionId}"]`).forEach(el => {
    if (el.classList.contains('nav-item')) el.classList.add('active');
    if (el.classList.contains('nav-btn')) el.classList.add('active-nav');
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });
  updateUI();
}

function formatRupiah(angka) {
  return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(angka || 0);
}

function getCountdownBadge(dateStr) {
  if (!dateStr) return { text: 'Tanpa Tanggal', cls: 'badge-mint' };
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const parts = String(dateStr).split('-').map(Number);
  if (parts.length !== 3) return { text: dateStr, cls: 'badge-mint' };
  const target = new Date(parts[0], parts[1] - 1, parts[2]);
  const diff = Math.round((target - today) / 86400000);
  if (diff < 0) return { text: `Terlambat ${Math.abs(diff)} hari`, cls: 'bg-rose-500/20 text-rose-500' };
  if (diff === 0) return { text: 'HARI INI', cls: 'bg-amber-500/20 text-amber-500 animate-pulse' };
  if (diff === 1) return { text: 'Besok (H-1)', cls: 'badge-peach' };
  if (diff <= 3) return { text: `H-${diff}`, cls: 'badge-peach' };
  return { text: `${diff} hari lagi`, cls: 'badge-mint' };
}

async function sendToBackend(payload, btnElement, loadingText, defaultText) {
  if (btnElement) { btnElement.innerText = loadingText; btnElement.disabled = true; }
  setCloudStatus('syncing');
  try {
    await fetch(GAS_URL, {
      method: 'POST',
      mode: 'no-cors',
      body: JSON.stringify(payload),
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }
    });
    setCloudStatus('online');
  } catch (err) {
    console.error('Gagal kirim ke backend:', err);
    setCloudStatus('offline');
  }
  if (btnElement) { btnElement.innerText = defaultText; btnElement.disabled = false; }
}

function setCloudStatus(state) {
  const dot = document.getElementById('cloud-status-dot');
  const text = document.getElementById('cloud-status-text');
  if (!dot || !text) return;
  if (state === 'syncing') {
    dot.className = 'w-2 h-2 rounded-full bg-amber-400 animate-ping';
    text.innerText = 'Menyinkronkan...';
  } else if (state === 'offline') {
    dot.className = 'w-2 h-2 rounded-full bg-rose-500';
    text.innerText = 'Mode Lokal';
  } else {
    dot.className = 'w-2 h-2 rounded-full bg-emerald-400 animate-pulse';
    text.innerText = 'Cloud Terhubung';
  }
}

function openModalDirect(type) {
  openModal(type, true);
}

function openModal(type, skipToggle = false) {
  if (!skipToggle) {
    const fab = document.getElementById('fab-menu');
    if (fab && !fab.classList.contains('hidden')) toggleAddMenu();
  }
  const container = document.getElementById('modal-container');
  const content = document.getElementById('modal-content');
  container.classList.remove('hidden');

  const headerHtml = (title, subtitle) => `
    <div class="flex justify-between items-start mb-5">
      <div>
        <h3 class="font-extrabold text-lg">${title}</h3>
        <p class="text-xs text-muted">${subtitle}</p>
      </div>
      <button onclick="closeModal()" class="modal-close-btn w-8 h-8 flex items-center justify-center rounded-full">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>`;

  if (type === 'modal-joki') {
    content.innerHTML = headerHtml('Tambah Project MENTIKDEV', 'Catat proyek klien, kontak WA, dan deadline') + `
      <label class="block text-xs font-bold text-muted mb-1">Nama Pelanggan / Proyek</label>
      <input type="text" id="f-nama-j" class="input-clean mb-3" placeholder="Cth: Web Undangan - Budi">
      <label class="block text-xs font-bold text-muted mb-1">No WhatsApp Klien (Opsional)</label>
      <input type="text" id="f-wa-j" class="input-clean mb-3" placeholder="Cth: 628123456789">
      <label class="block text-xs font-bold text-muted mb-1">Deadline Pengerjaan</label>
      <input type="date" id="f-deadline-j" class="input-clean mb-3">
      <label class="block text-xs font-bold text-muted mb-1">Fee Deal (Rp)</label>
      <input type="number" id="f-biaya-j" class="input-clean mb-5" placeholder="Cth: 250000">
      <button onclick="saveJoki()" class="btn-clean btn-primary w-full">Simpan Project MENTIKDEV</button>`;
  } else if (type === 'modal-tugas') {
    content.innerHTML = headerHtml('Tambah Tugas Uniska', 'Catat tugas mata kuliah dan batas waktu') + `
      <label class="block text-xs font-bold text-muted mb-1">Judul Tugas</label>
      <input type="text" id="f-nama-t" class="input-clean mb-3" placeholder="Cth: Laporan Praktikum Modul 3">
      <label class="block text-xs font-bold text-muted mb-1">Mata Kuliah</label>
      <input type="text" id="f-matkul-t" class="input-clean mb-3" placeholder="Cth: Pengolahan Citra">
      <label class="block text-xs font-bold text-muted mb-1">Batas Pengumpulan</label>
      <input type="date" id="f-deadline-t" class="input-clean mb-5">
      <button onclick="saveTugas()" class="btn-clean btn-primary w-full">Simpan Tugas</button>`;
  } else if (type === 'modal-tagihan') {
    content.innerHTML = headerHtml('Tambah Tagihan Pribadi', 'Catat nominal dan tanggal jatuh tempo') + `
      <label class="block text-xs font-bold text-muted mb-1">Nama Tagihan</label>
      <input type="text" id="f-nama-c" class="input-clean mb-3" placeholder="Cth: WiFi / Kos / Listrik">
      <label class="block text-xs font-bold text-muted mb-1">Jumlah (Rp)</label>
      <input type="number" id="f-jumlah-c" class="input-clean mb-3" placeholder="Cth: 150000">
      <label class="block text-xs font-bold text-muted mb-1">Jatuh Tempo</label>
      <input type="date" id="f-deadline-c" class="input-clean mb-5">
      <button onclick="saveCicilan()" class="btn-clean btn-primary w-full">Simpan Tagihan</button>`;
  } else if (type === 'modal-pribadi') {
    content.innerHTML = headerHtml('Catat Keuangan', 'Rekam pemasukan atau pengeluaran baru') + `
      <label class="block text-xs font-bold text-muted mb-1">Jenis Transaksi</label>
      <select id="f-jenis-p" class="input-clean mb-3">
        <option value="masuk">Pemasukan (+)</option>
        <option value="keluar">Pengeluaran (-)</option>
      </select>
      <label class="block text-xs font-bold text-muted mb-1">Nominal (Rp)</label>
      <input type="number" id="f-nominal-p" class="input-clean mb-3" placeholder="Cth: 50000">
      <label class="block text-xs font-bold text-muted mb-1">Keterangan</label>
      <input type="text" id="f-ket-p" class="input-clean mb-5" placeholder="Cth: Beli bensin / Fee project">
      <button onclick="saveKas()" class="btn-clean btn-primary w-full">Simpan Keuangan</button>`;
  }
}

function closeModal() { document.getElementById('modal-container').classList.add('hidden'); }

function saveJoki() {
  const nama = document.getElementById('f-nama-j').value.trim();
  const wa = document.getElementById('f-wa-j').value.trim() || "628";
  const deadline = document.getElementById('f-deadline-j').value;
  const biaya = parseInt(document.getElementById('f-biaya-j').value) || 0;
  if (!nama || !deadline || !biaya) return showToast("Lengkapi nama, deadline, dan fee proyek!", "error");

  const newData = { id: "JK-" + Date.now(), nama, deadline, biaya, wa, email: "lifemanager17@gmail.com", status: "Proses" };
  joki.push(newData);
  simpanData(); closeModal(); updateUI();
  showToast("Proyek MENTIKDEV ditambahkan");
  sendToBackend({ action: "addJoki", ...newData });
}

function saveTugas() {
  const namaTugas = document.getElementById('f-nama-t').value.trim();
  const matkul = document.getElementById('f-matkul-t').value.trim();
  const deadline = document.getElementById('f-deadline-t').value;
  if (!namaTugas || !deadline) return showToast("Lengkapi judul tugas dan deadline!", "error");

  const newData = { id: "TGS-" + Date.now(), namaTugas, matkul, deadline, tipe: "Individu", email: "lifemanager17@gmail.com", status: "Belum Selesai" };
  tugas.push(newData);
  simpanData(); closeModal(); updateUI();
  showToast("Tugas kuliah ditambahkan");
  sendToBackend({ action: "addTugas", ...newData });
}

function saveCicilan() {
  const nama = document.getElementById('f-nama-c').value.trim();
  const jumlah = parseInt(document.getElementById('f-jumlah-c').value) || 0;
  const tanggalFull = document.getElementById('f-deadline-c').value;
  if (!nama || !tanggalFull || !jumlah) return showToast("Lengkapi nama tagihan, nominal, dan tanggal!", "error");

  const newData = { id: "ID-" + Date.now(), nama, jumlah, tanggalFull, email: "lifemanager17@gmail.com", status: "Belum Bayar" };
  cicilan.push(newData);
  simpanData(); closeModal(); updateUI();
  showToast("Tagihan baru ditambahkan");
  sendToBackend({ action: "addTagihan", ...newData });
}

function saveKas() {
  const nominal = parseInt(document.getElementById('f-nominal-p').value) || 0;
  const jenis = document.getElementById('f-jenis-p').value;
  const ket = document.getElementById('f-ket-p').value.trim() || (jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran');
  if (!nominal) return showToast("Masukkan nominal yang valid!", "error");

  const now = new Date();
  const tgl = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  const wkt = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const id = "KAS-" + Date.now();

  keuangan.total = (jenis === 'masuk') ? keuangan.total + nominal : keuangan.total - nominal;
  riwayat.unshift({ id, jenis, nominal, ket, tanggal: tgl, waktu: wkt });
  simpanData(); closeModal(); updateUI();
  showToast(`${jenis === 'masuk' ? 'Pemasukan' : 'Pengeluaran'} ${formatRupiah(nominal)} dicatat`);

  sendToBackend({
    action: "addKas",
    id,
    tanggal: tgl,
    waktu: wkt,
    jenis: (jenis === 'masuk') ? "Pemasukan (+)" : "Pengeluaran (-)",
    nominal,
    keterangan: ket
  });
}

async function hapusTransaksiKas(id) {
  if (!confirm("Hapus transaksi keuangan ini?")) return;
  const idx = riwayat.findIndex(r => r.id === id);
  if (idx === -1) return;
  const item = riwayat[idx];
  keuangan.total = item.jenis === 'masuk' ? keuangan.total - item.nominal : keuangan.total + item.nominal;
  riwayat.splice(idx, 1);
  simpanData(); updateUI();
  showToast("Transaksi dihapus", "info");
  if (id) await sendToBackend({ action: "delete", tipe: "kas", id });
}

document.getElementById('form-catatan').addEventListener('submit', function(e) {
  e.preventDefault();
  const val = document.getElementById('input-catatan').value.trim();
  if (!val) return;
  catatanKilat.unshift({ isi: val, waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) });
  simpanData(); this.reset(); updateUI();
  showToast("Catatan disimpan");
});

function hapusCatatan(index) {
  catatanKilat.splice(index, 1);
  simpanData(); updateUI();
}

async function clearAllKeuangan() {
  if (confirm("Yakin hapus semua data keuangan? (Data lama otomatis di-backup di Spreadsheet)")) {
    riwayat = []; keuangan.total = 0; simpanData(); updateUI();
    showToast("Semua data keuangan direset", "info");
    await sendToBackend({ action: "clearAll", tipe: "kas" });
  }
}
async function clearAllJoki() {
  if (confirm("Yakin hapus semua data MENTIKDEV?")) {
    joki = []; jokiLogOmset = []; simpanData(); updateUI();
    showToast("Data MENTIKDEV direset", "info");
    await sendToBackend({ action: "clearAll", tipe: "joki" });
  }
}
async function clearAllTugas() {
  if (confirm("Yakin hapus semua tugas Uniska?")) {
    tugas = []; simpanData(); updateUI();
    showToast("Daftar tugas direset", "info");
    await sendToBackend({ action: "clearAll", tipe: "tugas" });
  }
}
async function clearAllCicilan() {
  if (confirm("Yakin hapus semua kartu tagihan?")) {
    cicilan = []; simpanData(); updateUI();
    showToast("Daftar tagihan direset", "info");
    await sendToBackend({ action: "clearAll", tipe: "tagihan" });
  }
}

async function selesaikanJoki(i) {
  if (!confirm("Selesaikan Project MENTIKDEV?")) return;
  const item = joki[i];
  jokiLogOmset.unshift({ ...item, tanggal: new Date().toLocaleDateString('id-ID'), waktu: new Date().toLocaleTimeString('id-ID') });
  joki.splice(i, 1);
  simpanData(); updateUI();
  showToast(`Proyek selesai! Omset ${formatRupiah(item.biaya)} diamankan`);
  await sendToBackend({ action: "selesai", tipe: "joki", id: item.id });
}

async function selesaikanTugas(i) {
  if (!confirm("Tandai Tugas Selesai?")) return;
  const targetId = tugas[i].id;
  tugas.splice(i, 1);
  simpanData(); updateUI();
  showToast("Tugas ditandai selesai");
  await sendToBackend({ action: "selesai", tipe: "tugas", id: targetId });
}

async function bayarTagihan(i) {
  if (!confirm("Tandai Tagihan Lunas?")) return;
  const targetId = cicilan[i].id;
  cicilan.splice(i, 1);
  simpanData(); updateUI();
  showToast("Tagihan ditandai lunas");
  await sendToBackend({ action: "selesai", tipe: "tagihan", id: targetId });
}

function buildUnifiedFeed() {
  const feed = document.getElementById('unified-feed');
  if (!feed) return;
  feed.innerHTML = '';
  let all = [];
  joki.forEach((j, i) => all.push({ ...j, type: 'joki', label: 'MENTIKDEV', title: j.nama, d: j.deadline, index: i }));
  tugas.forEach((t, i) => all.push({ ...t, type: 'tugas', label: 'TUGAS', title: t.namaTugas, d: t.deadline, index: i }));
  cicilan.forEach((c, i) => all.push({ ...c, type: 'tagihan', label: 'TAGIHAN', title: c.nama, d: c.tanggalFull, index: i }));
  all.sort((a, b) => new Date(a.d) - new Date(b.d));

  if (all.length === 0) {
    feed.innerHTML = `<div class="quick-option-btn p-6 rounded-2xl text-center"><p class="text-xs text-muted italic">Semua target tercapai. Tidak ada deadline terdekat.</p></div>`;
    return;
  }

  all.slice(0, 6).forEach(item => {
    const date = new Date(item.d).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
    const cd = getCountdownBadge(item.d);
    const borderClass = item.type === 'joki' ? 'border-l-orange-400' : item.type === 'tugas' ? 'border-l-emerald-400' : 'border-l-violet-400';
    feed.innerHTML += `
      <div class="quick-option-btn p-4 rounded-2xl flex justify-between items-center gap-3 border-l-4 ${borderClass}">
        <div class="min-w-0 flex-1">
          <div class="flex flex-wrap items-center gap-2 mb-1">
            <span class="priority-tag tag-${item.type}">${item.label}</span>
            <span class="priority-tag ${cd.cls}">${cd.text}</span>
            <span class="text-[11px] font-semibold text-muted"><i class="fa-regular fa-calendar mr-1"></i>${date}</span>
          </div>
          <p class="text-sm font-extrabold uppercase truncate">${item.title}</p>
        </div>
        <button onclick="selesaikanFeed('${item.type}', ${item.index})" class="w-9 h-9 shrink-0 rounded-xl badge-mint hover:scale-110 flex items-center justify-center text-sm font-bold transition" title="Tandai Selesai">
          <i class="fa-solid fa-check"></i>
        </button>
      </div>`;
  });
}

function selesaikanFeed(type, index) {
  if (type === 'joki') selesaikanJoki(index);
  else if (type === 'tugas') selesaikanTugas(index);
  else if (type === 'tagihan') bayarTagihan(index);
}

function simpanData() {
  localStorage.setItem('keuangan', JSON.stringify(keuangan));
  localStorage.setItem('riwayatClean', JSON.stringify(riwayat));
  localStorage.setItem('tugasPro', JSON.stringify(tugas));
  localStorage.setItem('cicilanPro', JSON.stringify(cicilan));
  localStorage.setItem('jokiPro', JSON.stringify(joki));
  localStorage.setItem('jokiLogOmsetPro', JSON.stringify(jokiLogOmset));
  localStorage.setItem('catatanKilatPro', JSON.stringify(catatanKilat));
  localStorage.setItem('akunPenting', JSON.stringify(akunPenting));
}

function updateUI() {
  joki.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
  tugas.sort((a, b) => new Date(a.deadline) - new Date(b.deadline));
  cicilan.sort((a, b) => new Date(a.tanggalFull) - new Date(b.tanggalFull));

  const totalMasuk = riwayat.filter(r => r.jenis === 'masuk').reduce((a, b) => a + (Number(b.nominal) || 0), 0);
  const totalKeluar = riwayat.filter(r => r.jenis === 'keluar').reduce((a, b) => a + (Number(b.nominal) || 0), 0);

  const elKas = document.getElementById('total-kas-pribadi');
  if (elKas) elKas.innerText = formatRupiah(keuangan.total);
  const elKasMasuk = document.getElementById('total-kas-masuk');
  if (elKasMasuk) elKasMasuk.innerText = '+' + formatRupiah(totalMasuk);
  const elKasKeluar = document.getElementById('total-kas-keluar');
  if (elKasKeluar) elKasKeluar.innerText = '-' + formatRupiah(totalKeluar);

  const elDashSaldo = document.getElementById('dash-saldo-preview');
  if (elDashSaldo) elDashSaldo.innerText = formatRupiah(keuangan.total);
  const elDashMasuk = document.getElementById('dash-masuk-preview');
  if (elDashMasuk) elDashMasuk.innerText = '+' + formatRupiah(totalMasuk);
  const elDashKeluar = document.getElementById('dash-keluar-preview');
  if (elDashKeluar) elDashKeluar.innerText = '-' + formatRupiah(totalKeluar);

  const sumFlow = totalMasuk + totalKeluar;
  const pctMasuk = sumFlow > 0 ? Math.round((totalMasuk / sumFlow) * 100) : 50;
  const pctKeluar = sumFlow > 0 ? 100 - pctMasuk : 50;
  const barMasuk = document.getElementById('cashflow-bar-masuk');
  const barKeluar = document.getElementById('cashflow-bar-keluar');
  const ratioTxt = document.getElementById('cashflow-ratio-text');
  if (barMasuk) barMasuk.style.width = pctMasuk + '%';
  if (barKeluar) barKeluar.style.width = pctKeluar + '%';
  if (ratioTxt) ratioTxt.innerText = `${pctMasuk}% Masuk • ${pctKeluar}% Keluar`;

  const elJoki = document.getElementById('count-joki');
  if (elJoki) elJoki.innerText = joki.length + " Proyek";
  const feeJoki = joki.reduce((a, b) => a + (Number(b.biaya) || 0), 0);
  const elFeeJoki = document.getElementById('fee-joki-preview');
  if (elFeeJoki) elFeeJoki.innerText = "Potensi: " + formatRupiah(feeJoki);

  const elTugas = document.getElementById('count-tugas');
  if (elTugas) elTugas.innerText = tugas.length + " Tugas";
  const elNextTugas = document.getElementById('next-tugas-preview');
  if (elNextTugas) {
    elNextTugas.innerText = tugas.length > 0 ? `Terdekat: ${getCountdownBadge(tugas[0].deadline).text}` : "Tidak ada deadline";
  }

  const elTagihan = document.getElementById('count-tagihan');
  if (elTagihan) elTagihan.innerText = cicilan.length + " Tagihan";
  const totalTagihan = cicilan.reduce((a, b) => a + (Number(b.jumlah) || 0), 0);
  const elTotalTagihan = document.getElementById('total-tagihan-preview');
  if (elTotalTagihan) elTotalTagihan.innerText = "Total: " + formatRupiah(totalTagihan);

  buildUnifiedFeed();
  renderListKas();
  renderListJoki();
  renderListTugasDanCicilan();
  renderChart();
  renderTableAkun();

  const lc = document.getElementById('list-catatan');
  if (lc) {
    lc.innerHTML = catatanKilat.length === 0 ? '<p class="text-xs text-muted italic mt-1">Belum ada catatan cepat.</p>' : '';
    catatanKilat.forEach((c, i) => {
      lc.innerHTML += `
        <li class="flex justify-between items-start quick-option-btn p-3 rounded-xl gap-2">
          <div class="flex-1 min-w-0">
            <p class="text-xs font-semibold break-words">${c.isi}</p>
            <p class="text-[10px] text-muted mt-0.5">${c.waktu}</p>
          </div>
          <div class="flex items-center gap-1 shrink-0">
            <button onclick="copyText('${c.isi.replace(/'/g, "\\'")}')" class="text-muted hover:text-emerald-500 p-1" title="Salin">
              <i class="fa-regular fa-copy text-xs"></i>
            </button>
            <button onclick="hapusCatatan(${i})" class="text-muted hover:text-rose-500 p-1" title="Hapus">
              <i class="fa-solid fa-xmark text-xs"></i>
            </button>
          </div>
        </li>`;
    });
  }
}

function setKasFilter(mode) {
  kasFilter = mode;
  ['all', 'masuk', 'keluar'].forEach(m => {
    const btn = document.getElementById(`filter-kas-${m}`);
    if (btn) btn.classList.toggle('active-filter', m === mode);
  });
  renderListKas();
}

function renderListKas() {
  const list = document.getElementById('list-riwayat');
  if (!list) return;
  const query = (document.getElementById('search-kas')?.value || '').toLowerCase().trim();

  const filtered = riwayat.filter(r => {
    const matchType = kasFilter === 'all' || r.jenis === kasFilter;
    const matchQuery = !query || String(r.ket || '').toLowerCase().includes(query) || String(r.tanggal || '').includes(query);
    return matchType && matchQuery;
  });

  list.innerHTML = '';
  if (filtered.length === 0) {
    list.innerHTML = '<div class="quick-option-btn p-6 rounded-2xl text-center"><p class="text-xs text-muted italic">Tidak ada riwayat transaksi keuangan yang cocok.</p></div>';
    return;
  }

  filtered.slice(0, 40).forEach(r => {
    const isMasuk = r.jenis === 'masuk';
    list.innerHTML += `
      <li class="quick-option-btn p-4 rounded-2xl text-xs flex justify-between items-center gap-3 border-l-4 ${isMasuk ? 'border-l-emerald-400' : 'border-l-orange-400'}">
        <div class="flex items-center gap-3 min-w-0">
          <span class="w-9 h-9 shrink-0 rounded-xl ${isMasuk ? 'badge-mint' : 'badge-peach'} flex items-center justify-center text-sm">
            <i class="fa-solid ${isMasuk ? 'fa-arrow-down' : 'fa-arrow-up'}"></i>
          </span>
          <div class="min-w-0">
            <b class="text-sm block truncate">${r.ket}</b>
            <p class="text-[11px] text-muted mt-0.5">${r.waktu} • ${r.tanggal}</p>
          </div>
        </div>
        <div class="flex items-center gap-3 shrink-0">
          <span class="${isMasuk ? 'text-emerald-600 dark-mint-text' : 'text-orange-500'} font-extrabold text-sm">
            ${isMasuk ? '+' : '-'}${formatRupiah(r.nominal)}
          </span>
          ${r.id ? `<button onclick="hapusTransaksiKas('${r.id}')" class="text-muted hover:text-rose-500 p-1.5 rounded-lg" title="Hapus Transaksi"><i class="fa-solid fa-trash-can"></i></button>` : ''}
        </div>
      </li>`;
  });
}

function renderListJoki() {
  const list = document.getElementById('list-joki');
  if (!list) return;
  list.innerHTML = '';
  if (joki.length === 0) {
    list.innerHTML = '<div class="quick-option-btn p-6 rounded-2xl text-center col-span-full"><p class="text-xs text-muted italic">Belum ada project MENTIKDEV aktif.</p></div>';
  } else {
    joki.forEach((j, i) => {
      const d = new Date(j.deadline).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      const cd = getCountdownBadge(j.deadline);
      const waClean = String(j.wa || '').replace(/[^0-9]/g, '');
      const waBtn = waClean.length >= 9
        ? `<a href="https://wa.me/${waClean}" target="_blank" class="btn-pill px-2.5 py-1.5 rounded-xl text-xs font-bold text-emerald-500" title="Chat WhatsApp Klien"><i class="fa-brands fa-whatsapp"></i></a>`
        : '';

      list.innerHTML += `
        <div class="quick-option-btn p-5 rounded-2xl flex flex-col justify-between gap-3 border-l-4 border-l-orange-400">
          <div class="flex justify-between items-start gap-2">
            <div>
              <div class="flex items-center gap-2 mb-1.5">
                <span class="priority-tag tag-joki">MENTIKDEV</span>
                <span class="priority-tag ${cd.cls}">${cd.text}</span>
              </div>
              <h4 class="font-extrabold text-base uppercase">${j.nama}</h4>
            </div>
            <p class="font-extrabold text-xs sm:text-sm px-3 py-1.5 rounded-xl badge-mint shrink-0">${formatRupiah(j.biaya)}</p>
          </div>
          <div class="flex flex-wrap justify-between items-center gap-2 pt-3 border-t border-theme">
            <p class="text-xs font-semibold text-muted"><i class="fa-regular fa-clock mr-1"></i> ${d}</p>
            <div class="flex items-center gap-1.5">
              ${waBtn}
              <button onclick="selesaikanJoki(${i})" class="btn-clean btn-primary !w-auto text-xs py-2 px-3.5">
                <i class="fa-solid fa-check"></i> Selesai
              </button>
            </div>
          </div>
        </div>`;
    });
  }

  const listSelesai = document.getElementById('list-joki-selesai');
  const elOmset = document.getElementById('total-omset-selesai');
  const totalOmset = jokiLogOmset.reduce((a, b) => a + (Number(b.biaya) || 0), 0);
  if (elOmset) elOmset.innerText = "Total Omset: " + formatRupiah(totalOmset);

  if (listSelesai) {
    listSelesai.innerHTML = '';
    if (jokiLogOmset.length === 0) {
      listSelesai.innerHTML = '<p class="text-xs text-muted italic col-span-full">Belum ada riwayat proyek selesai.</p>';
    } else {
      jokiLogOmset.slice(0, 12).forEach(item => {
        listSelesai.innerHTML += `
          <div class="quick-option-btn p-3.5 rounded-2xl flex justify-between items-center gap-2">
            <div class="min-w-0">
              <p class="text-xs font-extrabold uppercase truncate">${item.nama || item.namaProject || '-'}</p>
              <p class="text-[10px] text-muted mt-0.5"><i class="fa-solid fa-circle-check text-emerald-500 mr-1"></i> Selesai • ${item.tanggal || '-'}</p>
            </div>
            <span class="text-xs font-extrabold text-emerald-600 dark-mint-text shrink-0">${formatRupiah(item.biaya)}</span>
          </div>`;
      });
    }
  }
}

function renderListTugasDanCicilan() {
  const l_tugas = document.getElementById('list-tugas');
  if (l_tugas) {
    l_tugas.innerHTML = '';
    if (tugas.length === 0) {
      l_tugas.innerHTML = '<div class="quick-option-btn p-6 rounded-2xl text-center col-span-full"><p class="text-xs text-muted italic">Tidak ada tugas kuliah aktif.</p></div>';
    } else {
      tugas.forEach((t, i) => {
        const d = new Date(t.deadline).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const cd = getCountdownBadge(t.deadline);
        l_tugas.innerHTML += `
          <div class="quick-option-btn p-5 rounded-2xl border-l-4 border-l-emerald-400 flex flex-col justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-2">
                <span class="priority-tag tag-tugas">${t.matkul || 'Kuliah'}</span>
                <span class="priority-tag ${cd.cls}">${cd.text}</span>
              </div>
              <h4 class="font-extrabold text-sm sm:text-base uppercase">${t.namaTugas}</h4>
              <p class="text-xs font-semibold text-muted flex items-center gap-2 mt-2">
                <i class="fa-regular fa-clock text-emerald-500"></i> Batas: ${d}
                <button onclick="openEditModal('tugasTanggal', ${i})" class="ml-1 badge-mint hover:scale-110 px-2 py-0.5 rounded-lg text-[10px]" title="Ubah Tanggal">
                  <i class="fa-solid fa-pen"></i>
                </button>
              </p>
            </div>
            <button onclick="selesaikanTugas(${i})" class="btn-clean btn-primary text-xs py-2">
              <i class="fa-solid fa-check-circle"></i> Tandai Selesai
            </button>
          </div>`;
      });
    }
  }

  const l_cicil = document.getElementById('list-cicilan');
  if (l_cicil) {
    l_cicil.innerHTML = '';
    if (cicilan.length === 0) {
      l_cicil.innerHTML = '<div class="quick-option-btn p-6 rounded-2xl text-center col-span-full"><p class="text-xs text-muted italic">Tidak ada tagihan aktif.</p></div>';
    } else {
      cicilan.forEach((c, i) => {
        const d = new Date(c.tanggalFull).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
        const cd = getCountdownBadge(c.tanggalFull);
        l_cicil.innerHTML += `
          <div class="quick-option-btn p-5 rounded-2xl border-l-4 border-l-violet-400 flex flex-col justify-between gap-3">
            <div>
              <div class="flex flex-wrap items-center gap-2 mb-2">
                <span class="priority-tag tag-tagihan">TAGIHAN</span>
                <span class="priority-tag ${cd.cls}">${cd.text}</span>
              </div>
              <h4 class="font-extrabold text-sm sm:text-base uppercase">${c.nama}</h4>
              <div class="flex items-center gap-2 my-1.5">
                <p class="font-extrabold text-base text-violet-500">${formatRupiah(c.jumlah)}</p>
                <button onclick="openEditModal('cicilanJumlah', ${i})" class="badge-lavender hover:scale-110 px-2 py-0.5 rounded-lg text-[10px]" title="Ubah Nominal">
                  <i class="fa-solid fa-pen"></i>
                </button>
              </div>
              <p class="text-xs font-semibold text-muted flex items-center gap-2">
                <i class="fa-regular fa-clock text-violet-500"></i> Jatuh Tempo: ${d}
                <button onclick="openEditModal('cicilanTanggal', ${i})" class="ml-1 badge-lavender hover:scale-110 px-2 py-0.5 rounded-lg text-[10px]" title="Ubah Tanggal">
                  <i class="fa-solid fa-pen"></i>
                </button>
              </p>
            </div>
            <button onclick="bayarTagihan(${i})" class="btn-clean btn-primary text-xs py-2">
              <i class="fa-solid fa-check-double"></i> Tandai Lunas
            </button>
          </div>`;
      });
    }
  }
}

let editTarget = null;
function openEditModal(type, index) {
  editTarget = { type, index };
  const modal = document.getElementById('edit-modal');
  const input = document.getElementById('edit-input');
  const title = document.getElementById('edit-title');
  if (type === 'tugasTanggal') { title.innerText = "Ubah Deadline Tugas"; input.type = "date"; input.value = tugas[index].deadline; }
  else if (type === 'cicilanTanggal') { title.innerText = "Ubah Jatuh Tempo"; input.type = "date"; input.value = cicilan[index].tanggalFull; }
  else if (type === 'cicilanJumlah') { title.innerText = "Ubah Jumlah Tagihan"; input.type = "number"; input.value = cicilan[index].jumlah; }
  modal.classList.remove('hidden');
}

function closeEditModal() { document.getElementById('edit-modal').classList.add('hidden'); }

async function saveEdit() {
  const input = document.getElementById('edit-input').value;
  if (!input) return showToast("Data tidak boleh kosong!", "error");
  let payload = {};
  if (editTarget.type === 'tugasTanggal') {
    tugas[editTarget.index].deadline = input;
    payload = { action: "edit", tipe: "tugasTanggal", id: tugas[editTarget.index].id, val: input };
  } else if (editTarget.type === 'cicilanTanggal') {
    cicilan[editTarget.index].tanggalFull = input;
    payload = { action: "edit", tipe: "tagihanTanggal", id: cicilan[editTarget.index].id, val: input };
  } else if (editTarget.type === 'cicilanJumlah') {
    cicilan[editTarget.index].jumlah = parseInt(input);
    payload = { action: "edit", tipe: "tagihanJumlah", id: cicilan[editTarget.index].id, val: input };
  }
  simpanData(); updateUI(); closeEditModal();
  showToast("Perubahan disimpan");
  await sendToBackend(payload);
}

function renderChart() {
  const ctx = document.getElementById('grafikBisnis');
  if (!ctx) return;
  if (chartInstance) chartInstance.destroy();

  let labels = [];
  let dataKeuangan = [];
  let dataMentikdev = [];

  for (let i = 6; i >= 0; i--) {
    let d = new Date();
    d.setDate(d.getDate() - i);
    let dateStr = d.toLocaleDateString('id-ID');
    let dateStrPad = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
    labels.push(d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short' }));
    dataKeuangan.push(riwayat.filter(r => (r.tanggal === dateStr || r.tanggal === dateStrPad) && r.jenis === 'masuk').reduce((a, b) => a + b.nominal, 0));
    dataMentikdev.push(jokiLogOmset.filter(r => r.tanggal === dateStr || r.tanggal === dateStrPad).reduce((a, b) => a + (b.biaya || 0), 0));
  }

  const tickColor = currentTheme === 'dark' ? '#9CA2C9' : '#686A88';
  const gridColor = currentTheme === 'dark' ? 'rgba(169, 193, 255, 0.10)' : 'rgba(91, 130, 232, 0.10)';

  chartInstance = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        { label: 'Pemasukan Keuangan', data: dataKeuangan, borderColor: '#6F93F0', backgroundColor: 'rgba(111, 147, 240, 0.18)', borderWidth: 3, fill: true, tension: 0.4 },
        { label: 'Omset MENTIKDEV', data: dataMentikdev, borderColor: '#F5A06A', backgroundColor: 'rgba(245, 160, 106, 0.2)', borderWidth: 3, fill: true, tension: 0.4 }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: tickColor, font: { family: 'Plus Jakarta Sans', weight: 'bold' } } } },
      scales: {
        x: { ticks: { color: tickColor }, grid: { color: gridColor } },
        y: { ticks: { color: tickColor }, grid: { color: gridColor } }
      }
    }
  });
}

function unduhPDF(modul, range) {
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF();
  const now = new Date();
  const tglSekarang = now.toLocaleDateString('id-ID');
  const tglPad = `${String(now.getDate()).padStart(2, '0')}/${String(now.getMonth() + 1).padStart(2, '0')}/${now.getFullYear()}`;
  let judulDokumen = "", headers = [], rows = [];

  if (modul === 'joki') {
    judulDokumen = `LAPORAN PENGHASILAN MENTIKDEV - (${range.toUpperCase()})`;
    headers = [["Waktu/Tanggal", "Nama Project/Klien", "Omset Fee Keuntungan"]];
    let dataSumber = (range === 'hari') ? jokiLogOmset.filter(item => item.tanggal === tglSekarang || item.tanggal === tglPad) : jokiLogOmset;
    dataSumber.forEach(item => {
      rows.push([`${item.waktu || '-'} / ${item.tanggal || '-'}`, item.nama || item.namaProject || '-', formatRupiah(item.biaya)]);
    });
  } else if (modul === 'pribadi') {
    judulDokumen = `LAPORAN ARUS KEUANGAN PRIBADI - (${range.toUpperCase()})`;
    headers = [["Waktu/Tanggal", "Arus Mutasi", "Keterangan", "Nominal"]];
    let dataSumber = (range === 'hari') ? riwayat.filter(item => item.tanggal === tglSekarang || item.tanggal === tglPad) : riwayat;
    dataSumber.forEach(item => {
      rows.push([`${item.waktu} / ${item.tanggal}`, item.jenis === 'masuk' ? 'Pemasukan (+)' : 'Pengeluaran (-)', item.ket, formatRupiah(item.nominal)]);
    });
  }

  doc.setFont("helvetica", "bold"); doc.setFontSize(14); doc.text(judulDokumen, 14, 20);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(`Dicetak: ${new Date().toLocaleString('id-ID')} WITA`, 14, 26);
  doc.text(`Admin: Muhammad Zailani`, 14, 31);
  doc.line(14, 35, 196, 35);
  doc.autoTable({ startY: 40, head: headers, body: rows, theme: 'striped', headStyles: { fillColor: [16, 185, 129] } });
  doc.save(`Laporan_${modul === 'joki' ? 'MENTIKDEV' : 'Keuangan'}_${range}_${Date.now()}.pdf`);
  showToast("PDF berhasil diunduh");
}

function checkPasswordAndNav() { document.getElementById('password-modal').classList.remove('hidden'); }
function closePassword() { document.getElementById('password-modal').classList.add('hidden'); document.getElementById('input-password').value = ''; }
function verifyPassword() {
  if (document.getElementById('input-password').value === PIN_RAHASIA) { closePassword(); nav('akun'); }
  else { showToast("PIN Salah!", "error"); }
}
function lockAccounts() { nav('dashboard'); showToast("Brankas dikunci", "info"); }

document.getElementById('form-akun').addEventListener('submit', function(e) {
  e.preventDefault();
  let encryptedPass = btoa(document.getElementById('pass-akun').value);
  akunPenting.push({ platform: document.getElementById('platform-akun').value.trim(), user: document.getElementById('user-akun').value.trim(), pass: encryptedPass });
  simpanData(); this.reset(); updateUI();
  showToast("Akun berhasil disimpan");
});

function hapusAkun(index) { akunPenting.splice(index, 1); simpanData(); updateUI(); showToast("Akun dihapus", "info"); }
function toggleRevealPass(idx) {
  revealedPasswords[idx] = !revealedPasswords[idx];
  renderTableAkun();
}

function renderTableAkun() {
  const listAkun = document.getElementById('list-akun');
  if (!listAkun) return;
  if (akunPenting.length === 0) {
    listAkun.innerHTML = '<p class="text-xs text-muted text-center py-6 italic">Brankas masih kosong. Silakan input akun di atas.</p>';
    return;
  }

  const grouped = {};
  akunPenting.forEach((akun, index) => {
    let cat = akun.platform.toUpperCase();
    if (!grouped[cat]) grouped[cat] = [];
    grouped[cat].push({ ...akun, originalIndex: index });
  });

  let html = `<table class="w-full text-left text-xs sm:text-sm whitespace-nowrap"><thead class="table-head-pastel text-[10px] uppercase tracking-wider"><tr><th class="p-3.5">Platform</th><th class="p-3.5">Username / Email</th><th class="p-3.5">Password</th><th class="p-3.5 text-right">Aksi</th></tr></thead><tbody class="divide-y divide-theme">`;

  for (let cat in grouped) {
    html += `<tr class="badge-mint"><td colspan="4" class="p-2.5 pl-4 font-extrabold tracking-widest text-[11px]"><i class="fa-solid fa-folder-open mr-2"></i> ${cat}</td></tr>`;
    grouped[cat].forEach(a => {
      let dec = "Error"; try { dec = atob(a.pass); } catch (e) { dec = a.pass; }
      const isShown = !!revealedPasswords[a.originalIndex];
      html += `<tr class="table-row-hover">
        <td class="p-3.5 pl-7 font-semibold">${a.platform}</td>
        <td class="p-3.5 font-mono">${a.user}</td>
        <td class="p-3.5 font-mono text-muted">${isShown ? dec : '••••••••'}</td>
        <td class="p-3.5 text-right space-x-1">
          <button onclick="toggleRevealPass(${a.originalIndex})" class="text-muted hover:text-emerald-500 p-1.5 rounded-lg" title="Lihat/Sembunyikan"><i class="fa-solid ${isShown ? 'fa-eye-slash' : 'fa-eye'}"></i></button>
          <button onclick="copyText('${dec.replace(/'/g, "\\'")}')" class="text-muted hover:text-sky-500 p-1.5 rounded-lg" title="Salin Password"><i class="fa-regular fa-copy"></i></button>
          <button onclick="hapusAkun(${a.originalIndex})" class="text-muted hover:text-rose-500 p-1.5 rounded-lg" title="Hapus"><i class="fa-solid fa-trash"></i></button>
        </td>
      </tr>`;
    });
  }
  html += '</tbody></table>';
  listAkun.innerHTML = html;
}

// SINKRONISASI PENUH 2 ARAH (KEUANGAN, MENTIKDEV, TUGAS, TAGIHAN)
async function syncAllFromCloud(silent = false) {
  const btn = document.getElementById('btn-sync-kas');
  if (btn) { btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span class="hidden sm:inline">Syncing...</span>'; btn.disabled = true; }
  setCloudStatus('syncing');

  try {
    const response = await fetch(GAS_URL + "?action=getAll");
    const res = await response.json();

    if (res && res.ok) {
      if (Array.isArray(res.kas)) {
        let totalCloud = 0;
        let riwayatBaru = [];
        res.kas.forEach(item => {
          let localJenis = (String(item.jenis).toLowerCase().includes('masuk') || String(item.jenis).includes('+')) ? 'masuk' : 'keluar';
          if (localJenis === 'masuk') totalCloud += Number(item.nominal) || 0;
          else totalCloud -= Number(item.nominal) || 0;

          riwayatBaru.push({
            id: item.id || '',
            jenis: localJenis,
            nominal: Number(item.nominal) || 0,
            ket: item.keterangan || '',
            tanggal: item.tanggal || '',
            waktu: item.waktu || ''
          });
        });
        riwayat = riwayatBaru;
        keuangan.total = totalCloud;
      }

      if (Array.isArray(res.joki)) {
        joki = res.joki.filter(item => String(item.status).toLowerCase() !== 'selesai');
        jokiLogOmset = res.joki.filter(item => String(item.status).toLowerCase() === 'selesai').map(item => ({
          ...item,
          tanggal: item.deadline || '',
          waktu: 'Selesai'
        }));
      }

      if (Array.isArray(res.tugas)) {
        tugas = res.tugas.filter(item => String(item.status).toLowerCase() !== 'selesai');
      }

      if (Array.isArray(res.tagihan)) {
        cicilan = res.tagihan.filter(item => String(item.status).toLowerCase() !== 'lunas');
      }

      simpanData();
      updateUI();
      setCloudStatus('online');
      if (!silent) showToast("Data cloud berhasil disinkronkan");
    }
  } catch (err) {
    console.error("Gagal menarik data dari server:", err);
    setCloudStatus('offline');
    if (!silent) showToast("Gagal terhubung ke cloud", "error");
  }

  if (btn) { btn.innerHTML = '<i class="fa-solid fa-arrows-rotate"></i> <span class="hidden sm:inline">Sync Cloud</span>'; btn.disabled = false; }
}

updateUI();
syncAllFromCloud(true);