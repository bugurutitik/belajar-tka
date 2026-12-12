/**
 * Belajar TKA SDN 1 Petuguran — Server Google Apps Script (gratis)
 * ---------------------------------------------------------------
 * Fungsi:
 *  1. Rekap hasil latihan semua siswa (semua HP/laptop) disimpan di Google Sheet ini.
 *  2. Login guru memakai USERNAME & PASSWORD (tab "Akun" di Google Sheet ini).
 *     Reset password: password baru dikirim OTOMATIS ke email milik akun tersebut.
 *
 * Cara pasang: lihat PANDUAN_AKTIFKAN_SERVER.md
 */

// ====== PENGATURAN ======
var TEACHER_EMAIL = 'titikambarwati16@gmail.com'; // tujuan email sandi baru
var SENDER_NAME   = 'Belajar TKA SDN 1 Petuguran'; // nama pengirim yang tampil di email
var DEFAULT_PASSWORD = 'tka123';                   // password awal akun 'guru' (dibuat otomatis di tab Akun)
var RESET_COOLDOWN_SEC = 120;                      // jeda minimal antar reset (anti spam)
// ========================

function doGet() {
  return out_({ ok: true, service: 'Belajar TKA SDN 1 Petuguran', time: new Date().toISOString() });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.action) {
      case 'sync':      return out_(sync_(body));
      case 'get':       return out_(checkLogin_(body.user, body.pass) ? { ok: true, db: readAll_() } : { ok: false, error: 'Login salah' });
      case 'login':     return out_(loginInfo_(body));
      case 'changepin': return out_(changePass_(body));
      case 'reset':     return out_(reset_(body));
      case 'clear':     return out_(checkLogin_(body.user, body.pass) ? clear_() : { ok: false, error: 'Login salah' });
      default:          return out_({ ok: false, error: 'Aksi tidak dikenal' });
    }
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}

/* ---------- util ---------- */
function out_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function sheet_(name, header) {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.appendRow(header); sh.setFrozenRows(1); }
  return sh;
}
var H_SISWA = ['key', 'nama', 'sekolah', 'updatedAt', 'ts', 'scoresJSON'];
var H_LOG   = ['id', 'nama', 'sekolah', 'timestamp'];

/* ---------- rekap ---------- */
function sync_(b) {
  var recs = Array.isArray(b.studentRecords) ? b.studentRecords : [];
  var logs = Array.isArray(b.loginLogs) ? b.loginLogs : [];
  var sh = sheet_('Siswa', H_SISWA);
  var data = sh.getDataRange().getValues();
  var index = {}; // key -> nomor baris (1-based)
  for (var i = 1; i < data.length; i++) index[String(data[i][0])] = { row: i + 1, ts: Number(data[i][4]) || 0 };
  recs.forEach(function (r) {
    if (!r || !r.key) return;
    var ts = Number(r.ts) || 0;
    var line = [r.key, r.name || '', r.school || '', r.updatedAt || '', ts, JSON.stringify(r.scores || {})];
    var ex = index[r.key];
    if (ex) { if (ts >= ex.ts) sh.getRange(ex.row, 1, 1, line.length).setValues([line]); }
    else { sh.appendRow(line); index[r.key] = { row: sh.getLastRow(), ts: ts }; }
  });
  var sl = sheet_('Log', H_LOG);
  var ld = sl.getDataRange().getValues(), seen = {};
  for (var j = 1; j < ld.length; j++) seen[String(ld[j][0])] = 1;
  logs.forEach(function (l) {
    var id = l && (l.id || (l.timestamp + '|' + (l.name || '')));
    if (!id || seen[id]) return;
    sl.appendRow([id, l.name || '', l.school || '', l.timestamp || '']); seen[id] = 1;
  });
  return { ok: true };
}
function readAll_() {
  var sh = sheet_('Siswa', H_SISWA), d = sh.getDataRange().getValues(), recs = [];
  for (var i = 1; i < d.length; i++) {
    var sc = {}; try { sc = JSON.parse(d[i][5] || '{}'); } catch (x) {}
    recs.push({ key: String(d[i][0]), name: d[i][1], school: d[i][2], updatedAt: String(d[i][3]), ts: Number(d[i][4]) || 0, scores: sc });
  }
  var sl = sheet_('Log', H_LOG), ld = sl.getDataRange().getValues(), logs = [];
  for (var j = Math.max(1, ld.length - 500); j < ld.length; j++) logs.push({ id: String(ld[j][0]), name: ld[j][1], school: ld[j][2], timestamp: String(ld[j][3]) });
  logs.reverse();
  return { studentRecords: recs, loginLogs: logs };
}
function clear_() {
  [['Siswa', H_SISWA], ['Log', H_LOG]].forEach(function (p) {
    var sh = sheet_(p[0], p[1]);
    if (sh.getLastRow() > 1) sh.deleteRows(2, sh.getLastRow() - 1);
  });
  return { ok: true };
}

/* ---------- akun guru (tab "Akun" di Google Sheet) ---------- */
var H_AKUN = ['username', 'password', 'email', 'nama'];

function akunSheet_() {
  var ss = SpreadsheetApp.getActive();
  var sh = ss.getSheetByName('Akun');
  if (!sh) {
    sh = ss.insertSheet('Akun');
    sh.appendRow(H_AKUN);
    sh.appendRow(['guru', DEFAULT_PASSWORD, TEACHER_EMAIL, 'Guru']);
    sh.setFrozenRows(1);
    sh.getRange('A:D').setNumberFormat('@'); // semua kolom berformat teks agar sandi angka tidak berubah
    sh.getRange('A1:D1').setFontWeight('bold').setBackground('#e0f2fe');
    sh.setColumnWidth(3, 260);
  }
  return sh;
}
function findAkun_(user) {
  user = String(user || '').trim().toLowerCase();
  if (!user) return null;
  var sh = akunSheet_(), d = sh.getDataRange().getValues();
  for (var i = 1; i < d.length; i++) {
    if (String(d[i][0]).trim().toLowerCase() === user) {
      return { row: i + 1, user: String(d[i][0]).trim(), pass: String(d[i][1]).trim(), email: String(d[i][2]).trim(), nama: String(d[i][3] || '').trim(), sheet: sh };
    }
  }
  return null;
}
function checkLogin_(user, pass) {
  var a = findAkun_(user);
  pass = String(pass || '').trim();
  return !!(a && a.pass && pass && a.pass === pass);
}
function loginInfo_(b) {
  var ok = checkLogin_(b.user, b.pass);
  if (!ok) return { ok: false };
  var a = findAkun_(b.user);
  return { ok: true, user: a.user, nama: a.nama };
}
function changePass_(b) {
  if (!checkLogin_(b.user, b.pass)) return { ok: false, error: 'Password lama tidak sesuai.' };
  var np = String(b.newPass || '').trim();
  if (np.length < 4) return { ok: false, error: 'Password baru minimal 4 karakter.' };
  var a = findAkun_(b.user);
  a.sheet.getRange(a.row, 2).setNumberFormat('@').setValue(np);
  return { ok: true };
}
function newPassword_() {
  var chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', s = '';
  for (var i = 0; i < 8; i++) s += chars.charAt(Math.floor(Math.random() * chars.length));
  return 'TKA-' + s;
}
function reset_(b) {
  var a = findAkun_(b.user);
  if (!a) return { ok: false, error: 'Username tidak ditemukan.' };
  if (!a.email || a.email.indexOf('@') < 0) return { ok: false, error: 'Akun ini belum punya email di tab Akun pada Google Sheet.' };
  var p = PropertiesService.getScriptProperties();
  var keyLast = 'LAST_RESET_' + a.user.toLowerCase();
  var last = Number(p.getProperty(keyLast) || 0), now = Date.now();
  if (now - last < RESET_COOLDOWN_SEC * 1000) {
    return { ok: false, error: 'Reset baru saja dilakukan. Tunggu ±' + Math.ceil((RESET_COOLDOWN_SEC * 1000 - (now - last)) / 1000) + ' detik, lalu coba lagi.' };
  }
  var np = newPassword_();
  var waktu = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm') + ' WIB';
  MailApp.sendEmail({
    to: a.email,
    name: SENDER_NAME,
    subject: 'Password Baru — Belajar TKA SDN 1 Petuguran',
    body: 'Assalamualaikum ' + (a.nama || 'Bapak/Ibu Guru') + ',\n\n' +
          'Permintaan reset password diterima pada ' + waktu + '.\n\n' +
          'Username : ' + a.user + '\n' +
          'Password BARU : ' + np + '\n\n' +
          'Setelah masuk, Anda dapat menggantinya lewat tombol "Ganti Password" di dashboard guru.\n' +
          'Jika Anda tidak merasa meminta reset, segera masuk dan ganti password.\n\n' +
          'Pesan otomatis — Belajar TKA SDN 1 Petuguran.'
  });
  // simpan ke sheet hanya setelah email berhasil terkirim
  a.sheet.getRange(a.row, 2).setNumberFormat('@').setValue(np);
  p.setProperty(keyLast, String(now));
  return { ok: true, to: maskEmail_(a.email) };
}
function maskEmail_(m) {
  var a = m.split('@'); return a[0].slice(0, 3) + '***@' + a[1];
}

/** Jalankan SEKALI dari editor untuk memberi izin kirim email & akses Sheet. */
function izinkanAkses() {
  akunSheet_();            // membuat tab Akun (username: guru, password: tka123)
  sheet_('Siswa', H_SISWA);
  sheet_('Log', H_LOG);
  MailApp.getRemainingDailyQuota();
}
