/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Terms, privacy and bot pages for a public SiteWorld deployment, in English
 * and Turkish. Placeholders — {pages}, {scans}, {days} — come from the
 * deployment's settings (GET /api/config), so the text never promises limits
 * the server doesn't apply: a paragraph whose value isn't configured is left out. Plain-language summaries, not legal advice: an
 * operator should review them before publishing.
 */

export const legalDocs = {
  terms: {
    en: {
      title: "Terms of use",
      lead: "SiteWorld is an open-source project. This server is a free public demo of it, so a few rules keep it fair and safe for everyone.",
      sections: [
        {
          h: "What this demo is",
          p: [
            "A free demo, provided as is, without any warranty. It may be slow, paused, reset or switched off at any time, and stored results can disappear.",
            "Results are generated automatically. They can be incomplete or wrong, and they are not a security audit, a legal accessibility certification or professional advice.",
          ],
        },
        {
          h: "What you may scan",
          p: [
            "Only public websites. Scan sites you own or have permission to analyse, or public sites whose owners would reasonably accept a polite, robots.txt-respecting crawler.",
            "Don't use the demo to overload, attack, probe or harass a website, to get around its access controls, or to collect personal data.",
          ],
        },
        {
          h: "Limits",
          p: [
            "Each visitor can start {scans} scans a day, and a scan stops at {pages} pages or 5 minutes. Addresses on private networks are refused.",
            "Abuse — automated scan requests, dodging the limits or the bot check — may be blocked without notice.",
          ],
        },
        {
          h: "Your results",
          p: [
            "Scans aren't listed publicly, but anyone who has a scan's link can open it. Only share links you're happy for others to see.",
            "Results are deleted automatically after {days} days. To have one removed sooner, contact us with its link.",
          ],
        },
      ],
    },
    tr: {
      title: "Kullanım koşulları",
      lead: "SiteWorld açık kaynaklı bir proje. Bu sunucu onun ücretsiz, herkese açık bir demosu; birkaç kural onu herkes için adil ve güvenli tutuyor.",
      sections: [
        {
          h: "Bu demo nedir",
          p: [
            "Ücretsiz bir demodur ve olduğu gibi, hiçbir garanti olmadan sunulur. Her an yavaşlayabilir, durdurulabilir, sıfırlanabilir ya da kapatılabilir; kayıtlı sonuçlar kaybolabilir.",
            "Sonuçlar otomatik üretilir. Eksik ya da hatalı olabilirler; güvenlik denetimi, yasal erişilebilirlik sertifikası ya da profesyonel tavsiye değildirler.",
          ],
        },
        {
          h: "Neleri tarayabilirsiniz",
          p: [
            "Yalnızca herkese açık web sitelerini. Sahibi olduğunuz ya da analiz etme izniniz olan siteleri, veya sahiplerinin robots.txt'ye uyan nazik bir tarayıcıyı makul olarak kabul edeceği açık siteleri tarayın.",
            "Demoyu bir siteyi aşırı yüklemek, saldırmak, yoklamak ya da rahatsız etmek, erişim kontrollerini aşmak veya kişisel veri toplamak için kullanmayın.",
          ],
        },
        {
          h: "Sınırlar",
          p: [
            "Her ziyaretçi günde {scans} tarama başlatabilir; bir tarama {pages} sayfada ya da 5 dakikada durur. Özel ağlardaki adresler reddedilir.",
            "Kötüye kullanım — otomatik tarama istekleri, sınırları ya da bot doğrulamasını aşmaya çalışmak — haber verilmeden engellenebilir.",
          ],
        },
        {
          h: "Sonuçlarınız",
          p: [
            "Taramalar herkese açık listelenmez, ama bir taramanın linkine sahip olan herkes onu açabilir. Yalnızca başkalarının görmesinde sakınca olmayan linkleri paylaşın.",
            "Sonuçlar {days} gün sonra otomatik silinir. Daha önce silinmesini isterseniz linkiyle birlikte bize yazın.",
          ],
        },
      ],
    },
  },
  privacy: {
    en: {
      title: "Privacy",
      lead: "This demo collects as little as it can. No account, no tracking, no analytics.",
      leadAnalytics:
        "This demo collects as little as it can. No account, no tracking cookies, no advertising.",
      sections: [
        {
          h: "What is stored",
          p: [
            "The address you scan and what the scan finds on that public site: its pages, links, findings, measurements and screenshots of its public pages.",
            "With each scan: the browser description and language your device sends with every request (its user agent, such as \"Chrome on macOS\"), the page you started it from, and the approximate location our network provider, Cloudflare, derives from your connection (country, and city when available). Only the operator sees this, to understand who uses the demo. It is never shown publicly and never stored with your address.",
            "This is kept for {days} days, then deleted automatically.",
          ],
        },
        {
          h: "Your IP address",
          p: [
            "Your address is used to apply the daily scan limit. The application stores only a salted, one-way hash of it, for at most two days, and never next to the scans you started.",
            "The hosting provider and Cloudflare, which sits in front of this server, process addresses as part of delivering and protecting the site, under their own privacy policies.",
          ],
        },
        {
          h: "Bot check",
          p: [
            "Before a scan, Cloudflare Turnstile may check that you're a person. It processes signals from your browser for that purpose only; it doesn't set advertising cookies.",
          ],
        },
        {
          h: "Visit statistics",
          analytics: true,
          p: [
            "We count visits with Cloudflare Web Analytics to see which pages people read. It sets no cookies, builds no profile of you and doesn't follow you to other sites; we only see totals such as page views and countries.",
          ],
        },
        {
          h: "In your browser",
          p: [
            "No tracking cookies. Your browser's local storage keeps your theme, your language and the list of scans you started here, so you can find them again. Clearing site data removes them.",
          ],
        },
        {
          h: "Removing data",
          p: [
            "To delete a scan before it expires, or if a scan shows something it shouldn't, contact us with the scan's link.",
          ],
        },
      ],
    },
    tr: {
      title: "Gizlilik",
      lead: "Bu demo olabildiğince az veri toplar. Hesap yok, takip yok, analitik yok.",
      leadAnalytics: "Bu demo olabildiğince az veri toplar. Hesap yok, takip çerezi yok, reklam yok.",
      sections: [
        {
          h: "Neler saklanır",
          p: [
            "Taradığınız adres ve taramanın o açık sitede bulduğu şeyler: sayfaları, linkleri, bulguları, ölçümleri ve herkese açık sayfalarının ekran görüntüleri.",
            "Her taramayla birlikte: cihazınızın her istekte gönderdiği tarayıcı tanımı ve dil (user agent; örneğin \"macOS'ta Chrome\"), taramayı başlattığınız sayfa ve ağ sağlayıcımız Cloudflare'in bağlantınızdan çıkardığı yaklaşık konum (ülke ve varsa şehir). Bunları yalnızca site yöneticisi, demoyu kimlerin kullandığını anlamak için görür. Hiçbir yerde herkese açık gösterilmez ve adresinizle birlikte saklanmaz.",
            "Bunlar {days} gün saklanır, sonra otomatik silinir.",
          ],
        },
        {
          h: "IP adresiniz",
          p: [
            "Adresiniz günlük tarama sınırını uygulamak için kullanılır. Uygulama yalnızca tuzlanmış, geri döndürülemez bir özetini en fazla iki gün saklar; başlattığınız taramalarla birlikte asla tutmaz.",
            "Barındırma sağlayıcısı ve bu sunucunun önündeki Cloudflare, siteyi sunmak ve korumak için adresleri kendi gizlilik politikalarına göre işler.",
          ],
        },
        {
          h: "Bot doğrulaması",
          p: [
            "Tarama öncesinde Cloudflare Turnstile insan olduğunuzu doğrulayabilir. Bunun için tarayıcınızdan gelen sinyalleri yalnızca bu amaçla işler; reklam çerezi bırakmaz.",
          ],
        },
        {
          h: "Ziyaret istatistikleri",
          analytics: true,
          p: [
            "Hangi sayfaların okunduğunu görmek için ziyaretleri Cloudflare Web Analytics ile sayıyoruz. Çerez bırakmaz, sizin hakkınızda profil çıkarmaz ve sizi başka sitelerde izlemez; biz yalnızca sayfa görüntüleme ve ülke gibi toplamları görürüz.",
          ],
        },
        {
          h: "Tarayıcınızda",
          p: [
            "Takip çerezi yoktur. Tarayıcınızın yerel depolaması temanızı, dilinizi ve burada başlattığınız taramaların listesini, tekrar bulabilmeniz için tutar. Site verilerini temizlemek bunları siler.",
          ],
        },
        {
          h: "Verilerin silinmesi",
          p: [
            "Bir taramanın süresi dolmadan silinmesini isterseniz ya da bir taramada olmaması gereken bir şey görünüyorsa, taramanın linkiyle bize yazın.",
          ],
        },
      ],
    },
  },
  bot: {
    en: {
      title: "SiteWorldBot",
      lead: "SiteWorldBot is the crawler behind SiteWorld. If you saw it in your logs, a visitor of this demo asked to see your public website as a 3D city.",
      sections: [
        {
          h: "What it does",
          p: [
            "It reads public pages, follows links within the site and reads its sitemaps. A headless Chrome renders some pages to measure performance, check accessibility and take screenshots.",
            "It never logs in, submits forms or reaches private networks. It fetches at most {pages} pages per scan, a few at a time, with a pause between requests.",
          ],
        },
        {
          h: "How it identifies itself",
          p: ["Every request carries a User-Agent that contains SiteWorldBot."],
        },
        {
          h: "Blocking it",
          p: [
            "SiteWorldBot follows robots.txt, including Crawl-delay. To keep it off your whole site, add this to your robots.txt:",
          ],
          code: "User-agent: SiteWorldBot\nDisallow: /",
        },
      ],
    },
    tr: {
      title: "SiteWorldBot",
      lead: "SiteWorldBot, SiteWorld'ün tarayıcısıdır. Onu kayıtlarınızda gördüyseniz, bu demonun bir ziyaretçisi herkese açık sitenizi 3D bir şehir olarak görmek istemiştir.",
      sections: [
        {
          h: "Ne yapar",
          p: [
            "Herkese açık sayfaları okur, site içindeki linkleri izler ve site haritalarını okur. Performansı ölçmek, erişilebilirliği kontrol etmek ve ekran görüntüsü almak için bazı sayfaları başsız (headless) bir Chrome'da işler.",
            "Asla giriş yapmaz, form göndermez ya da özel ağlara erişmez. Tarama başına en fazla {pages} sayfa alır; aynı anda birkaç istek, istekler arasında bekleyerek.",
          ],
        },
        {
          h: "Kendini nasıl tanıtır",
          p: ["Her istek SiteWorldBot içeren bir User-Agent taşır."],
        },
        {
          h: "Engellemek",
          p: [
            "SiteWorldBot, Crawl-delay dahil robots.txt'ye uyar. Sitenizin tamamından uzak tutmak için robots.txt dosyanıza şunu ekleyin:",
          ],
          code: "User-agent: SiteWorldBot\nDisallow: /",
        },
      ],
    },
  },
};

export const legalChrome = {
  en: {
    contact: "Contact",
    contactEmail: "Write to {email}.",
    contactRepo: "Open an issue on the project's repository.",
    contactNone: "The operator of this server hasn't published a contact address yet.",
    source: "Source code",
    note: "Limits shown here are this server's current settings.",
  },
  tr: {
    contact: "İletişim",
    contactEmail: "{email} adresine yazın.",
    contactRepo: "Projenin deposunda bir issue açın.",
    contactNone: "Bu sunucunun işletmecisi henüz bir iletişim adresi yayınlamadı.",
    source: "Kaynak kodu",
    note: "Burada gösterilen sınırlar bu sunucunun güncel ayarlarıdır.",
  },
};
