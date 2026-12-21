// Astra hücre atlası paketinden (three/scripts/scene/bacterium.js) uyarlandı.
// Değişiklikler: gövde yatay durur (kesit yukarı bakar); piluslar ve kamçı ayrı parçalardır;
// kapak geçişleri bu dosyadan çıkarıldı, kapakları oyunun katman sistemi (cell.js) yönetir.
// Bakterinin ekseni X, kesit düzleminin normali yerel +Y'dir.
import * as T from '../../vendor/three.bundle.min.js';

const V = T.Vector3;
const A = .89; // silindirin yarı uzunluğu
const HALF = Math.PI / 2;
const CUT = .145;
const COLORS = {
  capsule: 0x819e30, wall: 0xd46448, membrane: 0x177c78,
  cytoplasm: 0x55b1a7, dna: 0x7b1834, ribosome: 0x0759a0,
};

// Tek, kapalı kromozom. Düğüm izlenimi veren geçişlerin yükseklikleri
// farklıdır. Koordinatlar (boy, en, kesit düzleminden uzaklık) sırasındadır.
const loops = [
  [-.884,.022,.079],[-.807,-.061,.099],[-.642,-.061,.149],
  [-.486,-.034,.089],[-.311,.012,.074],[-.136,.073,.101],
  [.036,.14,.145],[.211,.125,.077],[.379,.054,.058],
  [.537,-.015,.053],[.689,-.048,.053],[.809,-.009,.063],
  [.798,.098,.077],[.671,.131,.079],[.525,.088,.099],
  [.385,.021,.159],[.238,-.079,.168],[.082,-.163,.168],
  [-.086,-.201,.168],[-.251,-.181,.176],[-.389,-.1,.178],
  [-.46,.029,.172],[-.411,.155,.141],[-.275,.206,.107],
  [-.118,.192,.07],[.026,.105,.052],[.173,.007,.054],
  [.315,-.092,.057],[.461,-.16,.068],[.597,-.147,.112],
  [.652,-.033,.158],[.596,.105,.179],[.455,.168,.175],
  [.29,.147,.173],[.132,.073,.179],[-.031,.001,.168],
  [-.182,-.078,.13],[-.33,-.14,.077],[-.489,-.14,.058],
  [-.614,-.052,.052],[-.706,.084,.06],[-.836,.118,.068],
];

const granules = [
  [-1.155,-.088,.031],[-1.077,.163,.033],[-1.041,-.202,.035],
  [-.934,-.081,.023],[-.857,-.236,.030],[-.689,-.273,.028],
  [-.580,.306,.024],[-.446,-.255,.030],[-.289,.296,.028],
  [-.163,-.314,.023],[-.135,.291,.021],[.012,.290,.030],
  [.105,-.291,.028],[.265,.246,.025],[.391,-.241,.035],
  [.564,.306,.023],[.649,-.251,.029],[.772,.276,.030],
  [.858,-.174,.035],[.970,.081,.026],[1.027,-.240,.030],
  [1.057,.208,.032],[1.135,-.090,.041],[1.201,.030,.023],
];

// Bir profilin her satırı, iki yarım çemberi düz yanlarla birleştiren
// kapalı bir halkadır. Ortak indisler sayesinde iki uçta dikiş görünmez.
function hull(profile, cheap, shade) {
  const arc = cheap ? 15 : 30;
  const line = cheap ? 22 : 50;
  const n = (arc + line) * 2;
  const pos = [], colors = [], index = [];
  for (const [r, y, light] of profile) {
    const start = pos.length / 3;
    function point(x, z) {
      const glint = Math.sin(13*x + 7*z + 3*Math.sin(16*y + 8*x))
        * Math.cos(21*y - 10*z + Math.sin(9*x)) + .65*Math.sin(33*x - 28*z + 26*y + 3*Math.cos(24*z-11*x));
      const k = light * (1 + .115*glint) * (shade ? shade(x,y,z) : 1);
      pos.push(x,y,z);
      colors.push(k,k,k);
    }
    for (const sign of [1,-1]) {
      for (let i=0; i<line; i++) point(sign*A*(2*i/line-1),sign*r);
      for (let i=0; i<arc; i++) {
        const a = i*Math.PI/arc;
        point(sign*(A+r*Math.sin(a)),sign*r*Math.cos(a));
      }
    }
    if (!start) continue;
    for (let i=0; i<n; i++) {
      const p = start+i, q = start+(i+1)%n;
      index.push(p-n,q-n,p, p,q-n,q);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(index);
  g.computeVertexNormals();
  if (!cheap) {
    // Aynı koordinattaki iki yarı, aynı çok hafif yüzey dalgasını paylaşır.
    const normals = g.getAttribute('normal'), v = new V();
    for (let i=0; i<normals.count; i++) {
      const x = pos[3*i], y = pos[3*i+1], z = pos[3*i+2];
      v.fromBufferAttribute(normals,i);
      v.x += .033*Math.sin(23*x+14*y+4*Math.sin(16*z+x));
      v.z += .034*Math.sin(20*z+15*y+3*Math.cos(14*x-z));
      v.normalize();
      normals.setXYZ(i,v.x,v.y,v.z);
    }
  }
  return g;
}

// Yarım daire profilini istenen yükseklikte kesip keskin kenara
// yuvarlatılmış bir ağız ver. Alt kısımda ayrı bir iç yüzey kalır.
function surface(R, h, top, cheap) {
  const count = top ? (cheap ? 10 : 20) : (cheap ? 15 : 26);
  const angle = Math.asin(h/R);
  const rows = [];
  for (let i=0; i<=count; i++) {
    const t = i/count;
    const a = top ? angle+t*(HALF-angle) : -HALF+t*(HALF+angle);
    rows.push([R*Math.cos(a), R*Math.sin(a), .78+.41*Math.sin(a)]);
  }
  return rows;
}

// Uca yaklaştıkça çapı azalan piluslar ve kamçı.
function filament(curve, segments, sides, radius, end) {
  const g = new T.TubeGeometry(curve, segments, 1, sides, false);
  const p = g.getAttribute('position'), normal = g.getAttribute('normal');
  const v = new V(), n = new V();
  for (let i=0; i<p.count; i++) {
    const u = Math.floor(i/(sides+1))/segments;
    const r = u === 1 ? 0 : end + (radius-end)*(1-u)**1.5;
    v.fromBufferAttribute(p,i).addScaledVector(n.fromBufferAttribute(normal,i),r-1);
    p.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}

export const BACT = { A, CUT, R: .715 };
export { loops as DNA_LOOPS };

export function makeBacterium({cheap = false} = {}) {
  const root = new T.Group();
  root.name = 'Bakteri';
  const body = new T.Group();
  body.position.set(-.30,0,0);
  root.add(body);
  const parts = {capsule:[],wall:[],membrane:[],cytoplasm:[],dna:[],ribosome:[],pilus:[],kamci:[]};
  const lids = {};
  const covers = [];
  const material = (color, roughness, vertexColors=false) => {
    const p = {color, roughness, vertexColors, metalness:.015};
    return cheap ? new T.MeshStandardMaterial(p)
      : new T.MeshPhysicalMaterial({...p, clearcoat:.33, clearcoatRoughness:.24});
  };
  function add(id, geometry, mat) {
    const mesh = new T.Mesh(geometry,mat);
    mesh.name = id;
    mesh.castShadow = mesh.receiveShadow = !cheap;
    body.add(mesh);
    parts[id].push(mesh);
    return mesh;
  }
  const strand = new T.CatmullRomCurve3(loops.map(([x,z,h]) => new V(x,CUT+h,z)),true);
  const shadow = strand.getSpacedPoints(85);
  // Düşük kademede de kesit derinliğini koruyan yumuşak temas gölgesi.
  function shade(x,y,z) {
    if (y < CUT-.011) return 1;
    let d = 1;
    for (const p of shadow) d = Math.min(d,(x-p.x+.019)**2+(z-p.z+.019)**2);
    let s = 1;
    for (const [u,v] of granules) s = Math.min(s,(x-u)**2+(z-v)**2);
    return 1-.50*Math.exp(-d*135)-.47*Math.exp(-s*439);
  }

  const layers = [
    ['capsule', .715, .277, .606],
    ['wall', .604, .234, .522],
    ['membrane', .520, .194, .448],
    ['cytoplasm', .446, CUT, 0],
  ];
  layers.forEach(([id,R,h,Ri], i) => {
    const rows = surface(R,h,false,cheap);
    const edge = rows[rows.length-1][0];
    const r = Math.sqrt(Ri*Ri-h*h);
    if (Ri) {
      const width = edge-r;
      rows.push([edge-.005,h+.009,.86],[edge-width*.23,h+.017,1.14],
        [edge-width*.53,h+.021,.89],[r+.018,h+.022,.70],
        [r+.009,h+.020,1.78],[r+.003,h+.014,1.48],[r,h,.56]);
      for (let j=1; j<=4; j++) {
        const y = h-j*.016;
        rows.push([Math.sqrt(Ri*Ri-y*y),y,.46-j*.078]);
      }
    } else {
      const count = cheap ? 12 : 22;
      for (let j=1; j<=count; j++) {
        const f = j/count;
        rows.push([edge*(1-f), h+.007*Math.sin(f*HALF), 1-.72*Math.exp(-8*f)]);
      }
    }
    const mat = material(COLORS[id],i===3 ? .49 : .25,true);
    add(id,hull(rows,cheap,Ri ? null : shade),mat);
    const lid = add(id,hull(surface(R,h,true,cheap),cheap),mat.clone());
    lid.name = id+'-üst';
    // Kapalı halde bile aynı shader programını kullan. Böylece ilk
    // açılış karesinden itibaren opacity değişimleri görülebilir.
    lid.material.transparent = true;
    lid.material.roughness = i===3 ? .35 : .33;
    lid.renderOrder = 8-i;
    lid.userData.baseOpacity = i===3 ? .48 : 1;
    parts[id].pop();
    lids[id] = lid;
    covers.push(lid);
  });

  add('dna',new T.TubeGeometry(strand,cheap ? 112 : 224,.035,cheap ? 7 : 12,true),
    material(COLORS.dna,.34));
  const beads = granules.map(([x,z,r]) => {
    const g = new T.SphereGeometry(r,cheap ? 8 : 14,cheap ? 6 : 10);
    return g.translate(x,CUT+r*.78,z);
  });
  add('ribosome',T.mergeGeometries(beads),material(COLORS.ribosome,.29));

  const fibers = [];
  function pilus(x, a, tilt, length) {
    const axis = new V(Math.sin(a),Math.sin(tilt)*Math.cos(a),Math.cos(tilt)*Math.cos(a));
    const p = new V(x,0,0).addScaledVector(axis,.704);
    const bend = new V(.026*Math.cos(17*x+a),.018,-.012);
    const mid = p.clone().addScaledVector(axis,length*.54);
    const tip = p.clone().addScaledVector(axis,length).add(bend);
    fibers.push(filament(new T.QuadraticBezierCurve3(p,mid,tip),cheap ? 5 : 9,
      cheap ? 5 : 8,.019,.008));
  }
  for (let i=0; i<=5; i++) {
    pilus(A*(i*.4-1),-.09,-.13+.11*Math.sin(i),.17+.023*Math.cos(14*i));
    pilus(A*(i*.4-1),Math.PI+.06,-.155+.05*Math.cos(i),.185+.018*Math.sin(12*i));
  }
  for (const a of [-.53,-1.09,-1.76,-2.45,.62,2.48]) {
    pilus(Math.sign(a)*A,a,.014,.17+.019*Math.cos(23*a));
  }
  const tail = new T.CatmullRomCurve3([
    new V(1.58,0,0), new V(1.72,.048,-.072), new V(1.91,.076,.053),
    new V(2.045,.04,.093), new V(2.27,-.033,-.099), new V(2.402,-.035,-.025),
  ]);
  add('pilus',T.mergeGeometries(fibers),material(0xe9ecd8,.31));
  add('kamci',filament(tail,cheap ? 30 : 58,cheap ? 7 : 12,.044,.008),material(0xf1efe4,.31));

  body.updateMatrix();
  const point = (x,y,z) => new V(x,y,z).applyMatrix4(body.matrix);
  const anchors = {
    capsule: point(-1.50,.29,.12),
    wall: point(-.62,.252,-.513),
    membrane: point(.54,.211,-.442),
    cytoplasm: point(-1.00,.147,.034),
    dna: point(-.031,.313,.001),
    ribosome: point(1.135,.19,-.09),
  };

  return {root, body, parts, lids, anchors};
}
