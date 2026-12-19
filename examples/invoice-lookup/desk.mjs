// The browser cannot set the demo's signed-in workspace. Scope the search independently
// of the checksum. A real service must authenticate the agent and enforce the same scope.
import { references, sample } from './model.mjs';

const records = [
  { workspace: 'north', ...sample },
  { workspace: 'north', number: 'INV-1043', amount: '$235.00', code: 'ask1tpfqks6sy2nmj9' },
  { workspace: 'south', number: 'INV-1044', amount: '$690.00', code: 'ask1pwe7k9haz5s0hg' }
];

export function lookup(input, workspace) {
  const parsed = references.parse(input);
  if (!parsed.ok) return null;
  const row = records.find(r => r.workspace === workspace && r.code === parsed.id);
  return row ? { number: row.number, amount: row.amount } : null;
}
