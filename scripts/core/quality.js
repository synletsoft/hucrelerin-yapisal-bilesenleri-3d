// Cihaza göre görüntü kalitesi: düşük güçlü cihazda çözünürlük ve kare hızı düşer,
// cam yüzeylerin arkasındaki bulanıklık kapanır (blur: false).

export const TIERS = {
  yuksek: { aa: true, prMax: 2, prMin: 1, shadows: 0, fps: 60, cheap: false, blur: true },
  orta: { aa: true, prMax: 1.5, prMin: 1, shadows: 0, fps: 60, cheap: false, blur: true },
  dusuk: { aa: false, prMax: 1, prMin: 0.75, shadows: 0, fps: 30, cheap: true, blur: false },
};

/** 'yuksek' | 'orta' | 'dusuk' | 'yok' (WebGL 2 desteklenmiyor). ?kalite=... ile elle seçilebilir. */
export function detectTier() {
  const forced = new URLSearchParams(location.search).get('kalite');
  if (forced && TIERS[forced]) return forced;
  let name = '';
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return 'yok';
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
  } catch {
    return 'yok';
  }
  const mem = navigator.deviceMemory || 8;
  const cores = navigator.hardwareConcurrency || 8;
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || matchMedia('(pointer: coarse)').matches;
  const weak =
    /SwiftShader|llvmpipe|softpipe|Software|Mali-(4\d\d|T\d+|G31|G51|G52)|Adreno \(TM\) ([1-4]\d\d|50\d|51\d|60\d|61[0-2])|PowerVR (SGX|Rogue G[EM])|GE8\d{3}|Vivante|VideoCore/i.test(
      name,
    );
  if (weak || mem <= 2 || (mobile && cores <= 4)) return 'dusuk';
  if (mobile || mem <= 4) return 'orta';
  return 'yuksek';
}
