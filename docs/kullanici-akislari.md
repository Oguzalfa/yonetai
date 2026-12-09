# PIST Yönetir kullanıcı akışları

Çınar Park Sitesi ön izlemesi aynı kayıtları yönetici, danışman, avukat, denetçi, sakin ve saha ekibinin görevlerine göre gösterir. Kullanıcı giriş ekranından bir demo hesabı seçer. Hesap seçimi bu sekmede örnek oturum açar ve ilgili rolün ana ekranını yükler.

Girişin **Yönetim** sekmesinde yönetici, danışman, avukat, denetçi ve saha hesapları; **Sakin** sekmesinde Elif Kaya'nın B-08 hesabı bulunur. Üst çubuktaki hesap menüsünden **Hesap değiştir** ile başka role geçilebilir. İsimler ve olaylar sentetiktir.

| Rol | İlk ekran | İzlenebilecek akışlar |
| --- | --- | --- |
| Yönetici | Yönetim merkezi | Durum özetinden açık işlere geçer. Daire, aidat, banka ve sayaç kayıtlarını inceler. Arıza taleplerini ekiplere atar, rezervasyon ve taşınma başvurularını karara bağlar, duyuru ve belge özeti ekler. |
| Danışman · Deniz Acar | Danışmanlık merkezi | Yönetim sorusu veya ödeme dosyasını hazırlar; yetki/hesap dayanağını kontrol eder; iletişim taslağı, masraf önerisi ve takip notu oluşturur. Hukuki aşamaya girmemiş dosyayı sonuçlandırır. |
| Avukat · Av. Ece Demir | Hukuki süreç takibi | Yönetici tarafından kapsamı ve bütçesi onaylanmış dosyayı inceler; uygun işlem yolunu belirler veya eksikleri danışmana iletir; manuel dış işlem referansı ve takip tarihi ekler; hukuki geçmişi bulunan dosyayı sonuçlandırır. |
| Denetçi · Selin Arslan | Denetim merkezi | Dönem giderlerini belgeleriyle karşılaştırır; bulgu açar; yönetici cevabını değerlendirir; gerekçeli kapanış ve rapor alır. |
| Sakin | Elif Kaya’nın B-08 ana sayfası | Aidat ve Ödemeler, Sayaçlarım, Taleplerim ve Ziyaretçi Daveti ekranlarına geçer. Dairesi için rezervasyon veya taşınma başvurusu yapar, duyuruları ve belgeleri açar, ankete katılır. |
| Saha ekibi | Günlük görevlerim | Atanmış iş emirleri, sayaç uyarıları ve taşınma takvimini inceler. İş emrini başlatır ve tamamladığında sonuç notu ekler. |

## Örnek senaryolar

1. **Rezervasyon.** Elif Kaya ile girip alan, tarih ve saat seçin. Başvuru onay bekleyen kayıt olarak görünür. Aynı alan, tarih ve saatteki yeni başvuru çakışma uyarısı verir. Hesap değiştirip Murat Kaya ile başvuruyu onaylayın. Sonucu tekrar sakin hesabında görüntüleyin.
2. **Arıza ve saha.** B-08 hesabından bir arıza talebi oluşturun. Yönetici hesabında talebi Teknik Ekip’e atayın. Saha hesabından görevi başlatın, tamamlayın ve yapılan işlemi yazın. Sakin, Taleplerim ekranında tamamlanma durumunu ve saha notunu görür.
3. **Aidat.** Aidat ve Ödemeler ekranında dönem aidatını açıp Ödeme Simülasyonu’nu onaylayın. Son ödeme simülasyonu kartı güncellenir ve aidat durumu korunur.
4. **Ziyaretçi ve sayaçlar.** Ziyaretçi Daveti ekranında ad ve tarih bilgisiyle B-08 için demo kodu oluşturup kopyalayabilirsiniz. Sayaçlarım ekranında aynı dairenin su, elektrik ve doğalgaz okumaları arasında geçebilirsiniz.
5. **Karar, gider ve denetim.** Murat Kaya ile toplantı/karar hazırlığı açın, fiziksel defterin sayfa/karar referansını kaydedin ve gideri karara bağlayın. Selin Arslan ile belgesi eksik veya tutarı farklı gider için bulgu açın. Yönetici belgesini ve cevabını eklesin. Son olarak denetçi gerekçeli kapanış yapsın. Dönem raporundaki gider, belge ve açık bulgu toplamlarını karşılaştırın.
6. **Kurumsal ödeme dosyası.** Yönetici ödeme takip dosyası açar. Deniz Acar yetki ve hesap kaydını kontrol eder; gönderilmeyen bir ödeme iletişimi taslağı ve ayrı masraf önerisi hazırlar. Murat Kaya kapsamı ve masraf tavanını açıkça onaylar. Av. Ece Demir hukuki yolu belirler; gerektiğinde dışarıda yürütülmüş işlemin referansını kaydeder. Yönetici kısmi/tam ödeme referanslarını ekler. Hukuki sürece giren dosyada son kapanışı avukat yapar. İhtar, her dosyada zorunlu ön adım değildir.
7. **Parasal olmayan danışmanlık.** Yönetim planı veya toplantı hazırlığı gibi bir konu açın. Danışman dayanakları ve takip notunu kaydetsin; sonuç hazır olunca gerekçesiyle kapatsın. Bu dosyada ödeme/tahsilat adımı gösterilmez. Hukuki görüş gerekiyorsa ayrı kapsam/masraf onayıyla avukat incelemesine aktarılabilir.

Kurumsal paketin sorumluları, onayları, ücret ayrımı ve kaynakları [danışmanlık akışı belgesinde](kurumsal-danismanlik-akisi.md) açıklanır.

## Oturum ve kayıtlar

- Sayfa yenilendiğinde aynı sekmede demo oturumu korunur.
- **Hesap değiştir** ve **Çıkış yap** giriş ekranını açar. Oluşturulan demo kayıtları tarayıcıda kalır.
- Örnek ödeme ve saha kayıtları tarayıcıdaki demo verisini günceller. Kimlik doğrulama, sunucu tarafı yetki ve dış servis bağlantıları üretim altyapısı gerektirir.
