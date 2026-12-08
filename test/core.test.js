import test from 'node:test';
import assert from 'node:assert/strict';
import {TrackQueue,inputKind} from '../src/core.js';
test('queue FIFO, clear, and capacity',()=>{const q=new TrackQueue(2);q.add({title:'A'});q.add({title:'B'});assert.throws(()=>q.add({title:'C'}));assert.equal(q.next().title,'A');assert.equal(q.next().title,'B');assert.equal(q.next(),undefined);q.add({title:'D'});q.clear();assert.equal(q.next(),undefined);});
test('classifies queries and supported music URLs',()=>{assert.equal(inputKind('Tulus Monokrom').kind,'search');assert.equal(inputKind('https://youtu.be/abc').kind,'youtube');assert.equal(inputKind('https://open.spotify.com/track/abc').kind,'spotify');assert.equal(inputKind('https://music.apple.com/id/album/a/1?i=2').kind,'apple');assert.equal(inputKind('https://soundcloud.com/a/b').kind,'soundcloud');});
test('rejects network/file URL injection and unsupported targets',()=>{for(const value of ['','https://127.0.0.1/a','http://youtube.com/a','https://youtube.com.evil.example/a','https://youtube.com@evil.example/a','https://user:pass@youtube.com/a','https://youtube.com:8443/a','file:///etc/passwd','ftp://example.com/a','a'.repeat(501)])assert.throws(()=>inputKind(value),value);});
test('shell metacharacters stay an inert search string',()=>{assert.equal(inputKind('song $(whoami); echo hi').kind,'search');});
