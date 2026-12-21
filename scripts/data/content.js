// Türkçe metinler. İçerik, Türkiye Yüzyılı Maarif Modeli 9. sınıf biyoloji programının
// 2. teması "Organizasyon" ile uyumludur (BİY.9.2.1: hücre alt birimleri ve işlevleri arasındaki ilişkiler).
// Öğrenci önce örüntüyü bulur, sonra genellemeye ve fikrin adına ulaşır.
import { CELLS, STRUCT } from './cells.js';

export const SECTIONS = [
  { id: 'ogren', short: 'Öğren' },
  { id: 'uygula', short: 'Uygula' },
  { id: 'test', short: 'Test' },
];

/** Üç fikir: maketin denetlediği kurallar ve karnenin satırları. */
export const RULE_KEYS = ['katman', 'tur', 'gorev'];

export const RULES = {
  katman: {
    ad: 'Katman düzeni',
    kisa_ad: 'Katman',
    tanim: 'Sitoplazmayı hücre zarı sarar. Hücre duvarı varsa zarın, kapsül varsa duvarın dışındadır.',
  },
  tur: {
    ad: 'Prokaryot–ökaryot ayrımı',
    kisa_ad: 'Tür',
    tanim: 'Prokaryot hücrede çekirdek ve zarla çevrili organel bulunmaz; DNA sitoplazmadadır. Ökaryot hücrede DNA çekirdeğin içindedir.',
  },
  gorev: {
    ad: 'Yapı–görev ilişkisi',
    kisa_ad: 'Görev',
    tanim: 'Her yapı belli bir görevi yapar. Bir hücrede hangi yapıların bulunduğunu, hücrenin yaptığı işler belirler.',
  },
};

/** Henüz keşfedilmemiş bir fikrin rozetine dokununca görünen not. */
export const RULE_LOCKED = 'Bu fikri Öğren bölümünde kendin bulacaksın.';

/** Öğren bölümünün açılış adımı. */
export const HERO = {
  title: 'Hücrenin içinde ne var?',
  text:
    '<p>Bir hücre, iç içe duran katmanlardan ve her biri ayrı bir iş gören yapılardan oluşur.</p>' +
    '<p>Beş kısa adımda üç fikri kendin bul; sonra bir bakteri, bir hayvan ve bir bitki hücresini yapı yapı kur.</p>',
  action: 'Başla',
  foot: 'Sahneyi sürükleyerek döndürebilir, iki parmakla ya da fare tekerleğiyle yakınlaştırabilirsin.',
};

/** Görünüm seçenekleri: kesit, katmanlar, kapalı. */
export const VIEWS = [
  { v: 'kesit', label: 'Kesit' },
  { v: 'katman', label: 'Katmanlar' },
  { v: 'kapali', label: 'Kapalı' },
];

/** Menü, başlıklar ve Hakkında sayfası. */
export const UI = {
  devam: 'Devam',
  oyna: 'Uygula’ya geç',
  gorunum: { acik: 'Açık görünüme geç', koyu: 'Koyu görünüme geç' },
  menu: {
    bastan: 'Baştan başla',
    ses: 'Ses',
    tam: 'Tam ekran',
    tamCik: 'Tam ekrandan çık',
    paylas: 'Paylaş',
    hakkinda: 'Hakkında',
  },
  paylasim: 'Bir bakteri, bir hayvan ve bir bitki hücresini katman katman kur: hücrelerin yapısal bileşenleri 3B oyunu.',
  hakkinda: {
    title: 'Hücrelerin Yapısal Bileşenleri',
    lead: 'Bakteri, hayvan ve bitki hücresinin katmanları ve yapıları için üç boyutlu hücre maketi.',
    program: 'Türkiye Yüzyılı Maarif Modeli, 9. sınıf biyoloji, 2. tema: Organizasyon',
    items: [['BİY.9.2.1', 'Hücre alt birimlerini ve bu birimlerin işlevleri arasındaki ilişkileri çözümleyebilme.']],
    kavramlar: 'Prokaryot hücre, ökaryot hücre, hücre zarı, sitoplazma, hücre duvarı, çekirdek, organel, ribozom.',
  },
};

/** Tablo (yapılar ve hücreler) için başlık ve açıklamalar. */
export const TABLE = {
  baslik: 'Yapılar ve hücreler',
  var: 'var',
  yok: 'yok',
  not: 'Bir yapının adına dokun: görevi burada yazar.',
};

/** Keşif adımları: her biri bir gösterim, bir soru ve ulaşılan genelleme içerir. */
export const DISCOVER = {
  katman: {
    title: 'Birinci örüntü',
    text:
      '<p>Üç hücre art arda geliyor: bakteri, bitki ve hayvan hücresi. Her birinin kapakları dıştan içe, birer birer kalkıyor.</p>' +
      '<p>Hangi katmanın hangisini sardığına dikkat et.</p>',
    q: 'Üç hücrede de katmanlar hangi düzende duruyor?',
    opts: [
      'Hücre duvarı en içtedir; hücre zarı onu dıştan sarar',
      'Sitoplazmayı hücre zarı sarar; duvar varsa zarın, kapsül varsa duvarın dışındadır',
      'Katmanların sırası hücreden hücreye değişir',
    ],
    a: 1,
    ok: {
      title: 'Genellemen doğru',
      text: 'Sitoplazmayı her hücrede hücre zarı sarar. Hücre duvarı varsa zarın dışında, kapsül varsa duvarın dışında durur. Bu genellemeye <b>katman düzeni</b> diyeceğiz.',
    },
    no: { title: 'Bir daha bak', text: 'Zar yokken konan sitoplazma bir arada duramıyor ve geri dönüyor. En içteki iki katman hangileri?' },
  },
  ortak: {
    title: 'Ortak yapılar',
    text: '<p>Şimdi hücrelerin içine bak. Üç hücrenin yapıları tek tek parlıyor ve adları görünüyor.</p><p>Hangi adların üç hücrede de geçtiğini izle.</p>',
    q: 'Üç hücrenin üçünde de bulunan yapılar hangileri?',
    opts: ['Hücre duvarı, çekirdek ve mitokondri', 'Kapsül, kamçı ve kloroplast', 'Hücre zarı, sitoplazma ve ribozom'],
    a: 2,
    ok: {
      title: 'Doğru',
      text: 'Hücre zarı, sitoplazma ve ribozom her hücrede bulunur. Üçünde de kalıtım maddesi DNA vardır; ama DNA’nın durduğu yer aynı değildir.',
    },
    no: { title: 'Gösterimi yeniden izle', text: 'Hayvan hücresinde hücre duvarı, bakteride çekirdek ve mitokondri yok. Şimdi parlayan yapılar üç hücrede de var.' },
  },
  tur: {
    title: 'İkinci örüntü',
    text:
      '<p>DNA her hücrede var. Bakteride ve öteki iki hücrede DNA’nın nerede durduğuna bak.</p>' +
      '<p>Ardından çevresi zarla sarılı organeller parlıyor: hangi hücrelerde varlar?</p>',
    q: 'Bakteriyi öteki iki hücreden ayıran nedir?',
    opts: ['Çekirdeği ve zarla çevrili organelleri yoktur; DNA’sı sitoplazmadadır', 'Hücre zarı yoktur', 'Ribozomu ve DNA’sı yoktur'],
    a: 0,
    ok: {
      title: 'Genellemen doğru',
      text: 'Çekirdeği ve zarla çevrili organelleri olmayan hücrelere <b>prokaryot</b>, olanlara <b>ökaryot</b> hücre denir. Bakteri prokaryottur; hayvan ve bitki hücreleri ökaryottur.',
    },
    no: { title: 'Bir daha bak', text: 'Bakteride de hücre zarı, ribozom ve DNA var. Fark, DNA’nın durduğu yerde ve zarla çevrili organellerde.' },
  },
  gorev: {
    title: 'Üçüncü örüntü',
    text:
      '<p>Mitokondri besinden enerji elde eder ve iki hücrede de var. Hayvan hücresi besinini dışarıdan alır; bitki hücresi ise besinini ışık enerjisiyle kendisi üretir.</p>' +
      '<p>Bitki hücresi kuruluyor; sıradaki yapı için tahmin yürüt.</p>',
    q: 'Işık enerjisiyle besin üreten kloroplast hangi hücrede bulunur?',
    opts: ['Her iki hücrede', 'Yalnızca hayvan hücresinde', 'Yalnızca bitki hücresinde'],
    a: 2,
    ok: { title: 'Doğru tahmin', text: 'Kloroplast yalnızca besin üreten hücrede, yani bitki hücresinde bulunur.' },
    no: { title: 'Maket başka söylüyor', text: 'Hayvan hücresi besin üretmez; kloroplast oraya konunca yerinde kalmıyor. Kloroplast yalnızca bitki hücresinde bulunur.' },
    after: 'Her yapı belli bir görevi yapar; bir hücrede hangi yapıların bulunduğunu hücrenin yaptığı işler belirler. Bu genellemeye <b>yapı–görev ilişkisi</b> diyeceğiz.',
  },
  birlikte: {
    title: 'Birlikte çalışma',
    text:
      '<p>Yapılar tek başına çalışmaz. Ribozomda üretilen bir protein hücre dışına gönderilecek.</p>' +
      '<p>Yapıların görevlerini düşün: endoplazmik retikulum taşır, Golgi aygıtı paketler.</p>',
    q: 'Protein hücre dışına çıkana kadar hangi yolu izler?',
    opts: [
      'Golgi aygıtı, endoplazmik retikulum, hücre zarı',
      'Endoplazmik retikulum, Golgi aygıtı, hücre zarı',
      'Lizozom, mitokondri, hücre zarı',
    ],
    a: 1,
    ok: {
      title: 'Doğru tahmin',
      text: 'Protein endoplazmik retikulumda taşınır, Golgi aygıtında paketlenir ve hücre zarından dışarı verilir. Bu iş için gereken enerjiyi mitokondri sağlar.',
    },
    no: {
      title: 'Yolu izle',
      text: 'Protein önce endoplazmik retikulumda taşınır, sonra Golgi aygıtında paketlenir ve hücre zarından dışarı verilir. Bu iş için gereken enerjiyi mitokondri sağlar.',
    },
  },
  ozet: {
    title: 'Özet',
    text: '<p>Üç fikir birlikte bir hücrenin yapısını açıklar. Kurala uyan her yapıda üç rozet de yeşil yanar.</p>',
    card: {
      fikir: {
        title: 'Fikirler',
        items: [
          '<b>Katman düzeni:</b> sitoplazmayı hücre zarı sarar; hücre duvarı varsa zarın, kapsül varsa duvarın dışındadır.',
          '<b>Prokaryot–ökaryot ayrımı:</b> prokaryot hücrede çekirdek ve zarla çevrili organel yoktur, DNA sitoplazmadadır; ökaryot hücrede DNA çekirdeğin içindedir.',
          '<b>Yapı–görev ilişkisi:</b> her yapı belli bir görevi yapar; hücrede hangi yapıların bulunduğunu hücrenin yaptığı işler belirler.',
        ],
      },
      hucre: {
        title: 'Hücreler',
        lead: 'Katmanlar dıştan içe yazılmıştır.',
        items: [
          '<b>Bakteri hücresi (prokaryot):</b> kapsül, hücre duvarı, hücre zarı, sitoplazma. DNA’sı nükleoit olarak sitoplazmadadır.',
          '<b>Hayvan hücresi (ökaryot):</b> hücre zarı, sitoplazma. Hücre duvarı ve kloroplastı yoktur; sentrozomu vardır.',
          '<b>Bitki hücresi (ökaryot):</b> hücre duvarı, hücre zarı, sitoplazma. Kloroplastı ve büyük bir kofulu vardır.',
        ],
      },
      kavram: {
        title: 'Kavramlar',
        items: [
          '<b>Sitoplazma:</b> hücre zarının içini dolduran, yapıları barındıran yarı akışkan ortam.',
          '<b>Organel:</b> sitoplazmada bulunan ve belli bir görevi yapan yapı. Mitokondri, kloroplast, Golgi aygıtı gibi organeller zarla çevrilidir; ribozomun zarı yoktur.',
          '<b>Nükleoit:</b> prokaryot hücrede DNA’nın sitoplazmada bulunduğu bölge.',
        ],
      },
    },
  },
};

// ---------- oyun iletileri ----------
const ad = (key) => STRUCT[key].ad;
const kucuk = (s) => s.toLocaleLowerCase('tr');

/** Doğru hamlede yapının görevi; bazı hücrelerde özel bir not eklenir. */
const OZEL = {
  'bakteri/nukleoit': 'DNA sitoplazmada, çevresinde zar olmadan duruyor: bu hücre prokaryot.',
  'bakteri/ribozom': 'Ribozomun zarı yoktur; prokaryot hücrede de bulunur ve protein üretir.',
  'hayvan/cekirdek': 'DNA çekirdeğin içinde: bu hücre ökaryot.',
  'bitki/cekirdek': 'DNA çekirdeğin içinde: bu hücre ökaryot.',
  'bitki/mito': 'Bitki hücresi de solunum yapar; besinden enerjiyi mitokondride elde eder.',
  'hayvan/koful': 'Hayvan hücresinde kofullar küçüktür; madde depolar.',
  'bitki/koful': 'Olgun bitki hücresinde koful büyüktür; su ve madde depolar.',
  'bitki/duvar': 'Hücre zarının dışında durur; hücreye biçim ve dayanıklılık verir.',
  'bakteri/duvar': 'Hücre zarının dışında durur; hücreye biçim ve dayanıklılık verir.',
  'bakteri/kapsul': 'Hücre duvarının dışında durur; bakteriyi dış etkilerden korur.',
};

/** Hücreye ait olmayan yapı denendiğinde verilen açıklama. */
const YABANCI = {
  'bakteri/cekirdek': 'Bakteri prokaryot bir hücredir; çekirdeği yoktur. DNA’sı sitoplazmada durur.',
  'hayvan/duvar': 'Hayvan hücresinde hücre duvarı bulunmaz; hücreyi yalnızca hücre zarı çevreler.',
  'hayvan/kloroplast': 'Kloroplast ışık enerjisiyle besin üretir. Hayvan hücresi besin üretmez; kloroplastı yoktur.',
  'bitki/sentrozom': 'Sentrozom hayvan hücresinde bulunur; bitki hücresinde yoktur.',
  'bitki/kapsul': 'Kapsül bakterilerde bulunan koruyucu bir katmandır; bitki hücresinde yoktur.',
};

const ONCE = {
  sito: 'Sitoplazmayı hücre zarı sarar. Önce hücre zarı yerleşmeli.',
  duvar: 'Hücre duvarı, hücre zarının dışında durur. Önce hücre zarı yerleşmeli.',
  kapsul: 'Kapsül, hücre duvarının dışında durur. Önce hücre duvarı yerleşmeli.',
};

const TAMAM = {
  bakteri: 'Kapsül, hücre duvarı ve hücre zarı sitoplazmayı sarıyor; DNA sitoplazmada. Prokaryot bir hücre kurdun.',
  hayvan: 'Tek sınır katmanı hücre zarı; DNA çekirdeğin içinde. Ökaryot bir hücre kurdun.',
  bitki: 'Hücre duvarı ve hücre zarı sitoplazmayı sarıyor; kloroplast besin üretiyor. Ökaryot bir hücre kurdun.',
};

/** Oyun iletileri. kind: 'ok' | 'no' | 'info'. Başlık kısa durur; açıklama panelde ve uyarıda görünür. */
export const PLAY = {
  basla: { kind: 'info', title: 'Bir yapıyı hücreye sürükle', text: 'İstersen yapıyı seçip hücreye dokun. Raftaki yapıların hepsi bu hücreye ait değil.' },
  secildi: (key) => ({ kind: 'info', title: `${ad(key)} seçildi`, text: 'Şimdi hücreye dokun.' }),
  dogru: (key, cellId) => ({ kind: 'ok', title: `${ad(key)} yerinde`, text: OZEL[`${cellId}/${key}`] || STRUCT[key].is }),
  aykiri: (res, key, cellId) => {
    const v = res.viol[0];
    if (v === 'katman') {
      const text = ONCE[key] || (STRUCT[key].tur === 'uzanti' ? `${ad(key)} hücrenin yüzeyinden dışarı uzanır. Önce hücre duvarı yerleşmeli.` : `${ad(key)} sitoplazmanın içinde durur. Önce sitoplazma yerleşmeli.`);
      return { kind: 'no', title: 'Katman düzenine aykırı', text };
    }
    if (v === 'tur') {
      const text =
        YABANCI[`${cellId}/${key}`] ||
        (res.neden === 'zarli' ? `${ad(key)} zarla çevrili bir organeldir. Bakteri prokaryottur; zarla çevrili organeli yoktur.` : 'Bu hücre ökaryottur; DNA’sı çekirdeğin içinde durur.');
      return { kind: 'no', title: 'Prokaryot–ökaryot ayrımına aykırı', text };
    }
    return { kind: 'no', title: 'Yapı–görev ilişkisine aykırı', text: YABANCI[`${cellId}/${key}`] || `${ad(key)}, ${kucuk(CELLS[cellId].ad)}nde bulunmaz.` };
  },
  zaten: { kind: 'no', title: 'Bu yapı zaten yerinde', text: 'Her yapıdan bir tane yerleştirmen yeterli.' },
  geri: (n, cellId) => (n ? { kind: 'info', title: 'Son yapı geri alındı', text: `${CELLS[cellId].ad}: ${n} yapı yerinde.` } : { kind: 'info', title: 'Hücre boş', text: 'İlk yapıyı yerleştir.' }),
  git: (cellId) => ({ kind: 'info', title: 'Hücre kuruldu', text: `Maket ${kucuk(CELLS[cellId].ad)}ni gösteriyor.` }),
  yeni: (cellId) => ({ kind: 'info', title: 'İlk yapıyı yerleştir', text: `${CELLS[cellId].ad} boş. Raftan bir yapı seç ve hücreye koy.` }),
  surdur: { kind: 'info', title: 'Kaldığın yerden sürdür', text: 'Sıradaki yapıyı yerleştir.' },
  tamam: (cellId) => ({ kind: 'ok', title: `${CELLS[cellId].ad} tamamlandı`, text: TAMAM[cellId] }),
  bilgi: (key) => ({ kind: 'info', title: ad(key), text: STRUCT[key].is }),
  ipucu: { kind: 'info', title: 'İpucu', text: 'Rafta çerçevesi parlayan yapı, sıradaki hamle.' },
  bitti: { kind: 'ok', title: 'Üç hücreyi kurdun', text: 'Bir bakteri, bir hayvan ve bir bitki hücresini 29 yapıyla kurallara uygun kurdun.' },
  bos: 'İlk yapıyla birlikte hücre kurulmaya başlar.',
  tablo: 'Bir hücrenin adına dokun: maket o hücreyi kurulmuş olarak gösterir.',
  klavye: 'Klavye: rafta ok tuşlarıyla yapı seç; Enter ile seçilen yapıyı yerleştir.',
  sonraki: (cellId) => `Sıradaki hücre: ${kucuk(CELLS[cellId].ad)}`,
};

/**
 * Test soruları. set: soru sorulurken maketin durumu; reveal: yanıttan sonra oynatılan gösterim.
 * set.n: kurallara uygun ilk n yapı; set.list: verilen yapılar (kural dışı olabilir); view: kesit | katman | kapali;
 * hi: parlayan yapılar; fikir: yanıtla birlikte kırmızı yanan rozet (bilerek hatalı kurulmuş maketlerde).
 */
const B = CELLS.bakteri.yapilar;
const H = CELLS.hayvan.yapilar;
export const QUIZ = [
  {
    q: 'Bu bakteri maketinde bir yapı yanlış. Maket hangi fikre aykırı?',
    opts: ['Katman düzeni', 'Prokaryot–ökaryot ayrımı', 'Yapı–görev ilişkisi'],
    a: 1,
    why: 'Bakteri prokaryot bir hücredir; çekirdeği yoktur. DNA’sı sitoplazmada, çevresinde zar olmadan durur.',
    set: { cell: 'bakteri', list: [...B.filter((k) => k !== 'nukleoit'), 'cekirdek'], hatali: true },
    fikir: 'tur',
    reveal: { eject: 'cekirdek', put: 'nukleoit', note: ['nukleoit', 'Nükleoit (DNA)'] },
  },
  {
    q: 'Bu hayvan hücresi maketinde fazladan duran yapı hangisi?',
    opts: ['Mitokondri', 'Lizozom', 'Kloroplast'],
    a: 2,
    why: 'Kloroplast ışık enerjisiyle besin üretir. Hayvan hücresi besin üretmediği için kloroplastı yoktur.',
    set: { cell: 'hayvan', list: [...H, 'kloroplast'], hatali: true },
    fikir: 'gorev',
    reveal: { hi: ['kloroplast'], eject: 'kloroplast' },
  },
  {
    q: 'Bu hayvan hücresi maketinde eksik olan yapı hangisi?',
    opts: ['Hücre zarı', 'Hücre duvarı', 'Kapsül'],
    a: 0,
    why: 'Sitoplazmayı her hücrede hücre zarı sarar. Hayvan hücresinde hücre duvarı ve kapsül bulunmaz.',
    set: { cell: 'hayvan', list: H.filter((k) => k !== 'zar'), hatali: true },
    fikir: 'katman',
    reveal: { put: 'zar', note: ['zar', 'Hücre zarı'] },
  },
  {
    q: 'Bitki hücresinde katmanlar dıştan içe hangi sırayla durur?',
    opts: ['Hücre zarı, hücre duvarı, sitoplazma', 'Hücre duvarı, hücre zarı, sitoplazma', 'Sitoplazma, hücre zarı, hücre duvarı'],
    a: 1,
    why: 'Hücre duvarı en dıştadır. Hücre zarı duvarın içinde durur ve sitoplazmayı sarar.',
    set: { cell: 'bitki', n: 99, view: 'kapali' },
    reveal: { view: 'katman' },
  },
  {
    q: 'Bakteride hücre zarının hemen dışında hangi katman bulunur?',
    opts: ['Kapsül', 'Sitoplazma', 'Hücre duvarı'],
    a: 2,
    why: 'Dıştan içe sıra şöyledir: kapsül, hücre duvarı, hücre zarı, sitoplazma. Zarın hemen dışında hücre duvarı durur.',
    set: { cell: 'bakteri', n: 99, view: 'kapali' },
    reveal: { view: 'katman' },
  },
  {
    q: 'Parlayan yapı bu hücrenin DNA’sı. Hücre hangi türdendir?',
    opts: ['Prokaryot', 'Ökaryot'],
    a: 0,
    why: 'DNA sitoplazmada, çevresinde zar olmadan duruyor; çekirdek yok. Böyle hücreler prokaryottur.',
    set: { cell: 'bakteri', n: 99, hi: ['nukleoit'] },
    reveal: { note: ['nukleoit', 'Nükleoit: DNA sitoplazmada'] },
  },
  {
    q: 'Hayvan hücresinde parlayan yapı hangi görevi yapar?',
    opts: ['Protein üretir', 'Besinden enerji elde eder', 'Hücre içi sindirimi yapar'],
    a: 1,
    why: 'Parlayan yapı mitokondridir. Oksijenli solunumla besinden enerji elde eder.',
    set: { cell: 'hayvan', n: 99, hi: ['mito'] },
    reveal: { note: ['mito', 'Mitokondri: enerji'] },
  },
  {
    q: 'Bitki hücresinde parlayan yapı hangi görevi yapar?',
    opts: ['Işık enerjisiyle besin üretir', 'Su ve madde depolar', 'Hücreye biçim ve dayanıklılık verir'],
    a: 0,
    why: 'Parlayan yapı kloroplasttır. Fotosentezle, ışık enerjisini kullanarak besin üretir.',
    set: { cell: 'bitki', n: 99, hi: ['kloroplast'] },
    reveal: { note: ['kloroplast', 'Kloroplast: fotosentez'] },
  },
  {
    q: 'Hangi yapı hem bitki hem hayvan hücresinde bulunur?',
    opts: ['Kloroplast', 'Hücre duvarı', 'Mitokondri'],
    a: 2,
    why: 'İki hücre de solunum yapar; ikisinde de mitokondri vardır. Kloroplast ve hücre duvarı hayvan hücresinde bulunmaz.',
    set: { cell: 'bitki', n: 99 },
    reveal: { hi: ['mito'], note: ['mito', 'Mitokondri bitkide de var'] },
  },
  {
    q: 'Ribozomda üretilen bir protein hücre dışına verilecek. Sırasıyla hangi yapılardan geçer?',
    opts: ['Golgi aygıtı, endoplazmik retikulum, hücre zarı', 'Lizozom, Golgi aygıtı, hücre zarı', 'Endoplazmik retikulum, Golgi aygıtı, hücre zarı'],
    a: 2,
    why: 'Protein endoplazmik retikulumda taşınır, Golgi aygıtında paketlenir ve hücre zarından dışarı verilir.',
    set: { cell: 'hayvan', n: 99, hi: ['ribozom'] },
    reveal: { travel: true },
  },
];

export const QUIZ_LEN = 8;

/** Proteinin yolundaki durakların kısa etiketleri. */
export const ROUTE_TEXT = { ribozom: 'Ribozom: üretim', er: 'ER: taşıma', golgi: 'Golgi aygıtı: paketleme', zar: 'Hücre zarı: dışarı verme' };
