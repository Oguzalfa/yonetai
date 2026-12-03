# YönetAI kullanıcı akışları

Çınar Park Sitesi demosu aynı kayıtları yönetici, sakin ve saha ekibinin görevlerine göre gösterir. Kullanıcı giriş ekranından bir demo hesabı seçer. Hesap seçimi bu sekmede oturum açar ve ilgili rolün ana ekranını yükler.

```mermaid
flowchart TD
    Giris["YönetAI girişi"] --> Yonetim["Yönetim sekmesi"]
    Giris --> Sakin["Sakin sekmesi"]
    Yonetim -->|Murat Kaya| Merkez["Yönetim merkezi"]
    Yonetim -->|Teknik Ekip| Saha["Günlük saha görevleri"]
    Sakin -->|Elif Kaya · B-08| Daire["Sakin ana sayfası"]
    Merkez --> Hesap["Demo hesap menüsü"]
    Saha --> Hesap
    Daire --> Hesap
    Hesap -->|Hesap değiştir veya çıkış yap| Giris
```

| Rol | İlk ekran | İzlenebilecek akışlar |
| --- | --- | --- |
| Yönetici | Yönetim merkezi | Durum özetinden açık işlere geçer. Daire, aidat, banka ve sayaç kayıtlarını inceler. Arıza taleplerini ekiplere atar, rezervasyon ve taşınma başvurularını karara bağlar, duyuru ve belge özeti ekler. |
| Sakin | Elif Kaya’nın B-08 ana sayfası | Aidat ve Ödemeler, Sayaçlarım, Taleplerim ve Ziyaretçi Daveti ekranlarına geçer. Dairesi için rezervasyon veya taşınma başvurusu yapar, duyuruları ve belgeleri açar, ankete katılır. |
| Saha ekibi | Günlük görevlerim | Atanmış iş emirleri, sayaç uyarıları ve taşınma takvimini inceler. İş emrini başlatır ve tamamladığında sonuç notu ekler. |

## Örnek senaryolar

1. **Rezervasyon.** Elif Kaya ile girip alan, tarih ve saat seçin. Başvuru onay bekleyen kayıt olarak görünür. Aynı alan, tarih ve saatteki yeni başvuru çakışma uyarısı verir. Hesap değiştirip Murat Kaya ile başvuruyu onaylayın. Sonucu tekrar sakin hesabında görüntüleyin.
2. **Arıza ve saha.** B-08 hesabından bir arıza talebi oluşturun. Yönetici hesabında talebi Teknik Ekip’e atayın. Saha hesabından görevi başlatın, tamamlayın ve yapılan işlemi yazın. Sakin, Taleplerim ekranında tamamlanma durumunu ve saha notunu görür.
3. **Aidat.** Aidat ve Ödemeler ekranında dönem aidatını açıp Ödeme Simülasyonu’nu onaylayın. Son ödeme simülasyonu kartı güncellenir ve aidat durumu korunur.
4. **Ziyaretçi ve sayaçlar.** Ziyaretçi Daveti ekranında ad ve tarih bilgisiyle B-08 için demo kodu oluşturup kopyalayabilirsiniz. Sayaçlarım ekranında aynı dairenin su, elektrik ve doğalgaz okumaları arasında geçebilirsiniz.

## Oturum ve kayıtlar

- Sayfa yenilendiğinde aynı sekmede demo oturumu korunur.
- **Hesap değiştir** ve **Çıkış yap** giriş ekranını açar. Oluşturulan demo kayıtları tarayıcıda kalır.
- Örnek ödeme ve saha kayıtları tarayıcıdaki demo verisini günceller. Kimlik doğrulama, sunucu tarafı yetki ve dış servis bağlantıları üretim altyapısı gerektirir.
