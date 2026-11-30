#!/usr/bin/env node
/**
 * Quiz Akademisi'ni Tavriko'nun /akademi yoluna derler.
 *
 * Akademi ayrı bir depoda (quizakademi) geliştirilir; bu betik o depoyu
 * Vite ile `/akademi/` tabanına derleyip çıktıyı `client/public/academy`
 * klasörüne kopyalar. `expo export` public klasörünü olduğu gibi dist'e
 * taşıdığı için sonuç Tavriko ile aynı origin'de yayınlanır ve oyuncunun
 * oturumu/cüzdanı ek giriş gerektirmeden Akademi'de görünür.
 *
 * Kullanım:
 *   node scripts/build-academy.mjs [--source ../quizakademi]
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const sourceFlag = args.indexOf('--source');
const source = path.resolve(
  sourceFlag >= 0 && args[sourceFlag + 1] ? args[sourceFlag + 1] : path.join('..', 'quizakademi'),
);
const target = path.resolve('client', 'public', 'academy');

if (!existsSync(path.join(source, 'package.json'))) {
  console.error(`Quiz Akademisi kaynağı bulunamadı: ${source}`);
  process.exit(1);
}

console.log(`Akademi derleniyor: ${source}`);
execFileSync('npx', ['vite', 'build', '--base=/akademi/'], { cwd: source, stdio: 'inherit' });

const dist = path.join(source, 'dist');
if (!existsSync(path.join(dist, 'index.html'))) {
  console.error('Akademi derlemesi index.html üretmedi.');
  process.exit(1);
}

rmSync(target, { recursive: true, force: true });
cpSync(dist, target, { recursive: true });
console.log(`Akademi çıktısı kopyalandı: ${target}`);
