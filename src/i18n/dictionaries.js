/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Copy for the marketing pages and the shared site chrome, per locale.
 * Plain data: server components read it directly, client components get the
 * slice they need as props. Product screens (scan, world) stay English.
 */

const en = {
  meta: {
    title: "SiteWorld — Every website has a world",
    description:
      "SiteWorld crawls a website, analyses every page and turns it into an explorable 3D city: pages are towers, links are roads, problems have an address.",
  },
  chrome: {
    nav: {
      howItWorks: "How it works",
      analysis: "Analysis",
      city: "The city",
      faq: "FAQ",
      exploreDemo: "Explore demo",
      scan: "Scan a website",
    },
    cta: "Explore a world",
    menuOpen: "Open menu",
    menuClose: "Close menu",
    language: "Language",
    theme: { toLight: "Switch to light theme", toDark: "Switch to dark theme" },
    footer: {
      description:
        "SiteWorld turns a website's pages, links and health into an explorable 3D city — every page a building, every link a road.",
      product: "Product",
      about: "About",
      story: "How it was built",
      terms: "Terms of use",
      privacy: "Privacy",
      bot: "SiteWorldBot",
      source: "Source code",
      madeBy: "Made by",
      note: "Demo worlds use fictional sample data and are labelled as such. Scans read only public pages and respect robots.txt.",
    },
  },
  urlForm: {
    label: "Website address",
    placeholder: "Enter a website address, e.g. example.com",
    submit: "Scan website",
    submitShort: "Scan",
    starting: "Starting…",
    startingShort: "…",
    spinner: "Starting scan",
    openRunning: "Open the running scan",
    failed: "The scan couldn't be started. Try again in a moment.",
    errors: {},
  },
  hero: {
    eyebrow: "Website intelligence in 3D",
    titleA: "Every website",
    titleB: "has a world.",
    lead: "SiteWorld crawls a website, analyses every page and builds it as a living 3D city. Pages become towers, links become roads, sections become districts — and every problem gets an address you can visit.",
    demo: "Explore the demo city",
    note: "The city behind this text is a fictional demo site, generated live by the same engine.",
    live: "Live · demo city, rendered in your browser",
    scroll: "Scroll to read the city",
    stats: [
      ["8", "analysis categories"],
      ["6", "screen sizes per page"],
      ["100", "pages per demo scan"],
      ["0", "invented numbers"],
    ],
  },
  showcase: {
    eyebrow: "See it in action",
    title: "One website, many ways to read it",
    lead: "These are real screens of the demo city — a fictional outdoor-gear store with 62 pages.",
    pause: "Pause the slideshow",
    play: "Play the slideshow",
    tabs: [
      {
        id: "city",
        label: "The city",
        title: "The whole site at a glance",
        text: "Height is importance, colour is the district. Scaffolding marks the pages where a fix pays off most; the island across the canal holds pages nothing links to.",
        image: "/landing/city.jpg",
        alt: "The demo website as a night-time 3D city with districts, towers, boulevards and a minimap",
      },
      {
        id: "page",
        label: "Page report",
        title: "Click any tower",
        text: "Eight scores with their sources, the page's role in the city, and findings with evidence and a concrete fix.",
        image: "/landing/page.jpg",
        alt: "The homepage tower selected, with its page report showing eight category scores",
      },
      {
        id: "underground",
        label: "Underground",
        title: "Look below the street",
        text: "The infrastructure layer turns the city see-through: pile depth is the HTML size, colour is the measured server response.",
        image: "/landing/underground.jpg",
        alt: "Underground view: coloured foundation piles under see-through towers",
      },
      {
        id: "day",
        label: "Daylight",
        title: "Day, night, filters and a minimap",
        text: "Switch the lighting, toggle data layers, filter pages by score and fly anywhere from the minimap.",
        image: "/landing/day.jpg",
        alt: "The demo city in daylight with scaffolding, cranes and the minimap",
      },
    ],
  },
  how: {
    eyebrow: "How it works",
    title: "From an address to a city in four steps",
    steps: [
      [
        "Enter an address",
        "Any public website. The address is checked against private and internal networks before a single request is made.",
      ],
      [
        "Crawl and analyse",
        "Pages, links and the sitemap are crawled politely — robots.txt, rate limits, page caps. Then rules, axe-core and Chrome lab runs analyse them.",
      ],
      [
        "Generate the city",
        "A deterministic engine turns the link graph into districts, towers and roads. The same site always produces the same city.",
      ],
      [
        "Explore and fix",
        "Fly over it, walk its streets, step inside a page. Every finding comes with evidence and a fix you can act on.",
      ],
    ],
  },
  city: {
    eyebrow: "Read the city",
    title: "Nothing here is decoration",
    lead: "Every shape, colour and road is computed from the crawl and the analysis. If you see a pattern in the city, it is a pattern in the website.",
    items: [
      ["Tower", "A page. Height is importance — PageRank, depth and inbound links."],
      ["Landmark", "The homepage, the tallest tower in the centre."],
      ["District", "A section of the site, grouped by content type or URL path."],
      ["Road", "An internal link. A dashed red road leads to a broken page."],
      ["Boulevard", "The streets that carry the navigation menu."],
      ["Transit hub", "The pages most other pages link to."],
      ["Scaffolding", "An important page with fixable findings — the best places to start."],
      ["Island", "Pages nothing links to, across the canal. A bridge appears only if they link back."],
      ["Underground", "HTML size and server response under every building."],
      ["Rooms & doors", "Inside a page: its sections are rooms, its links are doors."],
    ],
  },
  analysis: {
    eyebrow: "Eight lenses",
    title: "Analysis you can trace back to evidence",
    lead: "Each category says where its numbers come from. Browser audits run on a sample of pages; everything else runs on every page.",
    items: [
      [
        "Technical",
        "Status codes, redirect chains, broken links, page weight, compression and markup.",
        "Rules · every page",
      ],
      [
        "SEO",
        "Titles, descriptions, headings, canonicals, indexability, sitemaps and structured data.",
        "Rules · every page",
      ],
      ["Performance", "LCP, FCP, TBT and CLS on a throttled phone and on desktop.", "Lab run in Chrome"],
      ["Accessibility", "WCAG 2.2 A/AA checks with the failing selector and HTML.", "axe-core"],
      ["Security", "HTTPS, HSTS, CSP, cookie flags, TLS expiry and vulnerable libraries.", "Passive checks"],
      [
        "Mobile",
        "Overflow, tiny text and overlays at six screen sizes, with screenshots.",
        "Chrome · 6 viewports",
      ],
      [
        "Content",
        "Readability (Flesch for English, Ateşman for Turkish), long sentences, near-duplicates.",
        "Text statistics",
      ],
      ["UX", "Navigation, link overload, autoplaying sound, overlays and sticky bars.", "Rules · layout"],
    ],
    tech: "Plus technology detection — server, CDN, CMS, frameworks and libraries — with the signals behind each detection.",
  },
  principles: {
    eyebrow: "Honest by design",
    title: "Built not to mislead",
    items: [
      [
        "Measured, not guessed",
        "Anything that wasn't measured is shown as “Not measured” — never as a score, never as green.",
      ],
      [
        "Evidence for every finding",
        "Selector, HTML, value, expected value, detector and confidence, with a fix to try.",
      ],
      [
        "No invented traffic",
        "Visitor flows appear only from a connected analytics source. Without one, that layer stays off.",
      ],
      [
        "Safe crawling",
        "robots.txt and rate limits are respected, and every request — even the browser's — passes an SSRF guard.",
      ],
      [
        "Fast at any size",
        "Large cities stream in by area with level of detail; thousands of pages lay out in well under a second.",
      ],
      ["No AI required", "Crawling, scoring and layout are plain, repeatable algorithms."],
    ],
  },
  faq: {
    eyebrow: "Questions",
    title: "Frequently asked",
    items: [
      [
        "What does SiteWorld need from me?",
        "Only a public web address. No account, no tracking script and no access to your server.",
      ],
      [
        "Is a high score a guarantee?",
        "No. Scores summarise automated checks. Accessibility checks can't prove WCAG conformance, and performance is a lab run on the scanning machine — not data from your real visitors.",
      ],
      [
        "Why do some pages say “Not measured”?",
        "Browser audits run on a sample: the homepage, one page per URL template, then the most important pages. Pages outside the sample are shown honestly as not measured.",
      ],
      [
        "Does it show my real visitor traffic?",
        "Only when an analytics source is connected. SiteWorld never simulates traffic — without data, the traffic layer stays disabled.",
      ],
      [
        "How big can a website be?",
        "On this public demo a scan covers up to 100 pages; a self-hosted SiteWorld scans up to 200 by default. The city engine handles thousands of pages; large cities load area by area with level of detail.",
      ],
      [
        "Is the demo a real website?",
        "No. The demo cities are fictional sites on reserved .example domains, and their data is labelled as demo data everywhere.",
      ],
    ],
  },
  final: {
    title: "Your website is already a city.",
    titleB: "Go and see it.",
    lead: "Start with the demo, or scan a public site of your own.",
    scan: "Scan a website",
    demo: "Explore the demo",
  },
};

/** @type {typeof en} */
const tr = {
  meta: {
    title: "SiteWorld — Her web sitesinin bir dünyası var",
    description:
      "SiteWorld bir web sitesini tarar, her sayfayı analiz eder ve onu keşfedilebilir bir 3D şehre dönüştürür: sayfalar kule, linkler yol, sorunların bir adresi var.",
  },
  chrome: {
    nav: {
      howItWorks: "Nasıl çalışır",
      analysis: "Analiz",
      city: "Şehir",
      faq: "SSS",
      exploreDemo: "Demoyu keşfet",
      scan: "Site tara",
    },
    cta: "Bir dünyayı keşfet",
    menuOpen: "Menüyü aç",
    menuClose: "Menüyü kapat",
    language: "Dil",
    theme: { toLight: "Açık temaya geç", toDark: "Koyu temaya geç" },
    footer: {
      description:
        "SiteWorld bir web sitesinin sayfalarını, linklerini ve sağlığını keşfedilebilir bir 3D şehre dönüştürür — her sayfa bir bina, her link bir yol.",
      product: "Ürün",
      about: "Hakkında",
      story: "Nasıl yapıldı",
      terms: "Kullanım koşulları",
      privacy: "Gizlilik",
      bot: "SiteWorldBot",
      source: "Kaynak kodu",
      madeBy: "Yapan:",
      note: "Demo dünyalar kurgusal örnek veri kullanır ve her yerde öyle etiketlenir. Taramalar yalnızca herkese açık sayfaları okur ve robots.txt kurallarına uyar.",
    },
  },
  urlForm: {
    label: "Web sitesi adresi",
    placeholder: "Bir web sitesi adresi girin, ör. example.com",
    submit: "Siteyi tara",
    submitShort: "Tara",
    starting: "Başlatılıyor…",
    startingShort: "…",
    spinner: "Tarama başlatılıyor",
    openRunning: "Süren taramayı aç",
    failed: "Tarama başlatılamadı. Birazdan tekrar deneyin.",
    errors: {
      "Enter a website address.": "Bir web sitesi adresi girin.",
      "That address is too long.": "Bu adres çok uzun.",
      "That doesn't look like a web address. Try example.com.":
        "Bu bir web adresine benzemiyor. example.com gibi deneyin.",
      "Only http:// and https:// addresses can be scanned.":
        "Yalnızca http:// ve https:// adresleri taranabilir.",
      "Addresses with a username or password can't be scanned.":
        "Kullanıcı adı veya parola içeren adresler taranamaz.",
      "Enter a public domain name, not a local or IP address.":
        "Yerel ya da IP adresi değil, herkese açık bir alan adı girin.",
      "Enter a full domain such as example.com.": "example.com gibi tam bir alan adı girin.",
      "That address points to a private or reserved network and can't be scanned.":
        "Bu adres özel ya da ayrılmış bir ağı gösteriyor; taranamaz.",
      "That domain could not be found. Check the address and try again.":
        "Bu alan adı bulunamadı. Adresi kontrol edip tekrar deneyin.",
      "A scan of this site is already running. Open it to follow its progress.":
        "Bu sitenin taraması zaten sürüyor. İlerlemesini izlemek için açın.",
      "Too many scans started. Wait a minute and try again.":
        "Çok fazla tarama başlatıldı. Bir dakika bekleyip tekrar deneyin.",
      "Scanning is paused on this demo right now. You can still explore the demo city.":
        "Bu demoda tarama şu an durduruldu. Demo şehri yine de keşfedebilirsiniz.",
      "The demo is busy. Try again in a few minutes.":
        "Demo şu an yoğun. Birkaç dakika sonra tekrar deneyin.",
      "The demo has reached today's scan limit. Try again tomorrow.":
        "Demo bugünkü tarama sınırına ulaştı. Yarın tekrar deneyin.",
      "You've used all of today's demo scans. Try again tomorrow.":
        "Bugünkü demo tarama hakkınızı kullandınız. Yarın tekrar deneyin.",
      "Please complete the bot check and try again.": "Lütfen bot doğrulamasını tamamlayıp tekrar deneyin.",
    },
  },
  hero: {
    eyebrow: "3 boyutlu web sitesi zekâsı",
    titleA: "Her web sitesinin",
    titleB: "bir dünyası var.",
    lead: "SiteWorld bir web sitesini tarar, her sayfayı analiz eder ve onu yaşayan bir 3D şehir olarak kurar. Sayfalar kuleye, linkler yola, bölümler semte dönüşür — ve her sorunun gidip görebileceğiniz bir adresi olur.",
    demo: "Demo şehri keşfet",
    note: "Bu metnin arkasındaki şehir kurgusal bir demo site; aynı motorla canlı olarak üretiliyor.",
    live: "Canlı · demo şehir, tarayıcınızda çiziliyor",
    scroll: "Şehri okumak için kaydırın",
    stats: [
      ["8", "analiz kategorisi"],
      ["6", "ekran boyutu, her sayfada"],
      ["100", "sayfa, demo taramada"],
      ["0", "uydurma sayı"],
    ],
  },
  showcase: {
    eyebrow: "Çalışırken görün",
    title: "Tek web sitesi, birçok okuma biçimi",
    lead: "Bunlar demo şehrin gerçek ekranları — 62 sayfalık kurgusal bir outdoor ekipman mağazası.",
    pause: "Slayt gösterisini durdur",
    play: "Slayt gösterisini oynat",
    tabs: [
      {
        id: "city",
        label: "Şehir",
        title: "Sitenin tamamı tek bakışta",
        text: "Yükseklik önemi, renk semti gösterir. İskeleler düzeltmenin en çok fark yaratacağı sayfaları işaretler; kanalın ötesindeki ada, hiçbir sayfanın link vermediği sayfalardır.",
        image: "/landing/city.jpg",
        alt: "Demo web sitesi; semtleri, kuleleri, bulvarları ve mini haritasıyla gece görünümünde bir 3D şehir",
      },
      {
        id: "page",
        label: "Sayfa raporu",
        title: "Herhangi bir kuleye tıklayın",
        text: "Kaynaklarıyla birlikte sekiz puan, sayfanın şehirdeki rolü ve kanıtıyla, uygulanabilir düzeltmesiyle bulgular.",
        image: "/landing/page.jpg",
        alt: "Seçili ana sayfa kulesi ve sekiz kategori puanını gösteren sayfa raporu",
      },
      {
        id: "underground",
        label: "Yeraltı",
        title: "Sokağın altına bakın",
        text: "Altyapı katmanı şehri şeffaflaştırır: kazık derinliği HTML boyutunu, renk ölçülen sunucu yanıt süresini gösterir.",
        image: "/landing/underground.jpg",
        alt: "Yeraltı görünümü: şeffaf kulelerin altında renkli temel kazıkları",
      },
      {
        id: "day",
        label: "Gündüz",
        title: "Gündüz, gece, filtreler ve mini harita",
        text: "Işığı değiştirin, veri katmanlarını açıp kapatın, sayfaları puana göre filtreleyin ve mini haritadan istediğiniz yere uçun.",
        image: "/landing/day.jpg",
        alt: "İskeleleri, vinçleri ve mini haritasıyla gündüz ışığında demo şehir",
      },
    ],
  },
  how: {
    eyebrow: "Nasıl çalışır",
    title: "Bir adresten şehre dört adımda",
    steps: [
      [
        "Adresi girin",
        "Herkese açık herhangi bir web sitesi. Tek bir istek bile gönderilmeden önce adresin özel ya da iç ağlara gitmediği kontrol edilir.",
      ],
      [
        "Tarama ve analiz",
        "Sayfalar, linkler ve site haritası nazikçe taranır — robots.txt, hız sınırı, sayfa sınırı. Ardından kurallar, axe-core ve Chrome laboratuvar ölçümleri sayfaları analiz eder.",
      ],
      [
        "Şehir üretilir",
        "Deterministik bir motor link grafiğini semtlere, kulelere ve yollara dönüştürür. Aynı site her zaman aynı şehri üretir.",
      ],
      [
        "Keşfedin ve düzeltin",
        "Üzerinden uçun, sokaklarında yürüyün, bir sayfanın içine girin. Her bulgu kanıtıyla ve uygulanabilir bir düzeltmeyle gelir.",
      ],
    ],
  },
  city: {
    eyebrow: "Şehri okuyun",
    title: "Burada hiçbir şey süs değil",
    lead: "Her şekil, renk ve yol taramadan ve analizden hesaplanır. Şehirde bir örüntü görüyorsanız, o örüntü web sitesinde vardır.",
    items: [
      ["Kule", "Bir sayfa. Yükseklik önemi gösterir — PageRank, derinlik ve gelen linkler."],
      ["Simge yapı", "Ana sayfa; merkezdeki en yüksek kule."],
      ["Semt", "Sitenin bir bölümü; içerik türüne ya da URL yoluna göre gruplanır."],
      ["Yol", "Bir iç link. Kesik kırmızı yol bozuk bir sayfaya gider."],
      ["Bulvar", "Navigasyon menüsünü taşıyan caddeler."],
      ["Aktarma merkezi", "Diğer sayfaların en çok link verdiği sayfalar."],
      ["İskele", "Düzeltilebilir bulguları olan önemli bir sayfa — başlamak için en iyi yerler."],
      [
        "Ada",
        "Kanalın ötesinde, hiçbir sayfanın link vermediği sayfalar. Köprü yalnızca onlar şehre link verirse çıkar.",
      ],
      ["Yeraltı", "Her binanın altında HTML boyutu ve sunucu yanıt süresi."],
      ["Odalar ve kapılar", "Bir sayfanın içi: bölümleri odalar, linkleri kapılardır."],
    ],
  },
  analysis: {
    eyebrow: "Sekiz mercek",
    title: "Kanıtına kadar izlenebilen analiz",
    lead: "Her kategori sayılarının nereden geldiğini söyler. Tarayıcı denetimleri bir sayfa örnekleminde, diğer her şey tüm sayfalarda çalışır.",
    items: [
      [
        "Teknik",
        "Durum kodları, yönlendirme zincirleri, bozuk linkler, sayfa ağırlığı, sıkıştırma ve işaretleme.",
        "Kurallar · tüm sayfalar",
      ],
      [
        "SEO",
        "Başlıklar, açıklamalar, başlık hiyerarşisi, canonical, indekslenebilirlik, site haritası ve yapısal veri.",
        "Kurallar · tüm sayfalar",
      ],
      [
        "Performans",
        "Yavaşlatılmış telefonda ve masaüstünde LCP, FCP, TBT ve CLS.",
        "Chrome laboratuvar ölçümü",
      ],
      ["Erişilebilirlik", "Hatalı seçici ve HTML ile birlikte WCAG 2.2 A/AA denetimleri.", "axe-core"],
      [
        "Güvenlik",
        "HTTPS, HSTS, CSP, çerez bayrakları, TLS süresi ve açığı bilinen kütüphaneler.",
        "Pasif kontroller",
      ],
      [
        "Mobil",
        "Altı ekran boyutunda taşma, küçük yazı ve kaplayan katmanlar; ekran görüntüleriyle.",
        "Chrome · 6 ekran boyutu",
      ],
      [
        "İçerik",
        "Okunabilirlik (İngilizce için Flesch, Türkçe için Ateşman), uzun cümleler, birbirine çok benzeyen sayfalar.",
        "Metin istatistikleri",
      ],
      [
        "UX",
        "Navigasyon, aşırı link, kendiliğinden çalan ses, kaplayan katmanlar ve sabit çubuklar.",
        "Kurallar · yerleşim",
      ],
    ],
    tech: "Ayrıca teknoloji tespiti — sunucu, CDN, CMS, framework ve kütüphaneler — her tespitin arkasındaki sinyallerle birlikte.",
  },
  principles: {
    eyebrow: "Tasarımdan dürüst",
    title: "Yanıltmamak için yapıldı",
    items: [
      [
        "Ölçülür, tahmin edilmez",
        "Ölçülmeyen her şey “Ölçülmedi” olarak gösterilir — asla bir puan, asla yeşil değil.",
      ],
      [
        "Her bulgu için kanıt",
        "Seçici, HTML, değer, beklenen değer, tespit eden araç ve güven oranı; denenecek bir düzeltmeyle.",
      ],
      [
        "Uydurma trafik yok",
        "Ziyaretçi akışları yalnızca bağlı bir analytics kaynağından gelir. Kaynak yoksa o katman kapalı kalır.",
      ],
      [
        "Güvenli tarama",
        "robots.txt ve hız sınırlarına uyulur; tarayıcınınki dahil her istek SSRF korumasından geçer.",
      ],
      [
        "Her boyutta hızlı",
        "Büyük şehirler bölge bölge ve ayrıntı seviyesiyle yüklenir; binlerce sayfa bir saniyenin çok altında yerleşir.",
      ],
      ["Yapay zekâ gerekmez", "Tarama, puanlama ve yerleşim sade, tekrarlanabilir algoritmalardır."],
    ],
  },
  faq: {
    eyebrow: "Sorular",
    title: "Sık sorulanlar",
    items: [
      [
        "SiteWorld benden ne ister?",
        "Yalnızca herkese açık bir web adresi. Hesap, takip kodu ya da sunucunuza erişim gerekmez.",
      ],
      [
        "Yüksek puan bir garanti midir?",
        "Hayır. Puanlar otomatik kontrolleri özetler. Erişilebilirlik kontrolleri WCAG uyumunu kanıtlayamaz; performans da gerçek ziyaretçilerinizin verisi değil, tarama makinesinde yapılan bir laboratuvar ölçümüdür.",
      ],
      [
        "Neden bazı sayfalarda “Ölçülmedi” yazıyor?",
        "Tarayıcı denetimleri bir örneklemde çalışır: ana sayfa, her URL şablonundan bir sayfa ve ardından en önemli sayfalar. Örneklem dışındaki sayfalar dürüstçe ölçülmedi olarak gösterilir.",
      ],
      [
        "Gerçek ziyaretçi trafiğimi gösteriyor mu?",
        "Yalnızca bir analytics kaynağı bağlandığında. SiteWorld trafiği asla simüle etmez — veri yoksa trafik katmanı kapalı kalır.",
      ],
      [
        "Web sitesi ne kadar büyük olabilir?",
        "Bu herkese açık demoda bir tarama en fazla 100 sayfayı kapsar; kendi sunucunuzda kurulan SiteWorld varsayılan olarak 200 sayfaya kadar tarar. Şehir motoru binlerce sayfayı kaldırır; büyük şehirler bölge bölge ve ayrıntı seviyesiyle yüklenir.",
      ],
      [
        "Demo gerçek bir web sitesi mi?",
        "Hayır. Demo şehirler ayrılmış .example alan adlarındaki kurgusal sitelerdir ve verileri her yerde demo verisi olarak etiketlenir.",
      ],
    ],
  },
  final: {
    title: "Web siteniz zaten bir şehir.",
    titleB: "Gidip görün.",
    lead: "Demoyla başlayın ya da kendi herkese açık sitenizi tarayın.",
    scan: "Site tara",
    demo: "Demoyu keşfet",
  },
};

export const dictionaries = { en, tr };

/** @param {"en" | "tr"} locale */
export function getDictionary(locale) {
  return dictionaries[locale] ?? en;
}
