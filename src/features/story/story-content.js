/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * "How SiteWorld was built" — Alp's own words, in both product languages.
 * Every technical claim here matches the code; keep it that way.
 */
export const storyContent = {
  en: {
    eyebrow: "The story",
    title: "How SiteWorld was built",
    lead: "I'm Alp Tuna, a front-end developer with 17 years of experience. I built SiteWorld on my own, in about a month.",
    sections: [
      {
        h: "Why a city?",
        p: [
          "Whenever I looked into a website, I saw the same things: lists, tables, long reports. On a 200-page site it's hard to picture which corner has which problem.",
          "So I thought: what if I could walk through a website like a city? Pages as buildings, links as roads, and every problem at an address you can visit. SiteWorld grew out of that idea.",
        ],
      },
      {
        h: "One month, one developer",
        p: [
          "I built it alone in about a month. I had a lot of help from an AI coding assistant (Claude) while writing the code. The idea, the design and the decisions are mine.",
          "Seventeen years of front-end work told me what I wanted to see: fast pages, accessible markup, honest numbers. The assistant helped me get there much faster.",
        ],
      },
      {
        h: "The hard part, and the best moment",
        p: [
          "The hardest part was scanning a real website with a real browser and showing every number in the city from real data. There isn't a single made-up figure.",
          "The moment I'm proudest of is the first time a website stood up as a city: links turned into roads, and pages with problems stood at their own addresses.",
        ],
      },
    ],
    howTitle: "How it works",
    how: [
      {
        h: "Crawl",
        p: "A real Chromium browser (Playwright) reads the site's public pages and follows its links. It respects robots.txt, including crawl-delay, reads sitemaps, and refuses private and local addresses.",
      },
      {
        h: "Analyse",
        p: "Every page is checked in eight categories: technical, SEO, performance, accessibility (axe-core), passive security, content, UX and mobile layout, which is checked at six screen sizes.",
      },
      {
        h: "Build",
        p: "Pages and links become a graph. Link analysis decides how important each page is, and a layout engine turns the graph into districts, streets and towers. The layout is deterministic: the same site always builds the same city.",
      },
      {
        h: "Render",
        p: "three.js and React Three Fiber draw the city in your browser. A tower's height shows its importance, its footprint its content, and scaffolding marks fixable problems on an important page. Large cities load area by area, with level of detail.",
      },
    ],
    stackTitle: "Built with",
    stack: [
      "Next.js 16 and React 19",
      "Plain JavaScript, no TypeScript",
      "three.js and React Three Fiber",
      "Playwright and Chromium",
      "axe-core",
      "SQLite (node:sqlite)",
      "Tailwind CSS",
      "One small server behind Cloudflare Tunnel",
    ],
    cta: "Scan a website",
    demo: "Explore the demo city",
    contactTitle: "Say hello",
    contact: "Feedback, ideas or work: write to {email} or find me on {linkedin}.",
  },
  tr: {
    eyebrow: "Hikâye",
    title: "SiteWorld nasıl yapıldı",
    lead: "Ben Alp Tuna, 17 yıllık bir front-end geliştiricisiyim. SiteWorld'ü tek başıma, yaklaşık bir ayda yaptım.",
    sections: [
      {
        h: "Neden şehir?",
        p: [
          "Bir siteye bakarken hep aynı şeyi gördüm: listeler, tablolar, uzun raporlar. 200 sayfalık bir sitenin hangi köşesinde ne sorun var, kafada canlandırmak zor.",
          "Düşündüm ki bir siteyi şehir gibi gezebilsem, sayfalar bina, linkler yol olsa, sorunları da bir adreste görürdüm. SiteWorld bu fikirden çıktı.",
        ],
      },
      {
        h: "Bir ay, tek geliştirici",
        p: [
          "Tek başıma, yaklaşık bir ayda yaptım. Kodlamada yapay zekâ asistanından (Claude) çok destek aldım. Fikir, tasarım ve kararlar benim.",
          "17 yıllık front-end deneyimi bana ne görmek istediğimi söyledi: hızlı sayfalar, erişilebilir bir yapı, dürüst sayılar. Asistan oraya çok daha hızlı varmamı sağladı.",
        ],
      },
      {
        h: "En zor kısım ve en güzel an",
        p: [
          "En zoru, gerçek bir siteyi gerçek bir tarayıcıyla taramak ve şehirdeki her sayıyı gerçek veriden göstermekti. Uydurma tek bir rakam yok.",
          "En çok gurur duyduğum an ise bir sitenin ilk kez şehir olarak ayağa kalkmasıydı: linkler yol oluyor, sorunlu sayfalar şehirde kendi adresinde duruyor.",
        ],
      },
    ],
    howTitle: "Nasıl çalışıyor",
    how: [
      {
        h: "Tarama",
        p: "Gerçek bir Chromium tarayıcısı (Playwright) sitenin herkese açık sayfalarını okur ve linklerini takip eder. robots.txt kurallarına (crawl-delay dahil) uyar, site haritalarını okur, özel ve yerel adresleri reddeder.",
      },
      {
        h: "Analiz",
        p: "Her sayfa sekiz kategoride kontrol edilir: teknik, SEO, performans, erişilebilirlik (axe-core), pasif güvenlik, içerik, kullanıcı deneyimi ve altı farklı ekran boyutunda mobil yerleşim.",
      },
      {
        h: "İnşa",
        p: "Sayfalar ve linkler bir grafa dönüşür. Link analizi her sayfanın ne kadar önemli olduğunu belirler, yerleşim motoru da grafı semtlere, sokaklara ve kulelere çevirir. Yerleşim deterministiktir: aynı site her zaman aynı şehri kurar.",
      },
      {
        h: "Çizim",
        p: "three.js ve React Three Fiber şehri tarayıcınızda çizer. Bir kulenin yüksekliği önemini, taban alanı içeriğini gösterir; iskele, önemli bir sayfadaki düzeltilebilir sorunları işaret eder. Büyük şehirler bölge bölge ve ayrıntı seviyesiyle yüklenir.",
      },
    ],
    stackTitle: "Kullanılanlar",
    stack: [
      "Next.js 16 ve React 19",
      "Sadece JavaScript, TypeScript yok",
      "three.js ve React Three Fiber",
      "Playwright ve Chromium",
      "axe-core",
      "SQLite (node:sqlite)",
      "Tailwind CSS",
      "Cloudflare Tunnel arkasında tek küçük sunucu",
    ],
    cta: "Site tara",
    demo: "Demo şehri keşfet",
    contactTitle: "Merhaba deyin",
    contact: "Görüş, fikir ya da iş için: {email} adresine yazın ya da beni {linkedin} üzerinde bulun.",
  },
};
