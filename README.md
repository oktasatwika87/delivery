# delivery

Aplikasi delivery di Bali. Customer dan driver pakai app yang sama, perannya dipilih pas daftar.
Yang paling saya kejar: app tetap bisa dipakai driver walau sinyal hilang di jalan. Order, peta,
rute, dan chat tetap ada. Batalin order, catat COD, atau kirim chat juga tetap bisa, nanti terkirim
sendiri begitu sinyal balik.

React Native (Android), NestJS, PostgreSQL + Prisma, WatermelonDB, socket.io, MapLibre.

<p>
  <img src="docs/demo-dua-perangkat.gif" width="49%" alt="customer bikin order, driver nganter sampai selesai">
  <img src="docs/demo-offline.gif" width="49%" alt="driver nganter order sampai selesai tanpa sinyal">
</p>

Di tiap GIF, kiri customer (emulator), kanan driver (HP). Yang pertama: customer bikin order, driver
terima, mulai antar, terima uang tunai, selesai. Status di layar customer berubah sendiri tanpa
dimuat ulang. Yang kedua: Wi-Fi dan data HP driver mati, tapi dia tetap bisa mulai antar, terima
uang tunai, sampai selesai. Layar customer belum berubah selama itu. Begitu sinyalnya balik, tiga
perubahan tadi terkirim berurutan sendiri.

## Cara kerjanya

Layar di app baca dari database lokal (WatermelonDB, SQLite), bukan langsung dari respons API,
jadi app yang dibuka tanpa sinyal tetap nampilin order terakhir. Sinkron jalan tiap 30 detik:
tarik perubahan dari server pakai cursor per perangkat, kirim perubahan lokal. Tiap baris punya
`version` di server. Kalau versi yang dikirim udah basi, server balas konflik plus data terbarunya.

Aksi driver nggak semuanya boleh diantre. Mulai antar, catat COD, Selesai diantar, dan batal masuk
tabel `pending_actions` dan dikirim berurutan per order pas online. Selesai diantar baru dikirim
setelah COD-nya tercatat, dan server juga nolak order selesai tanpa COD. Terima order sengaja harus
online, karena itu rebutan sama driver lain. Kalau ikut diantre, dua driver bisa sama-sama ngira
dapet order yang sama.

Aksi yang ditolak server berhenti diulang dan ditampilkan ke driver. Tiap sinkron HP juga ngirim
daftar order yang menurutnya masih dipegang driver, lalu server balas mana yang udah bukan miliknya.
Order itu hilang dari Order Saya driver lama, dan kalau balik ke Tersedia dia lihat di sana kayak
driver lain.

Status dan pemilik order cuma bisa berubah lewat endpoint REST (buat, terima, ubah status, batal,
COD), masing-masing dicek peran dan versinya. Sinkron dari app cuma ngirim pesan chat, order dan
pembayaran yang dikirim lewat situ ditolak server. Jumlah COD diambil dari total order di server,
bukan dari app.

Order baru langsung masuk daftar Tersedia. Order yang dibatalin driver dibalikin ke daftar itu, lalu
driver lain dan customer dikabarin lewat socket. Order yang udah diterima nggak pernah diambil balik
sama server walau HP drivernya lama nggak nyambung, soalnya di jalan itu biasa. Tapi kalau udah
lebih dari 30 menit nggak nyambung dan barangnya belum diambil, customer bisa minta driver lain dari
layar status order. Order yang COD-nya udah tercatat nggak pernah dibalikin, biar uang tunainya
nggak bisa ditagih dua kali.

Data di HP cuma punya satu pemilik. Keluar ngosongin database lokal kalau semua udah terkirim. Kalau
masih ada yang antre, datanya tetap disimpan dan akun lain nggak bisa masuk di HP itu sampai akun
pemiliknya masuk lagi dan datanya terkirim. Token yang ditolak server, lewat REST maupun socket,
bikin app balik ke layar Masuk tanpa ngehapus apa-apa, dan login lagi langsung nyambungin sinkron
dan socket.

Event order ke customer dan chat lewat socket.io. Socket nyoba nyambung lagi terus tanpa batas, dan
tiap nyambung daftar Tersedia diambil ulang. Pesan chat yang ditulis tanpa sinyal ikut sinkron
biasa, pengirim dan waktunya ditentuin server.

Peta pakai tile server sendiri (tileserver-gl, data OSM Bali dibikin pakai planetiler). Area
Denpasar, Kuta, dan Ubud bisa diunduh buat dipakai tanpa sinyal. Huruf buat nama jalannya ikut
di app, jadi tetap kebaca tanpa sinyal. Rute dari GraphHopper, dihitung begitu order diterima lalu
disimpan, jadi tetap ada tanpa sinyal walau peta belum sempat dibuka.

`packages/shared` isinya tipe dan kontrak event yang dipakai backend dan mobile.

## Menjalankan

Semua masih jalan lokal, belum ada yang di-deploy. Saya pakai Windows, Node 20, pnpm 9, Docker
Desktop, emulator Android Studio, dan satu HP Android. iOS dicoba di simulator lewat Mac.

```
pnpm install
docker compose up -d
```

Data peta dibikin sekali (butuh bash dan Docker, unduhan pertamanya lumayan besar), lalu tile
server jalan di port 8080:

```
cd infra/tileserver
./refresh-osm.sh
docker compose up -d
```

Backend: salin `apps/backend/.env.example` jadi `apps/backend/.env`, isi `JWT_SECRET` pakai
string acak.

```
cd apps/backend
pnpm exec prisma generate
pnpm exec prisma migrate deploy
pnpm start:dev
```

Mobile: salin `apps/mobile/.env.example` jadi `apps/mobile/.env`. `GRAPHHOPPER_API_KEY` diisi kalau
mau rute (kuncinya gratis dari graphhopper.com).

```
cd apps/mobile
pnpm android
```

Alamat di `.env.example` buat emulator (`10.0.2.2`). Buat HP asli, `API_BASE_URL` dan
`TILE_BASE_URL` harus alamat PC yang bisa dijangkau HP. Saya pakai Tailscale karena PC dan HP beda
jaringan. Env dibaca pas build, jadi abis diganti harus build ulang, reload Metro nggak cukup.

iOS (di Mac, perlu Xcode dan CocoaPods):

```
cd apps/mobile/ios
pod install
cd ..
pnpm ios
```

`pod install` diulang tiap `pnpm install` masang ulang react-native, soalnya codegen naruh file di dalam
`node_modules`. Kalau lupa, build gagal nyari `RCTThirdPartyFabricComponentsProvider.mm`.

iOS nolak http ke alamat Tailscale, jadi backend sama tile server di PC saya buka lewat
`tailscale serve --bg 3000` dan `tailscale serve --bg --https=8443 8080`. Di `.env` Mac,
`API_BASE_URL` diisi `https://<nama-pc>.<tailnet>.ts.net` dan `TILE_BASE_URL` alamat yang sama
ditambah `:8443`.

Akun dibuat dari layar daftar di app. Peta offline diunduh dari tombol unduh di layar Rute.
Petunjuk belok demi belok dibuka di Google Maps lewat tombol Navigasi di kartu rute.

Tes: `pnpm --filter @delivery/backend test`, `pnpm --filter @delivery/mobile test`, dan
`pnpm typecheck`. Tes e2e backend (`test:e2e`) pakai database dari `.env` yang sama, jadi jangan
dijalankan ke database yang datanya penting.

## Yang lagi dikerjakan

- Tampilan baru buat semua layar. Sekarang masih seadanya, fungsi dulu.

## Yang belum beres

- Belum di-deploy. Backend dan tile server jalan di PC, HP nyambung lewat Tailscale pas demo.
- iOS baru dicoba di simulator, belum di iPhone asli. Header nabrak status bar, bundle id sama ikon
  masih bawaan templat.
- Titik antar selalu posisi GPS HP customer pas order dibuat, belum bisa dipilih di peta. Alamat
  diketik manual.
- Customer belum bisa batalin order.
- Layar status order customer nggak dapet info pembayaran dari server. Kalau driver nerima tunai pas
  layarnya ketutup atau socketnya lagi putus, kotaknya tetap "Siapkan uang tunai" sampai order
  terkirim.
- Wi-Fi putus baru ketahuan socket sekitar 45 detik. Chat yang dikirim di jeda itu nunggu sinkron
  berikutnya, tetap terkirim sekali.
- Belum ada notifikasi chat di luar layar chat.
- Banyak jalan kecil di luar kota nggak ada namanya di peta, soalnya di data OSM juga kosong.
- Kadang ubin baru gagal dimuat setelah offline lalu online sampai app ditutup, ubin yang udah
  tersimpan tetap tampil.
- Order yang COD-nya udah tercatat lalu drivernya hilang tetap punya driver itu, nggak dibalikin
  ke Tersedia. Belum ada alat buat support nyelesaiin order kayak gitu.
- Kalau ada COD yang terus ditolak server, HP itu nggak bisa dipakai akun lain sampai urusannya
  beres lewat support.
- COD yang dicatat buat order yang ternyata udah pindah driver dilaporin ke support lewat email.
  Laporannya nggak dikirim ulang kalau koneksi putus pas itu, dan catatannya di HP ikut kehapus
  pas data lokal dibersihin.
- Kunci GraphHopper ikut di APK. Harusnya rute lewat backend.
- Daftar jadi driver terbuka buat siapa aja, token berlaku 30 hari tanpa diperpanjang otomatis,
  dan percobaan login belum dibatasi.
- Tes e2e jalan di database pengembangan, belum ada database tes sendiri.
- Field `*Cents` isinya rupiah utuh, dan status `ASSIGNED` artinya ada di daftar Tersedia tapi
  belum ada driver. Dua-duanya sisa desain awal, namanya belum diganti.
