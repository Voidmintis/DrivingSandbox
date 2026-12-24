// drive each car up the ramp into the hold and watch where it goes
const PL=g.own.plane, loc=(c)=>{const l=g.hold.local({sim:c.sim}); return [l.x,l.y,l.z].map(v=>+v.toFixed(2)).join(' ')};
const go=async(kind)=>{ const c=g.own[kind]; g.drive(c,true); g.goTo(-260,-150); c.sim.place({x:-260-g.ORIGIN.x,y:.3,z:-122-g.ORIGIN.z},0,0); c.snap(); c.snap(); g.wakeOrSleep(); S(.5);
  if(!PL.sim.ramp.open) g.toggleRamp(); S(7.5); log(kind,'ramp',PL.sim.ramp.pos,'down',PL.sim.ramp.down.toFixed(3),'plane',PL.frozen,'y',PL.sim.pos.y.toFixed(2),'start',loc(c));
  c.sim.engine=true; const tr=[]; for(let i=0;i<240;i++){ const l=g.hold.local({sim:c.sim}), v=c.sim.v; const want= l.z>8? 0 : 7; const h=c.sim.heading(); g.keys.clear(); if(v<want) g.keys.add('KeyW'); else if(v>want+1||want===0&&v>.3) g.keys.add('KeyS'); if(l.x>.15) g.keys.add('KeyD'); else if(l.x<-.15) g.keys.add('KeyA'); S(.1); if(i%16===0) tr.push(loc(c)+' v'+c.sim.v.toFixed(1)); if(l.z>8&&Math.abs(v)<.3) break; }
  g.keys.clear(); log(kind,tr.join(' | ')); log(kind,'end',loc(c),'inside',g.hold.inside(g.hold.local({sim:c.sim})),'up',c.sim.up().y.toFixed(3),'planeY',PL.sim.pos.y.toFixed(2),'pitch',PL.sim.forward().y.toFixed(4)); };
