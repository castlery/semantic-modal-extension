import { v4 as uuidv4 } from 'uuid';
import { distance } from 'fastest-levenshtein';
import { Field } from '../entities/field';
import { FieldMatch, createFieldMatch } from '../entities/field-match';
import { createFieldReference } from '../value-objects/field-reference';
import { createMatchScore, RecommendLevel } from '../value-objects/match-score';

export interface SearchRequest {
  keywords: string[];
  expandedKeywords?: Array<{
    keyword: string;
    confidence: number;
    reason: string;
  }>;
  matchType: 'exact' | 'fuzzy';
}

export interface SearchResult {
  fields: FieldMatch[];
  recommendations: {
    high: string[];
    medium: string[];
    low: string[];
  };
  duplicateGroups: Array<{
    keyword: string;
    fieldIds: string[];
  }>;
}

export class FieldMatchingService {
  /**
   * 搜索匹配的字段
   */
  searchFields(allFields: Field[], request: SearchRequest): SearchResult {
    const matches: FieldMatch[] = [];
    const fieldNameCount: Map<string, string[]> = new Map();

    for (const keyword of request.keywords) {
      for (const field of allFields) {
        const score = this.calculateMatchScore(field, keyword, request);
        
        if (score > 0.3) {
          const matchId = uuidv4();
          const reason = this.generateReason(field, keyword, score, request);
          
          const match = createFieldMatch({
            matchId,
            fieldReference: createFieldReference(
              field.datasetId,
              field.tableName,
              field.fieldName
            ),
            fieldName: field.fieldName,
            displayName: field.displayName,
            dataType: field.dataType,
            tableName: field.tableName,
            datasetName: field.datasetName,
            description: field.description,
            matchScore: createMatchScore(score),
            recommendReason: reason,
          });
          
          matches.push(match);
          
          // 记录字段名出现次数，用于检测重复
          const key = field.fieldName.toLowerCase();
          if (!fieldNameCount.has(key)) {
            fieldNameCount.set(key, []);
          }
          fieldNameCount.get(key)!.push(matchId);
        }
      }
    }

    // 标记重复字段
    this.markDuplicates(matches, fieldNameCount);

    // 去重并排序
    const uniqueMatches = this.deduplicateAndSort(matches);

    // 分组推荐
    const recommendations = this.groupByRecommendLevel(uniqueMatches);

    // 生成重复组
    const duplicateGroups = this.generateDuplicateGroups(fieldNameCount);

    return {
      fields: uniqueMatches,
      recommendations,
      duplicateGroups,
    };
  }

  /**
   * 计算匹配分数
   */
  private calculateMatchScore(
    field: Field,
    keyword: string,
    request: SearchRequest
  ): number {
    const fieldNameLower = field.fieldName.toLowerCase();
    const displayNameLower = field.displayName.toLowerCase();
    const keywordLower = keyword.toLowerCase();

    // 1. 精确匹配 (权重: 1.0)
    if (fieldNameLower === keywordLower || displayNameLower === keywordLower) {
      return 1.0;
    }

    // 2. 包含匹配 (权重: 0.85)
    if (fieldNameLower.includes(keywordLower) || displayNameLower.includes(keywordLower)) {
      return 0.85;
    }

    // 3. 模糊匹配 (基于 Levenshtein 距离)
    if (request.matchType === 'fuzzy') {
      const fieldDistance = distance(fieldNameLower, keywordLower);
      const displayDistance = distance(displayNameLower, keywordLower);
      const minDistance = Math.min(fieldDistance, displayDistance);
      const maxLen = Math.max(
        fieldNameLower.length,
        displayNameLower.length,
        keywordLower.length
      );
      const similarity = 1 - minDistance / maxLen;
      
      if (similarity > 0.6) {
        return similarity * 0.8; // 模糊匹配最高 0.8
      }
    }

    // 4. AI 语义匹配
    if (request.expandedKeywords) {
      for (const expanded of request.expandedKeywords) {
        const expandedLower = expanded.keyword.toLowerCase();
        if (fieldNameLower === expandedLower || displayNameLower === expandedLower) {
          return expanded.confidence;
        }
        if (fieldNameLower.includes(expandedLower) || displayNameLower.includes(expandedLower)) {
          return expanded.confidence * 0.9;
        }
      }
    }

    return 0;
  }

  /**
   * 生成推荐理由
   */
  private generateReason(
    field: Field,
    keyword: string,
    score: number,
    request: SearchRequest
  ): string {
    if (score === 1.0) {
      return `精确匹配用户输入 "${keyword}"`;
    }
    if (score >= 0.85) {
      return `字段名包含 "${keyword}"`;
    }
    if (score >= 0.6) {
      return `与 "${keyword}" 名称相似`;
    }
    
    // 检查是否来自 AI 扩展
    if (request.expandedKeywords) {
      for (const expanded of request.expandedKeywords) {
        if (field.fieldName.toLowerCase().includes(expanded.keyword.toLowerCase())) {
          return expanded.reason;
        }
      }
    }
    
    return `可能与 "${keyword}" 相关`;
  }

  /**
   * 标记重复字段
   */
  private markDuplicates(
    matches: FieldMatch[],
    fieldNameCount: Map<string, string[]>
  ): void {
    for (const match of matches) {
      const key = match.fieldName.toLowerCase();
      const ids = fieldNameCount.get(key);
      if (ids && ids.length > 1) {
        match.isDuplicate = true;
      }
    }
  }

  /**
   * 去重并排序
   */
  private deduplicateAndSort(matches: FieldMatch[]): FieldMatch[] {
    // 按 fieldReference 去重，保留分数最高的
    const uniqueMap = new Map<string, FieldMatch>();
    
    for (const match of matches) {
      const key = `${match.fieldReference.datasetId}.${match.fieldReference.tableName}.${match.fieldReference.fieldName}`;
      const existing = uniqueMap.get(key);
      
      if (!existing || match.matchScore.value > existing.matchScore.value) {
        uniqueMap.set(key, match);
      }
    }
    
    // 按分数降序排序
    return Array.from(uniqueMap.values()).sort(
      (a, b) => b.matchScore.value - a.matchScore.value
    );
  }

  /**
   * 按推荐级别分组
   */
  private groupByRecommendLevel(matches: FieldMatch[]): {
    high: string[];
    medium: string[];
    low: string[];
  } {
    const result = { high: [] as string[], medium: [] as string[], low: [] as string[] };
    
    for (const match of matches) {
      result[match.recommendLevel].push(match.matchId);
    }
    
    return result;
  }

  /**
   * 生成重复组
   */
  private generateDuplicateGroups(
    fieldNameCount: Map<string, string[]>
  ): Array<{ keyword: string; fieldIds: string[] }> {
    const groups: Array<{ keyword: string; fieldIds: string[] }> = [];
    
    for (const [keyword, fieldIds] of fieldNameCount) {
      if (fieldIds.length > 1) {
        groups.push({ keyword, fieldIds });
      }
    }
    
    return groups;
  }
}
