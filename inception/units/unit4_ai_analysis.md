# Unit 4: AI Analysis Service (AI 分析服务)

## 单元概述
独立的 AI 分析服务，负责解析用户自然语言输入，提取数据字段需求。

## 职责范围
- 本地 LLM 模型集成（qwen2.5-coder:7b）
- 自然语言解析
- 字段关键词提取
- 意图识别
- 多模型支持扩展

## 用户故事

---

### US-005: AI 语义分析用户请求
**作为** 系统  
**我希望** 使用 AI 模型分析用户的自然语言请求  
**以便** 准确识别用户需要的字段

**验收标准：**
- [ ] 集成本地 qwen2.5-coder:7b 模型（通过 Ollama）
- [ ] 支持配置切换其他模型：
  - OpenAI GPT-4 / GPT-3.5
  - Claude
  - 其他 Ollama 支持的模型
- [ ] 解析用户自然语言输入
- [ ] 提取字段关键词列表
- [ ] 识别用户意图类型：
  - 数据查询
  - 字段搜索
  - 报告生成
- [ ] 返回结构化的分析结果
- [ ] 支持中文和英文输入
- [ ] 响应时间 < 5 秒
- [ ] 处理模型不可用的降级方案

**分析流程：**
1. 接收用户原始输入文本
2. 预处理文本（清理、标准化）
3. 构建 Prompt 发送给 LLM
4. 解析 LLM 返回结果
5. 提取字段关键词和意图
6. 返回结构化结果

**Prompt 设计示例：**
```
你是一个 Power BI 数据分析助手。请分析用户的数据需求，提取他们想要查询的字段。

用户输入："{user_input}"

请以 JSON 格式返回：
{
  "intent": "query|search|export",
  "keywords": ["字段1", "字段2"],
  "filters": [],
  "aggregations": [],
  "confidence": 0.95
}
```

---

## API 端点

### POST /analyze
分析用户自然语言输入

**Request:**
```json
{
  "text": "我需要查看销售额、产品名称和销售日期",
  "language": "zh",
  "context": {
    "workspaceId": "workspace-uuid",
    "availableFields": ["SalesAmount", "ProductName", "Date", "Region"]
  }
}
```

**Response:**
```json
{
  "success": true,
  "analysis": {
    "intent": "query",
    "inputClarity": "fuzzy",
    "keywords": [
      {
        "original": "销售额",
        "normalized": "SalesAmount",
        "confidence": 0.95,
        "type": "measure",
        "reason": "直接匹配用户输入"
      },
      {
        "original": "产品名称",
        "normalized": "ProductName",
        "confidence": 0.92,
        "type": "dimension",
        "reason": "直接匹配用户输入"
      },
      {
        "original": "销售日期",
        "normalized": "Date",
        "confidence": 0.88,
        "type": "dimension",
        "reason": "语义相关：销售日期 → Date"
      }
    ],
    "expandedKeywords": [
      {
        "keyword": "Revenue",
        "confidence": 0.75,
        "type": "measure",
        "reason": "语义扩展：销售额的英文同义词"
      },
      {
        "keyword": "OrderDate",
        "confidence": 0.70,
        "type": "dimension",
        "reason": "语义扩展：可能相关的日期字段"
      }
    ],
    "filters": [],
    "aggregations": [],
    "rawResponse": "..."
  },
  "model": "qwen2.5-coder:7b",
  "processingTime": 1234
}
```

### GET /models
获取可用的 AI 模型列表

**Response:**
```json
{
  "models": [
    {
      "id": "qwen2.5-coder:7b",
      "name": "Qwen 2.5 Coder 7B",
      "provider": "ollama",
      "status": "available",
      "isDefault": true
    },
    {
      "id": "gpt-4",
      "name": "GPT-4",
      "provider": "openai",
      "status": "configured",
      "isDefault": false
    }
  ],
  "currentModel": "qwen2.5-coder:7b"
}
```

### PUT /models/current
切换当前使用的模型

**Request:**
```json
{
  "modelId": "gpt-4"
}
```

**Response:**
```json
{
  "success": true,
  "currentModel": "gpt-4"
}
```

### GET /health
健康检查（包括模型可用性）

**Response:**
```json
{
  "status": "healthy",
  "model": {
    "id": "qwen2.5-coder:7b",
    "status": "available",
    "responseTime": 500
  }
}
```

---

## 技术约束
- Node.js + Express
- Ollama API（本地 LLM）
- OpenAI SDK（可选扩展）
- Anthropic SDK（可选扩展）

## 依赖服务
- Ollama（本地运行）
- OpenAI API（可选）
- Claude API（可选）

## 对外暴露
- REST API 端点供 Chrome Extension 和 Power BI Integration Service 调用

## 降级策略
当 AI 模型不可用时：
1. 尝试切换到备用模型
2. 如果所有模型不可用，返回简单的关键词分词结果
3. 通知用户当前为降级模式
