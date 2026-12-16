// Cenários 3D especiais dos planetas e do Salão VIP do UNIVERSO CHAT.
import * as THREE from '/vendor/three/build/three.module.js';

const palettes = {
  caurion: { sky: 0x06132e, floor: 0x101d36, glow: 0x20bfff, accent: 0x397dff },
  larfeliz: { sky: 0x182b43, floor: 0x78634b, glow: 0xffc66d, accent: 0x5a9c62 },
  universe: { sky: 0x09051e, floor: 0x17132f, glow: 0x9d72ff, accent: 0x3d9dff },
  solsticio: { sky: 0x321407, floor: 0x4b2b12, glow: 0xffb52e, accent: 0xffe08a },
  batepapo: { sky: 0x08153a, floor: 0x14234c, glow: 0x43d9ff, accent: 0x8b7bff },
  voidx: { sky: 0x10051f, floor: 0x21102f, glow: 0xb34cff, accent: 0x5c20a8 },
  raiodesol: { sky: 0x164a73, floor: 0x8bba91, glow: 0xffdc69, accent: 0x39c7c2 },
  vip: { sky: 0x101a4a, floor: 0xf3ead8, glow: 0xffc84a, accent: 0x3b6fe0 },
};

function disposeTree(root) {
  root.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) for (const m of (Array.isArray(o.material) ? o.material : [o.material])) {
      for (const k of Object.keys(m)) if (m[k]?.isTexture) m[k].dispose();
      m.dispose();
    }
  });
  root.removeFromParent();
}
export function namedPlanetKey(name = '') {
  const n = String(name).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (n.includes('caurion')) return 'caurion';
  if (n.includes('lar feliz')) return 'larfeliz';
  if (n === 'universo' || n.includes('universo galactico')) return 'universe';
  if (n.includes('solsticio')) return 'solsticio';
  if (n.includes('bate-papo') || n.includes('bate papo')) return 'batepapo';
  if (n.includes('voidx') || n.includes('vodx')) return 'voidx';
  if (n.includes('raio de sol')) return 'raiodesol';
  if (n.includes('salao vip') || n.includes('salão vip')) return 'vip';
  return null;
}
export function buildNamedPlanetScene(key) {
  const p = palettes[key];
  if (!p) return null;
  const group = new THREE.Group(); group.name = `planet-${key}`;
  const anim = [];
  const std = (color, roughness=.55, metalness=.35, emissive=0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: emissive ? .55 : 0 });
  const basic = color => new THREE.MeshBasicMaterial({ color });
  const add = (geo, mat, pos, parent=group) => {
    const m = new THREE.Mesh(geo, mat); m.position.set(...pos); parent.add(m); return m;
  };
  const box = (w,h,d,mat,pos,parent=group) => add(new THREE.BoxGeometry(w,h,d),mat,pos,parent);
  const glowMat = new THREE.MeshBasicMaterial({ color:p.glow });
  const metal = std(0x39445c,.32,.8);
  // Céu profundo com pontos luminosos.
  const sky = new THREE.Mesh(new THREE.SphereGeometry(58,32,20),
    new THREE.MeshBasicMaterial({ color:p.sky, side:THREE.BackSide }));
  group.add(sky);
  const starGeo = new THREE.BufferGeometry(), pts=[];
  for(let i=0;i<850;i++){
    const a=Math.random()*Math.PI*2, y=Math.random()*2-1, r=Math.sqrt(1-y*y);
    pts.push(Math.cos(a)*r*48,y*48,Math.sin(a)*r*48);
  }
  starGeo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));
  group.add(new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xffffff,size:.13,transparent:true,opacity:.85})));
  // Plataforma de encontro preserva a área central para os avatares.
  add(new THREE.CylinderGeometry(4.15,4.3,.24,64),std(p.floor,.72,.35),[0,-.13,0]);
  const rim=add(new THREE.TorusGeometry(4.05,.055,8,100),basic(p.glow),[0,.02,0]); rim.rotation.x=Math.PI/2;
  const planet = add(new THREE.SphereGeometry(key==='vip'?7:9,40,28),
    new THREE.MeshStandardMaterial({color:p.accent,roughness:.85,emissive:p.accent,emissiveIntensity:.2}),[key==='voidx'?-25:(key==='vip'?9:25), key==='vip'?10.5:13,-38]);
  anim.push((dt,t)=>{planet.rotation.y+=dt*.018; rim.material.opacity=.72+.25*Math.sin(t*1.5);});

  if(key==='caurion' || key==='batepapo'){
    // Cidade orbital: torres e anéis luminosos.
    for(let i=0;i<9;i++){
      const a=i*Math.PI*2/9, r=7.5, h=2.5+(i%3)*1.25;
      const tower=add(new THREE.CylinderGeometry(.48,.72,h,8),metal,[Math.cos(a)*r,h/2-.1,Math.sin(a)*r]);
      const stripe=add(new THREE.CylinderGeometry(.51,.51,.08,12),glowMat,[Math.cos(a)*r,h*.62,Math.sin(a)*r]);
      tower.rotation.y=a; stripe.rotation.y=a;
    }
    const ring=add(new THREE.TorusGeometry(9.2,.12,10,100),basic(p.glow),[0,5,-1]); ring.rotation.x=Math.PI/2.8;
    const hub=add(new THREE.CylinderGeometry(2.2,2.8,1.1,12),std(0x243b68,.3,.8),[0,1.0,-8]);
    add(new THREE.TorusGeometry(2.4,.12,10,64),basic(p.accent),[0,1.6,-8]).rotation.x=Math.PI/2;
    if(key==='batepapo'){
      // Orbes de conversa flutuando ao redor do hub.
      for(let i=0;i<5;i++){
        const orb=add(new THREE.SphereGeometry(.34,20,16),new THREE.MeshBasicMaterial({color:i%2?0x60a5fa:0xffffff}),[Math.cos(i*1.25)*5,2.2+i%2,Math.sin(i*1.25)*5]);
        anim.push((dt,t)=>{orb.position.y=2.2+i%2+Math.sin(t*1.4+i)*.25;});
      }
    }
  } else if(key==='solsticio'){
    // Templo dourado, pórtico e colunas.
    const gold=std(0xd99a36,.35,.65,0x6b3908);
    box(7,.55,.8,gold,[0,2.9,-7]);
    for(const x of [-3,-1.5,0,1.5,3]){
      add(new THREE.CylinderGeometry(.22,.3,3.1,12),gold,[x,1.35,-7]);
    }
    add(new THREE.ConeGeometry(2.4,1.4,8),gold,[0,4,-7]);
    const sun=add(new THREE.SphereGeometry(2.1,32,24),new THREE.MeshBasicMaterial({color:0xffa51e}),[-24,13,-32]);
    const halo=add(new THREE.TorusGeometry(3,.12,10,80),basic(0xffe7a0),[-24,13,-32]); halo.rotation.x=.5;
    anim.push((dt)=>{sun.rotation.y+=dt*.04;halo.rotation.z+=dt*.08;});
  } else if(key==='voidx'){
    // Monólitos escuros e cristais violeta.
    for(let i=0;i<12;i++){
      const a=i*Math.PI*2/12,r=7.2,h=1.7+(i%4)*.65;
      const ob=add(new THREE.ConeGeometry(.65,h,5),std(0x26143d,.28,.65,0x4c1680),[Math.cos(a)*r,h/2,Math.sin(a)*r]);
      ob.rotation.z=(i%2?.12:-.12);
      add(new THREE.OctahedronGeometry(.22),basic(p.glow),[Math.cos(a)*r,h+.35,Math.sin(a)*r]);
    }
    const portal=add(new THREE.TorusGeometry(3.2,.28,12,80),new THREE.MeshBasicMaterial({color:p.glow}),[0,3,-8]); portal.rotation.x=Math.PI/2;
    anim.push((dt,t)=>{portal.rotation.z+=dt*.18;portal.scale.setScalar(1+.035*Math.sin(t*2));});
  } else if(key==='raiodesol'){
    // Ilha tropical com palmeiras, cachoeiras e lagoas decorativas.
    const trunk=std(0x80512c,.9,.05), leaves=std(0x218b55,.85,.05);
    for(const [x,z] of [[-7,-5],[7,-5],[-7,5],[7,5]]){
      const tr=add(new THREE.CylinderGeometry(.13,.22,2.7,8),trunk,[x,1.1,z]);
      for(let j=0;j<5;j++){
        const leaf=add(new THREE.ConeGeometry(.22,2.1,5),leaves,[x+Math.cos(j*1.25)*.65,2.55,z+Math.sin(j*1.25)*.65]);
        leaf.rotation.z=Math.cos(j*1.25)*.8; leaf.rotation.x=Math.sin(j*1.25)*.8;
      }
    }
    const water=add(new THREE.CircleGeometry(2.2,48),new THREE.MeshStandardMaterial({color:0x28bde0,metalness:.4,roughness:.12,transparent:true,opacity:.8}),[0,.015,-8]); water.rotation.x=-Math.PI/2;
    const sun=add(new THREE.SphereGeometry(3.4,32,24),new THREE.MeshBasicMaterial({color:0xffd45c}),[-23,15,-34]);
    anim.push((dt)=>{sun.rotation.y+=dt*.025;});
  } else if(key==='larfeliz'){
    // Lar Feliz: vila acolhedora com casa central, jardins, caminhos e árvores.
    const wood=std(0x80502e,.88,.08), cream=std(0xf0d7a5,.82,.02), roof=std(0x9d4934,.78,.04), green=std(0x347b45,.9,.02);
    // Caminho de pedras até a casa.
    const path=add(new THREE.BoxGeometry(3.2,.08,10),std(0xb9a17b,.95,.02),[0,.015,-4.4]);
    for(let i=0;i<7;i++){
      const x=(i%2?-.45:.45), z=-8+i*1.05;
      add(new THREE.BoxGeometry(.72,.07,.62),std(0xd9c39a,.95,.02),[x,.07,z]);
    }
    // Casa de dois andares com telhado e janelas iluminadas.
    box(6,3.2,3.8,cream,[0,1.65,-9]);
    const roofMesh=add(new THREE.ConeGeometry(4.6,2.35,4),roof,[0,4.35,-9]); roofMesh.rotation.y=Math.PI/4;
    box(1.15,2,.16,wood,[0,1.05,-7.02]);
    for(const x of [-1.75,1.75]){
      box(1.05,1.05,.12,std(0xffd77c,.35,.05,0xffb83d),[x,2.1,-7.02]);
      box(1.18,.12,.18,wood,[x,2.1,-6.94]); box(.12,1.18,.18,wood,[x,2.1,-6.94]);
    }
    // Varanda, bancos, cercas e postes de luz.
    box(7,.22,1.15,wood,[0,.35,-6.65]);
    for(const x of [-5.5,5.5]){
      for(const z of [-10,-6,-2,2]) box(.12,.75,.12,wood,[x,.38,z]);
      for(const y of [.25,.58]) box(.12,.1,12,wood,[x,y,-4]);
      const lamp=add(new THREE.CylinderGeometry(.12,.18,.9,8),wood,[x,1.05,-3]);
      add(new THREE.SphereGeometry(.28,12,10),new THREE.MeshBasicMaterial({color:0xffd47a}),[x,1.62,-3]);
    }
    for(const [x,z] of [[-7,-5],[7,-5],[-7,3],[7,3],[-4,5],[4,5]]){
      const trunk=add(new THREE.CylinderGeometry(.18,.28,1.7,8),std(0x694329,.95,.02),[x,.8,z]);
      const crown=add(new THREE.SphereGeometry(1.05,12,10),green,[x,2.05,z]);
      crown.scale.set(1.1,1.25,1.05);
      add(new THREE.SphereGeometry(.18,10,8),std(0xffc0c8,.5,.02),[x+.7,1.9,z+.2]);
    }
    for(let i=0;i<18;i++){
      const a=i*2.4, r=5.3+(i%3)*.55;
      add(new THREE.SphereGeometry(.13,8,6),std(i%2?0xff8fb1:0xffd36b,.5,.02),[Math.cos(a)*r,.25,Math.sin(a)*r]);
    }
    const welcome=add(new THREE.TorusGeometry(1.25,.12,10,48),basic(p.glow),[0,2.2,-6.95]); welcome.rotation.x=Math.PI/2;
    anim.push((dt,t)=>{welcome.scale.setScalar(1+.025*Math.sin(t*2));});
  } else if(key==='universe'){
    // Universo: observatório cósmico com astrolábio, cristais e galáxia central.
    const crystal=std(0x5136a0,.22,.55,0x3520a0), silver=std(0x56628c,.28,.8);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4, r=8.2, x=Math.cos(a)*r, z=Math.sin(a)*r;
      const c=add(new THREE.OctahedronGeometry(.8+(i%3)*.18),crystal,[x,1.25,z]);
      c.scale.y=1.9;
      anim.push((dt,t)=>{c.rotation.y+=dt*.12;c.position.y=1.25+.12*Math.sin(t*1.3+i);});
      add(new THREE.CylinderGeometry(.22,.34,1.5,8),silver,[x,.45,z]);
    }
    for(const radius of [4.8,6.2,7.5]){
      const ring=add(new THREE.TorusGeometry(radius,.07,8,120),basic(radius===6.2?p.glow:p.accent),[0,.55,-2]);
      ring.rotation.x=Math.PI/2+(radius===6.2?.08:-.06);
      anim.push((dt)=>{ring.rotation.z+=dt*(radius===6.2?.1:-.07);});
    }
    const gate=add(new THREE.TorusGeometry(3.05,.32,16,100),basic(p.glow),[0,3,-9]);
    const core=add(new THREE.SphereGeometry(2.35,32,24),new THREE.MeshBasicMaterial({color:0x28106d,transparent:true,opacity:.72}),[0,3,-9]);
    const galaxy=add(new THREE.TorusKnotGeometry(1.2,.22,100,12,2,5),basic(0xc4a3ff),[0,3,-9]);
    anim.push((dt,t)=>{gate.rotation.z+=dt*.12;galaxy.rotation.x+=dt*.18;galaxy.rotation.y+=dt*.23;core.scale.setScalar(1+.035*Math.sin(t*1.8));});
    for(let i=0;i<5;i++){
      const orb=add(new THREE.SphereGeometry(.22,16,12),basic(i%2?0x61dfff:0xffb9fa),[Math.cos(i*1.25)*10,3+i%2,Math.sin(i*1.25)*10]);
      anim.push((dt,t)=>{orb.position.y=3+i%2+Math.sin(t+i)*.35;});
    }
  } else if(key==='vip'){
    // Salão VIP: PALÁCIO NAS NUVENS (cenário 2 escolhido pelo Gilberto na prévia) —
    // salão de mármore branco e ouro, colunas e arcos altos, lustres brilhando,
    // tapete vermelho até o trono, cortinas brancas e varanda aberta pro espaço,
    // com nuvens embaixo e planeta azul no céu estrelado.
    const gold=std(0xe8ad39,.28,.75,0x8a570e), goldLight=std(0xf6d27a,.35,.6,0x7a4d08),
      marble=new THREE.MeshStandardMaterial({color:0xfdf8ec,roughness:.3,metalness:.08,emissive:0x8a7a5c,emissiveIntensity:.28}), white=std(0xfbf7ec,.5,.08), red=std(0xb3122e,.55,.1),
      curtain=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.9,transparent:true,opacity:.55,side:THREE.DoubleSide}),
      crystal=new THREE.MeshStandardMaterial({color:0xfff3c4,roughness:.1,metalness:.2,transparent:true,opacity:.8,emissive:0xffc84a,emissiveIntensity:.7});
    // Piso de mármore branco com anéis dourados sobre o palco central.
    const floor=add(new THREE.CylinderGeometry(6.4,6.7,.3,56),marble,[0,-.13,0]);
    for(const r of [2.2,3.6,5.0,6.15]){
      const ring=add(new THREE.TorusGeometry(r,.045,8,90),gold,[0,.015,0]); ring.rotation.x=Math.PI/2;
    }
    // Nuvens macias embaixo e ao redor do palácio.
    for(let i=0;i<12;i++){
      const a=i*Math.PI*2/12, cloud=add(new THREE.SphereGeometry(1.1+(i%3)*.45,12,10),
        new THREE.MeshStandardMaterial({color:0xffffff,roughness:1,transparent:true,opacity:.9}),
        [Math.cos(a)*9.2,-2.4-(i%2)*.8,Math.sin(a)*9.2]);
      cloud.scale.y=.42;
      anim.push((dt,t)=>{cloud.position.y=-2.4-(i%2)*.8+Math.sin(t*.55+i)*.2;});
    }
    // Tapete vermelho do nascimento até o trono + bordas douradas.
    box(1.7,.07,8.2,red,[0,.04,-.3]);
    for(const x of [-.95,.95]) box(.14,.09,8.2,gold,[x,.05,-.3]);
    // Trono dourado no fundo do salão, de frente pra varanda (o /vip trono senta aqui).
    box(1.7,.28,1.05,gold,[0,.14,-3.9]);
    box(1.25,.22,.8,red,[0,.4,-3.85]);
    box(1.35,1.9,.28,red,[0,1.35,-4.23]);
    box(1.6,.22,.34,gold,[0,2.4,-4.23]);
    for(const x of [-.78,.78]){ box(.24,.85,.85,gold,[x,.72,-3.87]); add(new THREE.SphereGeometry(.19,12,10),gold,[x,1.28,-3.6]); }
    const crown=add(new THREE.ConeGeometry(.55,.65,5),gold,[0,2.95,-4.23]); crown.rotation.y=Math.PI/5;
    add(new THREE.OctahedronGeometry(.24),basic(0xff4d6d),[0,2.02,-4.05]);
    anim.push((dt)=>{crown.rotation.y+=dt*.25;});
    // Colunas altas de mármore com capitel dourado dos dois lados do salão.
    for(const side of [-1,1]) for(const z of [-5.6,-2.6,.4,3.4]){
      const x=side*5.3;
      box(.85,.35,.85,gold,[x,.17,z]);
      add(new THREE.CylinderGeometry(.34,.42,5.4,16),white,[x,3.0,z]);
      box(.9,.32,.9,gold,[x,5.85,z]);
      add(new THREE.SphereGeometry(.17,12,10),basic(0xffe9a8),[x-side*.55,2.2,z]);
    }
    // Arcos dourados ligando as colunas por cima do salão.
    for(const z of [-5.6,-2.6,.4,3.4]){
      const arch=add(new THREE.TorusGeometry(5.3,.16,10,48,Math.PI),goldLight,[0,6.0,z]);
      arch.rotation.z=0;
    }
    for(const side of [-1,1]){
      const sideArch=add(new THREE.TorusGeometry(4.5,.13,10,40,Math.PI),goldLight,[side*5.3,6.0,-1.1]);
      sideArch.rotation.y=Math.PI/2;
    }
    // Parede do fundo com abertura grande pra varanda: torres laterais + cortinas.
    for(const side of [-1,1]){
      box(2.6,6.4,1.0,white,[side*4.6,3.2,-7.6]);
      box(2.9,.45,1.3,gold,[side*4.6,6.6,-7.6]);
      const dome=add(new THREE.SphereGeometry(1.15,20,14,0,Math.PI*2,0,Math.PI/2),gold,[side*4.6,6.8,-7.6]);
      box(1.0,2.2,.14,std(0xffd77c,.3,.1,0xffb83d),[side*4.6,3.4,-7.05]);
      const curt=box(1.15,4.6,.07,curtain,[side*2.85,3.7,-7.3]); curt.rotation.y=side*.18;
      anim.push((dt,t)=>{curt.rotation.y=side*.18+Math.sin(t*.8+side)*.05;});
    }
    box(11.5,.5,1.2,gold,[0,6.55,-7.6]);
    const backArch=add(new THREE.TorusGeometry(3.1,.2,12,48,Math.PI),gold,[0,3.4,-7.45]);
    // Varanda com balaustrada dourada olhando pro espaço.
    box(7.6,.28,1.5,marble,[0,.0,-7.0]);
    for(let i=0;i<13;i++) add(new THREE.CylinderGeometry(.055,.075,.72,8),gold,[-3.3+i*.55,.5,-7.62]);
    box(7.0,.13,.16,gold,[0,.92,-7.62]);
    for(const x of [-3.55,3.55]) add(new THREE.SphereGeometry(.2,14,12),gold,[x,1.05,-7.62]);
    // Lustres de cristal pendurados nos arcos, balançando de leve.
    for(const [x,z,s] of [[0,-2.6,1],[0,.9,.8],[-3.4,-4.2,.62],[3.4,-4.2,.62]]){
      const g=new THREE.Group(); g.position.set(x,6.15,z); group.add(g);
      add(new THREE.CylinderGeometry(.035,.035,1.5,6),gold,[0,-.75,0],g);
      const ring1=add(new THREE.TorusGeometry(.85*s,.07,8,40),gold,[0,-1.55,0],g); ring1.rotation.x=Math.PI/2;
      const ring2=add(new THREE.TorusGeometry(.52*s,.06,8,32),gold,[0,-1.15,0],g); ring2.rotation.x=Math.PI/2;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        add(new THREE.OctahedronGeometry(.13*s),crystal,[Math.cos(a)*.85*s,-1.82,Math.sin(a)*.85*s],g);
        add(new THREE.SphereGeometry(.09*s,10,8),basic(0xfff0b3),[Math.cos(a)*.85*s,-1.38,Math.sin(a)*.85*s],g);
      }
      add(new THREE.OctahedronGeometry(.2*s),crystal,[0,-2.0,0],g);
      anim.push((dt,t)=>{g.rotation.z=Math.sin(t*.7+x+z)*.045;g.rotation.x=Math.cos(t*.6+z)*.035;});
    }
    // Vasos de flores rosas e brancas + sofás e candelabros nas laterais.
    const pink=std(0xf9a8d4,.6,.02), leaf=std(0x2f9e5f,.85,.02);
    for(const [x,z] of [[-4.3,2.2],[4.3,2.2],[-4.3,-4.9],[4.3,-4.9],[-2.5,-6.3],[2.5,-6.3]]){
      add(new THREE.CylinderGeometry(.3,.42,.75,12),gold,[x,.37,z]);
      add(new THREE.SphereGeometry(.52,14,12),leaf,[x,1.05,z]);
      for(let i=0;i<6;i++){
        const a=i*1.05;
        add(new THREE.SphereGeometry(.16,10,8),i%2?pink:white,[x+Math.cos(a)*.42,1.28+(i%2)*.16,z+Math.sin(a)*.42]);
      }
    }
    for(const side of [-1,1]){
      const x=side*4.15;
      box(1.05,.5,2.3,red,[x,.32,-1.2]);
      box(.28,1.0,2.3,gold,[x+side*.5,.62,-1.2]);
      for(const dz of [-2.15,-.25]) box(1.05,.85,.28,gold,[x,.55,dz]);
      for(const z of [.9,-3.3]){
        add(new THREE.CylinderGeometry(.06,.12,1.25,8),gold,[side*3.4,.62,z]);
        for(const dx of [-.22,0,.22]) add(new THREE.SphereGeometry(.11,10,8),basic(0xffe9a8),[side*3.4+dx,1.42+(dx===0?.16:0),z]);
      }
    }
    // Ilhotas com gazebo dourado flutuando nas nuvens, vistas da varanda.
    for(const [x,y,z] of [[-13,-1.5,-17],[13.5,-.5,-19],[0,-3,-24]]){
      const isle=add(new THREE.ConeGeometry(2.0,2.4,9),std(0x7a8a6a,.95,.02),[x,y-1.2,z]); isle.rotation.x=Math.PI;
      add(new THREE.CylinderGeometry(1.95,2.1,.3,28),leaf,[x,y,z]);
      for(const dx of [-.8,.8]) add(new THREE.CylinderGeometry(.09,.11,1.5,8),white,[x+dx,y+.85,z]);
      add(new THREE.ConeGeometry(1.35,.9,8),gold,[x,y+2.0,z]);
      anim.push((dt,t)=>{isle.position.y=y-1.2+Math.sin(t*.5+x)*.22;});
    }

  }
  // Cada planeta usa apenas seus elementos 3D próprios; os fundos sazonais antigos
  // foram removidos para não esconder nem substituir o cenário permanente.

  // Luzes e pequenos focos decorativos.
  const point=new THREE.PointLight(p.glow, key==='vip'?28:18, 26); point.position.set(0,6,1); group.add(point);
  const fill=new THREE.PointLight(p.accent,14,32); fill.position.set(-8,4,-7); group.add(fill);
  return { group, update:(dt,t)=>anim.forEach(fn=>fn(dt,t)), dispose:()=>disposeTree(group) };
}
