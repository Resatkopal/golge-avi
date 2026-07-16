# Gölge Avı

**Gördün. Kayboldu. Vur.**

Fizik tabanlı bir refleks/tahmin oyunu: Bir nesne (elma, muz, taş, balon, kuş...) gerçekçi fizikle ekrana fırlatılır ve onu yalnızca bir anlığına görürsünüz. Sonra karanlık çöker — ama nesne yerçekimi, hava direnci ve dönüş momentumuyla uçmaya devam eder. Hızını, açısını ve ağırlığını zihninizde canlandırın, doğru ana geldiğinde dokunun ve ateş edin.

## Oynanış

- Her nesne farklı uçar: taş hızlı düşer, balon süzülür, yaprak salınır, muz döner, kuş kanat çırpar.
- Tam isabet 100, yakın atış 80, sıyırma 50 puan — art arda isabetlerde seri çarpanı ×4'e kadar katlanır.
- Iskalarsanız neden ıskaladığınızı görürsünüz: yörünge, gerçek konum, mesafe (cm) ve "çok erken / çok geç" analizi.
- 3 can. İlerledikçe nesneler küçülür, hızlanır, görünme süresi kısalır ve duvarlar sekmeye başlar.

## Teknik

- Saf HTML5 / Canvas / JavaScript — harici kütüphane veya CDN bağımlılığı yok.
- Tüm sesler WebAudio ile sentezlenir, görsel varlık (asset) dosyası yoktur.
- Mobil ve masaüstü uyumlu, tek parmak/tık ile oynanır.

## Çalıştırma

Herhangi bir statik sunucuyla `index.html` açın, örneğin:

```
python3 -m http.server 8000
```
