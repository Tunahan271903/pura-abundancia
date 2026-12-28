# Zinciri Kırma 2027

Barış Özcan'ın [Zinciri Kırma 2027](https://barisozcan.com/zinciri-kirma/) takviminin uygulama hâli. 52 hafta, sonsuzluk işareti üzerinde 52 halka. Haftada dört gün halkayı kapatır, fazlası güneşe ışın olur.

- Telefonda dikey (kum saati), bilgisayarda yatay (sonsuzluk) görünür.
- Birden çok zincir tutabilirsin.
- Hatırlatma ve seri sayacı bilerek yok. Yarım kalan hafta yarım kalır.
- Yıl başlamadan ilk halka alıştırma içindir, kaydedilmez.

iPhone: Safari ile aç → Paylaş → Ana Ekrana Ekle. Android: Chrome ile aç → menü → Ana ekrana ekle.

Veriler yalnızca cihazda (localStorage, anahtar `zinciri-kirma-2027`) saklanır. Cihaz değiştirirken "Yedeği indir" ve "Yedekten yükle" kullan.

Derleme adımı yok. Takvim hesaplarının testi: `node --test tests/calendar.test.mjs`

## Dosyalar

- `calendar.js`: hafta hesapları ve şeklin geometrisi
- `store.js`: kayıt katmanı
- `app.js`: çizim ve etkileşim
- `sw.js`: çevrimdışı açılış

Fikir ve takvim Barış Özcan'a aittir, bu proje resmî değildir. Yazı tipleri Barlow ve Caveat, SIL Open Font License (`fonts/`).
