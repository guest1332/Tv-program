import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { buildVerifiedSchedule } from '../scheduleFetcher.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  const outPath = path.resolve(__dirname, '../public/schedule.json');
  console.log('Načítavam overený 7-dňový SK & CZ TV program...');
  const payload = await buildVerifiedSchedule();

  if (payload.weeklyHighlights.totalBroadcasts === 0) {
    throw new Error('Nepodarilo sa načítať žiadne relácie z externých zdrojov.');
  }

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(payload), 'utf8');
  console.log(
    `Uložené: ${outPath} (${payload.channels.length} staníc, ${payload.weeklyHighlights.totalBroadcasts} relácií, ${payload.generatedAtCet})`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
