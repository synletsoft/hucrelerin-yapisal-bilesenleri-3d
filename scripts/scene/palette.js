// Sahnenin iki görünümü: koyu laboratuvar stüdyosu ve inci beyazı stüdyo.
// Arayüzün renkleri style.css içindedir; buradaki değerler yalnızca 3B sahneyi boyar.
// Renklerin anlamı iki görünümde de aynıdır: dört katmanın kendi rengi vardır (kapsül yeşil, hücre duvarı
// buğday, hücre zarı gül kurusu, sitoplazma camgöbeği) ve aynı katman üç hücrede de aynı renktedir;
// yeşil ve kırmızı = kural durumu, kehribar = eylem ve görev halkası.

/** Yapıların renkleri (iki görünümde aynı; özgün oyunun renk kodundan). */
export const COLORS = {
  kapsul: 0x9fd24e,
  duvar: 0xe9d6a4,
  zar: 0xe8959f,
  cekirdek: { shell: 0xf3e4ba, inside: 0x8ea4cb, nucleolus: 0x2b5ccc, pore: 0xd3bd86 },
  er: { body: 0xf2913a, bead: 0xc9621a },
  golgi: { body: 0x9a78e0, vesicle: 0xb9a0ee },
  mito: { shell: 0xee6257, inside: 0xf7aba0, crista: 0xe6504a },
  kloroplast: { shell: 0x4dae4b, inside: 0xc4de80, grana: 0x2c7a35 },
  lizozom: 0x8291ea,
  sentrozom: { body: 0xf4dd88, hole: 0xcbb25a },
  koful: { body: 0xc3e3f6 },
  ribozom: { body: 0x4a63c8 },
  nukleoit: { body: 0xe3525f },
  plazmit: { body: 0x6b55dc },
  kamci: { body: 0xf3efe6 },
  pilus: { body: 0xf3efe6 },
};

export const PALETTES = {
  // ---------- koyu: ışık ekleyen parıltılar, kendi ışığı olan parçalar ----------
  dark: {
    lights: {
      hemi: [0xe6e4ff, 0x2a2740, 1.05],
      key: [0xfff1de, 2.2],
      fill: [0xa9bcff, 0.6],
      rim: [0xb9a6ff, 1.1],
      env: 0.5,
      exposure: 1,
    },
    env: {
      light: 0,
      deep: 0x0a0a11, // fonun üstü
      haze: 0x1a1a29, // ufuk
      cool: 0x7f86ff, // ışık havuzu: hücre boşken
      warm: 0xffb85c, // ışık havuzu: hücre tamamlanırken
      alert: 0xff5446,
      floor: 0x12121b,
      line: 0xb9b4ff, // zemindeki doku ağı
      shade: [0.5, 0.5, 0.5], // kaidenin temas gölgesi (çarpan)
      side: { color: 0x1c1b28, roughness: 0.36, metalness: 0.5, pearl: 0 },
      top: { roughness: 0.62, metalness: 0.1, pearl: 0 },
      strip: 0xffb43b,
      stripAlert: 0xff5446,
      tex: {
        base: ['#1d1c2a', '#171621', '#101018'],
        inlay: '#ffb43b',
        ring: 'rgba(255,255,255,0.2)',
        rings: 'rgba(255,255,255,0.055)',
        tickLong: 'rgba(255,255,255,0.34)',
        tick: 'rgba(255,255,255,0.16)',
        text: 'rgba(255,255,255,0.46)',
      },
    },
    cell: {
      ok: 0x32d74b,
      no: 0xff453a,
      tint: 0xffb43b,
      glow: 0.16, // seramik parçaların kendi ışığı (koyu sahnede renkleri canlı tutar)
      hi: 0.42, // vurgulanan yapının ek ışığı
      jelly: { color: 0x45c8c4, edge: 0x1c7f86, opacity: 0.5, lid: 0.34, glow: 0.2 },
      lid: { zar: 0.62, duvar: 0.9, kapsul: 0.9 }, // havada duran kapakların saydamlığı
      ghost: { color: 0xd9d6ff, opacity: 0.085 },
      blob: { color: 0x05050a, opacity: 0.62 },
      gauge: { on: 0xffb43b, off: 0x4a4862, alert: 0xff5446, offOpacity: 0.5 },
      ring: 0xffffff,
      flash: 0xffffff,
      shimmer: 0xffc46b,
    },
  },

  // ---------- açık: gölgeyle derinlik, doygun renkli parçalar ----------
  light: {
    lights: {
      hemi: [0xffffff, 0xd9d8e6, 1.2],
      key: [0xfffaf2, 2.1],
      fill: [0xdfe6ff, 0.5],
      rim: [0xffffff, 0.7],
      env: 0.8,
      exposure: 1,
    },
    env: {
      light: 1,
      deep: 0xd9dbe7,
      haze: 0xf3f2f1,
      cool: 0xcdd1f6,
      warm: 0xffd7a0,
      alert: 0xff9c90,
      floor: 0xf0efee,
      line: 0x8086a8,
      shade: [0.72, 0.73, 0.8],
      // sedef: ince film girişimi, eğik bakışta çok hafif renk oyunu (yalnızca yüksek ve orta kalitede)
      side: { color: 0xecebef, roughness: 0.26, metalness: 0.06, pearl: 0.85 },
      top: { roughness: 0.42, metalness: 0.02, pearl: 0.85 },
      strip: 0xf5a623,
      stripAlert: 0xff5446,
      tex: {
        base: ['#f2f1f4', '#eae9ef', '#dedee8'],
        inlay: '#f2a41f',
        ring: 'rgba(40,42,74,0.2)',
        rings: 'rgba(40,42,74,0.07)',
        tickLong: 'rgba(40,42,74,0.4)',
        tick: 'rgba(40,42,74,0.2)',
        text: 'rgba(40,42,74,0.62)',
      },
    },
    cell: {
      ok: 0x22b14c,
      no: 0xe5352b,
      tint: 0xf59a00,
      glow: 0.03,
      hi: 0.3,
      jelly: { color: 0x3cc3c0, edge: 0x0f7d86, opacity: 0.56, lid: 0.4, glow: 0.05 },
      lid: { zar: 0.66, duvar: 0.92, kapsul: 0.92 },
      ghost: { color: 0x4a4d7a, opacity: 0.09 },
      blob: { color: 0x3c3f66, opacity: 0.28 },
      gauge: { on: 0xf59a00, off: 0xb9bccf, alert: 0xe5352b, offOpacity: 0.6 },
      ring: 0x23232b,
      flash: 0xffffff,
      shimmer: 0xf59a00,
    },
  },
};
