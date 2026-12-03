# Uzaktan sayaç okuma demosu

YönetAI, örnek saha ağ geçidi kayıtlarını okuyup yönetim ve sakin sayaç ekranlarında gösterir. Veriler depo içindeki kurgusal kayıtlardan gelir. Sayaç demosu ek bir veri tabanı veya harici hizmet kurulumu gerektirmez. Aidat ve bakiye değerleri okuma sırasında sabit kalır.

## Yerelde çalıştırma

```bash
node scripts/dev.mjs
```

`http://127.0.0.1:8789` adresini açın. Bu sunucu hem portalı hem sayaç okuma API’sini çalıştırır. Başka bir bağlantı noktası seçmek için `PORT` ortam değişkenini kullanabilirsiniz. `python -m http.server 8080` ile statik portal önizlemesi açılır.

## Sayaç ekranları

| Demo rolü | Ekran | Gösterilen veri |
| --- | --- | --- |
| Murat Kaya · Yönetici | Akıllı Sayaç | Çınar Park Sitesi’ndeki örnek okumalar ve veri durumları |
| Elif Kaya · Sakin | Sayaçlarım | B-08 dairesinin örnek okumaları ve veri durumları |
| Teknik Ekip · Saha | Sayaç Kontrolleri | Çınar Park Sitesi’ndeki örnek okumalar ve inceleme gerekçeleri |

Su, elektrik ve doğalgaz okumaları kendi birimleriyle gösterilir. Merkezi ısıtma okumaları iki ayrı grupta görüntülenir.

| Okuma türü | Gösterilen değer | Örnek kayıtlar |
| --- | --- | --- |
| Kalorimetre | Isı enerjisi endeksi ve endeks farkı, sayacın bildirdiği `kWh` veya `MWh` biriminde | B-08 `kWh`, A-03 `MWh` |
| Isı pay ölçer | Radyatör bazında cihaz endeksi ve endeks farkı, `cihaz birimi` olarak | B-08 salon ve yatak odası radyatörleri |

Okuma ve endeks farkları ölçüm grubuna göre ayrı kalır. Başlangıç endekslerinin bulunduğu örnek veri seti, tekrar paket, eksik endeks ve geriye giden endeks durumlarını da gösterir.

Sayaç ekranında **Örnek okumaları al** düğmesini seçin. Ağ geçidi adı, paket zamanı, kabul edilen, incelemedeki ve yinelenen okuma sayıları görünür. Tablodaki inceleme kayıtları gerekçesiyle işaretlenir ve tüketim sütununda `—` görünür. Her okuma tabloda bir kez yer alır.

## Veri akışı

1. Örnek ağ geçidi kayıtları `lib/meter-readings.mjs` içindeki ortak veri biçimine dönüştürülür.
2. Vercel Function, `GET /api/meter-readings?scope=site` ile site verisini ve `GET /api/meter-readings?scope=resident` ile B-08 dairesinin verisini JSON olarak sunar. Geçersiz kapsam `400`, desteklenmeyen yöntem `405` döndürür.
3. Yönetim ve sakin ekranları kendi kapsamını ister. `scope` parametresi herkese açık demo verisinin kapsamını seçer. Gerçek site ve daire kayıtlarına erişim, sunucu tarafında doğrulanmış kullanıcı ve üyelik bilgisi gerektirir.

Yerel sunucu çalışırken mevcut Playwright duman testinde iki rolün API kapsamını da kontrol edebilirsiniz.

```bash
python tests/smoke.py --local-url http://127.0.0.1:8789
```

## Gerçek saha bağlantısı

Gerçek sayaç kullanımı için cihaz modeli ve protokolüne uygun, yetkili bir ağ geçidi adaptörü gerekir. Adaptörden alınan okumalar kalıcı ölçüm kayıtları ve denetim geçmişiyle tutulur. Cihaz ve kullanıcı kimlikleri sunucuda doğrulanır, daire erişimi üyeliğe göre uygulanır. Sayaç değişiminde eski ve yeni seri numaralarıyla başlangıç endeksleri kayda alınır. Okuma kalitesi ve dönem verileri, mali onay sürecinden önce kontrol edilir.

Türkiye’de elektrik dağıtımı için OSOS adı kullanılır. Dağıtım şirketinin topladığı veriye erişim için şirketin yetkili erişim kanalına başvurulur. Bina içi sayaçlarda bağlantı, sayaç modelinin veya mevcut ağ geçidinin sunduğu protokole göre seçilir. [Başkent EDAŞ OSOS](https://baskentedas.com.tr/sayfa/osos)

| Saha bağlantısı | Açık kaynak aday |
| --- | --- |
| Kablolu M-Bus veya kablosuz wM-Bus/OMS | [wmbusmeters](https://github.com/wmbusmeters/wmbusmeters) uygun okuyucu ve sayaç sürücüsüyle endeksleri JSON olarak aktarabilir. |
| DLMS/COSEM destekli elektrik sayacı | [Gurux DLMS](https://github.com/Gurux/Gurux.DLMS.Python) yetkili bir bağlantı üzerinden sayaç verisini okuyan istemci kütüphanesidir. |
| LoRaWAN sayaç | [ChirpStack](https://github.com/chirpstack/chirpstack) sayaçtan gelen veriyi [HTTP entegrasyonuna](https://www.chirpstack.io/docs/chirpstack/integrations/http.html) iletebilir. Cihazın veri kod çözücüsü ayrıca gerekir. |

Adaptörün çıktısı ortak `id`, `serial`, `index`, `unitOfMeasure` ve `readAt` alanlarına eşlenir. Örnek kaynak bu sözleşmeyi `lib/sample-meter-gateway.mjs` içinde kullanır. Uyumluluk, sayaç ve varsa haberleşme modülünün tam modeliyle doğrulanır.
