// Data survei periode 2026 Semester 1 (4 instrumen).
//
// SUMBER: disamakan dengan pandai-besi2.vercel.app/statistik (snapshot di
// database pandai-besi2, diambil 20 Desember 2026). Teks jawaban sama persis;
// nama anak di testimoni disensor menjadi "*****".
// Catatan: pandai-besi2 menyimpan Orang Tua & Peserta Didik sebagai persen,
// jadi angka `jumlah` di dua bagian itu adalah jumlah responden yang
// menghasilkan persen tsb (mis. 14 dari 22 = 64%).
//
// CARA UPDATE: ubah angka/teks di bawah, lalu commit & push (Vercel otomatis
// deploy ulang). Persentase, urutan, dan label pendek dihitung otomatis
// (lihat instrumen-2026.ts). Menghitung ulang dari jawaban Form
// (`npm run data:sheet -- --periode 2026-s1 --dari-folder …`) menulis ulang
// seluruh file: dua angka berubah 9 → 8 dan teks yang sudah dirapikan kembali
// ke teks mentah Form. Lihat DOKUMENTASI-DATA.md, "Catatan 2026 S1".

import { buatData2026 } from "./instrumen-2026";

export const DATA_2026_S1 = buatData2026({
  guru: {
    totalResponden: 14,
    sebaranKelas: [
      { kelas: "Kelas 1", jumlah: 4 },
      { kelas: "Kelas 2", jumlah: 2 },
      { kelas: "Kelas 3", jumlah: 2 },
      { kelas: "Kelas 5", jumlah: 4 },
      { kelas: "Kelas 6", jumlah: 2 },
    ],
    keterampilan: [
      { opsi: "Saya dapat bekerja sama dengan orang tua dalam mendukung pembelajaran peserta didik", singkat: "Bekerja sama dengan orang tua", jumlah: 9 },
      { opsi: "Saya dapat mengidentifikasi kebutuhan belajar peserta didik berkebutuhan khusus", singkat: "Mengidentifikasi kebutuhan belajar PDBK", jumlah: 7 },
      { opsi: "Saya dapat menyesuaikan pembelajaran sesuai kebutuhan peserta didik", singkat: "Menyesuaikan pembelajaran sesuai kebutuhan", jumlah: 7 },
      { opsi: "Saya dapat menggunakan media pembelajaran yang ramah bagi semua peserta didik", singkat: "Menggunakan media pembelajaran ramah", jumlah: 5 },
      { opsi: "Saya lebih percaya diri mengajar di kelas inklusif", singkat: "Lebih percaya diri mengajar kelas inklusif", jumlah: 2 },
    ],
    kebutuhanPendampingan: [
      "Pengadaan guru psikolog yang bekerja di sekolah dasar secara khusus",
      "Butuh guru pendamping untuk anak ABK",
      "Pendampingan dalam belajar",
      "Perlu pendampingan yang lebih",
      "Pendampingan perilaku dan emosi murid",
      "Guru ABK",
      "Pendampingan untuk murid inklusi",
      "Pendampingan secara khusus oleh guru yang ahli di bidangnya",
      "Adanya guru ABK di sekolah",
      "Pengembangan motivasi",
      "Pendampingan dengan cara perilaku kepada peserta didik, serta waktu yang efektif untuk pendampingan",
      "Pendampingan yang masih dibutuhkan: waktu efektif, mengidentifikasi pemicu perilaku anak, menyusun strategi pencegahan perilaku, memberikan instruksi yang sesuai, serta menentukan penguatan dan respons yang konsisten",
      "Pendampingan yang lebih mendalam tentang karakteristik bagi siswa",
    ],
  },
  kepsek: {
    totalResponden: 2,
    sebaranJenjang: [
      { jenjang: "SD", jumlah: 2 },
    ],
    dampakProgram: [
      { opsi: "Pendampingan membantu sekolah mengidentifikasi kebutuhan peserta didik berkebutuhan khusus", singkat: "Membantu sekolah mengidentifikasi kebutuhan PDBK", jumlah: 2 },
      { opsi: "Guru di sekolah saya lebih siap melayani peserta didik berkebutuhan khusus setelah pendampingan", singkat: "Guru lebih siap melayani PDBK setelah pendampingan", jumlah: 2 },
      { opsi: "Program pendampingan membantu penyusunan program layanan bagi peserta didik berkebutuhan khusus", singkat: "Membantu penyusunan program layanan PDBK", jumlah: 2 },
      { opsi: "Kolaborasi antara sekolah, orang tua, dan pihak pendamping semakin baik", singkat: "Kolaborasi sekolah, orang tua, dan pendamping semakin baik", jumlah: 1 },
      { opsi: "Pendampingan membantu penyelesaian masalah yang dihadapi sekolah terkait pendidikan inklusif", singkat: "Membantu penyelesaian masalah pendidikan inklusif", jumlah: 1 },
    ],
    saran: [
      "Dapat diagendakan sesi pembahasan rutin antara tim psikolog/pakar dari perguruan tinggi, Kepala Sekolah, dan Guru untuk membahas rekomendasi penanganan tiap PDBK.",
      "Program pendampingan sebaiknya dilakukan di awal tahun pelajaran.",
    ],
  },
  ortu: {
    totalResponden: 22,
    manfaat: [
      { opsi: "Guru terbuka untuk berdiskusi tentang kebutuhan anak", singkat: "Guru terbuka untuk berdiskusi tentang kebutuhan anak", jumlah: 14 },
      { opsi: "Anak saya merasa nyaman belajar di sekolah", singkat: "Anak saya merasa nyaman belajar di sekolah", jumlah: 12 },
      { opsi: "Anak saya menunjukkan perkembangan yang positif setelah mendapatkan layanan di sekolah", singkat: "Anak saya menunjukkan perkembangan yang positif", jumlah: 10 },
      { opsi: "Saya merasa dihargai sebagai mitra sekolah dalam mendukung pendidikan anak", singkat: "Saya merasa dihargai sebagai mitra sekolah", jumlah: 10 },
      { opsi: "Komunikasi antara sekolah dan orang tua berjalan dengan baik", singkat: "Komunikasi antara sekolah dan orang tua berjalan baik", jumlah: 10 },
    ],
    testimoni: [
      "Mengikuti pelajaran dengan baik",
      "Sudah bisa nulis, sudah bisa baca sedikit demi sedikit",
      "Jadi lebih berkembang mengikuti ajaran sekolah dan lebih banyak bermain dengan teman-temannya",
      "Anak saya lebih berani dan bisa mengekspresikan dirinya",
      "Diperhatikan dengan baik anak saya",
      "Anak saya tambah baik",
      "Anak saya mendapatkan perkembangan yang positif",
      "Anak saya lebih percaya diri sekarang, tidak banyak diam lagi",
      "***** sudah banyak perubahan, yang tadinya belajar kurang fokus jadi lebih fokus",
      "Sangat senang, guru terlalu membantu anak muridnya",
      "Mau belajar dan mengikuti pelajaran di sekolah",
      "Anak saya tambah pengetahuannya",
      "Ada kemajuan",
      "Lebih banyak belajar di rumah",
      "Lebih mandiri dan bertanggung jawab",
      "Anak masih didampingi guru",
      "Jauh lebih aktif dan lebih giat",
      "Belum ada perkembangan yang terlihat",
      "Anak saya sudah bisa belajar sendiri",
      "Anak bisa lebih dapat memahami apa yang dipelajari",
      "Lebih percaya diri",
      "Mudah dikasih tahu",
    ],
  },
  siswa: {
    totalResponden: 24,
    pengalamanBelajar: [
      { opsi: "Guru membantu saya ketika mengalami kesulitan belajar", singkat: "Guru membantu saya ketika mengalami kesulitan belajar", jumlah: 18 },
      { opsi: "Saya senang belajar di sekolah", singkat: "Saya senang belajar di sekolah", jumlah: 9 },
      { opsi: "Saya lebih percaya diri setelah mengikuti pembelajaran di sekolah", singkat: "Saya lebih percaya diri setelah mengikuti pembelajaran", jumlah: 9 },
      { opsi: "Saya bisa belajar bersama teman-teman dengan nyaman", singkat: "Saya bisa belajar bersama teman-teman dengan nyaman", jumlah: 7 },
      { opsi: "Saya berani bertanya atau menyampaikan pendapat", singkat: "Saya berani bertanya atau menyampaikan pendapat", jumlah: 4 },
    ],
    halDisukai: [
      "belajar, bermain bersama teman",
      "Belajar bersama dan selalu ekskul dengan teman-teman di kelas",
      "Belajar dan bermain sama teman",
      "Banyak teman yang mau berteman",
      "Senang disekolah",
      "Bu guru membantu saya ketika mengalami kesulitan belajar",
      "bermain bersama teman",
      "Dapat makan bergizi gratis",
      "Ada pelajaran tambahan disekolah seperti eskul futsal, saya mengikutinya dan sangat senang",
      "belajar bersama guru dan teman",
      "Bu guru-nya sangat sayang dan peduli sama muridnya",
      "Saya lebih percaya diri setelah mengikuti pembelajaran di sekolah",
      "Olah raga",
      "Pas pelajaran PJOK",
      "Para guru sangat sabar dan teman-teman sangat baik",
      "Belajar",
      "Belajar",
      "Belajar bersama teman disekolah",
      "bisa belajar dengan baik disekolah",
      "Mainbola",
      "bisa bermain dan belajar bersama teman-teman",
      "Menggambar dan mewarnai",
      "dapat belajar dan bermain bersama teman-teman",
      "Belajar",
    ],
  },
});
