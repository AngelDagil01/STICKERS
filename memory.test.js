import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';
import {memorySample} from './supervision.js';
test('memorySample lee cgroup y ordena procesos por RSS sin exponer argumentos',()=>{
 const d=fs.mkdtempSync(path.join(os.tmpdir(),'m-')),cg=d+'/cg',pr=d+'/proc';fs.mkdirSync(cg);fs.mkdirSync(pr+'/1',{recursive:true});fs.mkdirSync(pr+'/2',{recursive:true});
 fs.writeFileSync(cg+'/memory.current',String(500*1048576));fs.writeFileSync(cg+'/memory.max',String(1000*1048576));fs.writeFileSync(cg+'/memory.events','oom 0\noom_kill 6\n');
 fs.writeFileSync(pr+'/1/status','Name:\tnode\nVmRSS:\t102400 kB\n');fs.writeFileSync(pr+'/2/status','Name:\tchromium\nVmRSS:\t409600 kB\n');
 assert.deepEqual(memorySample(cg,pr),{currentMb:500,maxMb:1000,oomKill:6,top:['chromium:400','node:100']});
});
