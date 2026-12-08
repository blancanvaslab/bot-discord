export function inputKind(input) {
  const value = input.trim();
  if (!value || value.length > 500) throw new Error('Masukkan judul, artis, atau link (maksimal 500 karakter).');
  if (!/^https?:/i.test(value)) {
    if (/^[a-z][a-z\d+.-]*:/i.test(value)) throw new Error('Protokol link tidak didukung.');
    return {kind:'search', value};
  }
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443')) throw new Error('Gunakan link HTTPS publik standar.');
  const host = url.hostname.toLowerCase();
  if (['youtube.com','www.youtube.com','music.youtube.com','youtu.be'].includes(host)) return {kind:'youtube', value:url.href};
  if (host === 'open.spotify.com') return {kind:'spotify',value:url.href};
  if (host === 'music.apple.com') return {kind:'apple',value:url.href};
  if (['soundcloud.com','www.soundcloud.com'].includes(host)) return {kind:'soundcloud',value:url.href};
  throw new Error('Domain belum didukung. Gunakan judul/artis, YouTube, Spotify, Apple Music, atau SoundCloud.');
}
export class TrackQueue {
  constructor(limit=50) { this.items=[]; this.limit=limit; }
  add(track) { if(this.items.length>=this.limit) throw new Error('Antrean penuh (50 lagu).'); this.items.push(track); return this.items.length; }
  next(){ return this.items.shift(); }
  clear(){ this.items=[]; }
}
