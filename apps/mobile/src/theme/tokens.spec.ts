/**
 * Tes token tema: nilai warna, kunci warna, dan gaya teks.
 *
 * Gaya teks dicek supaya huruf yang dipakai pasti salah satu dari daftar
 * fontFamily, dan tidak ada gaya yang mengandalkan fontWeight.
 */

/// <reference types="node" />
import fs from 'fs';
import path from 'path';

import { fontFamily, motion, palette, themes, type } from './tokens';

const POLA_HEX = /^#([0-9a-f]{6}|[0-9a-f]{8})$/i;

const FOLDER_FONT = path.join(__dirname, '..', '..', 'assets', 'fonts');

describe('token tema', () => {
  it('kedua tema punya nama warna yang sama persis', () => {
    expect(Object.keys(themes.gelap).sort()).toEqual(Object.keys(themes.terang).sort());
  });

  it('jumlah nama warna di tiap tema 62', () => {
    expect(Object.keys(themes.gelap)).toHaveLength(62);
    expect(Object.keys(themes.terang)).toHaveLength(62);
  });

  it('semua nilai warna tema berupa hex 6 atau 8 digit', () => {
    for (const nilai of Object.values(themes.gelap)) {
      expect(nilai).toMatch(POLA_HEX);
    }
    for (const nilai of Object.values(themes.terang)) {
      expect(nilai).toMatch(POLA_HEX);
    }
  });

  it('semua nilai palet berupa hex 6 atau 8 digit', () => {
    for (const nilai of Object.values(palette)) {
      expect(nilai).toMatch(POLA_HEX);
    }
  });

  it('jumlah warna palet 20', () => {
    expect(Object.keys(palette)).toHaveLength(20);
  });

  it('teks tombol nonaktif tema gelap sama dengan warna teks halus', () => {
    expect(themes.gelap.onActionDisabled).toBe(themes.gelap.textSubtle);
  });

  it('teks tombol nonaktif tema terang sama dengan warna teks muted', () => {
    expect(themes.terang.onActionDisabled).toBe(themes.terang.textMuted);
  });

  it('setiap gaya teks memakai fontFamily yang ada di daftar', () => {
    const tersedia = Object.values(fontFamily);
    for (const gaya of Object.values(type)) {
      expect(tersedia).toContain(gaya.fontFamily);
    }
  });

  it('tidak ada gaya teks yang memakai fontWeight', () => {
    for (const gaya of Object.values(type)) {
      expect('fontWeight' in gaya).toBe(false);
    }
  });

  it('setiap fontFamily punya berkas ttf dengan nama sama', () => {
    const isi = fs.readdirSync(FOLDER_FONT);
    for (const nama of Object.values(fontFamily)) {
      expect(isi).toContain(`${nama}.ttf`);
    }
  });
});

describe('token gerak', () => {
  it('durasi tiap gerakan', () => {
    expect(motion.duration).toEqual({
      press: 120,
      release: 420,
      sapuMasuk: 140,
      sapuKeluar: 240,
      enter: 380,
      exit: 260,
      shift: 300,
      gantiForm: 200,
      panelTurun: 560,
      fadeIn: 180,
      fadeOut: 120,
      pudarPelan: 300,
      tabIndicator: 420,
      drawLine: 320,
      gambarRute: 600,
      rollNumber: 400,
      fieldShake: 300,
      holdDone: 700,
      highlight: 1400,
      motorStep: 900,
      motorPergi: 450,
      tepiKolom: 180,
      tandaBenar: 260,
      lambai: 2400,
      anggukBadan: 600,
      ayunHelm: 1000,
      angguk: 380,
      goyang: 900,
      lembarNaik: 420,
      cincin: 520,
      pinJatuh: 460,
      stempel: 420,
      dentum: 260,
      cetak: 640,
    });
  });

  it('jarak lembar saat naik', () => {
    expect(motion.jarakLembarNaik).toBe(56);
  });

  it('jeda antarbaris dan batas jeda', () => {
    expect(motion.stagger).toEqual({ enter: 50, exit: 25, maxDelay: 350 });
  });

  it('titik kurva tiap gerakan', () => {
    expect(motion.curve.standard).toEqual([0.22, 1, 0.36, 1]);
    expect(motion.curve.exit).toEqual([0.64, 0, 0.78, 0]);
    expect(motion.curve.motor).toEqual([0.45, 0, 0.2, 1]);
    expect(motion.curve.pantul).toEqual([0.34, 1.56, 0.64, 1]);
    expect(motion.curve.bolakBalik).toEqual([0.42, 0, 0.58, 1]);
    expect(motion.curve.ayun).toEqual([0.33, 0, 0.4, 1]);
  });

  it('skala ditekan, jarak goyang, dan panjang jendela awal', () => {
    expect(motion.pressScale).toBe(0.95);
    expect(motion.pressDrop).toBe(1);
    expect(motion.shakeDistance).toBe(6);
    expect(motion.initialWindow).toBe(500);
  });

  it('warna tekan baru ada di kedua tema', () => {
    expect(themes.gelap.pressShade).toBe('#00000026');
    expect(themes.terang.pressShade).toBe('#00000026');
  });
});
