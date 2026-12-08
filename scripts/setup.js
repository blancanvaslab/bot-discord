import {writeFileSync,existsSync,chmodSync} from 'node:fs';
import readline from 'node:readline';
if(!process.stdin.isTTY)throw new Error('Buka setup di Terminal interaktif.');
console.log('TRPD Music — setup token lokal');
console.log('Token disimpan hanya di .env (izin 600), tidak ditampilkan atau dikirim ke chat.');
if(existsSync('.env'))console.log('File .env yang ada akan diperbarui dengan token yang kamu masukkan.');
console.log('Tempel token bot dari Discord Developer Portal, lalu tekan Enter. Ctrl+C untuk batal.');
readline.emitKeypressEvents(process.stdin);process.stdin.setRawMode(true);process.stdin.resume();
let secret='';
process.stdin.on('keypress',(text,key={})=>{
  if(key.ctrl&&key.name==='c'){process.stdin.setRawMode(false);process.exit(1);}
  if(key.name==='return'){
    secret=secret.trim();
    if(secret.length<30 || /\s/.test(secret)){console.log('\nFormat token tidak valid. Jalankan setup lagi.');process.stdin.setRawMode(false);process.exit(1);}
    writeFileSync('.env',`DISCORD_TOKEN=${secret}\nDISCORD_CLIENT_ID=1126050671146311740\nDISCORD_GUILD_ID=872453487332564992\nIDLE_SECONDS=300\nYTDLP_PATH=\nFFMPEG_PATH=/opt/homebrew/bin/ffmpeg\n`,{mode:0o600});
    chmodSync('.env',0o600);
    console.log('\nToken tersimpan. Kembali ke chat dan beri tahu: token sudah tersimpan.');process.stdin.setRawMode(false);process.exit(0);
  }
  if(key.name==='backspace'){secret=secret.slice(0,-1);return;}
  if(text&&!key.ctrl&&!key.meta)secret+=text;
});
