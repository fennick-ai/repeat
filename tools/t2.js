const WG=require(__dirname+'/../groups.js');global.WG=WG;
const TL=require(__dirname+'/../tile.js');
// area check: polygon area (cart) * |ops|(excluding centring) should equal cell area; also check tiles don't overlap via sampling
function area(poly,B){let s=0;const P=poly.map(p=>[B.a[0]*p[0]+B.b[0]*p[1],B.a[1]*p[0]+B.b[1]*p[1]]);for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length];s+=a[0]*b[1]-a[1]*b[0]}return Math.abs(s)/2}
function inPoly(p,poly){let c=false;for(let i=0,j=poly.length-1;i<poly.length;j=i++){if((poly[i][1]>p[1])!=(poly[j][1]>p[1])&&p[0]<(poly[j][0]-poly[i][0])*(p[1]-poly[i][1])/(poly[j][1]-poly[i][1])+poly[i][0])c=!c}return c}
let bad=0;
for(const g of WG.GROUPS){for(let pr=0;pr<4;pr++){
 const lat={r:g.lat=='rect'?1.3:1.1,ang:78};const rnd=(()=>{let s=7;return()=>(s=(s*16807)%2147483647)/2147483647})();
 const st={preset:pr,hand:{}};
 // random deformation
 const t0=TL.build(g.id,lat,st);for(const h of t0.handles){(st.hand[h.edge]=st.hand[h.edge]||[])[h.k]=[(rnd()-.5)*.1,(rnd()-.5)*.25]}
 const t=TL.build(g.id,lat,st);const B=WG.basis(g.id,lat);const cell=Math.abs(B.a[0]*B.b[1]-B.a[1]*B.b[0]);
 const ops=WG.ops(g.id);const cnt=ops.length;const A=area(t.poly,B);
 // coverage test: sample random points in plane; count how many tile copies contain them (should be exactly 1)
 let wrong=0,N=400;for(let k=0;k<N;k++){const p=[rnd()*1.0,rnd()*1.0];let c=0;for(const op of ops)for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const poly=t.poly.map(q=>{const r=WG.mulV(op.L,q);return [r[0]+op.t[0]+i,r[1]+op.t[1]+j]});if(inPoly(p,poly))c++}if(c!==1)wrong++}
 if(wrong){bad++;console.log(g.id,pr,'edges',t.edges.length,'area*ops/cell',(A*cnt/cell).toFixed(3),'wrong samples',wrong+'/'+N)}
}}
console.log('bad',bad);
