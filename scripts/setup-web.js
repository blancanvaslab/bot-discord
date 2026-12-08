import http from 'node:http';
import {randomBytes} from 'node:crypto';
import {writeFileSync,chmodSync} from 'node:fs';
const nonce=randomBytes(24).toString('hex');
const origin='http://127.0.0.1:18763';
const path=`/setup/${nonce}`;
const server=http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'");
  if(req.headers.host!=='127.0.0.1:18763'||req.url!==path){res.writeHead(404);res.end();return;}
  if(req.method==='GET'){
    res.setHeader('Content-Type','text/html; charset=utf-8');
    res.end(`<html lang="id"><title>Setup lokal TRPD Music</title><body style="font:18px system-ui;max-width:600px;margin:80px auto"><h1>Setup lokal TRPD Music</h1><p>Token disimpan di .env pada Mac ini. Tidak dikirim ke layanan lain.</p><form method="POST" autocomplete="off"><label for="token">Token bot Discord</label><p><input id="token" name="token" type="password" autocomplete="off" required minlength="30" style="width:100%;padding:12px"></p><button type="submit">Simpan token lokal</button></form></body></html>`);return;
  }
  if(req.method!=='POST'||req.headers.origin!==origin){res.writeHead(403);res.end();return;}
  let body='';for await(const chunk of req){body+=chunk;if(body.length>4096){res.writeHead(413);res.end();return;}}
  const token=new URLSearchParams(body).get('token')?.trim();
  if(!token||token.length<30||!/^[A-Za-z0-9_.-]+$/.test(token)){res.writeHead(400);res.end('Format token tidak valid.');return;}
  writeFileSync('.env',`DISCORD_TOKEN=${token}\nDISCORD_CLIENT_ID=1126050671146311740\nDISCORD_GUILD_ID=872453487332564992\nIDLE_SECONDS=300\nYTDLP_PATH=\nFFMPEG_PATH=/opt/homebrew/bin/ffmpeg\n`,{mode:0o600});chmodSync('.env',0o600);
  res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<title>Setup selesai</title><h1>Token tersimpan secara lokal</h1><p>Form sudah ditutup. Bot siap dihubungkan.</p>');
  console.log('TOKEN_SAVED');setTimeout(()=>server.close(),1000).unref();
});
server.listen(18763,'127.0.0.1',()=>console.log(origin+path));
setTimeout(()=>{server.close();process.exit(0);},10*60*1000).unref();
