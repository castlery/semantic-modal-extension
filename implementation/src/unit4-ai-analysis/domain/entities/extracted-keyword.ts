export type KeywordType = 'measure' | 'dimension' | 'filter' | 'unknown';

export interface ExtractedKeyword {
  original: string;
  normalized: string;
  confidence: number;
  type: KeywordType;
  reason: string;
}

export interface ExpandedKeyword {
  keyword: string;
  confidence: number;
  type: KeywordType;
  reason: string;
}

export function createExtractedKeyword(params: {
  original: string;
  normalized: string;
  confidence: number;
  type: KeywordType;
  reason: string;
}): ExtractedKeyword {
  return {
    ...params,
    confidence: Math.max(0, Math.min(1, params.confidence)),
  };
}

export function createExpandedKeyword(params: {
  keyword: string;
  confidence: number;
  type: KeywordType;
  reason: string;
}): ExpandedKeyword {
  return {
    ...params,
    confidence: Math.max(0, Math.min(1, params.confidence)),
  };
}
