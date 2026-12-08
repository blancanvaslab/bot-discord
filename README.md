# TRPD Music

Bot pribadi untuk TORPEDO MILD. Berjalan sebagai proses Node.js di Mac ini; bukan Vercel Function.

## Setup lokal

Dependensi telah terpasang di komputer ini. Untuk instalasi ulang: `npm ci`,
lalu Python 3.10+ `python3 -m venv .venv` dan
`.venv/bin/python -m pip install -r requirements.lock.txt`.
Bot otomatis memakai `.venv/bin/yt-dlp`; versi proyek 2026.12.6.

1. Buka `Setup Token.command` dan tempel bot token. Input tersembunyi; `.env` tidak masuk Git.
2. `npm run commands:deploy` untuk mendaftarkan command TRPD.
3. `npm start` atau buka `Start Bot.command`.
4. Di Discord masuk voice channel, lalu `/ping` dan `/testaudio` di channel request-music.

Tidak perlu login akun musik, cookie browser, OpenAI API, atau Message Content Intent.
Komputer harus menyala dan tidak tidur. Stop bot dengan Ctrl+C. Hanya jalankan satu instance.

## Command

`/play query`, `/search query`, `/artist query`: pencarian atau link, lalu pilihan lagu.
`/queue`, `/nowplaying`, `/pause`, `/resume`, `/skip`, `/stop`, `/leave`, `/help`, `/ping`.
`/testaudio`: nada lokal orisinal 8 detik untuk mengecek voice tanpa provider eksternal.

## Sumber musik

- YouTube: pencarian/link melalui yt-dlp publik; keberhasilan tergantung pembatasan provider/jaringan.
- SoundCloud: link publik melalui yt-dlp; belum ada tes playback live.
- Spotify: link satu track dibaca melalui oEmbed; pencarian YouTube berdasarkan metadata, pengguna memilih hasil. Bukan audio Spotify.
- Apple Music: link satu lagu dengan `?i=` dibaca lewat iTunes Lookup; pengguna memilih hasil YouTube. Bukan audio Apple Music.
- Playlist, album, DRM, login/cookie, dan URL audio arbitrer belum didukung.
- Gunakan konten yang boleh diputar; dukungan teknis extractor bukan jaminan izin platform atau hak siar.

Semua kontrol musik memerlukan voice channel yang sama. Antrean maksimal 50 lagu,
hilang ketika restart, dan dibersihkan saat channel kosong. Bot keluar setelah idle 5 menit.
Pencarian 5 hasil, cooldown 5 detik, pilihan kedaluwarsa 2 menit.

## Validasi

`npm test`, `npm run check`, `npm run doctor`.
Tes nyata memerlukan token Discord. Urutan: ping, testaudio, judul, pilih lagu,
pause/resume, tambah lagu kedua, queue, skip, stop, leave.
Jangan menyatakan audio terdengar sebelum pendengar mengonfirmasi.

Hasil setup 8 Desember 2026: lima tes lokal lulus, 13 skema slash command valid,
audit npm tidak menemukan kerentanan. Pencarian YouTube menghasilkan lima item.
Nada lokal berhasil dikodekan menjadi 400 paket Opus. Stream YouTube berhasil
didekode selama lima detik setelah yt-dlp diperbarui ke 2026.12.6.
Login bot dan registrasi 13 command berhasil. Tes melalui Computer Use di channel
request-music pada server TORPEDO MILD berhasil untuk /ping, /play dengan link YouTube,
/play dengan judul + artis dan pilihan hasil, /nowplaying, /stop, serta /queue.
Tes terakhir 8 Desember 2026 pukul 23:01–23:02 WIB: audio bermain selama 70,76 detik,
kemudian /stop mengubah playing menjadi idle. /queue menunjukkan tidak ada lagu
dan antrean kosong. Spotify/Apple Music/SoundCloud end-to-end belum diuji.
Lihat TEST-RESULTS.md untuk rincian dan batas verifikasi.

## Keamanan

Tidak memberi bot Administrator. Izin channel: View Channel, Send Messages, Connect, Speak.
Token hanya disimpan di `.env`; tidak perlu dikirim ke chat. Reset token melalui portal
akan mematikan koneksi instance lama. Secret tidak dimasukkan ke Vercel atau frontend.
Domain URL dibatasi; input tidak dieksekusi melalui shell. yt-dlp berjalan tanpa konfigurasi
global dan tanpa cookie. Output error provider mentah tidak dipublikasikan ke Discord.

## Kartu musik interaktif

Now Playing memakai gambar pil hitam dengan cover YouTube, waktu/durasi, judul, artis, indikator progres dan sumber audio sebenarnya. Gambar dirender lokal dengan Sharp. Judul lengkap tetap tersedia sebagai tautan embed. Satu pesan diperbarui setiap 15 detik dan ketika status berubah.

Tombol Jeda/Lanjutkan, Lewati, Stop, dan Antrean tersedia di bawah kartu. Kontrol playback hanya boleh oleh anggota di voice channel bot; kartu sesi lama ditolak. Ketika berhenti, kartu menjadi STOPPED dan kontrol dinonaktifkan. Discord tetap menampilkan bingkai embed bawaan di sekeliling gambar.

Tes UI 8 Desember 2026, 23:13–23:14 WIB: kartu dengan cover berhasil tampil; tombol Jeda, Lanjutkan, Antrean, dan Stop bekerja. Status akhir STOPPED, antrean kosong. Tombol Lewati tersedia tetapi belum diuji lewat UI dalam sesi ini.

## Kartu V2 (revisi referensi panel hitam)

Embed lama diganti Components V2: satu Container berisi Media Gallery dan Action Row dengan empat tombol. Cover diperbesar di kiri, judul/artis dan progres oranye di kanan. Tidak ada lagi judul tautan biru maupun footer embed eksternal. Background gambar tidak transparan. Container dan tombol native tetap memakai tema Discord; Discord tidak menyediakan CSS bebas atau tombol yang dapat diklik di dalam bitmap.

Tes mandiri: `TRPD_TEST_VOICE_NAME='🥩 | Three Little Birds' node --env-file=.env scripts/smoke-voice.js` (hentikan instance bot lain dahulu). Runner memakai bot sendiri tanpa memindahkan pengguna, menguji fungsi kontrol yang sama dengan handler tombol, kemudian menghentikan audio dan meninggalkan voice.

8 Desember 2026, 23:22–23:23 WIB: play, pause, resume, queue, skip, stop berhasil hanya di Three Little Birds. Pesan server terverifikasi sebagai Container type 17 dengan empat tombol nonaktif setelah stop, dan antrean kosong. Delapan tes lokal lulus.
