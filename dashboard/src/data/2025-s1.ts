// Data survei periode 2025 Semester 1 (hanya instrumen Guru versi 2025).
// Sama dengan pandai-besi2.vercel.app (dicek 20 Desember 2026).
//
// CARA UPDATE: isi JUMLAH responden yang memilih tiap opsi (angka dari ringkasan
// Google Form). Persentase dihitung otomatis. Teks tiap opsi ada di
// instrumen-2025.ts (REGULASI, SKILL_GURU, KEMAMPUAN_PDBK).

import { buatData2025 } from "./instrumen-2025";

export const DATA_2025_S1 = buatData2025({
  totalResponden: 17,
  sebaranKelas: [
    { kelas: "Kelas 1", jumlah: 4 },
    { kelas: "Kelas 2", jumlah: 3 },
    { kelas: "Kelas 3", jumlah: 2 },
    { kelas: "Kelas 4", jumlah: 2 },
    { kelas: "Kelas 5", jumlah: 2 },
    { kelas: "Kelas 6", jumlah: 4 },
  ],
  regulasi: { uu20: 6, uu8: 8, permen48: 6, perda4: 6, pergub40: 8 },
  skill: { mengenali: 15, penanganan: 11, strategi: 9, pembelajaran: 9, penilaian: 9 },
  kemampuan: {
    wajahSenang: 16,
    percayaDiri: 13,
    dudukTenang: 12,
    temanKelas: 15,
    denganGuru: 13,
    keToilet: 9,
    bermainTeman: 11,
    fokusDengar: 8,
    selesaikanTugas: 12,
    ikutiAturan: 12,
  },
});
