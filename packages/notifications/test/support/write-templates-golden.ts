// S13-B3: writes test/fixtures/templates.golden.json from the current templates. Run only on purpose (see templates-golden.ts).
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildTemplatesGolden } from './templates-golden';

const target = fileURLToPath(new URL('../fixtures/templates.golden.json', import.meta.url));
writeFileSync(target, JSON.stringify(buildTemplatesGolden(), null, 2) + '\n', 'utf8');
console.log('wrote ' + target);
