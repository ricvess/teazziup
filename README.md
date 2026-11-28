# Teazzi Digital Loyalty Card v4

Website sekaligus aplikasi (PWA): HP, tablet, laptop. Frontend statis + Supabase (Auth, Database, Realtime). Deploy ke Vercel tanpa build.

## Setup / upgrade dari v3 atau sebelumnya
1. Supabase > SQL Editor: jalankan SELURUH `supabase/schema.sql` (aman dijalankan ulang, data tidak dihapus).
2. `config.js`: URL + anon key (bukan service_role).
3. Admin pertama: `update profiles set role='admin' where email='emailmu@contoh.com';`
4. Admin > Staff: masukkan email kasir yang sudah mendaftar, isi nama dan cabang.
5. Google login (opsional): Authentication > Providers > Google.

## Scanner (penting)
- Kamera HANYA bisa dibuka lewat https (Vercel otomatis https) atau localhost. Lewat http biasa, otomatis jatuh ke opsi "Dari foto".
- Pembaca QR: BarcodeDetector bawaan browser bila ada, selain itu jsQR (dimuat dari cdnjs di index.html).
- Fitur: senter, balik kamera depan/belakang, unggah foto QR, bunyi dan getar saat berhasil, otomatis berhenti saat tab disembunyikan.
- QR member berganti tiap 120 detik, ketuk QR di kartu untuk memperbesar. Tukar reward wajib scan QR (bisa dimatikan admin di tab Reward).
- Shortcut aplikasi terpasang: tekan lama ikon Teazzi, pilih "Scan QR (kasir)" (membuka `?scan=1`).

## Layout
- HP: bar navigasi melayang di bawah. Tablet (700px+): dua kolom. Laptop (1000px+): rail navigasi di kiri.
- Perangkat lemah otomatis memakai mode hemat (tanpa blur berat).
- Tarik ke bawah untuk menyegarkan data di HP. Di laptop kasir: tekan `/` untuk fokus ke pencarian member.

## Fitur
Pelanggan: kartu 8 warna (terbuka bertahap sesuai level) dengan motif kawung batik, streak mingguan, animasi naik level, notifikasi, Lucky Spin, misi, peringkat, Card Studio.
Kasir: scan QR, cari member, tambah stamp, tukar reward/voucher, batalkan stamp (dengan alasan).
Admin: analitik (jam ramai, cabang, reward terpopuler), kampanye, kelola staff dan reward, daftar member berhalaman + detail, log audit, ekspor CSV.

## Keamanan
Semua perubahan stamp/reward lewat fungsi server (RLS, tanpa izin tulis langsung). Struk unik, kartu maks 20, semua tercatat dan bisa diaudit.
