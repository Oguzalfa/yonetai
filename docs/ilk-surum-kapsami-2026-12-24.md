# Yönetir — ilk sürüm kapsamı

**Tarih:** 24 Aralık 2026  
**Kullanıcı kararı:** İlk etapta aidat takibi, masraf takibi, yıllık planlanan işler ve talepler. Sayaç okuma ilk sürümde **olmayacak**.

## 1. Ürün akışı

Yönetici ana menüsü **Genel Bakış / Aidat Takibi / Masraf Takibi / Yıllık İş Planı / Talepler ve İşler** sırasındadır. Duyurular, daireler ve belge arşivi destek alanlarıdır. Pro danışmanlık, evrak ve hukuk süreçleri ayrı, açılır menüde bulunur. Diğer mevcut demo modülleri ikinci açılır menüdedir.

Yönetici mobil menüsü **Özet / Aidat / Masraf / İşler / Diğer**; sakin mobil menüsü **Evim / Ödeme / İş planı / Talepler / Diğer** olarak düzenlenmiştir. Sakin ana ekranında kendi aidatı, son duyuru, dört kısa yol, kendi talepleri ve yayımlanmış plan işleri görünür.

Sayaç route'u ilk sürüm gezinmesinden çıkarılmıştır. Sakin kısa yollarında, sakin kartlarında, saha özetinde, bildirim kısa yollarında ve giriş açıklamalarında sayaç yer almaz. Sayaç verisi ve mevcut adaptör kodu silinmemiştir; ilk sürümde kullanıcı akışına bağlanmaz.

## 2. Çalışan demo kapsamı

| Modül | Yönetici | Sakin / saha |
| --- | --- | --- |
| Aidat | Daireye ait tutar/durum listesi, geciken kayıt filtresi, tahakkuk güncelleme, CSV, mevcut örnek banka eşleştirmesi. | Sakin yalnız kendi dairesinin aidatını ve ödeme ön izlemesini görür. Ödeme simülasyonu borcu kapatmaz. |
| Masraf | Dönem seçimi, mevcut gider kayıtları, masraf ekleme, tedarikçi/tarih/tutar, belge özeti, eksik belge ve tutar farkı, CSV. | Ham tedarikçi ve belge kayıtları sakinlere açılmaz. Denetçi mevcut yetkisiyle kayıtları inceleyebilir. |
| Yıllık iş planı | Yıl/ay görünümü, iş oluşturma ve düzenleme; tarih, kategori, sorumlu, tahmini bütçe, iç not, durum ve paylaşım tercihi. | Sakin ve saha yalnız yayımlanmış başlık, iş türü, tarih ve durumu görür. Bütçe, sorumlu ve iç not aktarılmaz. |
| Talepler ve işler | Talep oluşturma, ekibe atama, ilerleme ve tamamlanma notunu izleme. | Sakin kendi taleplerini oluşturur/görür. Saha kendisine atanan işi başlatır, tamamlar ve sonuç notu ekler. |
| Duyuru / belgeler | Bina duyurusu ve mevcut metin özeti kayıtları. | Ortak bilgilendirme ve yayımlanmış belge özetlerine erişim. |

## 3. Yıllık plan davranışı

Plan kayıtları **Planlandı / Devam ediyor / Tamamlandı / İptal** durumlarından birini taşır. Tarihi geçen açık işler İstanbul tarihine göre gösterilir. İptal ve tamamlanmış işler gecikme hesabına alınmaz. Tahmini bütçe toplamı iptal edilmiş işleri içermez; boş bütçe, sıfır bütçeden ayrıdır.

Plan oluşturmak masraf, aidat tahakkuku veya saha iş emri üretmez. Planın tahmini bütçesi gerçekleşmiş gider değildir. Örnek plan yılı 2027'dir; kullanıcı 2000–2100 arasında yıl seçebilir. Bakım tarihleri örnek iş planıdır, mevzuattan hesaplanmış zorunlu takvim olarak sunulmaz.

Sakinlere paylaşım kayıt bazında açıkça seçilir. Public veri projeksiyonu yalnız `id`, `title`, `category`, `date`, `status`, `published` alanlarından oluşur. Yönetimin notu, sorumlusu, bütçesi, kayıt sahibi ve iç sürüm bilgileri public görünümde bulunmaz. Bu ayrım mevcut demo role kontrolleridir; gerçek ürün sunucu yetkilendirmesine ihtiyaç duyar.

## 4. Veri ve dönem tutarlılığı

Masraf için ikinci bir depo oluşturulmadı. `governanceStore` içindeki `expenses`, `governanceDomain.select()` ve `summary()` kullanılır. Masraf oluşturma ve belge özeti ekleme mevcut komutları çağırır. Masraf ekranından açılan form başarıyla kaydedilince yine masraf ekranına döner.

Aidat örnekleri Kasım 2026, mevcut masraf örnekleri Aralık 2026 dönemindedir. Her özet kendi dönemini belirtir. Farklı dönemler çıkarılarak kasa bakiyesi üretilmez. Finans ekranındaki sabit serili temsilî grafik yerine kayıtlı aidat ve masraf özetleri konmuştur. Kayıtlı giderin ödenmiş olduğu varsayılmaz.

Yıllık planda kuruş cinsinden tutar, kesin tarih doğrulaması, kurum/bina/yıl kapsamı, sürüm kontrolü ve kalıcı yazma öncesi doğrulama bulunur. Bozuk kayıt, yazma hatası veya başka sekmede değişiklik olduğunda eski veri korunur; hatalı işlem başarıyla kaydedilmiş gibi gösterilmez.

## 5. Kod haritası

| Dosya | Sorumluluk |
| --- | --- |
| `app.js` | İlk sürüm menüsü, ana ekran, sakin ve saha özetleri; `annual`/`expenses` routesu ve olay bağlantıları. |
| `daily-finance-ui.js`, `daily-finance.css` | Mevcut gider deposunun ayrı masraf görünümü. |
| `annual-plan.js` | Saf plan domain'i, kapsam, tarih/tutar doğrulaması, özetler ve tarayıcı saklama adaptörü. |
| `annual-plan-ui.js`, `annual-plan.css` | Yıllık plan listesi, takvim, form, controller ve mobil düzen. |
| `workspace-theme.css` | İkincil menüler, masraf/plan ana ekran kartları ve ilk sürüm kısa yolları. |
| `tests/annual-plan.test.mjs` | Tarih/tutar, rol/kapsam, public alanlar, sürüm, özet ve saklama hatası testleri. |
| `tests/first-release-smoke.py` | Masraf ve yıllık planın üç rol arasında uçtan uca tarayıcı kontrolü. |

## 6. Üretime geçiş için sonraki Codex işleri

Bu maddeler çalışan demo ile gerçek ilk ürünün arasındaki yapılacak işlerdir; bu değişiklikte tamamlandıkları iddia edilmez.

1. **Dönemli aidat defteri:** Mevcut daire üzerindeki tek tutar/durum alanı yerine dönemli tahakkuk ve ayrı ödeme hareketleri. Kısmi ödeme, iade/düzeltme ve mahsup; benzersiz banka işlem referansı; işlem tekrarıyla çift tahsilatı önleme. Kabul: yeni dönem eski borcu/ödemeyi ezmez, bakiye yalnız kayıtlı hareketlerden hesaplanır.
2. **Masraf ödeme durumu ve dosya saklama:** Gider ile ödeme hareketini ayıran kayıtlar; faturanın aslı için özel dosya deposu, yetkili indirme ve kayıt ilişkisi. Mevcut belge özeti alanı gerçek yüklenmiş fatura yerine kullanılmaz. Kabul: sakin yönetim belgelerini doğrudan okuyamaz, izinli özet ayrıca yayımlanır.
3. **Kalıcı sunucu ve üyelik:** Bina/daire üyeliği, rol ve kapsam her istekte sunucuda kontrol edilir. Tarayıcı depoları gerçek kayıt kaynağı olmaktan çıkar. Mevcut prototip kayıtları açık kullanıcı seçimi olmadan canlıya aktarılmaz.
4. **Yıllık plan–iş emri bağlantısı:** Yönetici açık bir eylemle plan işinden talep/iş emri oluşturabilir. Bağlantı kimliği, tekrar oluşturma kontrolü ve bağımsız tamamlanma durumları gerekir. Bütçe kendiliğinden gerçekleşmiş masrafa dönüşmez.
5. **Bildirimler:** Talep ataması, durum değişikliği ve plan tarihi için uygulama içi kayıt; dış gönderim kanalı bağlandığında alıcı/daire kapsamı, gönderim sonucu ve tekrar önleme. Hatırlatma kayıtları gerçek ödeme veya resmî tebligat yerine geçmez.

## 7. Doğrulama kaydı

24 Aralık 2026 tarihli değişiklikte:

- **114 Node testi** geçti; sekizi yeni yıllık plan davranışlarını kapsar.
- Ana demo tarayıcı paketi geçti: roller, oturum, aidat/banka örneği, sakin talebi, yönetici ataması, saha tamamlanması ve yedi ekran genişliği.
- Mevcut governance paketi geçti: masraf/belge/defter/denetim ilişkileri, kuruş toplamları, bozuk kayıt, saklama hatası ve sekme çakışması.
- Yeni ilk sürüm paketi geçti: masraf oluşturma/toplam/dönüş/kalıcılık, yıllık plan oluşturma/düzenleme/yıl-ay filtresi/kalıcılık, published-only public alanlar, sayaç akışının kaldırılması ve mobil gezinme.
- 320/390/1440 px hedefli görsel kontrolde para tutarı, plan kartı kontrastı, ana butonlar ve dar mobil form kontrol edildi. Görülen tutar kırılması ve plan kontrastı düzeltilip yeniden doğrulandı.
- Gerçek Node geliştirme sunucusunda beş yeni statik dosya HTTP 200 döndü; yerel HTTP veya JavaScript hatası görülmedi.

Bu çalışma mevcut geliştirme dalındadır; canlı siteye dağıtım yapılmamıştır.
