const PL=g.own.plane,H=g.hold,M=()=>document.querySelector('#msgText').textContent,k=(...c)=>{g.keys.clear(); c.forEach(q=>g.keys.add(q));}, lp=(o)=>{const l=H.local(o); return [l.x,l.y,l.z].map(v=>+v.toFixed(2)).join(' ')};
const c=g.own.devel; g.drive(c,true); g.goTo(-260,-150); c.sim.place({x:-260-g.ORIGIN.x,y:.3,z:-112-g.ORIGIN.z},0,0); S(1); g.toggleRamp(); S(7);
c.sim.engine=true; for(let i=0;i<200;i++){ const l=H.local({sim:c.sim}); k(l.z>4?'KeyS':c.sim.v<6?'KeyW':'x'); S(.1); if(l.z>4&&Math.abs(c.sim.v)<.2) break; } k(); const ok=g.addProp('hay',{x:c.sim.pos.x+1.6,y:c.sim.pos.y+.5,z:c.sim.pos.z-6},{x:0,y:0,z:0,w:1}); S(1);
log('parked inside',lp(c)); g.drive(PL,true); log('now',g.player.kind); g.toggleRamp(); S(8); log(M(),'strapped',H.on.length);
const fly=(sec,want)=>{ for(let i=0;i<sec*10;i++){ const v=PL.sim.v,e=PL.sim.forward().y; const a=['KeyE']; if(v>66&&e<want-.02) a.push('KeyS'); if(e>want+.03) a.push('KeyW'); k(...a); S(.1);} k(); };
fly(50,.12); log('cruise',PL.sim.pos.y.toFixed(0),'z km',((PL.sim.pos.z+g.ORIGIN.z)/1000).toFixed(1),'devel',lp(c),'hay',lp(ok)); fly(60,0); log('further',((PL.sim.pos.z+g.ORIGIN.z)/1000).toFixed(1),'devel',lp(c));
g.resetPlayer(); S(2); log('back on runway z',(PL.sim.pos.z+g.ORIGIN.z).toFixed(0),'devel',lp(c),'on',H.on.length);
g.toggleRamp(); S(8); log('open',PL.sim.ramp.pos,'loose',H.on.length,H.seen); g.drive(c,true); log('player',g.player.kind); c.sim.engine=true; k('KeyS'); S(6); log('backing out',lp(c),'v',c.sim.v.toFixed(1)); S(5); k(); log('outside',lp(c),'up',c.sim.up().y.toFixed(2));
// walk away and come back: the hay must still be in there
c.sim.place({x:c.sim.pos.x,y:c.sim.pos.y+.2,z:c.sim.pos.z-300},0,0); S(3); log('far: plane frozen',PL.frozen,'hay strapped',!!ok.strap); c.sim.place({x:c.sim.pos.x,y:c.sim.pos.y+.2,z:c.sim.pos.z+300},0,0); S(4); log('near: frozen',PL.frozen,'hay',lp(ok),'strap',!!ok.strap,'y',ok.body.translation().y.toFixed(2));
// drive off with the ramp still open, slam the brakes
const cr=g.addProp('crate',{x:PL.sim.pos.x,y:4.7,z:PL.sim.pos.z},{x:0,y:0,z:0,w:1}); S(1); g.drive(PL,true); k('KeyE'); S(6); log('rolling with ramp down v',PL.sim.v.toFixed(1),'strapped',H.on.length); k('KeyQ','Space'); S(12); k(); log('stopped',PL.sim.v.toFixed(2),'strapped',H.on.length,'crate',lp(cr),'dmg',PL.sim.damage.toFixed(2));
