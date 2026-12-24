const PL=g.own.plane, T3=g.THREE, H=g.hold, lp=(o)=>{const l=H.local(o); return [l.x,l.y,l.z].map(v=>+v.toFixed(2)).join(' ')};
const W0=(x,y,z)=>{ const p=PL.sim.pos,q=PL.sim.rot; return new T3.Vector3(x,y,z).applyQuaternion(new T3.Quaternion(q.x,q.y,q.z,q.w)).add(p); };
const roll=(d)=>new T3.Quaternion().setFromAxisAngle(new T3.Vector3(0,0,1),d*Math.PI/180);
g.drive(g.own.muscle,true); g.goTo(-260,-150); g.own.muscle.sim.place({x:-260-g.ORIGIN.x,y:.3,z:-122-g.ORIGIN.z},0,0); S(.5); g.toggleRamp(); S(7.5);
// what fits where
const f=(k,x,y,z,r=0)=>{ const b=g.solidBoxes(k), q=roll(r); let lo=1e9; for(const [a,c,d,h,i,j] of b) for(let n=0;n<8;n++){ const v=new T3.Vector3(a+(n&1?h:-h),c+(n&2?i:-i),d+(n&4?j:-j)).applyQuaternion(q); lo=Math.min(lo,v.y);} const p=W0(x,y,z); p.y+=.03-lo; return [!g.blocked(b,p,q),p,q]; };
log('truck upright',f('truck',0,4.15,5)[0],'on side',f('truck',0.9,4.15,5,90)[0],'container',f('container',0,4.15,5)[0],'container on end no',f('container',0,4.15,5)[0],'ssc in',f('ssc',0,4.15,5)[0],'ssc top',f('ssc',0,9.03,2)[0],'truck top',f('truck',0,9.03,10)[0],'potty',f('potty',0,4.15,5)[0]);
const add=(k,x,y,z,r=0)=>{ const [ok,p,q]=f(k,x,y,z,r); log(k,'ok',ok); if(g.solidBoxes&&['muscle','truck','devel','ssc'].includes(k)){ const c=g.newCar(k,p,0); c.sim.place(p,0,0,q); c.snap();c.snap(); return c;} return g.addProp(k,{x:p.x,y:p.y,z:p.z},q); };
const things={ side:add('truck',.9,4.15,8,90), car:add('muscle',0,4.15,-1), crate:add('crate',.8,4.15,-7), crate2:add('crate',.8,5.16,-7), cont:add('container',0,4.15,16), top:add('truck',0,9.03,10), gold:add('gold',-1,4.15,-10) };
S(3); const rep=(t)=>log(t,Object.entries(things).map(([k,o])=>k+':'+lp(o)+(o.strap?(o.strap.top?'T':'S'):'')).join(' | '),'plane y',PL.sim.pos.y.toFixed(2),'kg',Math.round(H.kg));
rep('settled'); g.boardShip(PL); g.toggleRamp(); S(8); rep('ramp shut'); log('ramp',PL.sim.ramp.pos);
const I=PL.sim.input; g.setView('third'); g.mouse.set(0,0);
const run=async(sec,fn)=>{ for(let i=0;i<sec*10;i++){ fn&&fn(i/10); S(.1);} };
g.keys.add('KeyE'); await run(3); g.keys.delete('KeyE'); let t0=0; await run(45,()=>{ t0+=.1; const v=PL.sim.v; g.keys.delete('KeyS'); if(v>66&&PL.sim.forward().y<.12) g.keys.add('KeyS'); }); g.keys.clear();
log('flying',PL.sim.pos.y.toFixed(0),'mph',PL.sim.mph().toFixed(0),'ground',PL.sim.onGround,'dmg',PL.sim.damage); rep('air');
g.keys.add('KeyD'); await run(4); g.keys.clear(); rep('rolled up='+PL.sim.up().y.toFixed(2)); await run(6);
log('msgs',document.querySelector('#msgText').textContent);
