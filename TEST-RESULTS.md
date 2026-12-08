# Hasil pengujian TRPD Music — 8 Desember 2026

## Lingkungan

- Aplikasi Discord: TRPD MUSIC, bot tampil sebagai Torpedo Mild#8320.
- Server: TORPEDO MILD; channel teks: 🎧│request-music.
- Command dikirim lewat Discord web dengan Computer Use sebagai pengguna yang telah berada di voice channel.
- Runtime lokal Mac: Node 26.3.0, discord.js 14.28.1, @discordjs/voice 0.19.2, DAVE @snazzah/davey 0.1.12.
- yt-dlp 2026.12.6 di .venv; FFmpeg 8.0.1; Opus melalui opusscript.
- Token tersimpan di .env dengan mode 600, tidak dicantumkan dalam laporan atau kode sumber.

## Hasil

1. Lima tes lokal: lulus (antrean, validasi input/domain, karakter shell, jalur PCM → Opus).
2. Registrasi 13 slash commands: berhasil.
3. /ping: balasan online, Gateway 293 ms saat pengujian.
4. /play link YouTube: metadata, koneksi voice Ready, status Playing; tes pertama 21,8 detik lalu /stop.
5. /play judul `Anthem of Inspiration Roman Senyk`: lima pilihan muncul; pilihan pertama diterima dan musik mulai bermain.
6. /nowplaying: judul lagu aktif terlihat di Discord.
7. Tes akhir: bermain 70,76 detik, /stop dikirim lewat UI, respons ✅ stop.
8. /queue setelah stop terakhir: `Sekarang: Tidak ada Antrean kosong.`

Lagu pengujian: Anthem of Inspiration | Piano Orchestral Background Music (Creative Commons), Roman Senyk Music, https://www.youtube.com/watch?v=cIcgpKvh-r4.

## Bukti log tes akhir

Waktu log UTC (WIB = UTC+7):

```text
2026-12-08T16:00:54.634Z Voice connecting -> ready
2026-12-08T16:00:54.672Z Audio idle -> buffering; playedMs=0
2026-12-08T16:01:05.055Z Audio buffering -> playing; playedMs=0
2026-12-08T16:02:15.800Z Audio playing -> idle; playedMs=70760
```

## Perbaikan selama tes

- Pemeriksaan stage channel diperbaiki ke ChannelType.GuildStageVoice.
- Pemilihan hasil ephemeral menggunakan deferUpdate/editReply agar hasil tidak diedit melalui channel API biasa.
- yt-dlp lama menghasilkan HTTP 403; versi lokal terbaru berhasil mendekode stream.
- Ditambahkan log status voice/audio tanpa token atau isi percakapan.

## Batas verifikasi

- Verifikasi melalui UI Discord dan pipeline/log audio bot; belum ada konfirmasi pendengaran dari manusia.
- Ada putus voice dalam sesi awal (termasuk satu sebelum stop); tidak terulang pada tes akhir 70,76 detik. Penyebab awal belum dipastikan, sehingga uptime jangka panjang belum teruji.
- Spotify, Apple Music, SoundCloud, pemulihan internet, dan sesi panjang belum diuji end-to-end.
- Bot masih proses lokal pada Mac, belum deployment server 24 jam. Jika proses atau Mac berhenti/tidur, bot dapat offline.
- Antrean sengaja tidak persisten setelah restart.

## Penggunaan

Masuk voice channel lalu gunakan command dari aplikasi **TRPD MUSIC** (server memiliki beberapa bot dengan nama command sama):

```text
/play query:judul dan artis
/play query:https://www.youtube.com/watch?v=...
/stop
```

Jalankan ulang dengan Start Bot.command jika proses bot sudah berhenti; jangan menjalankan dua instance bersamaan.

## Revisi Components V2 — 23:22–23:23 WIB

- Tes bot mandiri hanya di 🥩 | Three Little Birds, tanpa anggota manusia.
- Playback, pause/resume, tambah antrean, skip dan stop: PASS.
- Fungsi kontrol yang sama dengan handler tombol dipanggil oleh runner; bukan klik pengguna dari voice lain.
- Verifikasi pesan Discord: type 17 Container, galeri + satu row empat tombol di dalam container, tanpa legacy embeds.
- Status akhir stopped, seluruh tombol disabled, antrean kosong, koneksi voice ditutup.
- Akun pengguna tidak dipindahkan selama tes mandiri.
- https://discord.com/channels/872453487332564992/952670168268558376/1579896024816943206
