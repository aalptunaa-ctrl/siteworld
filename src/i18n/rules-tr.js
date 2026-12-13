/* SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only. */

/**
 * Turkish text for findings. Findings are stored in English (the server's
 * rule catalog and axe-core's messages); these tables translate them at
 * display time by rule id. Numbers and names inside dynamic titles (counts,
 * library versions) are carried over. Evidence values (selectors, HTML,
 * measurements) are data and stay as measured.
 */

/** SiteWorld rules: [title, description, recommendation]. `{n}` = count from the English title. */
export const RULES_TR = {
  "http-client-error": [
    "Sayfa 4xx hatası veriyor",
    "Adres bir istemci hatasıyla yanıt veriyor; ziyaretçiler ve arama motorları sayfayı kullanamıyor.",
    "Sayfayı geri getirin ya da adresi yerine geçen sayfaya (301) yönlendirip buraya giden linkleri güncelleyin.",
  ],
  "http-server-error": [
    "Sayfa 5xx hatası veriyor",
    "Sunucu sayfayı üretemedi.",
    "Bu adres için sunucu kayıtlarına bakın; hatayı ya da ona yol açan bağımlılığı düzeltin.",
  ],
  "fetch-failed": [
    "Sayfa alınamadı",
    "İstek bir yanıt gelmeden başarısız oldu (zaman aşımı, bağlantı ya da TLS hatası).",
    "Sunucunun bu adrese güvenilir biçimde ve birkaç saniye içinde yanıt verdiğinden emin olun.",
  ],
  "broken-internal-link": [
    "Bozuk sayfalara link var",
    "Bu sayfa, hata veren ya da alınamayan iç adreslere link veriyor.",
    "Bu linkleri güncelleyin veya kaldırın ya da hedef sayfaları geri getirin.",
    "{n} bozuk iç link",
  ],
  "link-to-redirect": [
    "Yönlendiren adreslere link var",
    "İç linkler yönlendirme yapan adreslere gidiyor; her ziyaretçi ve tarayıcı için fazladan bir gidiş-dönüş demek.",
    "Linkleri doğrudan son adrese yönlendirin.",
  ],
  "redirect-chain": [
    "Yönlendirme zinciri",
    "Bu sayfaya ulaşmak birden fazla yönlendirme gerektiriyor.",
    "İlk adresi doğrudan son hedefe yönlendirin.",
  ],
  "slow-response": [
    "Yavaş sunucu yanıtı",
    "Tarayıcı bu sayfayı alırken ilk bayta kadar geçen süre yüksekti.",
    "Üretilen sayfaları önbelleğe alın, istek başına sunucu işini azaltın ya da ziyaretçilere yakın bir CDN kullanın.",
  ],
  "large-html": [
    "Çok büyük HTML belgesi",
    "Yalnızca HTML bile büyük; bu, ayrıştırmayı ve her ziyareti yavaşlatıyor.",
    "İlk görünüm için gerekmeyen gömülü veri ve işaretlemeyi kaldırın; uzun listeleri sayfalayın ya da geç yükleyin.",
  ],
  "large-dom": [
    "Aşırı büyük DOM",
    "Sayfada çok fazla öğe var; bu, çizimi ve etkileşimi yavaşlatıyor.",
    "İşaretlemeyi sadeleştirin, uzun listeleri sanallaştırın, gizli kopyaları kaldırın (ör. ayrı mobil ve masaüstü menüler).",
  ],
  "no-compression": [
    "HTML sıkıştırılmadan gönderiliyor",
    "Tarayıcı gzip ve Brotli kabul ettiği halde sunucu HTML'i sıkıştırmadan gönderdi.",
    "Sunucuda ya da CDN'de metin yanıtları için Brotli veya gzip sıkıştırmayı açın.",
  ],
  "missing-doctype": [
    "<!doctype html> eksik",
    "Doctype olmadan tarayıcılar sayfayı uyumluluk (quirks) modunda çizer.",
    "Belgeyi <!doctype html> ile başlatın.",
  ],
  "missing-charset": [
    "Karakter kodlaması belirtilmemiş",
    "Ne HTML ne de Content-Type başlığı bir karakter kümesi belirtiyor.",
    '<head> içindeki ilk öğe olarak <meta charset="utf-8"> ekleyin.',
  ],
  "missing-viewport": [
    "Mobil viewport yok",
    "Viewport meta etiketi olmadan telefonlar sayfayı uzaklaştırılmış bir masaüstü sayfası gibi gösterir.",
    '<meta name="viewport" content="width=device-width, initial-scale=1"> ekleyin.',
  ],
  "mixed-content": [
    "Karışık içerik",
    "Bu HTTPS sayfası bazı kaynakları şifresiz HTTP üzerinden yüklüyor; tarayıcılar bunları engeller ya da uyarı verir.",
    "Her kaynağı HTTPS üzerinden yükleyin.",
  ],
  "meta-refresh": [
    "Meta refresh",
    'Sayfa <meta http-equiv="refresh"> ile yönlendiriyor ya da yeniliyor; bu yavaştır ve yardımcı teknolojiler için kafa karıştırıcıdır.',
    "Bunun yerine sunucu tarafında 301 yönlendirmesi kullanın.",
  ],
  "needs-javascript": [
    "İçerik JavaScript'e bağlı",
    "Sunucunun gönderdiği HTML neredeyse boş; içerik ancak JavaScript çalıştıktan sonra görünüyor. Bazı tarayıcılar ve yavaş cihazlar boş bir sayfa görür.",
    "Ana içeriği sunucuda üretin (SSR ya da statik üretim).",
  ],
  "truncated-response": [
    "Yanıt tarama sınırından büyük",
    "Tarayıcı bu yanıtı boyut sınırında okumayı bıraktı; analiz kısmi.",
    "Sayfa boyutunu küçültün; çok büyük belgeler ziyaretçiler için de yavaştır.",
  ],
  "duplicate-content": [
    "Yinelenen içerik",
    "Başka adresler bu sayfayla aynı metni sunuyor.",
    "Tek bir adresi tutup diğerlerini yönlendirin ya da kopyalarda canonical adres belirtin.",
  ],
  "orphan-page": [
    "Yetim sayfa",
    "Taranan hiçbir sayfa buraya link vermiyor; sayfa yalnızca site haritasından bulundu.",
    "İlgili bir sayfadan buraya link verin ya da güncel değilse site haritasından çıkarın.",
  ],
  "deep-page": [
    "Sitede çok derinde",
    "Bu sayfa ana sayfadan çok tık uzakta.",
    "Ana sayfaya daha yakın bir merkez ya da kategori sayfasından link verin.",
  ],
  "url-hygiene": [
    "Okunması zor adres",
    "Adres çok uzun, büyük harf ya da alt çizgi içeriyor veya birden fazla sorgu parametresi taşıyor.",
    "İnsanların bulup paylaşacağı sayfalar için kısa, küçük harfli, tireli yollar kullanın.",
  ],
  "robots-txt-missing": [
    "robots.txt yok",
    "Sitede robots.txt dosyası yok. Tarayıcılar yine her şeyi tarayabilir ama onları site haritasına yönlendirecek bir yer yok.",
    "En azından bir Sitemap: satırı içeren /robots.txt ekleyin.",
  ],
  "robots-txt-unreachable": [
    "robots.txt erişilemiyor",
    "robots.txt sunucu hatası verdi ya da zaman aşımına uğradı. Arama motorları bu durumu düzelene kadar “hiçbir şeyi tarama” olarak yorumlar.",
    "/robots.txt'nin 200 (gerekmiyorsa 404) ile yanıt vermesini sağlayın.",
  ],
  "sitemap-missing": [
    "XML site haritası yok",
    "robots.txt'de site haritası belirtilmemiş ve /sitemap.xml'de de bulunamadı.",
    "Bir XML site haritası yayımlayın ve robots.txt'den ona referans verin.",
  ],
  "sitemap-error-urls": [
    "Site haritasında bozuk adresler var",
    "Site haritasındaki adresler hata veriyor ya da yönlendiriyor.",
    "Site haritasında yalnızca son, çalışan (200) adresleri listeleyin.",
    "Site haritasında {n} bozuk ya da yönlendiren adres",
  ],
  "not-in-sitemap": [
    "İndekslenebilir sayfalar site haritasında yok",
    "İndekslenebilecek taranmış sayfalar site haritasında listelenmemiş.",
    "Site haritasını herkese açık sayfaların tam listesinden üretin.",
    "{n} indekslenebilir sayfa site haritasında yok",
  ],
  "title-missing": [
    "Sayfa başlığı eksik",
    "Sayfanın <title> etiketi yok; arama sonuçları, sekmeler ve yer imleri buna dayanır.",
    "Yaklaşık 30–60 karakterlik, benzersiz ve açıklayıcı bir başlık yazın.",
  ],
  "title-length": [
    "Başlık uzunluğu 15–60 karakter dışında",
    "Çok kısa başlıklar az şey anlatır; uzun olanlar arama sonuçlarında kesilir.",
    "Ana konu başta olacak şekilde yaklaşık 30–60 karakter hedefleyin.",
  ],
  "title-duplicate": [
    "Yinelenen başlık",
    "Başka sayfalar da tam olarak aynı başlığı kullanıyor; arama sonuçları ve sekmeler bunları ayırt edemiyor.",
    "Her sayfaya, onu benzersiz kılan şeyi anlatan bir başlık verin.",
  ],
  "description-missing": [
    "Meta açıklama eksik",
    "Açıklama olmadan arama motorları özet için rastgele bir metin seçer.",
    "Tıklamaya değer, 70–160 karakterlik bir özet yazın.",
  ],
  "description-length": [
    "Açıklama uzunluğu 70–160 karakter dışında",
    "Kısa açıklamalar özet alanını boşa harcar; uzun olanlar kesilir.",
    "70–160 karakter hedefleyin.",
  ],
  "description-duplicate": [
    "Yinelenen meta açıklama",
    "Birden fazla sayfa aynı açıklamayı paylaşıyor.",
    "Her sayfaya özgü bir açıklama yazın.",
  ],
  "h1-missing": [
    "H1 başlığı yok",
    "Sayfada konusunu söyleyen bir üst düzey başlık yok.",
    "Sayfanın ana konusuyla örtüşen tek bir H1 ekleyin.",
  ],
  "h1-multiple": [
    "Birden fazla H1 başlığı",
    "Birden fazla H1, sayfanın asıl neyle ilgili olduğunu bulanıklaştırır.",
    "Tek bir H1 bırakın; bölümler için H2 kullanın.",
  ],
  "heading-skip": [
    "Atlanan başlık seviyeleri",
    "Başlıklar seviye atlıyor (ör. H2'den H4'e); bu, okuyucular ve ekran okuyucular için ana hatları bozar.",
    "Başlık seviyelerini atlamadan sırayla kullanın.",
  ],
  "canonical-missing": [
    "Canonical adres yok",
    "Sayfa tercih ettiği adresi belirtmiyor; varyantlar (parametreler, sondaki eğik çizgi) birbiriyle yarışabilir.",
    'Sayfanın kendi temiz adresini gösteren <link rel="canonical"> ekleyin.',
  ],
  "canonical-elsewhere": [
    "Canonical başka bir adresi gösteriyor",
    "Bu sayfa arama motorlarına tercih edilen sürümün başka bir adres olduğunu söylüyor; bu sayfanın indekslenmesi olası değil.",
    "Bu sayfa sıralamada yer almalıysa canonical'ı kendisini gösterecek şekilde ayarlayın.",
  ],
  "canonical-broken": [
    "Canonical hedefi bozuk ya da yönlendiriyor",
    "Canonical adres hata veriyor ya da yönlendiriyor; arama motorları bunu yok sayabilir.",
    "Canonical'ı son, 200 dönen bir adrese yönlendirin.",
  ],
  noindex: [
    "Aramadan hariç tutulmuş (noindex)",
    "Bir robots meta etiketi ya da X-Robots-Tag başlığı arama motorlarından bu sayfayı indekslememesini istiyor.",
    "Sayfa aramada görünmeliyse noindex'i kaldırın; değilse bu bilinçli bir tercihtir.",
  ],
  "noindex-in-sitemap": [
    "noindex sayfa site haritasında",
    "Site haritası, kendisi noindex diyen bir sayfanın indekslenmesini istiyor — çelişkili sinyaller.",
    "noindex sayfaları site haritasından çıkarın ya da noindex'i kaldırın.",
  ],
  "lang-missing": [
    "Belge dili belirtilmemiş",
    "<html> etiketinde lang özniteliği yok; ekran okuyucular ve arama motorları dili tahmin etmek zorunda kalır.",
    '<html lang="…"> değerini sayfanın diline ayarlayın (ör. en, tr).',
  ],
  "thin-content": [
    "Zayıf içerik",
    "Sayfanın ana içeriğinde çok az metin var.",
    "Sayfayı gerçekten işe yarar bilgilerle genişletin ya da ilgili bir sayfayla birleştirin.",
  ],
  "image-alt-missing": [
    "Alt metni olmayan görseller",
    "Görsellerde alt özniteliği yok; arama motorları ve ekran okuyucu kullanıcıları metin karşılığı alamıyor.",
    'Bilgi veren görselleri alt ile tanımlayın; süs görsellerine alt="" verin.',
  ],
  "open-graph-missing": [
    "Open Graph etiketleri eksik",
    "og:title / og:image olmadan paylaşılan linkler sosyal platformlarda ve mesajlaşma uygulamalarında düz adres olarak görünür.",
    "og:title, og:description, og:image ve og:url ekleyin.",
  ],
  "twitter-card-missing": [
    "Twitter/X kartı yok",
    "twitter:card meta etiketi yok; X'te paylaşılan linkler önizleme kartı göstermiyor.",
    '<meta name="twitter:card" content="summary_large_image"> ekleyin (Open Graph etiketlerini yeniden kullanır).',
  ],
  "structured-data-missing": [
    "Yapısal veri yok",
    "Sayfada içeriğini tanımlayan JSON-LD ya da microdata yok (kuruluş, ürün, makale, içerik haritası).",
    "Sayfa türü için schema.org JSON-LD ekleyin.",
  ],
  "generic-anchor-text": [
    "Genel link metni",
    "“Buraya tıklayın” ya da “devamını oku” gibi linkler nereye gittiklerini söylemiyor.",
    "Hedefin adını söyleyen link metni kullanın.",
  ],
  "lcp-slow": [
    "Yavaş Largest Contentful Paint",
    "Laboratuvar ölçümünde ana içeriğin görünmesi uzun sürdü.",
    "Ana görseli/metni erken sunun: önceden yükleyin, görselleri sıkıştırıp boyutlandırın, çizimi engelleyen CSS/JS'i azaltın, sunucu yanıtını hızlandırın.",
  ],
  "fcp-slow": [
    "Yavaş First Contentful Paint",
    "Laboratuvar ölçümünde ilk metnin ya da görselin çizilmesi uzun sürdü.",
    "Çizimi engelleyen kaynakları ve sunucu yanıt süresini azaltın; kritik CSS'i satır içine alın.",
  ],
  "cls-high": [
    "Yerleşim kaymaları (CLS)",
    "Sayfa yüklenirken içerik yer değiştirdi; bu, insanların yanlış yere dokunmasına yol açar.",
    "Görseller, reklamlar ve gömülü öğeler için yer ayırın (width/height ya da aspect-ratio); mevcut içeriğin üstüne içerik eklemeyin.",
  ],
  "tbt-high": [
    "Ana iş parçacığı engellendi (TBT)",
    "Uzun JavaScript görevleri yükleme sırasında sayfanın girdilere yanıt vermesini engelledi.",
    "JavaScript'i bölün ve erteleyin; kullanılmayan kodu ve ağır üçüncü taraf betiklerini kaldırın.",
  ],
  "render-blocking-resources": [
    "Çizimi engelleyen kaynaklar",
    "Herhangi bir şey çizilmeden önce stil dosyalarının ya da betiklerin yüklenmesi gerekti.",
    "Kritik olmayan betikleri erteleyin (defer/async), kritik CSS'i satır içine alın, gerisini eşzamansız yükleyin.",
  ],
  "large-images": [
    "Büyük görseller",
    "150 KB'tan büyük görseller indirildi.",
    "Görüntülendiği boyuta getirin, sıkıştırın ve <picture> ya da srcset ile WebP veya AVIF sunun.",
  ],
  "uncompressed-resources": [
    "Metin kaynakları sıkıştırılmamış olabilir",
    "Betikler ya da stil dosyaları açılmış boyutlarıyla aynı boyutta aktarıldı; bu genellikle sıkıştırma olmadığı anlamına gelir.",
    "JS ve CSS için Brotli/gzip'i açın.",
  ],
  "heavy-page": [
    "Ağır sayfa",
    "Laboratuvar ölçümünde sayfa çok fazla veri indirdi.",
    "En büyük kaynakları gözden geçirin; kullanılmayan kütüphaneleri, yazı tiplerini ve aşırı büyük medyayı kaldırın.",
  ],
  "third-party-heavy": [
    "Çok sayıda üçüncü taraf isteği",
    "Sayfa trafiğinin büyük kısmı başka alan adlarına gidiyor (analitik, reklam, bileşenler).",
    "Kullanmadığınız betikleri kaldırın; gerisini sayfa etkileşime hazır olduktan sonra yükleyin.",
  ],
  "images-without-dimensions": [
    "Genişliği ve yüksekliği olmayan görseller",
    "Boyutu belirtilmemiş görseller yüklenirken yerleşimin zıplamasına yol açar.",
    "Her görsele width ve height öznitelikleri (ya da CSS aspect-ratio) verin.",
  ],
  "https-missing": [
    "Sayfa şifresiz HTTP üzerinden sunuluyor",
    "Sayfa şifrelenmemiş; ağdaki herkes onu okuyabilir ya da değiştirebilir.",
    "Sitenin tamamını HTTPS üzerinden sunun ve her http:// adresini https://'e yönlendirin.",
  ],
  "http-no-redirect": [
    "http:// adresi https://'e yönlenmiyor",
    "Ana sayfanın şifresiz adresi yönlendirme yapmak yerine hâlâ içerik sunuyor.",
    "Her adres için http://'den https://'e kalıcı (301) yönlendirme ekleyin.",
  ],
  "hsts-missing": [
    "HSTS başlığı yok",
    "Strict-Transport-Security olmadan, ziyaretçinin ilk isteği ağdaki bir saldırgan tarafından HTTP'ye düşürülebilir.",
    "HTTPS yanıtlarında Strict-Transport-Security: max-age=31536000; includeSubDomains gönderin.",
  ],
  "hsts-weak": [
    "Kısa HSTS max-age",
    "HSTS ayarlı ama 180 günden kısa bir süre için.",
    "En az 15552000 (180 gün) max-age kullanın; bir yıl yaygındır.",
  ],
  "csp-missing": [
    "İçerik Güvenliği Politikası (CSP) yok",
    "CSP, betiklerin nereden yüklenebileceğini sınırlar ve siteler arası betik çalıştırma (XSS) hasarını kısıtlar.",
    "Bir Content-Security-Policy başlığı ekleyin; neyin bozulduğunu görmek için Content-Security-Policy-Report-Only ile başlayın.",
  ],
  "csp-unsafe": [
    "CSP güvensiz betiklere izin veriyor",
    "Politika 'unsafe-inline' ya da 'unsafe-eval' betiklerine izin veriyor; bu, XSS korumasını zayıflatır.",
    "'unsafe-inline' yerine nonce ya da hash kullanın ve 'unsafe-eval'i kaldırın.",
  ],
  "clickjacking-unprotected": [
    "Sayfa başka siteler tarafından çerçevelenebilir",
    "Ne X-Frame-Options ne de CSP frame-ancestors ayarlı; başka bir site bu sayfayı gömüp tıklamaları kandırabilir (clickjacking).",
    "Content-Security-Policy: frame-ancestors 'self' (ya da X-Frame-Options: SAMEORIGIN) gönderin.",
  ],
  "nosniff-missing": [
    "X-Content-Type-Options başlığı yok",
    "Tarayıcılar içerik türünü tahmin edebilir (sniffing); bu, yüklenen dosyaları çalıştırılabilir içeriğe dönüştürebilir.",
    "X-Content-Type-Options: nosniff gönderin.",
  ],
  "referrer-policy-missing": [
    "Referrer-Policy başlığı yok",
    "Bir politika olmadan tam adresler (içindeki belirteçlerle birlikte) başka sitelere gönderilebilir.",
    "Referrer-Policy: strict-origin-when-cross-origin gönderin.",
  ],
  "version-disclosure": [
    "Sunucu yazılımı sürümü açığa çıkıyor",
    "Yanıt başlıkları tam yazılım sürümlerini gösteriyor; bu, saldırganların bilinen açıkları bulmasını kolaylaştırır.",
    "Server ve X-Powered-By başlıklarından sürüm numaralarını kaldırın.",
  ],
  "cookie-flags": [
    "Güvenlik öznitelikleri olmayan çerezler",
    "Çerezler Secure, HttpOnly ya da SameSite olmadan ayarlanıyor. Secure olmazsa HTTP üzerinden gidebilirler; HttpOnly olmazsa betiklere açık olurlar.",
    "Her çereze Secure ve SameSite=Lax (ya da Strict) verin; betiklerin ihtiyaç duymadığı çerezlere HttpOnly ekleyin.",
  ],
  "insecure-form": [
    "Form HTTP üzerinden gönderiyor",
    "HTTPS sayfasındaki bir form verisini şifresiz bir http:// adresine gönderiyor.",
    "Form action'ını bir https:// adresine yönlendirin.",
  ],
  "password-over-http": [
    "Şifresiz sayfada parola alanı",
    "Buraya yazılan parolalar düz metin olarak gidiyor.",
    "Bu sayfayı ve formun hedefini yalnızca HTTPS üzerinden sunun.",
  ],
  "vulnerable-library": [
    "Bilinen açıkları olan JavaScript kütüphanesi",
    "Sayfa, açıkları kamuya belgelenmiş ya da artık desteklenmeyen bir kütüphane sürümü yüklüyor. Sürüm dosya adresinden okunur.",
    "Desteklenen, yamalı bir sürüme yükseltin ve onu kullanan özellikleri yeniden test edin.",
  ],
  "tls-expiring": [
    "TLS sertifikasının süresi yakında doluyor",
    "Sertifikanın süresi dolduğunda tarayıcılar siteyi tam sayfa bir uyarıyla engeller.",
    "Sertifikayı süresi dolmadan yenileyin (ya da otomatik yenilemeyi düzeltin).",
  ],
  "readability-low": [
    "Metnin okunması zor",
    "Ana metin, dilin okunabilirlik formülünde çok zor çıkıyor.",
    "Daha kısa cümleler ve daha basit kelimeler kullanın; yoğun bölümleri başlıklar ve listelerle bölün.",
  ],
  "long-sentences": [
    "Uzun cümleler",
    "Cümleler ortalamada uzun; bu, metni okumayı ve göz gezdirmeyi yavaşlatır.",
    "Cümle başına 15–20 kelime hedefleyin; birden fazla fikir taşıyan cümleleri bölün.",
  ],
  "long-paragraphs": [
    "Metin duvarları",
    "Birkaç paragraf 150 kelimeyi aşıyor; telefonda her biri bir ekrandan fazlasını kaplar.",
    "Uzun paragrafları bölün; ara başlıklar, listeler ya da görseller ekleyin.",
  ],
  "near-duplicate-content": [
    "Başka bir sayfayla neredeyse aynı",
    "Ana metin diğer sayfalardakiyle neredeyse aynı (kelime gruplarının SimHash'i).",
    "Her sayfanın içeriğini farklılaştırın, sayfaları birleştirin ya da birini diğeri için canonical yapın.",
  ],
  "content-stale": [
    "İçerik güncel olmayabilir",
    "Sayfanın kendi yayın ya da güncelleme tarihi üç yıldan eski.",
    "İçeriği gözden geçirin; bilgileri, tarihleri ve linkleri güncelleyip güncelleme tarihini yenileyin.",
  ],
  "no-navigation": [
    "Navigasyon menüsü yok",
    "Sayfada navigasyon öğesi ya da menü linki yok; ziyaretçiler sitede dolaşamıyor.",
    "Sitenin ana navigasyonunu ekleyin (ana bölümlere link veren bir <nav>).",
  ],
  "no-site-search": [
    "Büyük sitede arama yok",
    "Sitede çok sayfa var ama taranan hiçbir sayfada arama alanı bulunamadı.",
    "En azından ana sayfaya ve üst menüye site içi arama ekleyin.",
  ],
  "too-many-links": [
    "Tek sayfada çok fazla link",
    "Yüzlerce link, önemli olanları bulmayı zorlaştırır.",
    "Linkleri kategorilere ayırın, az kullanılanları alt sayfalara taşıyın, dev menüleri sadeleştirin.",
  ],
  "autoplay-media": [
    "Medya kendiliğinden sesli çalıyor",
    "Ses ya da sesi açık video kendiliğinden başlıyor; bu, ziyaretçileri ürkütür ve ekran okuyucularla çakışır.",
    "Sesi otomatik çalmayın; video otomatik başlamalıysa sesini kapatın ve görünür kontroller verin.",
  ],
  "overlay-on-load": [
    "Büyük bir katman sayfayı kaplıyor",
    "Yüklemeden sonra sabit bir öğe (açılır pencere, banner ya da ara sayfa) telefon ekranının büyük kısmını kapladı.",
    "Tam ekran katman yerine küçük, kapatılabilir bir banner kullanın; içeriği ilk açılışta asla engellemeyin.",
  ],
  "sticky-header-tall": [
    "Sabit üst çubuk ekranın büyük kısmını kaplıyor",
    "Kaydırırken sabit ya da yapışkan bir çubuk telefon ekranının büyük bir bölümünü kaplıyor.",
    "Sabit çubukları ekran yüksekliğinin ~%15'inin altında tutun ya da aşağı kaydırırken gizleyin.",
  ],
  "viewport-not-device-width": [
    "Viewport cihaz genişliğine ayarlı değil",
    "Viewport meta etiketi cihazınki yerine sabit bir genişlik belirliyor; telefonlar uzaklaştırarak gösteriyor.",
    '<meta name="viewport" content="width=device-width, initial-scale=1"> kullanın.',
  ],
  "horizontal-scroll": [
    "Sayfa ekrandan geniş",
    "İçerik ekranı yatay olarak taşıyor; ziyaretçiler yana kaydırmak zorunda kalıyor.",
    "Listelenen öğeleri bulun; sabit piksel genişlikleri yerine max-width: 100%, esnek genişlikler ve satır kaydırma kullanın.",
  ],
  "small-text": [
    "Telefonda yazılar çok küçük",
    "Görünen metnin büyük kısmı telefonda 12 CSS pikselin altında çiziliyor.",
    "Mobilde gövde metni için en az 16px kullanın; medya sorgularında metni küçültmekten kaçının.",
  ],
  "no-outgoing-links": [
    "Çıkmaz sokak",
    "Sayfanın içeriği sitedeki başka hiçbir sayfaya link vermiyor.",
    "Ziyaretçilerin ve tarayıcıların devam edebilmesi için ilgili sayfalara link ekleyin.",
  ],
  // Quick rules (demo sites, scans still crawling)
  "http-error-status": [
    "Sayfa hata veriyor",
    "Sayfa bir hata durum koduyla yanıt veriyor; ziyaretçiler ve arama motorları onu kullanamıyor.",
    "Sayfayı geri getirin ya da adresi yerine geçen sayfaya yönlendirin.",
  ],
  "missing-title": [
    "Sayfa başlığı eksik",
    "Sayfanın <title> etiketi yok; tarayıcılar, sekmeler ve arama sonuçları buna dayanır.",
    "Benzersiz ve açıklayıcı bir başlık yazın.",
  ],
  "duplicate-title": [
    "Yinelenen sayfa başlığı",
    "Başka bir sayfa da aynı başlığı kullanıyor; ikisini ayırt etmek zorlaşıyor.",
    "Her sayfaya kendine özgü bir başlık verin.",
  ],
  "missing-meta-description": [
    "Meta açıklama eksik",
    "Açıklama olmadan arama sonuçları rastgele sayfa metnine başvurur.",
    "Sayfayı özetleyen 70–160 karakterlik bir açıklama yazın.",
  ],
  "missing-h1": [
    "H1 başlığı yok",
    "Sayfada içeriğini anlatan bir üst düzey başlık yok.",
    "Ana konuyla örtüşen tek bir H1 ekleyin.",
  ],
  "image-alt": [
    "Alt metni olmayan görseller",
    "Görsellerin metin karşılığı yok; ekran okuyucu kullanıcıları ve arama motorları içeriği anlayamıyor.",
    'Bilgi veren görselleri alt ile tanımlayın; süs görsellerine alt="" verin.',
    "Alt metni olmayan {n} görsel",
  ],
};

/** axe-core rule help texts (axe has no Turkish locale). */
export const AXE_TR = {
  accesskeys: "accesskey değerleri benzersiz olmalı",
  "area-alt": "Etkin <area> öğelerinin alternatif metni olmalı",
  "aria-allowed-attr": "Öğeler yalnızca desteklenen ARIA özniteliklerini kullanmalı",
  "aria-allowed-role": "ARIA rolü öğeye uygun olmalı",
  "aria-braille-equivalent": "aria-braille özniteliklerinin braille olmayan bir karşılığı olmalı",
  "aria-command-name": "ARIA komutlarının erişilebilir bir adı olmalı",
  "aria-conditional-attr": "ARIA öznitelikleri öğenin rolü için belirtildiği gibi kullanılmalı",
  "aria-deprecated-role": "Kullanımdan kalkmış ARIA rolleri kullanılmamalı",
  "aria-dialog-name": "ARIA dialog ve alertdialog öğelerinin erişilebilir bir adı olmalı",
  "aria-hidden-body": 'Belge gövdesinde aria-hidden="true" olmamalı',
  "aria-hidden-focus": "ARIA ile gizlenmiş öğe odaklanabilir olmamalı ve odaklanabilir öğe içermemeli",
  "aria-input-field-name": "ARIA giriş alanlarının erişilebilir bir adı olmalı",
  "aria-meter-name": "ARIA meter öğelerinin erişilebilir bir adı olmalı",
  "aria-progressbar-name": "ARIA progressbar öğelerinin erişilebilir bir adı olmalı",
  "aria-prohibited-attr": "Öğeler yalnızca izin verilen ARIA özniteliklerini kullanmalı",
  "aria-required-attr": "Gerekli ARIA öznitelikleri sağlanmalı",
  "aria-required-children": "Bazı ARIA rolleri belirli alt öğeleri içermeli",
  "aria-required-parent": "Bazı ARIA rolleri belirli üst öğelerin içinde olmalı",
  "aria-roledescription": "aria-roledescription anlamsal rolü olan öğelerde kullanılmalı",
  "aria-roles": "Kullanılan ARIA rolleri geçerli değerler olmalı",
  "aria-tab-name": "ARIA tab öğelerinin erişilebilir bir adı olmalı",
  "aria-text": '"role=text" odaklanabilir alt öğe içermemeli',
  "aria-toggle-field-name": "ARIA açma/kapama alanlarının erişilebilir bir adı olmalı",
  "aria-tooltip-name": "ARIA tooltip öğelerinin erişilebilir bir adı olmalı",
  "aria-treeitem-name": "ARIA treeitem öğelerinin erişilebilir bir adı olmalı",
  "aria-valid-attr-value": "ARIA öznitelikleri geçerli değerler almalı",
  "aria-valid-attr": "ARIA öznitelik adları geçerli olmalı",
  "audio-caption": "<audio> öğelerinin altyazı izi olmalı",
  "autocomplete-valid": "autocomplete özniteliği doğru kullanılmalı",
  "avoid-inline-spacing": "Satır içi metin aralığı özel stil dosyalarıyla ayarlanabilmeli",
  blink: "<blink> öğeleri kullanımdan kalkmıştır ve kullanılmamalı",
  "button-name": "Butonların anlaşılır bir metni olmalı",
  bypass: "Sayfada tekrarlanan blokları atlamanın bir yolu olmalı",
  "color-contrast": "Öğeler asgari renk kontrastı oranlarını karşılamalı",
  "css-orientation-lock": "CSS medya sorguları ekran yönünü kilitlememeli",
  "definition-list":
    "<dl> öğeleri yalnızca doğru sıralanmış <dt> ve <dd> grupları, <script>, <template> ya da <div> içermeli",
  dlitem: "<dt> ve <dd> öğeleri bir <dl> içinde olmalı",
  "document-title": "Belgenin gezinmeye yardımcı bir <title> öğesi olmalı",
  "duplicate-id-aria": "ARIA ve etiketlerde kullanılan kimlikler benzersiz olmalı",
  "empty-heading": "Başlıklar boş olmamalı",
  "empty-table-header": "Tablo başlığı metni boş olmamalı",
  "focus-order-semantics": "Odak sırasındaki öğelerin uygun bir rolü olmalı",
  "form-field-multiple-labels": "Form alanının birden fazla label öğesi olmamalı",
  "frame-focusable-content": "Odaklanabilir içeriği olan çerçevelerde tabindex=-1 olmamalı",
  "frame-tested": "Çerçeveler axe-core ile test edilmeli",
  "frame-title-unique": "Çerçevelerin title özniteliği benzersiz olmalı",
  "frame-title": "Çerçevelerin erişilebilir bir adı olmalı",
  "heading-order": "Başlık seviyeleri yalnızca birer birer artmalı",
  "hidden-content": "Sayfadaki gizli içerik analiz edilmeli",
  "html-has-lang": "<html> öğesinin lang özniteliği olmalı",
  "html-lang-valid": "<html> öğesinin lang değeri geçerli olmalı",
  "html-xml-lang-mismatch": "lang ve xml:lang taşıyan HTML öğelerinin temel dili aynı olmalı",
  "image-alt": "Görsellerin alternatif metni olmalı",
  "image-redundant-alt": "Görsellerin alternatif metni yanındaki metni tekrarlamamalı",
  "input-button-name": "Giriş butonlarının anlaşılır bir metni olmalı",
  "input-image-alt": "Görsel butonların alternatif metni olmalı",
  "label-content-name-mismatch": "Öğelerin görünen metni erişilebilir adlarının bir parçası olmalı",
  "label-title-only": "Form öğelerinin görünür bir etiketi olmalı",
  label: "Form öğelerinin etiketi olmalı",
  "landmark-banner-is-top-level": "Banner bölgesi başka bir bölgenin içinde olmamalı",
  "landmark-complementary-is-top-level": "Aside başka bir bölgenin içinde olmamalı",
  "landmark-contentinfo-is-top-level": "Contentinfo bölgesi başka bir bölgenin içinde olmamalı",
  "landmark-main-is-top-level": "Main bölgesi başka bir bölgenin içinde olmamalı",
  "landmark-no-duplicate-banner": "Belgede birden fazla banner bölgesi olmamalı",
  "landmark-no-duplicate-contentinfo": "Belgede birden fazla contentinfo bölgesi olmamalı",
  "landmark-no-duplicate-main": "Belgede birden fazla main bölgesi olmamalı",
  "landmark-one-main": "Belgede bir main bölgesi olmalı",
  "landmark-unique": "Bölgelerin rolü ya da rol/etiket/başlık (erişilebilir ad) birleşimi benzersiz olmalı",
  "link-in-text-block": "Linkler yalnızca renge dayanmadan ayırt edilebilmeli",
  "link-name": "Linklerin anlaşılır bir metni olmalı",
  list: "<ul> ve <ol> doğrudan yalnızca <li>, <script> ya da <template> içermeli",
  listitem: "<li> öğeleri bir <ul> ya da <ol> içinde olmalı",
  marquee: "<marquee> öğeleri kullanımdan kalkmıştır ve kullanılmamalı",
  "meta-refresh": "20 saatten kısa gecikmeli yenileme kullanılmamalı",
  "meta-viewport-large": "Kullanıcılar metni %500'e kadar yakınlaştırabilmeli",
  "meta-viewport": "Yakınlaştırma ve ölçekleme kapatılmamalı",
  "nested-interactive": "Etkileşimli kontroller iç içe olmamalı",
  "no-autoplay-audio": "<video> ya da <audio> öğeleri kendiliğinden çalmamalı",
  "object-alt": "<object> öğelerinin alternatif metni olmalı",
  "p-as-heading": "Stil verilmiş <p> öğeleri başlık olarak kullanılmamalı",
  "page-has-heading-one": "Sayfada birinci seviye bir başlık olmalı",
  "presentation-role-conflict": "Sunum amaçlı işaretlenen öğeler tutarlı biçimde yok sayılmalı",
  region: "Sayfa içeriğinin tamamı bölgeler (landmark) içinde olmalı",
  "role-img-alt": '[role="img"] ve [role="image"] öğelerinin alternatif metni olmalı',
  "scope-attr-valid": "scope özniteliği doğru kullanılmalı",
  "scrollable-region-focusable": "Kaydırılabilir alana klavyeyle erişilebilmeli",
  "select-name": "Select öğesinin erişilebilir bir adı olmalı",
  "server-side-image-map": "Sunucu taraflı görsel haritalar kullanılmamalı",
  "skip-link": "Atlama linkinin hedefi var olmalı ve odaklanabilmeli",
  "summary-name": "Summary öğelerinin anlaşılır bir metni olmalı",
  "svg-img-alt": "img ya da image rolü olan <svg> öğelerinin alternatif metni olmalı",
  tabindex: "Öğelerin tabindex değeri sıfırdan büyük olmamalı",
  "table-duplicate-name": "Tabloların summary ve caption değerleri aynı olmamalı",
  "table-fake-caption": "Veri ya da başlık hücreleri bir veri tablosuna başlık vermek için kullanılmamalı",
  "target-size": "Tüm dokunma hedefleri 24px büyüklüğünde olmalı ya da yeterli boşluk bırakmalı",
  "td-has-header": "Büyük <table> içindeki boş olmayan <td> öğelerinin ilişkili bir tablo başlığı olmalı",
  "td-headers-attr": "Hücrelerin headers özniteliği aynı tablodaki diğer <th> öğelerini göstermeli",
  "th-has-data-cells": "Veri tablosundaki başlıklar veri hücrelerine karşılık gelmeli",
  "valid-lang": "lang özniteliğinin değeri geçerli olmalı",
  "video-caption": "<video> öğelerinin altyazısı olmalı",
};

/**
 * Title, description and recommendation of a finding in a locale. English
 * returns the stored text unchanged; Turkish uses the tables above and
 * keeps the stored English text where no translation exists.
 *
 * @param {{ ruleId: string, title: string, description?: string, recommendation?: string | null }} finding
 */
export function localizeFinding(finding, locale) {
  const base = {
    title: finding.title,
    description: finding.description,
    recommendation: finding.recommendation,
  };
  if (locale !== "tr" || !finding.ruleId) return base;

  if (finding.ruleId.startsWith("axe:")) {
    const help = AXE_TR[finding.ruleId.slice(4)];
    if (!help) return base;
    const review = /^Needs manual review:/.test(finding.title ?? "");
    const guide = /https?:\/\/\S+/.exec(finding.recommendation ?? "")?.[0];
    return {
      title: review ? `Elle incelenmeli: ${help}` : help,
      description: `Otomatik erişilebilirlik denetimi (axe-core) bu sayfada şu kuralı ${review ? "kesin olarak değerlendiremedi" : "ihlal eden öğeler buldu"}: ${help}.`,
      recommendation: `Kanıttaki öğeleri düzeltin.${guide ? ` Ayrıntılı kural rehberi (İngilizce): ${guide}` : ""}`,
    };
  }

  const row = RULES_TR[finding.ruleId];
  if (!row) return base;
  const [title, description, recommendation, countTitle] = row;
  let localizedTitle = title;
  const n = /^(\d+)\s/.exec(finding.title ?? "")?.[1];
  if (countTitle && n) localizedTitle = countTitle.replace("{n}", n);
  if (finding.ruleId === "vulnerable-library") {
    const lib = /^(.+): known vulnerabilities$/.exec(finding.title ?? "")?.[1];
    if (lib) localizedTitle = `${lib}: bilinen güvenlik açıkları`;
  }
  if (finding.ruleId === "tls-expiring" && /expired/.test(finding.title ?? "")) {
    localizedTitle = "TLS sertifikasının süresi dolmuş";
  }
  if (finding.ruleId === "http-error-status") {
    const code = /HTTP (\d{3})/.exec(finding.title ?? "")?.[1];
    if (code) localizedTitle = `HTTP ${code} döndürüyor`;
  }
  return {
    title: localizedTitle,
    description: description ?? base.description,
    recommendation: recommendation ?? base.recommendation,
  };
}
