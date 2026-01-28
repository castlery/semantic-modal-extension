export type IntentType = 'query' | 'search' | 'export';
export type InputClarity = 'precise' | 'fuzzy';

export interface Intent {
  type: IntentType;
  confidence: number;
}

export function createIntent(type: IntentType, confidence: number): Intent {
  return {
    type,
    confidence: Math.max(0, Math.min(1, confidence)),
  };
}
