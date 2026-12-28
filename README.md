# Pura Abundancia

Günlük hayatı takip etmek için üç küçük uygulama. Telefona kurulabilir, internet yokken de açılır ve kayıtlarını yalnızca kendi cihazında tutar.

| Pura Abundancia | Noche de Cine | Ritmo Diario |
| :---: | :---: | :---: |
| Bütçe ve abonelik takibi | Film ve dizi listesi | Günlük rutin ve görevler |
| <img src="docs/pura-abundancia.png" width="240" alt="Pura Abundancia özet ekranı"> | <img src="docs/noche-de-cine.png" width="240" alt="Noche de Cine liste ekranı"> | <img src="docs/ritmo-diario.png" width="240" alt="Ritmo Diario bugün ekranı"> |
| [Uygulamayı aç](https://tunahan271903.github.io/pura-abundancia/) | [Uygulamayı aç](https://tunahan271903.github.io/pura-abundancia/noche-de-cine/) | [Uygulamayı aç](https://tunahan271903.github.io/pura-abundancia/ritmo-diario/) |

Ekran görüntülerindeki kayıtlar örnektir.

## Neler yapıyor?

**Pura Abundancia**
- Gelir ve giderleri, abonelikleri ve yaklaşan ödemeleri takip eder.
- Ödemeleri takvimde, son altı ayı grafikte gösterir.
- TL, dolar ve euro arasında güncel kurla çevirir.

**Noche de Cine**
- İzlenen ve izlenecek film ve dizileri tek listede toplar.
- Türe ve dile göre süzer; ada, süreye ve puana göre sıralar.
- Yıl, süre, sezon ve bölüm bilgilerini internetten doldurabilir.

**Ritmo Diario**
- Sabah, gün içi ve akşam rutinleriyle günlük görevleri takip eder.
- Bugün bitmeyen görevi ertesi güne taşır.
- Haftalık ilerlemeyi gösterir ve bir "Bucket List" tutar.

## Telefona kurulum

iPhone'da uygulamayı Safari ile aç, **Paylaş** düğmesine dokun ve **Ana Ekrana Ekle**'yi seç.

## Verilerin nerede?

Kayıtlar tarayıcının `localStorage` alanında, yalnızca senin cihazında durur. Hesap ya da sunucu yoktur. İnternete yalnızca şunlar için çıkılır:

- Döviz kuru: [Frankfurter](https://frankfurter.dev)
- Film ve dizi bilgisi: [Wikidata](https://www.wikidata.org) ve [TVmaze](https://www.tvmaze.com/api)
- IMDb puanı: [OMDb](https://www.omdbapi.com), yalnızca kendi anahtarını girersen

## Teknik

HTML, CSS ve JavaScript ile yazıldı. Kütüphane ve derleme adımı yok. GitHub Pages üzerinden yayınlanıyor.

Bilgisayarda denemek için:

```bash
git clone https://github.com/Tunahan271903/pura-abundancia.git
cd pura-abundancia
python3 -m http.server 8000
```

Sonra tarayıcıda `http://localhost:8000` adresini aç.

```text
/               Pura Abundancia
/noche-de-cine  Noche de Cine
/ritmo-diario   Ritmo Diario
/docs           Ekran görüntüleri
```
