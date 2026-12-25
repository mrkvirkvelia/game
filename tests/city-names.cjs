const fs=require('node:fs'),assert=require('node:assert/strict');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
for(const name of ['vake','saburtalo','map','lisi111','listings','chavchavadze']){
 const data=JSON.parse(read('data/'+name+'.json'));
 assert(!/[\u0400-\u052f]/.test(JSON.stringify(data)),name);
 if(data.fronts)for(const [id] of data.fronts)assert(data.points[id][3],name+' empty sign '+id);
}
const avenue=read('chavchavadze.html');
assert.equal(avenue.match(/id="poi-/g).length,43);
assert(!/[\u0400-\u052f]/.test(avenue));
console.log('PASS city names, signs, stations and avenue cards');
