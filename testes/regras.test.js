const D = require('../engine.js');
const assert = require('assert');
const sq = n => { const c='abcdefgh'.indexOf(n[0]); const r=8-(+n.slice(1)); return r*8+c; };
const empty = () => new Array(64).fill(0);
const set = (b, o) => { for (const k in o) b[sq(k)] = o[k]; return b; };
const names = ms => ms.map(D.notation).sort();
let n=0; const t=(name,fn)=>{fn();n++;console.log('ok',name);};

t('abertura: 7 lances das brancas', ()=>{ const ms=D.genMoves(D.initial(),1); assert.equal(ms.length,7); assert.equal(D.genMoves(D.initial(),-1).length,7); });
t('peça comum não anda para trás', ()=>{ const b=set(empty(),{d4:1}); assert.deepEqual(names(D.genMoves(b,1)),['d4-c5','d4-e5']); });
t('captura obrigatória', ()=>{ const b=set(empty(),{d4:1,e5:-1,a1:1}); assert.deepEqual(names(D.genMoves(b,1)),['d4xf6']); });
t('peça comum captura para trás', ()=>{ const b=set(empty(),{d4:1,c3:-1}); assert.deepEqual(names(D.genMoves(b,1)),['d4xb2']); });
t('lei da maioria', ()=>{ const b=set(empty(),{c1:1,d2:-1,b2:-1,b4:-1,g1:1}); // c1xe3 (1) ou c1xa3xc5 (2)
  assert.deepEqual(names(D.genMoves(b,1)),['c1xa3xc5']); });
t('captura múltipla', ()=>{ const b=set(empty(),{a1:1,b2:-1,d4:-1,f6:-1}); assert.deepEqual(names(D.genMoves(b,1)),['a1xc3xe5xg7']); });
t('dama anda várias casas', ()=>{ const b=set(empty(),{a1:2}); assert.equal(D.genMoves(b,1).length,7); });
t('dama voadora captura de longe e escolhe onde parar', ()=>{ const b=set(empty(),{a1:2,d4:-1}); assert.deepEqual(names(D.genMoves(b,1)),['a1xe5','a1xf6','a1xg7','a1xh8']); });
t('dama: só para onde continua (maioria)', ()=>{ const b=set(empty(),{a1:2,c3:-1,f4:-1}); // a1xd4? d4 then f4? not diagonal. a1x(c3) landing d4,e5,f6..; from e5: f4 adjacent -> g3
  const ms=names(D.genMoves(b,1)); assert.deepEqual(ms,['a1xe5xg3','a1xe5xh2']); });
t('não pula a mesma peça duas vezes e peça capturada bloqueia', ()=>{ // dama cercando
  const b=set(empty(),{b2:2,c3:-1,e5:-1,f4:-1,d6:-1});
  const ms=D.genMoves(b,1); ms.forEach(m=>assert.equal(new Set(m.captured).size,m.captured.length));
  console.log('   ', names(ms).join(' ')); });
t('promove no fim do lance', ()=>{ const b=set(empty(),{c7:1}); const ms=D.genMoves(b,1); assert.ok(ms.every(m=>m.promote)); const nb=D.apply(b,ms[0]); assert.equal(nb[ms[0].to],2); });
t('passa pela última linha capturando e não vira dama', ()=>{ const b=set(empty(),{a5:1,b6:-1,d6:-1}); // a5xc7xe5
  const ms=D.genMoves(b,1); assert.deepEqual(names(ms),['a5xc7xe5']); assert.equal(ms[0].promote,false); const nb=D.apply(b,ms[0]); assert.equal(nb[sq('e5')],1); assert.equal(nb[sq('b6')],0); assert.equal(nb[sq('d6')],0); });
t('pretas promovem na linha 1', ()=>{ const b=set(empty(),{d2:-1}); const ms=D.genMoves(b,-1); assert.ok(ms.every(m=>m.promote)); assert.equal(D.apply(b,ms[0])[ms[0].to],-2); });
t('sem lances = sem jogadas', ()=>{ const b=set(empty(),{a1:1,b2:-1,c3:-1}); assert.equal(D.genMoves(b,1).length,0); });
t('IA pega a captura dupla', ()=>{ const b=set(empty(),{c1:1,d2:-1,b2:-1,b4:-1,h8:-1}); const m=D.bestMove(b,1,2); assert.equal(D.notation(m),'c1xa3xc5'); });

// partidas completas IA x aleatório / IA x IA
let wins={ia:0,rand:0,draw:0};
for (let g=0; g<20; g++){ let b=D.initial(), s=1, plies=0, quiet=0; const iaSide = g%2?1:-1;
  while(true){ const ms=D.genMoves(b,s); if(!ms.length){ (s===iaSide?wins.rand++:wins.ia++); break; }
    for(const m of ms){ assert.ok(b[m.from]&&D.sgn(b[m.from])===s); for(const c of m.captured) assert.equal(D.sgn(b[c]),-s); assert.equal(b[m.to]===0||m.to===m.from,true); }
    const m = s===iaSide ? D.bestMove(b,s,1) : ms[Math.floor(Math.random()*ms.length)];
    assert.ok(ms.some(x=>D.notation(x)===D.notation(m)));
    const nb=D.apply(b,m); const cnt=x=>x.filter(v=>v).length; assert.equal(cnt(b)-cnt(nb), m.captured.length);
    quiet = (m.captured.length||Math.abs(m.piece)===1)?0:quiet+1; b=nb; s=-s; plies++;
    if(quiet>=40||plies>400){wins.draw++;break;} } }
console.log('IA médio x aleatório', wins); assert.ok(wins.ia>=17);
let t0=performance.now(); D.bestMove(D.initial(),1,2); console.log('difícil, abertura ms', Math.round(performance.now()-t0));
console.log(n,'testes ok');
