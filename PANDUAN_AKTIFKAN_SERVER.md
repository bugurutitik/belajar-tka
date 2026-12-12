# Panduan Mengaktifkan Rekap Lintas Perangkat, Login Username/Password & Reset Otomatis

Cukup dilakukan SEKALI (±5 menit). Gratis, memakai akun Google.

## 1. Buat Google Sheet & pasang script
1. Buka https://sheets.google.com → buat spreadsheet baru (nama bebas, mis. "Rekap TKA SDN 1 Petuguran").
2. Menu **Ekstensi → Apps Script**.
3. Hapus isi editor, lalu tempel seluruh isi file `server/Code.gs`.
4. (Opsional) ubah `TEACHER_EMAIL`, `SENDER_NAME`, `DEFAULT_PIN` di bagian atas.
5. Simpan (ikon disket). Pilih fungsi **izinkanAkses** di menu atas → **Jalankan** → setujui izin
   (Lanjutan → Buka proyek → Izinkan). Ini memberi izin kirim email & akses Sheet, sekaligus
   membuat tab **Akun**, **Siswa**, dan **Log** di spreadsheet.

## 2. Deploy sebagai Web app
1. **Deploy → Deployment baru → ikon roda gigi → Aplikasi web**.
2. *Jalankan sebagai*: **Saya**. *Yang memiliki akses*: **Siapa saja**.
3. **Deploy**, lalu salin **URL Aplikasi Web** (berakhiran `/exec`).

## 3. Pasang URL di aplikasi
Buka `assets/config.js`, isi:
```js
API_URL: "https://script.google.com/macros/s/XXXXXXXX/exec",
```
Unggah ulang seluruh folder ke GitHub. Selesai.

## 4. Kelola akun guru (tab "Akun")
Buka spreadsheet → tab **Akun**. Kolom: `username | password | email | nama`.
- Akun awal: username `guru`, password `tka123`, email `titikambarwati16@gmail.com`.
- **Tambah guru lain:** tambahkan satu baris baru (isi username, password, email, nama).
- **Ganti password:** edit langsung kolom password, atau lewat tombol "Ganti Sandi Guru" di dashboard.
- **Lupa password:** isi *username* di halaman login, klik **Lupa password?** → password baru dikirim
  otomatis ke email di baris akun tersebut (dan otomatis tertulis di sheet).
- Jaga kerahasiaan Google Sheet ini (jangan dibagikan ke siswa) karena password tersimpan di tab Akun.

## Catatan
- Email sandi dikirim dari akun Google pemilik script. Ingin pengirim berbeda? Buat Gmail khusus lalu pasang script dari akun itu.
- Setelah mengubah `Code.gs`, buat **Deployment baru** (versi baru) agar perubahan aktif.
- Jika Anda sebelumnya sudah memasang versi lama: tempel ulang `Code.gs` terbaru, jalankan `izinkanAkses`, lalu buat **Deployment baru** (Kelola deployment → Edit → Versi baru).
- Rekap tampil di admin setelah guru login; data juga tersimpan di sheet "Siswa" dan "Log".
- Setelah mengubah/membuka script, uji sekali tombol "Lupa sandi guru?" dan cek Spam.
- Kuota Gmail Apps Script ±100 email/hari (akun gratis), lebih dari cukup.
