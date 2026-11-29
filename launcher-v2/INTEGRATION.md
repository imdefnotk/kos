# K.OS arayüzü

## Dosyalar

- `src/data.ts`: yalnızca örnek veri ve veri tipleri. Oyun görselleri `/api/art/<appid>/portrait`, `/hero` ve `/logo` adreslerini kullanır. Geliştirme örnekleri `public/api/art` altında yereldir. Gerçek sistem bu adresleri aynı kökenden sunabilir.
- `src/actions.ts`: yalnızca konsola yazan sistem eylemi taslakları. Hiçbir oyun başlatılmaz, uygulama kurulmaz veya güç işlemi gerçekleştirilmez. Mağaza düğmeleri uygulama kimliğini `openApp` taslağına iletir; yükleme entegrasyonu sistem tarafında tamamlanmalıdır.
- `src/input.ts`: klavye, Gamepad API ve `window.kos` girişlerini tek eylem akışına çevirir. Yön tuşları 350 ms sonra 130 ms aralıkla tekrar eder. Seçim ve güç onayı basılı tutularak tekrarlanmaz.
- `src/navigation.ts`: mekânsal odak, ekran başına odak hafızası ve açık yön komşulukları. `data-scope` pencerelerin odağını sınırlar.
- `src/sound.ts`: `playSound("move" | "select" | "back")` için boş kanca.
- `menu.html`: bağımsız Hızlı Menü girişi. Arka plan saydam, içerik opaktır. Ev sahibi Chromium penceresinin de saydamlık desteğiyle açılması gerekir. Kendi ana ekranı veya ipucu çubuğu yoktur.

## Sistem köprüsü

Köprüyü sayfa yüklenmeden önce tanımlayın:

```ts
window.kos = {
  onPad(callback) {
    // callback(button, down)
    // İsteğe bağlı olarak aboneliği kaldıran bir işlev döndürün.
  },
  onPadLink(callback) {
    // callback(linked, count)
    // Mevcut bağlantı durumunu kayıt sırasında bildirin.
  },
};
```

Düğmeler: `A B X Y LB RB LT RT VIEW MENU LS RS UP DOWN LEFT RIGHT`.
`linked = true` iken Gamepad API okunmaz. Bağlantı kesildiğinde tarayıcı kumandası tekrar kullanılır. Klavye yedeği her zaman kullanılabilir.

Klavye: yönler, Enter, Escape veya Backspace, Q / E, P, X / Y. Tab ve boşluk tarayıcı odağını değiştirmez.

## Örnek durumlar

- `/`: örnek arşiv, çevrimdışı durum, kısa başlangıç yüklemesi.
- `/?state=loading`: kalıcı yükleme önizlemesi. A veya B ile çıkılır.
- `/?state=empty`: boş oyun arşivi.
- `/?state=offline`: bağlantı yok.
- `/?state=running`: ilk kartta ve ana eylemde Oyuna dön.
- `/menu.html`: çalışan oyunlu Hızlı Menü.
- `/menu.html?state=empty`: Açık oyun yok.

Ses, aygıt pili, depolama ve oyun süreleri örnek veridir. Ses ve eşleme değişiklikleri yalnızca o sayfanın geçici önizleme durumunu değiştirir. Eylem taslakları bağlanana kadar işletim sistemini etkilemez.

## Yerel varlıklar

Yazı tipleri Inter 400/500/600/700, Türkçe karakterler için Latin Extended alt kümeleri ve yalnızca logo için Space Grotesk 700 olarak `public/fonts` klasöründedir. Lisansları aynı klasördedir. Simgeler satır içi SVG’dir. Görsel hatalarında ad içeren yerel çizimli yedek kart gösterilir.

## Doğrulama

```sh
pnpm build
pnpm exec tsc --noEmit
node --experimental-strip-types --test tests/input.test.mjs
```

Çalışan geliştirme sunucusu ve geçici bir Chromium CDP oturumu ile iki çözünürlükte gezinme testi:

```sh
chromium --headless --no-sandbox --disable-dev-shm-usage \
  --remote-debugging-port=9223 --user-data-dir=/tmp/kos-browser-test about:blank
```

Ayrı terminalde:

```sh
node tests/browser.mjs
```

`KOS_TEST_URL` varsayılanı `http://127.0.0.1:8443`, `KOS_CDP_URL` varsayılanı `http://127.0.0.1:9223`.
Test 2560×1440 ve 3840×2160 güvenli alanını, oransal ölçeklemeyi, görünür tek odağı, bölüm geçişlerini, güç onayını, örnek durumları, Hızlı Menü saydamlığını ve dış ağ isteği olmamasını denetler. Gerçek kumanda ve 4K donanım üzerindeki kare hızı ayrıca hedef cihazda doğrulanmalıdır.
