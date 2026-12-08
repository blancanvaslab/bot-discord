import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {musicCardPayload,formatTime} from '../src/music-card.js';
const track={title:'A & B <live> "session"',artist:'TRPD',source:'Local',duration:180};
test('V2 player has one container, no legacy embed, and all controls inside',async()=>{
 const p=await musicCardPayload({track,elapsed:69,token:'test'});
 assert.equal(p.flags,32768);assert.equal(p.embeds,undefined);assert.equal(p.content,undefined);
 const c=p.components[0].toJSON();assert.equal(p.components.length,1);assert.equal(c.type,17);
 assert.equal(c.components[0].type,12);const row=c.components[1];assert.equal(row.type,1);assert.equal(row.components.length,4);
 assert.ok(row.components.every(b=>b.custom_id.startsWith('music:test:')));
 const meta=await sharp(p.files[0].attachment).metadata();assert.equal(meta.width,1000);assert.equal(meta.height,420);
});
test('paused controls resume, stopped controls disabled',async()=>{
 const paused=await musicCardPayload({track,state:'paused',token:'test'});
 assert.equal(paused.components[0].toJSON().components[1].components[0].label,'Lanjutkan');
 const stopped=await musicCardPayload({track,state:'stopped',token:'test'});
 assert.ok(stopped.components[0].toJSON().components[1].components.every(c=>c.disabled));
});
test('duration handles unknown and long tracks',()=>{assert.equal(formatTime(null),'--:--');assert.equal(formatTime(69),'01:09');assert.equal(formatTime(3661),'61:01');});
