import { mkdirSync, writeFileSync } from 'node:fs';
mkdirSync('deploy-output', { recursive: true });
writeFileSync('deploy-output/index.html', '<!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>TRPD Music</title><body><h1>TRPD Music</h1><p>Deployment proyek bot Discord.</p><p>Halaman ini bukan indikator koneksi bot. Status proses musik diperiksa melalui log daemon di Vercel dan Discord.</p></body></html>');
