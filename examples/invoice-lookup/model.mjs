import { createReferences } from '../../dist/index.js';

// A fixed namespace and pre-issued synthetic data. Never generate a new ID on reprint.
export const references = createReferences({ prefix: 'ask', randomLength: 8 });
export const sample = {
  number: 'INV-1042', amount: '$840.00', code: 'ask1am7258vyrxjpch',
  payment: 'https://example.org/pay/1042', contact: 'mailto:billing@example.org'
};

const hints = {
  type: 'Enter a reference.',
  too_long: 'Paste only the reference, without the chat message.',
  case: 'Use either all uppercase or all lowercase letters.',
  format: 'Use ASK1 followed by the code. Group the body in fours with hyphens or omit all hyphens.',
  character: 'Check for spaces or lookalike symbols. Use only the printed ASCII letters and digits.',
  checksum: 'The checksum does not match. Check the characters against the invoice.',
  prefix: 'Use the reference for questions that starts with ASK1.',
  length: 'Check that you copied the entire reference for questions.'
};

export function validate(input) {
  const parsed = references.parse(input);
  if (parsed.ok) return parsed;
  return { ...parsed, hint: hints[parsed.error] ?? 'Check the printed code and try again.' };
}
