import { readFileSync } from 'node:fs';

const packageJson = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const ref = process.env.GITHUB_REF_NAME ?? process.argv[2];

if (!ref) {
  console.error('Missing tag name. Pass vX.Y.Z or set GITHUB_REF_NAME.');
  process.exit(1);
}

const expectedTag = `v${packageJson.version}`;

if (ref !== expectedTag) {
  console.error(`Version mismatch: tag ${ref} does not match package version ${expectedTag}.`);
  process.exit(1);
}

console.log(`Version verified: ${ref}`);
