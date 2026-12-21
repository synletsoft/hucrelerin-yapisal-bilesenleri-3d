// Organellerin iki stüdyoda da korunan renkleri. Kesitlerin kenarları,
// iç yüzeyleri ve gölgede kalan tabanları için farklı tonlar kullanılır.
export const ORGANELLES = {
  nucleus: {
    shell: 0xffd9a2, lip: 0xffecba, pore: 0xd59550, deep: 0xad692a,
    inside: 0xe9c0b5, edge: 0xffdfb0, nucleolus: 0x2c58af,
  },
  er: { foot: 0x873215, side: 0xe55a0e, top: 0xff851e, rim: 0xffcc75, bead: 0x245887 },
  golgi: { foot: 0x441c54, side: 0x824291, top: 0xa75bb8, rim: 0xe3a8f1, bead: 0xae69bb },
  mito: {
    foot: 0x781d1a, side: 0xd83d30, top: 0xff5944, rim: 0xffb196,
    inside: 0x9e341e, floor: 0xc45836,
    fold: { foot: 0x7b2413, side: 0xc85834, top: 0xf89263, rim: 0xffce99 },
  },
  chloroplast: {
    foot: 0x163510, side: 0x42761e, top: 0x699525, rim: 0xcce574,
    inside: 0x224513, floor: 0x446735,
    granum: { foot: 0x1b4706, side: 0x518b0f, top: 0x87c91c, rim: 0xc8e951 },
  },
};
