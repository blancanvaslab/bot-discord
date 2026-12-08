import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {generateDependencyReport} from '@discordjs/voice';
import {ytPath} from '../src/providers.js';
console.log(generateDependencyReport());
for(const bin of ['ffmpeg',ytPath]){const r=spawnSync(bin,[bin==='ffmpeg'?'-version':'--version'],{encoding:'utf8'});console.log(`${bin}: ${r.status===0?'OK':'TIDAK TERSEDIA'}`);}
console.log(`File token: ${existsSync('.env')?'tersedia (isi tidak dibaca/ditampilkan)':'belum diisi'}`);
console.log(`Nada uji: ${existsSync('assets/test-tone.wav')?'OK':'tidak tersedia'}`);
