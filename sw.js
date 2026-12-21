// Çevrimdışı kullanım. Construct 3 dışa aktarımındaki düzenle aynı mantıkta çalışır:
//  • offline.json içindeki "version" değişince dosyaların tamamı yeni bir önbelleğe indirilir.
//  • Yeni sürüm, oyun bir sonraki açılışında ve başka açık sekme yokken devreye girer;
//    açık duran oyun yarı yolda değişmez.
//  • Yalnızca bu adresteki oyunun önbelleklerine dokunulur. Aynı sitede yayınlanan
//    diğer oyunların önbellekleri olduğu gibi kalır.
// Dosyalarda bir değişiklik yapınca offline.json içindeki "version" sayısını değiştirmek yeterlidir.

const OFFLINE_FILE = 'offline.json';
const BASE = `synlet-offline-${self.registration.scope}-v`; // bu oyunun önbellekleri
const C3_BASE = `c3offline-${self.registration.scope}-v`; // aynı adreste daha önce yayınlanmış Construct 3 sürümü
const DONE = '__onbellek-tamam__'; // önbelleğin eksiksiz yazıldığını gösteren işaret
const MATCH = { ignoreSearch: true, ignoreVary: true };

// Eksiksiz yazılmış önbellekler, eskiden yeniye.
async function readyCaches() {
  const ready = [];
  for (const name of await caches.keys()) {
    if (!name.startsWith(BASE)) continue;
    const cache = await caches.open(name);
    if (await cache.match(DONE)) ready.push(name);
  }
  return ready;
}

// Yönlendirilmiş bir yanıt sayfa açılışında kullanılamaz; içeriği aynı kalan temiz bir kopyası saklanır.
async function storable(response) {
  if (!response.redirected) return response;
  return new Response(await response.blob(), { status: response.status, statusText: response.statusText, headers: response.headers });
}

async function download() {
  const listing = await fetch(OFFLINE_FILE, { cache: 'no-store' });
  if (!listing.ok) throw new Error(`${OFFLINE_FILE}: ${listing.status}`);
  const { version, fileList } = await listing.json();
  const name = BASE + version;
  if ((await readyCaches()).includes(name)) return;

  await caches.delete(name); // yarıda kalmış bir indirme varsa baştan başlanır
  const urls = ['./', ...fileList];
  const responses = await Promise.all(urls.map((url) => fetch(url, { cache: 'no-cache' })));
  const missing = responses.find((response) => !response.ok);
  if (missing) throw new Error(`${missing.url}: ${missing.status}`);

  const cache = await caches.open(name);
  try {
    await Promise.all(responses.map(async (response, i) => cache.put(urls[i], await storable(response))));
    await cache.put(DONE, new Response('tamam'));
  } catch (error) {
    await caches.delete(name);
    throw error;
  }
}

let checking = null;
function updateCheck() {
  if (!checking) {
    checking = download()
      .catch((error) => console.warn('[SW] Güncelleme denetlenemedi:', error))
      .finally(() => {
        checking = null;
      });
  }
  return checking;
}

async function respond(request, navigating) {
  const ready = await readyCaches();
  if (!ready.length) return fetch(request);

  let name = ready[0];
  if (navigating && ready.length > 1) {
    // Yeni sürüm hazır: başka sekmede açık oyun yoksa ona geçilir ve eskiler silinir.
    const open = await self.clients.matchAll({ type: 'window' });
    if (open.length <= 1) {
      name = ready[ready.length - 1];
      await Promise.all(ready.slice(0, -1).map((old) => caches.delete(old)));
    }
  }
  const cache = await caches.open(name);
  return (await cache.match(request, MATCH)) || fetch(request);
}

self.addEventListener('install', (event) => {
  event.waitUntil(updateCheck());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const ready = await readyCaches();
      for (const name of await caches.keys()) {
        // bu oyunun yarım kalmış önbellekleri
        if (name.startsWith(BASE) && !ready.includes(name)) await caches.delete(name);
        // aynı adresteki eski Construct 3 sürümünün önbellekleri (yenisi hazırsa)
        if (name.startsWith(C3_BASE) && ready.length) await caches.delete(name);
      }
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  const navigating = request.mode === 'navigate';
  const answer = respond(request, navigating);
  if (navigating) event.waitUntil(answer.then(updateCheck, updateCheck));
  event.respondWith(answer);
});
