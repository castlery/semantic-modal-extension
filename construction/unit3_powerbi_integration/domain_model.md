# Unit 3: Power BI Integration Service - 领域模型

## 领域概述

Power BI 集成服务是系统的核心领域，负责与 Power BI REST API 交互，执行字段搜索、数据查询和报告导出。

---

## 限界上下文 (Bounded Context)

```
┌─────────────────────────────────────────────────────────────────┐
│                Power BI Integration Context                      │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐           │
│  │  Workspace   │  │    Query     │  │    Export    │           │
│  │  Aggregate   │  │  Aggregate   │  │  Aggregate   │           │
│  └──────────────┘  └──────────────┘  └──────────────┘           │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

---

## 聚合 (Aggregates)

### 1. Workspace 聚合

**聚合根：Workspace**

管理 Power BI 工作区及其下属的报告、数据集和字段信息。

```
Workspace (聚合根)
    │
    ├── WorkspaceId (值对象)
    ├── Name
    ├── Type
    │
    └── Dataset[] (实体)
            │
            ├── DatasetId (值对象)
            ├── Name
            ├── SemanticModel (值对象)
            │
            └── Table[] (实体)
                    │
                    ├── TableName
                    │
                    └── Field[] (实体)
                            ├── FieldId (值对象)
                            ├── FieldName
                            ├── DisplayName
                            ├── DataType (值对象)
                            ├── Description
                            └── FieldType (Measure/Dimension)
```

**不变量 (Invariants)：**
- 每个 Workspace 必须有唯一的 WorkspaceId
- Dataset 必须属于一个 Workspace
- Field 必须属于一个 Table

---

### 2. Query 聚合

**聚合根：QuerySession**

管理用户查询会话的完整生命周期，包括字段选择、数据整合和结果缓存。

```
QuerySession (聚合根)
    │
    ├── QueryId (值对象)
    ├── UserId
    ├── WorkspaceId
    ├── Status (值对象: Pending/Searching/Selected/Executing/Completed/Failed/Expired)
    ├── CreatedAt
    ├── ExpiresAt
    │
    ├── SearchRequest (值对象)
    │       ├── Keywords[]
    │       ├── ExpandedKeywords[]
    │       └── MatchType (Exact/Fuzzy)
    │
    ├── FieldMatch[] (实体)
    │       ├── MatchId
    │       ├── FieldReference (值对象)
    │       │       ├── DatasetId
    │       │       ├── TableName
    │       │       └── FieldName
    │       ├── MatchScore
    │       ├── RecommendLevel (High/Medium/Low)
    │       ├── RecommendReason
    │       └── IsSelected (boolean)
    │
    ├── SelectedFields[] (值对象)
    │       └── FieldReference[]
    │
    ├── IntegrationPlan (值对象)
    │       ├── PrimaryDatasetId
    │       ├── JoinConditions[]
    │       │       ├── LeftField
    │       │       ├── RightField
    │       │       └── JoinType
    │       └── DAXQuery
    │
    └── QueryResult (实体)
            ├── Data[]
            ├── Preview[]
            ├── TotalRows
            ├── FieldCount
            └── ExecutedAt
```

**不变量 (Invariants)：**
- QuerySession 必须有唯一的 QueryId
- 只有 Status 为 Selected 时才能执行查询
- SelectedFields 不能为空才能执行查询
- 跨 Dataset 字段必须有公共维度才能整合
- QueryResult 在 ExpiresAt 后自动失效

**状态转换：**
```
Pending → Searching → Selected → Executing → Completed
                 ↓         ↓           ↓
              Failed    Failed      Failed
                                      ↓
                                   Expired
```

---

### 3. Export 聚合

**聚合根：ExportTask**

管理报告导出任务的生命周期。

```
ExportTask (聚合根)
    │
    ├── ExportId (值对象)
    ├── QueryId (关联 QuerySession)
    ├── UserId
    ├── Format (值对象: Excel/CSV)
    ├── Status (值对象: Pending/Processing/Completed/Failed/Expired)
    ├── CreatedAt
    ├── ExpiresAt
    │
    ├── ExportConfig (值对象)
    │       ├── FileName
    │       ├── IncludeHeaders (boolean)
    │       └── Encoding (UTF-8/GBK)
    │
    └── ExportResult (值对象)
            ├── FilePath
            ├── FileSize
            ├── DownloadUrl
            └── GeneratedAt
```

**不变量 (Invariants)：**
- ExportTask 必须关联有效的 QuerySession
- 只有 QuerySession.Status 为 Completed 才能创建 ExportTask
- 导出文件在 ExpiresAt 后自动清理

---

## 值对象 (Value Objects)

### WorkspaceId
```
WorkspaceId
    └── value: string (UUID)
```

### DatasetId
```
DatasetId
    └── value: string (UUID)
```

### FieldId
```
FieldId
    └── value: string (UUID)
```

### QueryId
```
QueryId
    └── value: string (UUID)
```

### DataType
```
DataType
    └── value: enum (String/Integer/Decimal/DateTime/Boolean)
```

### FieldReference
```
FieldReference
    ├── datasetId: DatasetId
    ├── tableName: string
    └── fieldName: string
```

### MatchScore
```
MatchScore
    └── value: number (0.0 - 1.0)
    
    方法：
    - getLevel(): High (>0.8) / Medium (0.5-0.8) / Low (<0.5)
```

### JoinCondition
```
JoinCondition
    ├── leftField: FieldReference
    ├── rightField: FieldReference
    └── joinType: enum (Inner/Left/Right/Full)
```

---

## 领域事件 (Domain Events)

### Workspace 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| WorkspaceLoaded | Workspace 数据加载完成 | workspaceId, datasetCount, fieldCount |
| WorkspaceRefreshed | Workspace 数据刷新 | workspaceId, updatedAt |

### Query 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| QuerySessionCreated | 创建新查询会话 | queryId, userId, workspaceId |
| FieldSearchCompleted | 字段搜索完成 | queryId, matchCount, duplicateCount |
| FieldsSelected | 用户确认字段选择 | queryId, selectedFieldIds[] |
| IntegrationPlanCreated | 整合计划生成 | queryId, primaryDatasetId, joinCount |
| QueryExecuted | 查询执行完成 | queryId, totalRows, executionTime |
| QueryFailed | 查询执行失败 | queryId, errorCode, errorMessage |
| QueryExpired | 查询结果过期 | queryId, expiredAt |

### Export 相关

| 事件 | 触发时机 | 携带数据 |
|------|----------|----------|
| ExportTaskCreated | 创建导出任务 | exportId, queryId, format |
| ExportCompleted | 导出完成 | exportId, filePath, fileSize |
| ExportFailed | 导出失败 | exportId, errorCode, errorMessage |
| ExportDownloaded | 文件被下载 | exportId, downloadedAt |
| ExportExpired | 导出文件过期 | exportId, expiredAt |

---

## 领域服务 (Domain Services)

### 1. FieldMatchingService

**职责：** 执行字段匹配逻辑，结合 AI 语义分析和字符串相似度匹配。

**方法：**
```
searchFields(workspaceId, searchRequest) → FieldMatch[]
    1. 获取 Workspace 下所有 Dataset 的字段
    2. 对每个关键词执行匹配：
       a. 精确匹配（字段名 = 关键词）
       b. 模糊匹配（字符串相似度 > 阈值）
       c. AI 语义匹配（使用 expandedKeywords）
    3. 计算综合 MatchScore
    4. 标记重复字段
    5. 按 MatchScore 排序返回

calculateMatchScore(field, keyword, aiConfidence) → MatchScore
    - 精确匹配：1.0
    - 模糊匹配：基于 Levenshtein 距离
    - AI 语义：使用 aiConfidence
    - 综合得分 = max(精确, 模糊) * 0.4 + AI * 0.6

detectDuplicates(fieldMatches) → DuplicateGroup[]
    - 按字段名分组
    - 标记来自不同 Dataset 的同名字段
```

### 2. DataIntegrationService

**职责：** 处理跨 Dataset 的数据整合逻辑。

**方法：**
```
createIntegrationPlan(selectedFields) → IntegrationPlan
    1. 分析选中字段所属的 Dataset
    2. 如果字段来自单一 Dataset：
       - 直接构建简单 DAX 查询
    3. 如果字段来自多个 Dataset：
       a. 识别公共维度字段（相同名称和数据类型）
       b. 确定主 Dataset（字段最多的）
       c. 生成 JoinConditions
       d. 构建跨 Dataset DAX 查询
    4. 返回 IntegrationPlan

findCommonDimensions(datasets) → CommonDimension[]
    - 查找所有 Dataset 中名称和类型相同的字段
    - 优先选择日期、ID 类型的字段作为关联键

buildDAXQuery(integrationPlan) → string
    - 根据 IntegrationPlan 生成 DAX 查询语句
    - 处理字段别名避免冲突
    - 添加必要的聚合函数
```

### 3. QueryExecutionService

**职责：** 执行 DAX 查询并处理结果。

**方法：**
```
executeQuery(querySession) → QueryResult
    1. 验证 QuerySession 状态
    2. 获取 IntegrationPlan 中的 DAX 查询
    3. 调用 Power BI REST API 执行查询
    4. 处理查询结果
    5. 生成预览数据（前 100 行）
    6. 缓存完整结果
    7. 返回 QueryResult

handleQueryTimeout(queryId) → void
    - 取消正在执行的查询
    - 更新状态为 Failed
    - 发布 QueryFailed 事件
```

### 4. ExportService

**职责：** 生成导出文件。

**方法：**
```
createExport(queryId, format, config) → ExportTask
    1. 验证 QuerySession 状态为 Completed
    2. 创建 ExportTask
    3. 异步生成文件
    4. 返回 ExportTask

generateExcelFile(queryResult, config) → FilePath
    - 使用 ExcelJS 生成 .xlsx 文件
    - 设置列标题
    - 格式化数据类型
    - 保存到临时目录

generateCSVFile(queryResult, config) → FilePath
    - 生成 UTF-8 编码 CSV
    - 处理特殊字符转义
    - 添加 BOM 头
```

---

## 仓储 (Repositories)

### WorkspaceRepository
```
接口：
- findById(workspaceId) → Workspace
- findByUserId(userId) → Workspace[]
- save(workspace) → void
- refresh(workspaceId) → Workspace
```

### QuerySessionRepository
```
接口：
- findById(queryId) → QuerySession
- findByUserId(userId) → QuerySession[]
- save(querySession) → void
- delete(queryId) → void
- findExpired() → QuerySession[]
```

### ExportTaskRepository
```
接口：
- findById(exportId) → ExportTask
- findByQueryId(queryId) → ExportTask[]
- save(exportTask) → void
- delete(exportId) → void
- findExpired() → ExportTask[]
```

---

## 策略 (Policies)

### 1. QueryExpirationPolicy

**触发事件：** 定时任务（每 5 分钟）

**行为：**
1. 查找所有过期的 QuerySession
2. 更新状态为 Expired
3. 清理缓存的查询结果
4. 发布 QueryExpired 事件

### 2. ExportCleanupPolicy

**触发事件：** 定时任务（每 30 分钟）

**行为：**
1. 查找所有过期的 ExportTask
2. 删除对应的导出文件
3. 更新状态为 Expired
4. 发布 ExportExpired 事件

### 3. DuplicateFieldWarningPolicy

**触发事件：** FieldSearchCompleted

**行为：**
1. 检查是否存在重复字段
2. 如果存在，标记需要用户选择
3. 生成推荐理由帮助用户决策

---

## 领域模型图

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Power BI Integration Domain                      │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Workspace Aggregate                          │    │
│  │  ┌───────────┐    ┌───────────┐    ┌───────────┐                │    │
│  │  │ Workspace │───►│  Dataset  │───►│   Table   │───►│  Field   ││    │
│  │  │  (Root)   │    │ (Entity)  │    │ (Entity)  │    │(Entity)  ││    │
│  │  └───────────┘    └───────────┘    └───────────┘    └──────────┘│    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Query Aggregate                             │    │
│  │  ┌──────────────┐    ┌─────────────┐    ┌─────────────┐         │    │
│  │  │ QuerySession │───►│ FieldMatch  │    │ QueryResult │         │    │
│  │  │   (Root)     │    │  (Entity)   │    │  (Entity)   │         │    │
│  │  └──────────────┘    └─────────────┘    └─────────────┘         │    │
│  │         │                                                        │    │
│  │         ▼                                                        │    │
│  │  ┌──────────────────┐    ┌─────────────────┐                    │    │
│  │  │ IntegrationPlan  │    │  JoinCondition  │                    │    │
│  │  │  (Value Object)  │───►│ (Value Object)  │                    │    │
│  │  └──────────────────┘    └─────────────────┘                    │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                      Export Aggregate                            │    │
│  │  ┌────────────┐    ┌──────────────┐    ┌──────────────┐         │    │
│  │  │ ExportTask │───►│ ExportConfig │    │ ExportResult │         │    │
│  │  │   (Root)   │    │(Value Object)│    │(Value Object)│         │    │
│  │  └────────────┘    └──────────────┘    └──────────────┘         │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                     Domain Services                              │    │
│  │  ┌───────────────────┐  ┌──────────────────────┐                │    │
│  │  │FieldMatchingService│  │DataIntegrationService│                │    │
│  │  └───────────────────┘  └──────────────────────┘                │    │
│  │  ┌───────────────────┐  ┌──────────────────────┐                │    │
│  │  │QueryExecutionService│ │    ExportService    │                │    │
│  │  └───────────────────┘  └──────────────────────┘                │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```
