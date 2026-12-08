import {spawn} from 'node:child_process';
import {createAudioResource,StreamType} from '@discordjs/voice';
const ff=spawn('ffmpeg',['-hide_banner','-loglevel','error','-i','assets/test-tone.wav','-f','s16le','-ar','48000','-ac','2','pipe:1'],{stdio:['ignore','pipe','inherit']});
const resource=createAudioResource(ff.stdout,{inputType:StreamType.Raw});
let packets=0,bytes=0;
const timer=setTimeout(()=>{ff.kill();console.error('Codec timeout');process.exit(1);},15000);
try{for await(const packet of resource.playStream){packets++;bytes+=packet.length;}}
finally{clearTimeout(timer);}
if(packets<390||bytes===0)throw new Error(`Audio encoding gagal: ${packets} packets`);
console.log(`PASS: audio lokal 8 detik → FFmpeg PCM → Opus (${packets} packets, ${bytes} bytes). Belum menguji koneksi Discord.`);
