// contact sheet of one model from several sides
export async function sheet(T, group, views, W=640, H=400, cols=2, GL=null) {
  const r = new T.WebGLRenderer({ antialias:true, logarithmicDepthBuffer:true }); r.setSize(W,H); r.toneMapping=T.ACESFilmicToneMapping; r.toneMappingExposure=1.05; r.shadowMap.enabled=true; r.shadowMap.type=T.PCFSoftShadowMap;
  const s=new T.Scene(); s.background=new T.Color(0xa9bccd);
  const env=new T.Scene(); env.add(new T.Mesh(new T.SphereGeometry(50,32,16), new T.ShaderMaterial({side:T.BackSide, vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader:'varying vec3 p;void main(){float y=p.y;vec3 c=y>0.?mix(vec3(.85,.92,1.),vec3(.2,.42,.8),pow(y,.6)):mix(vec3(.45,.47,.42),vec3(.16,.18,.12),pow(-y,.5));c+=vec3(6.,5.5,4.8)*pow(max(0.,dot(p,normalize(vec3(.5,.7,.4)))),60.);gl_FragColor=vec4(c,1.);}'})));
  s.environment=new T.PMREMGenerator(r).fromScene(env,.01).texture;
  s.add(new T.HemisphereLight(0xbfd9ff,0x59683c,1.15)); const sun=new T.DirectionalLight(0xfff1dc,3.1); s.add(sun,sun.target);
  const g=new T.Group(); g.add(group); s.add(g); const bb=new T.Box3().setFromObject(group), R=bb.getSize(new T.Vector3()).length()/2, C=bb.getCenter(new T.Vector3());
  sun.position.copy(C).add(new T.Vector3(.5,.8,.45).multiplyScalar(R*2)); sun.target.position.copy(C); sun.castShadow=true; sun.shadow.mapSize.set(2048,2048); Object.assign(sun.shadow.camera,{left:-R,right:R,top:R,bottom:-R,near:.1,far:R*5}); sun.shadow.normalBias=R*.002; sun.shadow.bias=-.0004;
  const f=new T.Mesh(new T.PlaneGeometry(R*20,R*20).rotateX(-Math.PI/2), new T.MeshStandardMaterial({color:0x7d858c,roughness:.95})); f.receiveShadow=true; s.add(f);
  group.traverse(o=>{ if(o.isMesh){ o.castShadow=!o.material.transparent; o.receiveShadow=true; } });
  const c=document.createElement('canvas'), rows=Math.ceil(views.length/cols); c.width=W*cols; c.height=H*rows; const x=c.getContext('2d');
  for (let i=0;i<views.length;i++){ const v=views[i], cam=new T.PerspectiveCamera(v.fov||30,W/H,.03,2000); cam.position.set(...v.p); cam.lookAt(...v.t); if(v.fn) v.fn(group); f.visible=!v.nofloor; r.render(s,cam); x.drawImage(r.domElement,(i%cols)*W,Math.floor(i/cols)*H); }
  document.body.innerHTML=''; document.body.style.cssText='margin:0;overflow:auto;height:auto;display:block'; document.documentElement.style.height='auto'; c.style.cssText='width:auto;height:auto;display:block;position:static'; document.body.appendChild(c); r.dispose(); return [c.width,c.height];
}
