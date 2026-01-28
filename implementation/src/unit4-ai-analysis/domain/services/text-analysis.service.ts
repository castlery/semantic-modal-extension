import { v4 as uuidv4 } from 'uuid';
import { InputText, createInputText } from '../value-objects/input-text';
import { Intent, InputClarity, createIntent } from '../value-objects/intent';
import { 
  ExtractedKeyword, 
  ExpandedKeyword,
  createExtractedKeyword,
  createExpandedKeyword,
  KeywordType 
} from '../entities/extracted-keyword';
import { AnalysisResult, createAnalysisResult } from '../entities/analysis-result';

export interface AnalysisContext {
  workspaceId?: string;
  availableFields?: string[];
}

export interface AnalysisRequest {
  text: string;
  language?: 'zh' | 'en';
  context?: AnalysisContext;
}

/**
 * 文本分析服务
 * 简化版本：使用规则匹配代替 LLM 调用
 */
export class TextAnalysisService {
  // 中文关键词映射
  private zhKeywordMap: Map<string, { normalized: string; type: KeywordType }> = new Map([
    ['销售额', { normalized: 'SalesAmount', type: 'measure' }],
    ['销售', { normalized: 'Sales', type: 'measure' }],
    ['金额', { normalized: 'Amount', type: 'measure' }],
    ['数量', { normalized: 'Quantity', type: 'measure' }],
    ['产品', { normalized: 'Product', type: 'dimension' }],
    ['产品名称', { normalized: 'ProductName', type: 'dimension' }],
    ['类别', { normalized: 'Category', type: 'dimension' }],
    ['日期', { normalized: 'Date', type: 'dimension' }],
    ['订单日期', { normalized: 'OrderDate', type: 'dimension' }],
    ['客户', { normalized: 'Customer', type: 'dimension' }],
    ['客户名称', { normalized: 'CustomerName', type: 'dimension' }],
    ['区域', { normalized: 'Region', type: 'dimension' }],
    ['地区', { normalized: 'Region', type: 'dimension' }],
  ]);

  // 英文关键词映射
  private enKeywordMap: Map<string, { normalized: string; type: KeywordType }> = new Map([
    ['sales', { normalized: 'SalesAmount', type: 'measure' }],
    ['revenue', { normalized: 'SalesAmount', type: 'measure' }],
    ['amount', { normalized: 'Amount', type: 'measure' }],
    ['quantity', { normalized: 'Quantity', type: 'measure' }],
    ['product', { normalized: 'ProductName', type: 'dimension' }],
    ['category', { normalized: 'Category', type: 'dimension' }],
    ['date', { normalized: 'Date', type: 'dimension' }],
    ['customer', { normalized: 'CustomerName', type: 'dimension' }],
    ['region', { normalized: 'Region', type: 'dimension' }],
  ]);

  // 同义词扩展
  private synonyms: Map<string, string[]> = new Map([
    ['SalesAmount', ['Revenue', 'Income', '收入', '营收']],
    ['Quantity', ['Count', 'Number', '数目']],
    ['ProductName', ['Product', 'Item', '商品']],
    ['CustomerName', ['Client', 'Buyer', '买家']],
    ['Region', ['Area', 'Territory', '地域']],
  ]);

  /**
   * 分析用户输入
   */
  analyze(request: AnalysisRequest): AnalysisResult {
    const startTime = Date.now();
    const analysisId = uuidv4();

    // 1. 预处理输入
    const inputText = createInputText(request.text, request.language);

    // 2. 提取关键词
    const keywords = this.extractKeywords(inputText, request.context);

    // 3. 判断意图
    const intent = this.determineIntent(inputText, keywords);

    // 4. 判断明确程度
    const inputClarity = this.determineClarity(keywords, inputText);

    // 5. 扩展关键词（如果模糊）
    const expandedKeywords = inputClarity === 'fuzzy' 
      ? this.expandKeywords(keywords, inputText.language)
      : [];

    const processingTime = Date.now() - startTime;

    return createAnalysisResult({
      analysisId,
      intent,
      inputClarity,
      keywords,
      expandedKeywords,
      modelUsed: 'rule-based',  // 简化版本使用规则匹配
      processingTime,
      degraded: false,
    });
  }

  /**
   * 提取关键词
   */
  private extractKeywords(
    inputText: InputText,
    context?: AnalysisContext
  ): ExtractedKeyword[] {
    const keywords: ExtractedKeyword[] = [];
    const text = inputText.cleanedText.toLowerCase();
    const keywordMap = inputText.language === 'zh' ? this.zhKeywordMap : this.enKeywordMap;

    // 遍历关键词映射
    for (const [keyword, mapping] of keywordMap) {
      if (text.includes(keyword.toLowerCase())) {
        // 检查是否在可用字段中
        let confidence = 0.8;
        if (context?.availableFields) {
          const hasMatch = context.availableFields.some(
            f => f.toLowerCase().includes(mapping.normalized.toLowerCase())
          );
          confidence = hasMatch ? 0.95 : 0.7;
        }

        keywords.push(createExtractedKeyword({
          original: keyword,
          normalized: mapping.normalized,
          confidence,
          type: mapping.type,
          reason: `匹配用户输入 "${keyword}"`,
        }));
      }
    }

    // 如果没有匹配到任何关键词，进行简单分词
    if (keywords.length === 0) {
      const tokens = this.simpleTokenize(inputText);
      for (const token of tokens) {
        keywords.push(createExtractedKeyword({
          original: token,
          normalized: token,
          confidence: 0.5,
          type: 'unknown',
          reason: '简单分词提取',
        }));
      }
    }

    return keywords;
  }

  /**
   * 简单分词
   */
  private simpleTokenize(inputText: InputText): string[] {
    const text = inputText.cleanedText;
    
    if (inputText.language === 'zh') {
      // 中文：按标点和空格分割，过滤短词
      return text
        .split(/[，。、；：""''（）\s]+/)
        .filter(t => t.length >= 2);
    } else {
      // 英文：按空格分割，过滤停用词
      const stopwords = ['i', 'want', 'to', 'see', 'show', 'me', 'the', 'and', 'or', 'a', 'an'];
      return text
        .split(/\s+/)
        .filter(t => t.length >= 2 && !stopwords.includes(t.toLowerCase()));
    }
  }

  /**
   * 判断意图
   */
  private determineIntent(inputText: InputText, keywords: ExtractedKeyword[]): Intent {
    const text = inputText.cleanedText.toLowerCase();

    // 检查导出意图
    if (text.includes('导出') || text.includes('下载') || 
        text.includes('export') || text.includes('download')) {
      return createIntent('export', 0.9);
    }

    // 检查搜索意图
    if (text.includes('搜索') || text.includes('查找') ||
        text.includes('search') || text.includes('find')) {
      return createIntent('search', 0.9);
    }

    // 默认为查询意图
    return createIntent('query', 0.8);
  }

  /**
   * 判断明确程度
   */
  private determineClarity(
    keywords: ExtractedKeyword[],
    inputText: InputText
  ): InputClarity {
    if (keywords.length === 0) return 'fuzzy';

    // 计算高置信度关键词比例
    const highConfidenceCount = keywords.filter(k => k.confidence > 0.7).length;
    const ratio = highConfidenceCount / keywords.length;

    return ratio > 0.5 ? 'precise' : 'fuzzy';
  }

  /**
   * 扩展关键词
   */
  private expandKeywords(
    keywords: ExtractedKeyword[],
    language: string
  ): ExpandedKeyword[] {
    const expanded: ExpandedKeyword[] = [];

    for (const keyword of keywords) {
      const synonymList = this.synonyms.get(keyword.normalized);
      
      if (synonymList) {
        for (const synonym of synonymList) {
          expanded.push(createExpandedKeyword({
            keyword: synonym,
            confidence: keyword.confidence * 0.7,
            type: keyword.type,
            reason: `"${keyword.original}" 的同义词/翻译`,
          }));
        }
      }
    }

    return expanded;
  }
}
