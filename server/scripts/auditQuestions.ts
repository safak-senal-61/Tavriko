/**
 * Soru bankası kalite denetimi.
 *
 *   npx ts-node scripts/auditQuestions.ts                 # yerel (kodla gelen) bankalar
 *   npx ts-node scripts/auditQuestions.ts --db            # + PostgreSQL (DATABASE_URL gerekir), yalnızca rapor
 *   npx ts-node scripts/auditQuestions.ts --db --apply    # başarısız soruları `pending_review` yapar
 *
 * `--apply` doğru cevapları ASLA değiştirmez; yalnızca yayındaki hatalı soruları
 * inceleme durumuna alır ve nedenini `rejectionReason` alanına yazar.
 */
import fs from 'fs';
import path from 'path';
import type { Question } from '@trivia/shared';
import '../src/db/prismaClient'; // döngüsel içe aktarma sırası için önce yüklenmeli
import { QUESTION_BANK } from '../src/db/questionsData';
import { RICH_SEED_BANK } from '../src/ai/evrenLlmGenerator';
import { auditQuestionBank, type BankAudit } from '../src/ai/questionQuality';

type Row = Pick<Question, 'id' | 'text' | 'options' | 'correctOptionId' | 'explanation'>;

function localBanks(): Row[] {
  const rows: Row[] = [...QUESTION_BANK];
  for (const [cat, byDiff] of Object.entries(RICH_SEED_BANK)) {
    for (const [diff, templates] of Object.entries(byDiff)) {
      templates.forEach((t, i) => {
        rows.push({
          id: `rich:${cat}:${diff}:${i}`,
          text: t.text,
          options: t.options.map((text, idx) => ({ id: `opt_${'abcd'[idx]}`, text })),
          correctOptionId: 'opt_a', // şablonlarda ilk şık doğru cevaptır
          explanation: t.exp,
        });
      });
    }
  }
  return rows;
}

function markdown(title: string, a: BankAudit): string {
  const lines = [`## ${title}`, '', `- Toplam: ${a.total}`, `- Yayınlanabilir: ${a.passed} (uyarılı: ${a.warningOnly})`, `- Başarısız: ${a.failed}`];
  lines.push(`- Kopya soru grubu: ${a.duplicateQuestions.length}`, `- Tekrar eden çeldirici seti: ${a.repeatedDistractorSets.length}`);
  lines.push(`- Doğru şık dağılımı: ${JSON.stringify(a.correctPositionCounts)}`, '', '### Sorun kodları', '');
  for (const [k, v] of Object.entries(a.issueCounts).sort((x, y) => y[1] - x[1])) lines.push(`- ${k}: ${v}`);
  lines.push('', '### Aşırı kullanılan çeldiriciler', '');
  for (const d of a.overusedDistractors.slice(0, 20)) lines.push(`- ${d.option}: ${d.count} soru`);
  lines.push('', '### Bulgular (ilk 60)', '');
  for (const f of a.findings.slice(0, 60)) {
    lines.push(`- ${f.id}: ${f.text}  [doğru: ${f.correctAnswer}] [${f.options.join(' | ')}]`);
    for (const i of f.issues) lines.push(`  - ${i.severity.toUpperCase()} ${i.code}: ${i.message}`);
  }
  return lines.join('\n');
}

async function main() {
  const useDb = process.argv.includes('--db');
  const apply = process.argv.includes('--apply');
  const out: string[] = ['# Soru bankası denetim raporu', ''];
  const local = auditQuestionBank(localBanks());
  out.push(markdown('Kodla gelen bankalar (QUESTION_BANK + RICH_SEED_BANK)', local), '');

  if (useDb) {
    const { PrismaClient } = await import('@prisma/client');
    const prisma = new PrismaClient();
    try {
      const rows = (await prisma.question.findMany({ where: { reviewStatus: 'published' } })) as any[];
      const mapped: Row[] = rows.map(r => ({ id: r.id, text: r.text, options: r.options as any, correctOptionId: r.correctOptionId, explanation: r.explanation }));
      const audit = auditQuestionBank(mapped);
      out.push(markdown('Canlı veritabanı (yayınlanmış sorular)', audit), '');
      const failing = audit.findings.filter(f => f.issues.some(i => i.severity === 'error'));
      if (apply) {
        for (const f of failing) {
          await prisma.question.update({
            where: { id: f.id },
            data: { reviewStatus: 'pending_review', rejectionReason: `AUTO-AUDIT: ${f.issues.filter(i => i.severity === 'error').map(i => i.code).join(',')}` },
          });
        }
        out.push(`> ${failing.length} soru \`pending_review\` durumuna alındı.`);
      } else {
        out.push(`> Dry-run: ${failing.length} soru incelemeye alınacaktı (--apply ile uygulanır).`);
      }
    } finally {
      await prisma.$disconnect();
    }
  }

  const file = path.resolve(__dirname, '..', '..', 'docs', 'QUESTION_AUDIT.md');
  fs.writeFileSync(file, out.join('\n'));
  console.log(out.join('\n').slice(0, 6000));
  console.log(`\nRapor yazıldı: ${file}`);
}

main().catch(err => { console.error(err); process.exit(1); });
