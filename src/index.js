import {Client,GatewayIntentBits,Events,ActionRowBuilder,StringSelectMenuBuilder,MessageFlags,PermissionFlagsBits,ChannelType} from 'discord.js';
import {joinVoiceChannel,entersState,VoiceConnectionStatus,createAudioPlayer,createAudioResource,AudioPlayerStatus,StreamType,NoSubscriberBehavior} from '@discordjs/voice';
import {spawn} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {musicCardPayload} from './music-card.js';
import {resolve} from 'node:path';
import {TrackQueue} from './core.js';
import {resolveTracks,ytPath,ytBaseArgs} from './providers.js';
const guildId=process.env.DISCORD_GUILD_ID;
if(!process.env.DISCORD_TOKEN || !guildId) throw new Error('Jalankan npm run setup untuk mengisi token lokal.');
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildVoiceStates],allowedMentions:{parse:[]}});
const sessions=new Map(),choices=new Map(),locks=new Map(),cooldowns=new Map();
const idleMs=Math.max(30,Number(process.env.IDLE_SECONDS)||300)*1000;
function log(message){ console.log(new Date().toISOString(),message); }
function cleanProcesses(s){ for(const p of s.processes) {p.stdout?.unpipe();p.kill('SIGTERM');} s.processes=[]; }
async function serial(id,fn){ const previous=locks.get(id)||Promise.resolve(); const next=previous.catch(()=>{}).then(fn); locks.set(id,next); try{return await next;}finally{if(locks.get(id)===next)locks.delete(id);} }
function armIdle(s){clearTimeout(s.timer);s.timer=setTimeout(()=>{if(!s.current)destroy(s);},idleMs);s.timer.unref();}
function destroy(s){s.lastTrack=s.current||s.lastTrack;s.lastElapsed=s.player.state.resource?.playbackDuration/1000||s.lastElapsed||0;s.closed=true;clearInterval(s.cardTimer);void refreshCard(s);clearTimeout(s.timer);s.queue.clear();s.current=null;s.player.stop();cleanProcesses(s);s.connection?.destroy();sessions.delete(s.guildId);}
async function tell(s,message){ try{await s.textChannel?.send({content:message,allowedMentions:{parse:[]}});}catch{} }
function refreshCard(s){
  s.cardWork=(s.cardWork||Promise.resolve()).catch(()=>{}).then(async()=>{
    const track=s.current||s.lastTrack;if(!track)return;
    const status=s.player.state.status;
    const state=s.closed||!s.current?'stopped':status===AudioPlayerStatus.Paused||status===AudioPlayerStatus.AutoPaused?'paused':status===AudioPlayerStatus.Buffering?'buffering':'playing';
    const elapsed=s.current?(s.player.state.resource?.playbackDuration||0)/1000:s.lastElapsed||0;
    const payload=await musicCardPayload({track,elapsed,state,token:s.cardToken,queueLength:s.queue.items.length,disabled:s.closed});
    if(s.cardMessage)await s.cardMessage.edit({...payload,attachments:[]});
    else if(!s.closed)s.cardMessage=await s.textChannel.send(payload);
  }).catch(e=>log(`Music card error: ${e.code||e.name}`));
  return s.cardWork;
}
function advance(s){
  if(s.closed)return;
  cleanProcesses(s); s.current=s.queue.next();
  if(!s.current){clearInterval(s.cardTimer);void refreshCard(s);armIdle(s);return;}
  clearTimeout(s.timer);
  clearInterval(s.cardTimer);s.cardTimer=setInterval(()=>void refreshCard(s),15000);s.cardTimer.unref();
  const track=s.current;
  const args=['-hide_banner','-loglevel','error'];
  let source;
  if(track.local) args.push('-i',track.local);
  else {
    source=spawn(ytPath,[...ytBaseArgs,'--no-playlist','--no-warnings','--socket-timeout','15','--retries','2','-f','bestaudio/best','-o','-','--',track.url],{stdio:['ignore','pipe','pipe']});
    args.push('-i','pipe:0'); s.processes.push(source);
  }
  args.push('-vn','-af','volume=0.35','-f','s16le','-ar','48000','-ac','2','pipe:1');
  const ffmpeg=spawn(process.env.FFMPEG_PATH||'ffmpeg',args,{stdio:['pipe','pipe','pipe']});s.processes.push(ffmpeg);
  if(source)source.stdout.pipe(ffmpeg.stdin);else ffmpeg.stdin.end();
  ffmpeg.stdin.on('error',()=>{});
  let failureReported=false;
  function fail(){if(failureReported||s.current!==track||s.closed)return;failureReported=true;void tell(s,`Tidak dapat memutar **${track.title}**. Sumber mungkin membatasi akses; mencoba lagu berikutnya.`);s.player.stop(true);}
  for(const p of s.processes){p.on('error',fail);p.stderr.on('data',()=>{});p.on('close',code=>{if(code && code!==0)fail();});}
  const resource=createAudioResource(ffmpeg.stdout,{inputType:StreamType.Raw,metadata:track});
  s.player.play(resource);
  const watchdog=setTimeout(()=>{if(s.current===track && s.player.state.status!==AudioPlayerStatus.Playing)fail();},35000);watchdog.unref();
  const onState=(_,state)=>{if(state.status===AudioPlayerStatus.Playing&&s.current===track)cleanup();};
  const cleanup=()=>{clearTimeout(watchdog);s.player.off('stateChange',onState);};
  s.player.on('stateChange',onState);ffmpeg.once('close',cleanup);
}
async function getSession(interaction){
  const member=await interaction.guild.members.fetch(interaction.user.id);
  const channel=member.voice.channel;
  if(!channel)throw new Error('Masuk voice channel dahulu.');
  if(process.env.TRPD_TEST_VOICE_NAME && channel.name!==process.env.TRPD_TEST_VOICE_NAME)throw new Error('Tes hanya di voice '+process.env.TRPD_TEST_VOICE_NAME+'. Pindah ke channel tersebut dahulu.');
  if(channel.type===ChannelType.GuildStageVoice)throw new Error('Gunakan voice channel biasa untuk pemutar ini.');
  const old=sessions.get(interaction.guildId);
  if(old){if(old.channelId!==channel.id)throw new Error('Masuk ke voice channel bot untuk mengontrol musik.');old.textChannel=interaction.channel;return old;}
  const me=await interaction.guild.members.fetchMe();
  if(!channel.permissionsFor(me)?.has([PermissionFlagsBits.ViewChannel,PermissionFlagsBits.Connect,PermissionFlagsBits.Speak]))throw new Error('Bot memerlukan izin View Channel, Connect, dan Speak di voice channel ini.');
  return openSession(interaction.guild,channel,interaction.channel);
}
async function openSession(guild,channel,textChannel,testing=false){
  const player=createAudioPlayer({behaviors:{noSubscriber:NoSubscriberBehavior.Pause}});
  const connection=joinVoiceChannel({channelId:channel.id,guildId:guild.id,adapterCreator:guild.voiceAdapterCreator,selfDeaf:true,selfMute:false});
  const s={guildId:guild.id,channelId:channel.id,player,connection,queue:new TrackQueue(),current:null,processes:[],closed:false,textChannel:textChannel,cardToken:randomUUID(),cardMessage:null,testing};
  sessions.set(guild.id,s);
  player.on('stateChange',(before,after)=>log(`Audio ${before.status} -> ${after.status}; playedMs=${before.resource?.playbackDuration ?? after.resource?.playbackDuration ?? 0}`));
  connection.on('stateChange',(before,after)=>log(`Voice ${before.status} -> ${after.status}${after.status===VoiceConnectionStatus.Disconnected?`; reason=${after.reason}; closeCode=${after.closeCode ?? 'none'}`:''}`));
  player.on('stateChange',(before,after)=>{if(after.status===AudioPlayerStatus.Idle){s.lastTrack=s.current||s.lastTrack;s.lastElapsed=(before.resource?.playbackDuration||0)/1000;advance(s);}else if([AudioPlayerStatus.Playing,AudioPlayerStatus.Paused,AudioPlayerStatus.AutoPaused,AudioPlayerStatus.Buffering].includes(after.status)){void refreshCard(s);}});
  player.on('error',()=>{void tell(s,'Audio gagal diproses; melanjutkan antrean.');player.stop(true);});
  connection.on('error',()=>{void tell(s,'Koneksi voice bermasalah. Jalankan /play untuk mencoba lagi.');destroy(s);});
  connection.on(VoiceConnectionStatus.Disconnected,async()=>{try{await Promise.race([entersState(connection,VoiceConnectionStatus.Signalling,5000),entersState(connection,VoiceConnectionStatus.Connecting,5000)]);}catch{if(!s.closed)destroy(s);}});
  try{await entersState(connection,VoiceConnectionStatus.Ready,20000);connection.subscribe(player);armIdle(s);return s;}catch{destroy(s);throw new Error('Koneksi voice timeout. Periksa jaringan UDP, izin bot, dan kompatibilitas DAVE.');}
}
function applyPlayerControl(s,action){
  if(!s.current)throw new Error('Tidak ada musik yang sedang diputar.');
  if(action==='toggle'){if(s.player.state.status===AudioPlayerStatus.Paused)s.player.unpause();else s.player.pause();}
  else if(action==='skip')s.player.stop(true);
  else if(action==='stop'){s.queue.clear();s.player.stop(true);}
  else throw new Error('Kontrol tidak dikenal.');
}
async function enqueue(i,track){const s=await getSession(i);s.queue.add({...track,requestedBy:i.member?.displayName||i.user.username});if(!s.current)advance(s);else void refreshCard(s);return `Ditambahkan: **${track.title}** · ${track.source}`;}
const help='**TRPD Music**\n/play query:judul atau link · /search · /artist\n/queue · /nowplaying · /pause · /resume · /skip · /stop · /leave\n/testaudio: nada uji 8 detik\nSpotify/Apple Music: metadata lalu pilihan sumber YouTube. Playlist belum didukung. Tidak memakai akun/cookie musik. Gunakan konten yang boleh diputar. Antrean direset saat bot restart.';
client.on(Events.InteractionCreate,async i=>{
  if(!i.isChatInputCommand()&&!i.isStringSelectMenu()&&!i.isButton())return;
  if(!i.inGuild()||i.guildId!==guildId){await i.reply({content:'Bot ini khusus server TRPD.',flags:MessageFlags.Ephemeral});return;}
  try{
    if(i.isButton()){
      if(!i.customId.startsWith('music:'))return;
      await i.deferReply({flags:MessageFlags.Ephemeral});
      await serial(i.guildId,async()=>{
        const [,token,action]=i.customId.split(':');const s=sessions.get(i.guildId);
        if(!s||s.cardToken!==token||s.cardMessage?.id!==i.message.id)throw new Error('Kartu ini sudah tidak aktif. Gunakan /play untuk mulai lagi.');
        if(action==='queue'){await i.editReply(s.queue.items.map((t,n)=>`${n+1}. ${t.title}`).join('\n').slice(0,1800)||'Antrean kosong.');return;}
        await getSession(i);
        applyPlayerControl(s,action);
        await refreshCard(s);await i.editReply(action==='stop'?'⏹️ Musik dihentikan dan antrean dikosongkan.':action==='skip'?'⏭️ Lagu dilewati.':s.player.state.status===AudioPlayerStatus.Paused?'⏸️ Musik dijeda.':'▶️ Musik dilanjutkan.');
      });return;
    }
    if(i.isStringSelectMenu()){
      if(!i.customId.startsWith('trpd:'))return;
      const choice=choices.get(i.customId);
      if(!choice||choice.expires<Date.now())throw new Error('Pilihan sudah kedaluwarsa. Cari ulang.');
      if(choice.user!==i.user.id)throw new Error('Pilihan ini hanya untuk pengguna yang melakukan pencarian.');
      const track=choice.tracks[Number(i.values[0])];if(!track)throw new Error('Pilihan tidak valid.');
      await i.deferUpdate();
      const result=await serial(i.guildId,()=>enqueue(i,track));choices.delete(i.customId);
      await i.editReply({content:result,components:[]});return;
    }
    await i.deferReply({flags:MessageFlags.Ephemeral});
    const name=i.commandName;
    if(name==='testvercel'){
      if(!i.memberPermissions?.has(PermissionFlagsBits.Administrator))throw new Error('Tes ini hanya untuk admin server.');
      await serial(i.guildId,async()=>{
        if(sessions.has(i.guildId))throw new Error('Ada sesi musik aktif. Selesaikan sesi itu sebelum tes.');
        await i.editReply('Tes sekali dimulai di 🥩 | Three Little Birds. Akunmu tidak dipindahkan; bot akan play, jeda, lanjut, lewati, lalu stop dan keluar.');
        const local=i.options.getString('source')==='local';
        const url=await runIsolatedPlayerTest({local});
        await i.editReply(`✅ Tes ${local?'musik uji lokal':'YouTube'} selesai: play → jeda → lanjut → lewati → stop. Antrean kosong dan bot keluar. ${url}`);
      });return;
    }
    if(name==='ping'){await i.editReply(`Pong! TRPD Music online · Gateway ${Math.round(client.ws.ping)} ms`);return;}
    if(name==='help'){await i.editReply(help);return;}
    if(['play','search','artist'].includes(name)){
      const key=i.user.id; if((cooldowns.get(key)||0)>Date.now())throw new Error('Tunggu 5 detik sebelum mencari lagi.');cooldowns.set(key,Date.now()+5000);
      const result=await resolveTracks(i.options.getString('query',true),name==='artist');
      if(!result.choose&&name==='play'){await i.editReply(await serial(i.guildId,()=>enqueue(i,result.tracks[0])));return;}
      const id=`trpd:${i.id}`;choices.set(id,{tracks:result.tracks,user:i.user.id,expires:Date.now()+120000});
      setTimeout(()=>choices.delete(id),120000).unref();
      const menu=new StringSelectMenuBuilder().setCustomId(id).setPlaceholder('Pilih lagu untuk dimasukkan ke antrean').addOptions(result.tracks.map((t,n)=>({label:t.title.slice(0,100),description:`${t.artist} · ${t.source}`.slice(0,100),value:String(n)})));
      await i.editReply({content:`${result.notice || 'Hasil pencarian:'}\nPilih lagu dalam 2 menit.`,components:[new ActionRowBuilder().addComponents(menu)]});return;
    }
    await serial(i.guildId,async()=>{
      if(name==='testaudio'){await i.editReply(await enqueue(i,{title:'TRPD Sound Check (8 detik)',local:resolve('assets/test-tone.wav'),source:'Nada uji lokal'}));return;}
      const s=sessions.get(i.guildId);
      if(['queue','nowplaying'].includes(name)){await i.editReply(s?`Sekarang: ${s.current?.title||'Tidak ada'}\n${name==='queue'?(s.queue.items.map((t,n)=>`${n+1}. ${t.title}`).join('\n').slice(0,1700)||'Antrean kosong.'):''}`:'Belum ada sesi musik.');return;}
      if(!s)throw new Error('Belum ada sesi musik. Gunakan /play.');
      await getSession(i);
      if(name==='pause')s.player.pause();else if(name==='resume')s.player.unpause();
      else if(name==='skip'){if(!s.current)throw new Error('Tidak ada lagu untuk dilewati.');s.player.stop(true);}
      else if(name==='stop'){s.queue.clear();s.player.stop(true);}
      else if(name==='leave')destroy(s);else throw new Error('Command tidak dikenal.');
      await i.editReply(`✅ ${name}`);
    });
  }catch(error){
    const raw=error?.message||'';
    const message=raw.includes('Command failed')?'Provider musik belum dapat diakses dari jaringan ini. Coba judul lain atau /testaudio.':raw.slice(0,1200)||'Terjadi kesalahan.';
    try{if(i.deferred||i.replied)await i.editReply({content:message,components:[]});else await i.reply({content:message,flags:MessageFlags.Ephemeral});}catch{}
    log(`Interaction error: ${error?.name||'Error'}`);
  }
});
client.on(Events.VoiceStateUpdate,(_,state)=>{const s=sessions.get(state.guild.id);if(!s||s.testing)return;const channel=state.guild.channels.cache.get(s.channelId);if(channel&&!channel.members.some(m=>!m.user.bot))destroy(s);});
client.once(Events.ClientReady,c=>log(`TRPD Music online: ${c.user.tag}`));
client.on(Events.Error,()=>log('Discord client error; lihat koneksi jaringan.'));
for(const signal of ['SIGINT','SIGTERM'])process.on(signal,()=>{for(const s of sessions.values())destroy(s);client.destroy();process.exit(0);});
await client.login(process.env.DISCORD_TOKEN);

export async function runIsolatedPlayerTest({local=false}={}){
  if(!client.isReady())await new Promise(resolve=>client.once(Events.ClientReady,resolve));
  const guild=await client.guilds.fetch(guildId);const channels=await guild.channels.fetch();
  const channel=channels.find(c=>c?.name==='🥩 | Three Little Birds'&&c.type===ChannelType.GuildVoice);
  if(!channel)throw new Error('Voice Three Little Birds tidak ditemukan.');
  const textChannel=channels.get('952670168268558376');
  const s=await openSession(guild,channel,textChannel,true);
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  try{
    let tracks;
    if(local)tracks=[{title:'TRPD Original · Instrumental Sound Check',artist:'TRPD',local:resolve('assets/test-music.wav'),source:'Musik uji lokal',duration:24}];
    else try{({tracks}=await resolveTracks('https://www.youtube.com/watch?v=cIcgpKvh-r4'));}catch(e){
      const detail=String(e.stderr||e.message||'').split('\n').filter(l=>/ERROR:|WARNING:/.test(l)).join(' ').slice(0,1500);
      log('SMOKE provider failure: '+detail);throw e;
    }
    log('SMOKE source: '+(local?'original local test music':'YouTube'));
    s.queue.add({...tracks[0],requestedBy:'TRPD · tes mandiri'});advance(s);
    await entersState(s.player,AudioPlayerStatus.Playing,45000);await refreshCard(s);
    if(!s.cardMessage)throw new Error('Kartu gagal dikirim ke Discord.');
    log('SMOKE playing in Three Little Birds');await wait(5000);
    applyPlayerControl(s,'toggle');await entersState(s.player,AudioPlayerStatus.Paused,5000);await refreshCard(s);log('SMOKE pause PASS');await wait(2000);
    applyPlayerControl(s,'toggle');await entersState(s.player,AudioPlayerStatus.Playing,5000);await refreshCard(s);log('SMOKE resume PASS');await wait(4000);
    s.queue.add({...tracks[0],requestedBy:'TRPD · tes antrean'});
    if(s.queue.items.length!==1)throw new Error('Queue failed');log('SMOKE queue PASS');
    applyPlayerControl(s,'skip');await entersState(s.player,AudioPlayerStatus.Playing,45000);await refreshCard(s);log('SMOKE skip PASS');await wait(4000);
    applyPlayerControl(s,'stop');await entersState(s.player,AudioPlayerStatus.Idle,5000);await refreshCard(s);
    const message=await s.cardMessage.fetch();const data=message.components[0].toJSON();
    if(data.type!==17||data.components[1].components.length!==4||!data.components[1].components.every(b=>b.disabled)||s.queue.items.length)throw new Error('Final card/stop contract failed');
    log('SMOKE stop PASS; V2 container + 4 disabled controls; queue empty');
    log('SMOKE message '+message.url);
    return message.url;
  }finally{destroy(s);await s.cardWork;}
}
