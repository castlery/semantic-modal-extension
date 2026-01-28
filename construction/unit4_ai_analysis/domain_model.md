# Unit 4: AI Analysis Service - 领域模型

## 领域概述

AI 分析服务负责解析用户自然语言输入，提取数据字段需求，并提供智能推荐。

---

## 限界上下文 (Bounded Context)

```
┌─────────────────────────────────────────────────────────────────┐
│                   AI Analysis Context                            │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │   Analysis   │  │    Model     │  │    Prompt    │           │
│  │  Aggregate   │  │  Aggregate   │  │  Aggregate   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 聚合 (Aggregates)

### 1. Analysis 聚合

**聚合根：AnalysisRequest**

管理单次用户输入分析的完整过程。

```
AnalysisRequest (聚合根)
    │
    ├── AnalysisId (值对象)
    ├── UserId
    ├── Status (值对象: Pending/Processing/Completed/Failed)
    ├── CreatedAt
    │
    ├── InputText (值对象)
    │       ├── rawText: string
    │       ├── language: enum (zh/en/auto)
    │       └── cleanedText: string
    │
    ├── AnalysisContext (值对象)
    │       ├── workspaceId: string
    │       └── availableFields: string[]
    │
    └── AnalysisResult (实体)
            │
            ├── Intent (值对象)
            │       ├── type: enum (Query/Search/Export)
            │       └── confidence: number
            │
            ├── InputClarity (值对象)
            │       └── level: enum (Precise/Fuzzy)
            │
            ├── ExtractedKeyword[] (实体)
            │       ├── KeywordId
            │       ├── original: string
            │       ├── normalized: string
            │       ├── confidence: number
            │       ├── type: enum (Measure/Dimension/Filter)
            │       └── reason: string
            │
            ├── ExpandedKeyword[] (实体)
            │       ├── keyword: string
            │       ├── confidence: number
            │       ├── type: enum (Measure/Dimension/Filter)
            │       └── reason: string
            │
            ├── Filter[] (值对象)
            │       ├── field: string
            │       ├── operator: enum (=/>/</>=/<=/<>/IN/LIKE)
            │       └── value: any
            │
            ├── Aggregation[] (值对象)
            │       ├── field: string
            │       └── function: enum (SUM/AVG/COUNT/MIN/MAX)
            │
            ├── ModelUsed: string
            └── ProcessingTime: number (ms)
```

**不变量 (Invariants)：**
- AnalysisRequest 必须有唯一的 AnalysisId
- InputText.rawText 不能为空
- AnalysisResult 必须至少包含一个 ExtractedKeyword 或 ExpandedKeyword
- Confidence 值必须在 0.0 - 1.0 之间

---

### 2. Model 聚合

**聚合根：AIModel**

管理可用的 AI 模型配置和状态。

```
AIModel (聚合根)
    │
    ├── ModelId (值对象)
    ├── Name
    ├── Provider (值对象: Ollama/OpenAI/Anthropic)
    ├── Status (值对象: Available/Configured/Unavailable/Error)
    ├── IsDefault: boolean
    │
    ├── ModelConfig (值对象)
    │       ├── endpoint: string
    │       ├── apiKey: string (加密)
    │       ├── temperature: number
    │       ├── maxTokens: number
    │       └── timeout: number (ms)
    │
    └── ModelMetrics (实体)
            ├── lastHealthCheck: DateTime
            ├── averageResponseTime: number (ms)
            ├── successRate: number (0-1)
            └── totalRequests: number
```

**不变量 (Invariants)：**
- 系统中必须有且仅有一个 IsDefault = true 的模型
- Ollama 模型不需要 apiKey
- OpenAI/Anthropic 模型必须有 apiKey

---

### 3. Prompt 聚合

**聚合根：PromptTemplate**

管理用于 AI 分析的 Prompt 模板。

```
PromptTemplate (聚合根)
    │
    ├── TemplateId (值对象)
    ├── Name
    ├── Version
    ├── Language (值对象: zh/en/universal)
    ├── IsActive: boolean
    │
    ├── SystemPrompt (值对象)
    │       └── content: string
    │
    ├── UserPromptTemplate (值对象)
    │       ├── template: string
    │       └── variables: string[] (如 {user_input}, {available_fields})
    │
    └── OutputSchema (值对象)
            └── jsonSchema: object
```

**不变量 (Invariants)：**
- 每种 Language 必须有一个 IsActive = true 的模板
- UserPromptTemplate 必须包含 {user_input} 变量

---

## 值对象 (Value Objects)

### AnalysisId
```
AnalysisId
    └── value: string (UUID)
```

### ModelId
```
ModelId
    └── value: string (如 "qwen2.5-coder:7b", "gpt-4")
```

### InputText
```
InputText
    ├── rawText: string
    ├── language: Language
    └── cleanedText: string
    
    方法：
    - clean(): 去除多余空格、特殊字符
    - detectLanguage(): 自动检测语言
```

### Intent
```
Intent
    ├── type: IntentType (Query/Search/Export)
    └── confidence: number (0.0 - 1.0)
```

### InputClarity
```
InputClarity
    └── level: ClarityLevel (Precise/Fuzzy)
    
    判断规则：
    - Precise: 包含明确的字段名称
    - Fuzzy: 使用描述性语言或模糊表达
```

### Confidence
```
Confidence
    └── value: number (0.0 - 1.0)
    
    方法：
    - getLevel(): High (>0.8) / Medium (0.5-0.8) / Low (<0.5)
```

### Provider
```
Provider
    └── value: enum (Ollama/OpenAI/Anthropic)
    
    方法：
    - requiresApiKey(): boolean
    - getDefaultEndpoint(): string
```

---

## 领域事件 (Domain Events)

### Analysis 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| AnalysisRequested | 收到分析请求 | analysisId, userId, inputText |
| AnalysisCompleted | 分析完成 | analysisId, keywordCount, inputClarity |
| AnalysisFailed | 分析失败 | analysisId, errorCode, errorMessage |
| KeywordsExtracted | 关键词提取完成 | analysisId, keywords[], expandedKeywords[] |
| IntentIdentified | 意图识别完成 | analysisId, intent, confidence |

### Model 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| ModelHealthChecked | 模型健康检查完成 | modelId, status, responseTime |
| ModelSwitched | 切换当前模型 | oldModelId, newModelId |
| ModelUnavailable | 模型不可用 | modelId, errorMessage |
| ModelRecovered | 模型恢复可用 | modelId, recoveredAt |
| FallbackTriggered | 触发降级 | primaryModelId, fallbackModelId |

---

## 领域服务 (Domain Services)

### 1. TextAnalysisService

**职责：** 执行自然语言分析的核心逻辑。

**方法：**
```
analyze(inputText, context) → AnalysisResult
    1. 预处理输入文本
       - 清理特殊字符
       - 检测语言
    2. 选择合适的 PromptTemplate
    3. 构建完整 Prompt
    4. 调用 AI 模型
    5. 解析模型返回的 JSON
    6. 提取关键词和意图
    7. 判断输入明确程度
    8. 如果模糊，生成扩展关键词
    9. 返回 AnalysisResult

preprocessText(rawText) → InputText
    - 去除首尾空格
    - 合并连续空格
    - 移除特殊控制字符
    - 检测并标记语言

determineClarity(keywords, rawText) → InputClarity
    - 如果关键词直接出现在输入中 → Precise
    - 如果需要语义推断 → Fuzzy
```

### 2. KeywordExtractionService

**职责：** 从 AI 响应中提取和处理关键词。

**方法：**
```
extractKeywords(aiResponse, availableFields) → ExtractedKeyword[]
    1. 解析 AI 返回的关键词列表
    2. 对每个关键词：
       a. 尝试与 availableFields 精确匹配
       b. 计算与 availableFields 的相似度
       c. 确定关键词类型（Measure/Dimension/Filter）
       d. 生成推荐理由
    3. 返回处理后的关键词列表

expandKeywords(keywords, inputClarity) → ExpandedKeyword[]
    - 如果 inputClarity = Precise，返回空列表
    - 如果 inputClarity = Fuzzy：
      a. 生成同义词
      b. 生成语义相关词
      c. 生成英文/中文翻译
    - 为每个扩展词生成推荐理由

generateReason(keyword, matchType) → string
    - 精确匹配："直接匹配用户输入'{keyword}'"
    - 模糊匹配："与'{keyword}'名称相似"
    - 语义扩展："语义相关：{原词} → {扩展词}"
    - 翻译扩展："'{原词}'的{语言}翻译"
```

### 3. ModelManagementService

**职责：** 管理 AI 模型的选择、切换和健康检查。

**方法：**
```
getCurrentModel() → AIModel
    - 返回当前默认模型
    - 如果默认模型不可用，返回第一个可用模型

switchModel(modelId) → AIModel
    1. 验证目标模型存在
    2. 检查目标模型可用性
    3. 更新 IsDefault 标记
    4. 发布 ModelSwitched 事件
    5. 返回新的当前模型

healthCheck(modelId) → ModelStatus
    1. 发送测试请求到模型
    2. 记录响应时间
    3. 更新 ModelMetrics
    4. 返回模型状态

selectFallbackModel(failedModelId) → AIModel
    - 按优先级选择备用模型：
      1. 其他 Ollama 模型
      2. OpenAI 模型
      3. Anthropic 模型
    - 如果都不可用，返回 null
```

### 4. PromptBuildingService

**职责：** 构建发送给 AI 模型的 Prompt。

**方法：**
```
buildPrompt(inputText, context, template) → string
    1. 获取 SystemPrompt
    2. 填充 UserPromptTemplate 变量：
       - {user_input} → inputText.cleanedText
       - {available_fields} → context.availableFields
       - {language} → inputText.language
    3. 组合完整 Prompt
    4. 返回最终 Prompt

selectTemplate(language) → PromptTemplate
    - 根据语言选择对应的活跃模板
    - 如果没有对应语言模板，使用 universal 模板
```

---

## 仓储 (Repositories)

### AnalysisRequestRepository
```
接口：
- findById(analysisId) → AnalysisRequest
- findByUserId(userId, limit) → AnalysisRequest[]
- save(analysisRequest) → void
- delete(analysisId) → void
```

### AIModelRepository
```
接口：
- findById(modelId) → AIModel
- findAll() → AIModel[]
- findDefault() → AIModel
- findAvailable() → AIModel[]
- save(aiModel) → void
- updateStatus(modelId, status) → void
```

### PromptTemplateRepository
```
接口：
- findById(templateId) → PromptTemplate
- findByLanguage(language) → PromptTemplate
- findActive(language) → PromptTemplate
- save(promptTemplate) → void
```

---

## 策略 (Policies)

### 1. ModelHealthCheckPolicy

**触发事件：** 定时任务（每 1 分钟）

**行为：**
1. 遍历所有配置的模型
2. 执行健康检查
3. 更新模型状态
4. 如果默认模型不可用，触发 FallbackTriggered 事件

### 2. FallbackPolicy

**触发事件：** ModelUnavailable

**行为：**
1. 选择备用模型
2. 如果有可用备用模型：
   - 临时切换到备用模型
   - 发布 FallbackTriggered 事件
3. 如果没有可用模型：
   - 启用降级模式（简单分词）
   - 通知用户当前为降级模式

### 3. AnalysisRetryPolicy

**触发事件：** AnalysisFailed

**行为：**
1. 检查失败原因
2. 如果是模型超时：
   - 重试一次（最多 1 次）
3. 如果是模型不可用：
   - 触发 FallbackPolicy
   - 使用备用模型重试
4. 如果重试仍失败：
   - 返回降级结果（简单分词）

---

## 降级策略详情

当所有 AI 模型不可用时，系统进入降级模式：

```
降级分析流程：
1. 对输入文本进行分词（使用 jieba 或简单空格分割）
2. 过滤停用词
3. 将剩余词作为关键词
4. 设置所有 confidence = 0.5
5. 设置 inputClarity = Fuzzy
6. 不生成 expandedKeywords
7. 在响应中标记 degraded = true
```

---

## 领域模型图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         AI Analysis Domain                               │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    Analysis Aggregate                            │    │
│  │  ┌─────────────────┐    ┌─────────────────┐                     │    │
│  │  │ AnalysisRequest │───►│ AnalysisResult  │                     │    │
│  │  │     (Root)      │    │    (Entity)     │                     │    │
│  │  └─────────────────┘    └────────┬────────┘                     │    │
│  │                                  │                               │    │
│  │         ┌────────────────────────┼────────────────────┐         │    │
│  │         ▼                        ▼                    ▼         │    │
│  │  ┌─────────────┐    ┌──────────────────┐    ┌─────────────┐    │    │
│  │  │   Intent    │    │ExtractedKeyword  │    │ExpandedKeyword│   │    │
│  │  │(Value Obj)  │    │   (Entity)       │    │  (Entity)    │    │    │
│  │  └─────────────┘    └──────────────────┘    └─────────────┘    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Model Aggregate                             │    │
│  │  ┌───────────┐    ┌─────────────┐    ┌──────────────┐           │    │
│  │  │  AIModel  │───►│ ModelConfig │    │ ModelMetrics │           │    │
│  │  │  (Root)   │    │(Value Obj)  │    │  (Entity)    │           │    │
│  │  └───────────┘    └─────────────┘    └──────────────┘           │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Prompt Aggregate                            │    │
│  │  ┌────────────────┐    ┌──────────────┐    ┌──────────────┐     │    │
│  │  │PromptTemplate  │───►│ SystemPrompt │    │ OutputSchema │     │    │
│  │  │    (Root)      │    │(Value Obj)   │    │(Value Obj)   │     │    │
│  │  └────────────────┘    └──────────────┘    └──────────────┘     │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Domain Services                              │    │
│  │  ┌───────────────────┐  ┌────────────────────────┐              │    │
│  │  │TextAnalysisService│  │KeywordExtractionService│              │    │
│  │  └───────────────────┘  └────────────────────────┘              │    │
│  │  ┌───────────────────┐  ┌────────────────────────┐              │    │
│  │  │ModelManagementSvc │  │PromptBuildingService   │              │    │
│  │  └───────────────────┘  └────────────────────────┘              │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```
