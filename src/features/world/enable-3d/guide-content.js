/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * How to turn 3D (WebGL 2 with hardware acceleration) on, per browser, in
 * both product languages. Settings move between browser versions, so every
 * guide ends with a way to check and a way out (another browser).
 * `code` marks text to type exactly (addresses, setting names).
 */

/** Order of the browser picker. */
export const browserOrder = [
  "chrome",
  "edge",
  "firefox",
  "safari-mac",
  "safari-ios",
  "chrome-android",
  "samsung",
];

export const guideContent = {
  en: {
    off: {
      title: "3D is turned off in this browser",
      body: "SiteWorld draws the city with WebGL 2, the browser's 3D graphics. This browser has it switched off or can't use the graphics card, so you're looking at a 2D map of the same city. Turning it on usually takes a minute:",
    },
    failed: {
      title: "The 3D view couldn't start",
      body: "The browser refused to start 3D graphics, so you're looking at a 2D map of the same city. Hardware acceleration is often the cause. Turning it on usually takes a minute:",
    },
    slow: {
      title: "3D is running without your graphics card",
      body: "Hardware acceleration seems to be off, so the browser draws the city in software and it may feel slow. Turning it on usually takes a minute:",
    },
    browser: "Browser",
    showSteps: "Show me how",
    hideSteps: "Hide the steps",
    reload: "Reload the page",
    dismiss: "Keep the 2D map",
    dismissSlow: "Dismiss",
    check: "To check: open {test}. If it shows a spinning cube, 3D works; reload this page.",
    stillNot:
      "Still not working? Update the browser and your device, or try another browser such as Chrome, Edge, Firefox or Safari.",
    names: {
      chrome: "Chrome, Brave, Opera",
      edge: "Microsoft Edge",
      firefox: "Firefox",
      "safari-mac": "Safari on Mac",
      "safari-ios": "iPhone and iPad",
      "chrome-android": "Chrome on Android",
      samsung: "Samsung Internet",
    },
    steps: {
      chrome: [
        ["Type {code} in the address bar and press Enter.", "chrome://settings/system"],
        ["Turn on {code}.", "Use graphics acceleration when available"],
        ["Click Relaunch. Chrome reopens your tabs."],
        [
          "Still off? Open {code}, set Override software rendering list to Enabled and relaunch.",
          "chrome://flags",
        ],
        ["In Brave or Opera, use {code} or {code2} instead.", "brave://settings/system", "opera://settings"],
      ],
      edge: [
        ["Type {code} in the address bar and press Enter.", "edge://settings/system"],
        ["Turn on {code}.", "Use graphics acceleration when available"],
        ["Click Restart. Edge reopens your tabs."],
      ],
      firefox: [
        ["Open the menu ☰ → Settings, and stay on General."],
        ["Scroll to Performance and untick {code}.", "Use recommended performance settings"],
        ["Tick {code}, then restart Firefox.", "Use hardware acceleration when available"],
        [
          "Still off? Type {code} in the address bar, accept the warning, search for webgl.disabled and make sure it is false.",
          "about:config",
        ],
      ],
      "safari-mac": [
        [
          "Update macOS: Apple menu → System Settings → General → Software Update. Safari 15 and later have WebGL 2.",
        ],
        ["In Safari, open Safari → Settings → Advanced and tick {code}.", "Show features for web developers"],
        ["A Feature Flags tab appears. Make sure {code} is on, then reload this page.", "WebGL 2.0"],
      ],
      "safari-ios": [
        ["Update iOS: Settings → General → Software Update. iOS 15 and later have WebGL 2."],
        [
          "Lockdown Mode turns WebGL off. Turn it off for this site: in Safari tap {code} in the address bar → Website Settings → Lockdown Mode off.",
          "aA",
        ],
        [
          "Still off? Settings → Apps → Safari → Advanced → Feature Flags (on older iOS: Settings → Safari → Advanced → Experimental Features) and turn on {code}.",
          "WebGL 2.0",
        ],
        ["Chrome, Firefox and Edge on iPhone use Safari's engine and these same settings."],
      ],
      "chrome-android": [
        ["Update Chrome and Android System WebView in the Play Store, then restart the phone."],
        [
          "Still off? Type {code} in the address bar, set Override software rendering list to Enabled and tap Relaunch.",
          "chrome://flags",
        ],
        ["Some older phones can't run WebGL 2 at all; the 2D map shows the same city."],
      ],
      samsung: [
        ["Update Samsung Internet in the Galaxy Store or Play Store, then restart the phone."],
        ["Still off? Open this page in Chrome, which supports WebGL 2 on most Android phones."],
      ],
    },
  },
  tr: {
    off: {
      title: "Bu tarayıcıda 3D kapalı",
      body: "SiteWorld şehri, tarayıcının 3D grafik özelliği olan WebGL 2 ile çizer. Bu tarayıcıda bu özellik kapalı ya da ekran kartı kullanılamıyor, o yüzden aynı şehrin 2D haritasını görüyorsunuz. Açmak genelde bir dakika sürer:",
    },
    failed: {
      title: "3D görünüm başlatılamadı",
      body: "Tarayıcı 3D grafiği başlatmadı, o yüzden aynı şehrin 2D haritasını görüyorsunuz. Sebep çoğu zaman kapalı donanım hızlandırmasıdır. Açmak genelde bir dakika sürer:",
    },
    slow: {
      title: "3D, ekran kartınız olmadan çalışıyor",
      body: "Donanım hızlandırma kapalı görünüyor; tarayıcı şehri yazılımla çiziyor ve yavaş hissettirebilir. Açmak genelde bir dakika sürer:",
    },
    browser: "Tarayıcı",
    showSteps: "Nasıl yapılır?",
    hideSteps: "Adımları gizle",
    reload: "Sayfayı yenile",
    dismiss: "2D haritada kal",
    dismissSlow: "Kapat",
    check:
      "Kontrol için {test} adresini açın. Dönen bir küp görüyorsanız 3D çalışıyor; bu sayfayı yenileyin.",
    stillNot:
      "Hâlâ olmadı mı? Tarayıcıyı ve cihazınızı güncelleyin ya da Chrome, Edge, Firefox veya Safari gibi başka bir tarayıcı deneyin.",
    names: {
      chrome: "Chrome, Brave, Opera",
      edge: "Microsoft Edge",
      firefox: "Firefox",
      "safari-mac": "Mac'te Safari",
      "safari-ios": "iPhone ve iPad",
      "chrome-android": "Android'de Chrome",
      samsung: "Samsung Internet",
    },
    steps: {
      chrome: [
        ["Adres çubuğuna {code} yazıp Enter'a basın.", "chrome://settings/system"],
        ["{code} seçeneğini açın.", "Use graphics acceleration when available"],
        ["Yeniden başlat (Relaunch) düğmesine basın. Chrome sekmelerinizi geri açar."],
        [
          "Hâlâ kapalıysa {code} adresini açın, Override software rendering list ayarını Enabled yapıp yeniden başlatın.",
          "chrome://flags",
        ],
        [
          "Brave veya Opera'da bunun yerine {code} ya da {code2} kullanın.",
          "brave://settings/system",
          "opera://settings",
        ],
      ],
      edge: [
        ["Adres çubuğuna {code} yazıp Enter'a basın.", "edge://settings/system"],
        ["{code} seçeneğini açın.", "Use graphics acceleration when available"],
        ["Yeniden başlat (Restart) düğmesine basın. Edge sekmelerinizi geri açar."],
      ],
      firefox: [
        ["Menü ☰ → Ayarlar'ı açın, Genel sekmesinde kalın."],
        [
          "Performans bölümüne inin ve önerilen performans ayarlarını kullanma kutusunun işaretini kaldırın (İngilizcesi: {code}).",
          "Use recommended performance settings",
        ],
        [
          "Donanım hızlandırma kutusunu işaretleyin (İngilizcesi: {code}), sonra Firefox'u yeniden başlatın.",
          "Use hardware acceleration when available",
        ],
        [
          "Hâlâ kapalıysa adres çubuğuna {code} yazın, uyarıyı kabul edin, webgl.disabled ayarını arayın ve false olduğundan emin olun.",
          "about:config",
        ],
      ],
      "safari-mac": [
        [
          "macOS'u güncelleyin: Apple menüsü → Sistem Ayarları → Genel → Yazılım Güncelleme. Safari 15 ve sonrası WebGL 2 destekler.",
        ],
        [
          "Safari'de Safari → Ayarlar → İleri Düzey'i açın ve web geliştiricileri için özellikleri gösterme kutusunu işaretleyin (İngilizcesi: {code}).",
          "Show features for web developers",
        ],
        [
          "Bir Özellik Bayrakları (Feature Flags) sekmesi çıkar. {code} açık olsun, sonra bu sayfayı yenileyin.",
          "WebGL 2.0",
        ],
      ],
      "safari-ios": [
        ["iOS'u güncelleyin: Ayarlar → Genel → Yazılım Güncelleme. iOS 15 ve sonrası WebGL 2 destekler."],
        [
          "Kilitleme Modu (Lockdown Mode) WebGL'i kapatır. Bu site için kapatın: Safari'de adres çubuğundaki {code} simgesine dokunun → Web Sitesi Ayarları → Kilitleme Modu kapalı.",
          "aA",
        ],
        [
          "Hâlâ kapalıysa Ayarlar → Uygulamalar → Safari → İleri Düzey → Özellik Bayrakları (eski iOS'ta: Ayarlar → Safari → İleri Düzey → Deneysel Özellikler) yolunu izleyip {code} seçeneğini açın.",
          "WebGL 2.0",
        ],
        ["iPhone'daki Chrome, Firefox ve Edge de Safari'nin motorunu ve bu ayarları kullanır."],
      ],
      "chrome-android": [
        ["Play Store'dan Chrome'u ve Android System WebView'i güncelleyin, sonra telefonu yeniden başlatın."],
        [
          "Hâlâ kapalıysa adres çubuğuna {code} yazın, Override software rendering list ayarını Enabled yapıp Relaunch'a dokunun.",
          "chrome://flags",
        ],
        ["Bazı eski telefonlar WebGL 2'yi hiç çalıştıramaz; 2D harita aynı şehri gösterir."],
      ],
      samsung: [
        [
          "Galaxy Store ya da Play Store'dan Samsung Internet'i güncelleyin, sonra telefonu yeniden başlatın.",
        ],
        ["Hâlâ kapalıysa bu sayfayı Chrome'da açın; Chrome çoğu Android telefonda WebGL 2'yi destekler."],
      ],
    },
  },
};

/** WebGL 2 test page (spinning cube when it works). */
export const WEBGL_TEST_URL = "https://get.webgl.org/webgl2/";
