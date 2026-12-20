// Data survei periode 2025 Semester 2 (hanya instrumen Guru versi 2025).
// Sama dengan pandai-besi2.vercel.app (dicek 20 Desember 2026).
//
// CARA UPDATE: isi JUMLAH responden yang memilih tiap opsi (angka dari ringkasan
// Google Form). Persentase dihitung otomatis. Opsi yang tidak diisi (di sini:
// percayaDiri, keToilet, ikutiAturan) tidak ditampilkan di chart.

import { buatData2025 } from "./instrumen-2025";

export const DATA_2025_S2 = buatData2025({
  totalResponden: 76,
  sebaranKelas: [
    { kelas: "GURU (Tidak Ditentukan)", jumlah: 62 },
    { kelas: "Kelas 1", jumlah: 2 },
    { kelas: "Kelas 2", jumlah: 4 },
    { kelas: "Kelas 3", jumlah: 1 },
    { kelas: "PJOK", jumlah: 1 },
    { kelas: "Agama", jumlah: 1 },
    { kelas: "Kepala Sekolah", jumlah: 5 },
  ],
  regulasi: { uu20: 51, uu8: 46, permen48: 56, perda4: 34, pergub40: 48 },
  skill: { mengenali: 62, penanganan: 54, strategi: 51, pembelajaran: 51, penilaian: 41 },
  kemampuan: {
    wajahSenang: 57,
    dudukTenang: 44,
    temanKelas: 47,
    denganGuru: 52,
    bermainTeman: 62,
    fokusDengar: 37,
    selesaikanTugas: 37,
  },
});
