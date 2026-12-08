import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {inputKind} from './core.js';
import {existsSync} from 'node:fs';
import {resolve} from 'node:path';
const exec=promisify(execFile);
export const ytPath=process.env.YTDLP_PATH || (existsSync('.venv/bin/yt-dlp')?resolve('.venv/bin/yt-dlp'):'yt-dlp');
export const ytBaseArgs=['--ignore-config','--js-runtimes',`node:${process.execPath}`];
async function json(url) {
  const response=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error'});
  if(!response.ok) throw new Error(`Sumber metadata menolak permintaan (${response.status}).`);
  return response.json();
}
export async function resolveTracks(input, artist=false) {
  const parsed=inputKind(input);
  let query=parsed.value, notice='';
  if(parsed.kind==='spotify') {
    if(!/^\/(?:intl-[a-z]+\/)?track\//.test(new URL(query).pathname)) throw new Error('Spotify: gunakan link satu track dahulu; playlist/album belum didukung.');
    const data=await json(`https://open.spotify.com/oembed?url=${encodeURIComponent(query)}`);
    query=data.title;
    if(!query) throw new Error('Judul Spotify tidak tersedia. Cari judul dan artis secara manual.');
    notice='Link Spotify dibaca sebagai metadata. Pilih hasil YouTube yang cocok; audio bukan dari Spotify.';
  }
  if(parsed.kind==='apple') {
    const url=new URL(query); const id=url.searchParams.get('i');
    if(!id || !/^\d+$/.test(id)) throw new Error('Apple Music: gunakan Share Song dengan parameter i= untuk satu lagu.');
    const country=url.pathname.split('/')[1];
    const data=await json(`https://itunes.apple.com/lookup?id=${id}&country=${/^[a-z]{2}$/.test(country)?country:'us'}&entity=song`);
    const song=data.results?.find(x=>x.trackId===Number(id));
    if(!song) throw new Error('Metadata lagu Apple Music tidak tersedia di region ini.');
    query=`${song.artistName} ${song.trackName}`;
    notice='Link Apple Music dibaca sebagai metadata. Pilih hasil YouTube yang cocok; audio bukan dari Apple Music.';
  }
  const search=['search','spotify','apple'].includes(parsed.kind);
  const target=search?`ytsearch5:${query}${artist?' music':''}`:query;
  const {stdout}=await exec(ytPath,[...ytBaseArgs,'--no-playlist','--flat-playlist','--dump-single-json','--no-warnings','--socket-timeout','15','--',target],{timeout:45000,maxBuffer:4*1024*1024});
  const data=JSON.parse(stdout);
  const tracks=(data.entries || [data]).filter(Boolean).slice(0,5).map(entry=>({
    title:entry.title || 'Tanpa judul', artist:entry.uploader || entry.channel || '',
    url:entry.webpage_url || (entry.id && search?`https://www.youtube.com/watch?v=${entry.id}`:entry.url || target),
    source:parsed.kind==='soundcloud'?'SoundCloud':'YouTube', duration:entry.duration || null
  }));
  for(const track of tracks) inputKind(track.url);
  if(!tracks.length) throw new Error('Tidak ada lagu ditemukan.');
  return {tracks,notice,choose:search};
}
