const W=require(__dirname+'/../groups.js');
const exp={p1:1,p2:2,pm:2,pg:2,cm:4,pmm:4,pmg:4,pgg:4,cmm:8,p4:4,p4m:8,p4g:8,p3:3,p3m1:6,p31m:6,p6:6,p6m:12};
let bad=0;
for(const g of W.GROUPS){const n=W.ops(g.id).length;const c=W.classify(g.id);const ok=c===g.id;
 if(!ok||(exp[g.id]!==undefined&&n!==exp[g.id])){bad++;} console.log(g.id.padEnd(5),'ops',n,'classified',c,ok?'':'  <<<<< MISMATCH', exp[g.id]!==n?'(exp ops '+exp[g.id]+')':'');}
console.log('bad',bad);
