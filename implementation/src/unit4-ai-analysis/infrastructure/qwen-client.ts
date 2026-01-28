/**
 * Qwen API Client
 * 通过 DashScope API 调用阿里云 Qwen 大模型
 */

import axios from 'axios';

export interface QwenConfig {
  apiKey: string;
  model?: string;
  baseUrl?: string;
}

export interface QwenMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface QwenResponse {
  output: {
    text?: string;
    choices?: Array<{
      message: {
        role: string;
        content: string;
      };
    }>;
  };
  usage: {
    input_tokens: number;
    output_tokens: number;
  };
  request_id: string;
}

export class QwenClient {
  private apiKey: string;
  private model: string;
  private baseUrl: string;

  constructor(config: QwenConfig) {
    this.apiKey = config.apiKey;
    this.model = config.model || 'qwen-turbo';
    this.baseUrl = config.baseUrl || 'https://dashscope.aliyuncs.com/api/v1';
    console.log('[QwenClient] Initialized with model:', this.model);
  }

  /**
   * 发送聊天请求
   */
  async chat(messages: QwenMessage[], options?: { temperature?: number }): Promise<string> {
    console.log('[QwenClient] Sending chat request...');
    console.log('[QwenClient] Messages:', JSON.stringify(messages, null, 2));

    try {
      const response = await axios.post<QwenResponse>(
        `${this.baseUrl}/services/aigc/text-generation/generation`,
        {
          model: this.model,
          input: {
            messages,
          },
          parameters: {
            temperature: options?.temperature ?? 0.3,
            result_format: 'message',
          },
        },
        {
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 30000,
        }
      );

      console.log('[QwenClient] Response received, request_id:', response.data.request_id);
      console.log('[QwenClient] Token usage:', response.data.usage);

      // 提取回复内容
      const content = response.data.output.choices?.[0]?.message?.content 
        || response.data.output.text 
        || '';
      
      console.log('[QwenClient] Response content:', content.substring(0, 200) + '...');
      return content;
    } catch (error: any) {
      console.error('[QwenClient] Error:', error.response?.data || error.message);
      throw new Error(`Qwen API 调用失败: ${error.response?.data?.message || error.message}`);
    }
  }

  /**
   * 分析用户输入，提取字段需求
   */
  async analyzeFieldRequest(userInput: string, availableFields?: string[]): Promise<any> {
    console.log('[QwenClient] Analyzing field request:', userInput);

    const systemPrompt = `你是一个 Power BI 数据分析助手。请分析用户的数据需求，提取他们想要查询的字段。

请以 JSON 格式返回，格式如下：
{
  "intent": "query|search|export",
  "keywords": [
    {
      "original": "用户原始表达",
      "normalized": "标准化字段名（英文）",
      "confidence": 0.95,
      "type": "measure|dimension|filter",
      "reason": "匹配理由"
    }
  ],
  "inputClarity": "precise|fuzzy"
}

注意：
1. 尽量将用户表达映射到标准字段名
2. confidence 表示匹配的置信度（0-1）
3. type: measure 表示度量值（如销售额、数量），dimension 表示维度（如产品、日期、客户）
4. 如果用户表达模糊，inputClarity 设为 "fuzzy"
5. 只返回 JSON，不要其他内容`;

    const userPrompt = availableFields?.length 
      ? `用户输入：${userInput}\n\n可用字段参考：${availableFields.join(', ')}`
      : `用户输入：${userInput}`;

    const messages: QwenMessage[] = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ];

    const response = await this.chat(messages, { temperature: 0.3 });

    // 解析 JSON 响应
    try {
      // 尝试提取 JSON
      const jsonMatch = response.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        console.log('[QwenClient] Parsed response:', parsed);
        return parsed;
      }
      throw new Error('No JSON found in response');
    } catch (parseError) {
      console.error('[QwenClient] JSON parse error:', parseError);
      // 返回降级结果
      return {
        intent: 'query',
        keywords: [{
          original: userInput,
          normalized: userInput,
          confidence: 0.5,
          type: 'unknown',
          reason: 'AI 解析失败，使用原始输入',
        }],
        inputClarity: 'fuzzy',
      };
    }
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<{ status: string; responseTime: number }> {
    console.log('[QwenClient] Health check...');
    const startTime = Date.now();
    
    try {
      await this.chat([{ role: 'user', content: 'ping' }]);
      const responseTime = Date.now() - startTime;
      console.log('[QwenClient] Health check passed, responseTime:', responseTime);
      return { status: 'healthy', responseTime };
    } catch (error) {
      console.error('[QwenClient] Health check failed:', error);
      return { status: 'unhealthy', responseTime: Date.now() - startTime };
    }
  }
}
