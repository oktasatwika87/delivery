/**
 * Tes huruf peta: alamat huruf, berkas huruf, dan daftarnya di proyek iOS.
 *
 * Hurufnya ikut di app. Kalau berkasnya hilang, MapLibre tidak menggambar ubin
 * yang ada tulisannya sama sekali, termasuk jalan yang dilalui rute.
 */

/// <reference types="node" />
import fs from 'fs';
import path from 'path';

import { alamatHuruf, HURUF_PETA } from './hurufPeta';

const FOLDER_HURUF = path.join(__dirname, '..', '..', '..', 'assets', 'huruf-peta');
const FOLDER_CUSTOM = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'android',
  'app',
  'src',
  'main',
  'assets',
  'custom',
);
const BERKAS_PROYEK = path.join(
  __dirname,
  '..',
  '..',
  '..',
  'ios',
  'DeliveryMobile.xcodeproj',
  'project.pbxproj',
);
const ID_FASE_RESOURCES = '13B07F8E1A680F5B00A75B9A';

describe('huruf peta', () => {
  test('alamat huruf beda antara android dan ios', () => {
    expect(alamatHuruf('android')).toBe('asset://custom/{fontstack}.pbf');
    expect(alamatHuruf('ios')).toBe('asset://{fontstack}.pbf');
  });

  test('tiap huruf punya berkas di folder huruf peta', () => {
    const isi = fs.readdirSync(FOLDER_HURUF);
    for (const nama of Object.values(HURUF_PETA)) {
      expect(isi).toContain(`${nama}.pbf`);
    }
  });

  test('salinan huruf di android sama persis isinya', () => {
    for (const nama of Object.values(HURUF_PETA)) {
      const asli = fs.readFileSync(path.join(FOLDER_HURUF, `${nama}.pbf`));
      const salinan = fs.readFileSync(path.join(FOLDER_CUSTOM, `${nama}.pbf`));
      expect(salinan.equals(asli)).toBe(true);
    }
  });

  test('tiap huruf terdaftar di fase resources proyek ios', () => {
    const isiProyek = fs.readFileSync(BERKAS_PROYEK, 'utf8');
    const awal = isiProyek.indexOf(`${ID_FASE_RESOURCES} /* Resources */ = {`);
    expect(awal).toBeGreaterThan(-1);
    const akhir = isiProyek.indexOf('};', awal);
    const fase = isiProyek.slice(awal, akhir);

    for (const nama of Object.values(HURUF_PETA)) {
      expect(fase).toContain(`${nama}.pbf in Resources`);
    }
  });
});
