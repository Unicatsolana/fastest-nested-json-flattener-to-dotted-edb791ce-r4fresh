# JsonFlattener r4 fresh-build — NOTES (prompt pertama builder)

Bounty: u-bryanphan-fastest-nested-json-flattener-to-dotted-edb791ce, paid 3, tutup 19 Des 11:00 WIB.
Dibaca sebelum build: https://make.fun/skill.md (v1.5.386), RULES.txt + competition.yaml kit dua kali.
Folder ini baru dan kosong saat mulai; tidak ada entry lama dibuka/dibaca/ditiru. Semua file ditulis dari nol di sesi ini.
BUILD SAJA: tidak submit, tidak prepare, tidak push. Board r3 belum terbaca.

## Scoring RULES.txt (verbatim)

## How entries are scored: Fastest

make.fun wrote hidden tests from the brief and sealed them for this bounty alone. Each entry runs once per test case: it reads the case from /input/<id>.in and writes its answer to /output/<id>.out within the case's time cap. The dev phase runs the public examples; the final phase runs the hidden tests.

An entry must pass every hidden test written from this brief; among those that do, the least CPU time over repeated timed runs, net of the null-entry control (a do-nothing entry timed beside them), wins, in one language, and a later entry passes an earlier entry only if faster at 95% confidence.

Every entry is in one language with a repo of at most 1 MiB, to bound lookup tables.

Each entrant's latest entry counts, or the one it picked before the deadline.

## Tipe penilaian

- Gate dulu: lulus SEMUA hidden test (10 test, ~16.000 row, 0,4–2,7 MB, cap 1,5 dtk/test) byte-for-byte. Satu gagal = di bawah semua yang lulus, tanpa prize.
- Di antara yang lulus: CPU time terkecil (user+system, semua thread), trimmed mean run berulang, net null-entry control. Bukan wall, bukan skor lokal.
- Dev board = 5 contoh publik (termasuk practice 0,8 MB/±900 kolom, lebih berat dari hidden mana pun menurut RULES), cpu_us provisional, bukan penentu tempat final. Final = hidden.
- Entry terakhir yang dihitung. Repo maks 1 MiB, main.ts di root, Node 22, stdlib saja, 1 CPU/1024 MB, baca /input/<id>.in (atau MAKEFUN_INPUT_DIR), tulis /output/<id>.out (atau MAKEFUN_OUTPUT_DIR).

## Board server (satu-satunya ukuran, 18 Des ~07:30 WIB)

- Leader 43,2 ms. Cutoff paid rank 3: 59,6 ms. Entry lama kita unranked (cpu kosong, not_timed); r3 accepted saat reset belum tampil di board.
- Target struktur: di bawah leader 43,2 ms, bukan sekadar lewat 59,6 ms. Cutoff naik dekat deadline; margin tipis bukan aman.
- Timing lokal hanya cek valid/relatif antar varian sendiri, bukan klaim rank/gap board.

## Tiga penentu skor terbesar (urut)

1. CPU per sel daun di jalur flatten: ~16.000 row hidden, tiap daun = bangun nama dotted + hash/lookup kolom + konversi sel + cek quoting CSV. Ini kerja yang berulang paling banyak; string dotted yang dibangun ulang tiap row membayar alokasi + hashing nama panjang tiap kali.
2. Render output: tabel sparse lebar (practice ±900 kolom × ±1.000 row, output 1,46 MB; hidden wide ±300 kolom, mixed ±200) — mengisi/men-join baris yang mayoritas koma kosong mendominasi byte output. Alokasi array per row + join raksasa sekali vs potongan menentukan GC/CPU.
3. Parse + stringify bawaan: JSON.parse input (0,4–2,7 MB/test) dan JSON.stringify tiap sel array tidak bisa dihindari strukturnya (scanner manual di RULES justru lebih lambat: 0,34–0,35 dtk vs referensi parse 0,24; null-proto + tulis potongan 0,20 tercepat yang disebut). Jadi menang di sekitar parse: jangan tambah kerja JS per token yang sudah dikerjakan native.

## Bedah leader/cutoff

- Gap cutoff→leader = 16,4 ms (leader 27% di bawah cutoff). Entry gaya referensi (JSON.parse, rekursi ke Map per row, stringify array, regex quoting) menurut RULES bukan yang tercepat; varian null-proto object + tulis output potongan mengalahkannya ±17% di mesin tes mereka. Leader 43,2 ms masuk akal sebagai gaya itu atau lebih ramping; mengejarnya butuh potong kerja per sel, bukan tweak konstanta.
- Karena final hidden (bukan practice), struktur harus menang di semua bentuk: log 5.000 row pendek, sparse lebar, array-heavy, nesting dalam 32 level, key-order, long values, mixed shapes, numbers, users, text penuh quoting. Optimasi yang hanya menang di practice tapi kalah di log/text tidak cukup.

## Satu perubahan struktur menyerang bottleneck terbesar

Trie jalur (path trie) menggantikan pembangunan nama dotted per daun: tiap segmen key menunjuk node anak lewat dictionary null-prototype berkunci segmen pendek itu saja (key hasil JSON.parse ter-internalize, hash-nya ter-cache), dan node daun menyimpan indeks kolomnya. Nama dotted penuh hanya dibangun SEKALI saat jalur pertama kali terlihat (untuk daftar kolom + resolusi tabrakan key "a.b" vs nested a.b lewat dictionary nama penuh). Sesudah itu tiap daun = satu lookup segmen pendek + push (indeks, sel) ke dua array datar global, tanpa concat string, tanpa hash nama panjang, tanpa Map/objek per row. Render memakai scratch array baris yang dipakai ulang (reset hanya sel tersentuh) + join native, output diakumulasi per potongan dan ditulis sekali-sekali, bukan satu string raksasa dan bukan write per baris.
