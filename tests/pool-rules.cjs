const fs=require('fs'),vm=require('vm'),assert=require('assert/strict');const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(require('path').join(__dirname,'../party-games.js'),'utf8').split('window.JoysPool=')[0]+';globalThis.P=JoysPool',ctx);const P=ctx.P;
let m=new P();assert.equal(m.balls.length,16);assert.equal(new Set(m.balls.map(b=>b.n)).size,16);assert.equal(m.balls.find(b=>b.n===8).y,220);assert(m.place(230,220));assert(m.start(0,850,1,0));assert.equal(m.behind,false);assert.equal(m.headRestricted,false);for(let i=0;i<3000&&m.moving;i++)m.step(1/120);assert(!m.moving);assert(m.balls.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.y)));assert.equal(m.shots,1);console.log('PASS 16-ball rack, break physics, settling and no automatic shots');
function shot(){const p=new P();p.break=false;p.hand=false;p.called={ball:1,pocket:0};p.first=1;p.rail=true;p.potted=[];p.scratch=false;p.preRemaining=7;return p;}
m=shot();m.potted=[{n:1,pocket:0}];m.balls.find(b=>b.n===1).sunk=true;m.adjudicate();assert.equal(m.groups[0],'solids');assert.equal(m.groups[1],'stripes');assert.equal(m.player,0);
m=shot();m.adjudicate();assert.equal(m.player,1);
m=shot();m.scratch=true;m.adjudicate();assert(m.hand);assert.equal(m.player,1);assert(!m.behind);assert(!m.place(610,220));assert(m.place(350,150));
m=shot();m.groups=['solids','stripes'];m.first=9;m.adjudicate();assert(m.hand);assert.equal(m.player,1);
m=shot();m.rail=false;m.adjudicate();assert(m.hand);
m=shot();m.groups=['solids','stripes'];m.preRemaining=0;m.first=8;m.called={ball:8,pocket:3};m.potted=[{n:8,pocket:3}];m.adjudicate();assert.equal(m.winner,0);
m=shot();m.potted=[{n:8,pocket:0}];m.adjudicate();assert.equal(m.winner,1);
m=shot();m.groups=['solids','stripes'];m.preRemaining=0;m.first=8;m.called={ball:8,pocket:3};m.potted=[{n:8,pocket:2}];m.adjudicate();assert.equal(m.winner,1);
m=shot();m.break=true;m.potted=[{n:8,pocket:0}];m.balls.find(b=>b.n===8).sunk=true;m.adjudicate();assert(!m.balls.find(b=>b.n===8).sunk);assert.equal(m.winner,null);assert.equal(m.player,0);
m=shot();m.break=true;m.rails=new Set([1,2,3]);m.adjudicate();assert.equal(m.choice,'break');
console.log('PASS open table, called shot, group assignment, fouls, ball in hand, illegal break, 8 on break, early 8 and legal winning 8');
