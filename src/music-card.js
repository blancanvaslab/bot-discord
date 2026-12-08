import sharp from 'sharp';
import {AttachmentBuilder,ActionRowBuilder,ButtonBuilder,ButtonStyle,MessageFlags,ContainerBuilder,MediaGalleryBuilder,MediaGalleryItemBuilder} from 'discord.js';
const covers=new Map();
export function formatTime(value){if(!Number.isFinite(value)||value<0)return '--:--';const s=Math.floor(value);return `${Math.floor(s/60).toString().padStart(2,'0')}:${(s%60).toString().padStart(2,'0')}`;}
const xml=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const shorten=(s,n)=>[...String(s||'')].length>n?[...String(s)].slice(0,n-1).join('')+'…':String(s||'');
async function cover(track){
  if(!track.url||track.source!=='YouTube')return null;
  let id;try{const u=new URL(track.url);id=u.hostname==='youtu.be'?u.pathname.slice(1):u.searchParams.get('v');}catch{return null;}
  if(!/^[\w-]{11}$/.test(id||''))return null;
  if(covers.has(id))return covers.get(id);
  try{
    const r=await fetch(`https://i.ytimg.com/vi/${id}/hqdefault.jpg`,{signal:AbortSignal.timeout(5000),redirect:'error'});
    if(!r.ok)return null;
    const chunks=[];let size=0;for await(const c of r.body){size+=c.length;if(size>2e6)throw new Error('cover too large');chunks.push(c);}
    const data=await sharp(Buffer.concat(chunks),{limitInputPixels:16000000}).resize(336,336,{fit:'cover'}).png().toBuffer();
    const uri='data:image/png;base64,'+data.toString('base64');
    if(covers.size>=20)covers.delete(covers.keys().next().value);covers.set(id,uri);return uri;
  }catch{return null;}
}
export async function renderMusicCard({track,elapsed=0,state='playing'}){
  const artwork=await cover(track);const active=state==='playing';const paused=state==='paused';
  const accent=active?'#28e276':paused?'#ffc95c':'#899099';
  const label=active?'NOW PLAYING':paused?'PAUSED':state==='buffering'?'LOADING':'STOPPED';
  const progress=track.duration?Math.min(1,Math.max(0,elapsed/track.duration)):0;
  const remaining=track.duration?Math.max(0,track.duration-elapsed):null;
  const title=String(track.title||'Tanpa judul');
  const words=title.split(/\s+/);const lines=[''];
  for(const word of words){const i=lines.length-1;if((lines[i]+' '+word).trim().length>26&&lines[i]){if(lines.length===2){lines[1]=shorten(lines[1]+' '+word,27);break;}lines.push(word);}else lines[i]=(lines[i]+' '+word).trim();}
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="420" viewBox="0 0 1000 420">
  <defs><clipPath id="artwork"><rect x="38" y="42" width="336" height="336" rx="30"/></clipPath><radialGradient id="glow" cx="0.1" cy="0.1" r="0.85"><stop stop-color="#3b2d15"/><stop offset="1" stop-color="#080909"/></radialGradient></defs>
  <rect width="1000" height="420" fill="#080909"/><rect width="1000" height="420" fill="url(#glow)"/>
  <rect x="38" y="42" width="336" height="336" rx="30" fill="#171818" stroke="#383128"/>
  ${artwork?`<image href="${artwork}" x="38" y="42" width="336" height="336" clip-path="url(#artwork)"/>`:'<text x="206" y="230" fill="#f9a332" font-size="62" font-weight="bold" text-anchor="middle" font-family="Arial">TRPD</text>'}
  <g font-family="Arial, sans-serif">
  <text x="420" y="68" fill="${active?'#ff9f1a':accent}" font-size="14" letter-spacing="2.5">TRPD MUSIC · ${label}</text>
  ${lines.map((line,i)=>`<text x="420" y="${119+i*43}" fill="#faf9f6" font-family="Georgia, serif" font-size="36" font-weight="bold">${xml(shorten(line,28))}</text>`).join('')}
  <text x="420" y="209" fill="#aaa9a5" font-size="24">${xml(shorten(track.artist||'TRPD Music',36))}</text>
  <rect x="420" y="258" width="530" height="9" rx="4.5" fill="#303130"/><rect x="420" y="258" width="${530*progress}" height="9" rx="4.5" fill="${active||paused?'#ff9617':'#81858a'}"/>
  <text x="420" y="302" fill="#cccac4" font-size="23">${formatTime(elapsed)}</text><text x="950" y="302" text-anchor="end" fill="#cccac4" font-size="23">${remaining!==null?'-'+formatTime(remaining):'--:--'}</text>
  <text x="420" y="354" fill="#8f918f" font-size="17">${xml(shorten(track.requestedBy?'Diminta '+track.requestedBy:'Musik untuk TRPD',34))}</text>
  <text x="950" y="354" text-anchor="end" fill="#ffad42" font-size="17">${xml(track.source||'LOCAL')}</text>
  </g></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}
export async function musicCardPayload({track,elapsed=0,state='playing',token,queueLength=0,disabled=false}){
  const image=await renderMusicCard({track,elapsed,state});
  const paused=state==='paused';const ended=disabled||state==='stopped';
  const row=new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(`music:${token}:toggle`).setLabel(paused?'Lanjutkan':'Jeda').setEmoji(paused?'▶️':'⏸️').setStyle(ButtonStyle.Secondary).setDisabled(ended||state==='buffering'),
    new ButtonBuilder().setCustomId(`music:${token}:skip`).setLabel('Lewati').setEmoji('⏭️').setStyle(ButtonStyle.Secondary).setDisabled(ended),
    new ButtonBuilder().setCustomId(`music:${token}:stop`).setLabel('Stop').setEmoji('⏹️').setStyle(ButtonStyle.Danger).setDisabled(ended),
    new ButtonBuilder().setCustomId(`music:${token}:queue`).setLabel(`Antrean · ${queueLength}`).setStyle(ButtonStyle.Secondary).setDisabled(ended)
  );
  const gallery=new MediaGalleryBuilder().addItems(new MediaGalleryItemBuilder().setURL('attachment://trpd-player.png').setDescription(shorten(`${track.title} — ${track.artist||'TRPD Music'} · ${state} · ${formatTime(elapsed)} / ${formatTime(track.duration)}`,1024)));
  const container=new ContainerBuilder().addMediaGalleryComponents(gallery).addActionRowComponents(row);
  return {flags:MessageFlags.IsComponentsV2,files:[new AttachmentBuilder(image,{name:'trpd-player.png'})],components:[container],allowedMentions:{parse:[]}};
}
