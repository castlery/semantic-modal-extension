# Unit 3: Power BI Integration Service (Power BI 集成服务)

## 单元概述
核心后端服务，负责与 Power BI REST API 交互，执行数据查询和报告导出。

## 职责范围
- Power BI REST API 集成
- Workspace 和报告管理
- Semantic Model 字段查询
- 数据查询执行
- 报告生成与导出（Excel、CSV）

## 用户故事

---

### US-003: 获取 Workspace 报告列表
**作为** 已登录用户  
**我希望** 插件自动获取当前 Workspace 下的所有 Power BI 报告  
**以便** 了解可查询的数据范围

**验收标准：**
- [ ] 获取用户有权限访问的所有 Workspace 列表
- [ ] 获取指定 Workspace 下的所有报告
- [ ] 返回每个报告的基本信息：
  - 报告 ID
  - 报告名称
  - 数据集 ID
  - 创建时间
  - 修改时间
- [ ] 支持刷新报告列表
- [ ] 缓存报告列表（可配置过期时间）
- [ ] 遵循用户 RLS 权限

---

### US-006: 字段匹配与搜索
**作为** 系统  
**我希望** 在所有报告中搜索匹配用户需求的字段  
**以便** 找到符合条件的数据源

**验收标准：**
- [ ] 获取 Workspace 下所有数据集的 Semantic Model
- [ ] 解析每个 Semantic Model 的表和字段结构
- [ ] 根据 AI 分析结果的关键词匹配字段
- [ ] 支持字段名称精确匹配
- [ ] 支持字段名称模糊匹配（相似度算法）
- [ ] 返回匹配字段的详细信息：
  - 字段名称
  - 字段数据类型
  - 所属表名称
  - 所属数据集/报告名称
  - 字段描述（如有）
- [ ] 标记重复/相似字段
- [ ] 按匹配度排序结果

---

### US-008: 生成整合报告
**作为** 用户  
**我希望** 将选定的字段整合生成新的报告  
**以便** 获得跨报告的统一数据视图

**验收标准：**
- [ ] 接收用户选定的字段列表
- [ ] 构建 DAX 查询语句
- [ ] 执行查询获取数据
- [ ] 处理跨数据集的字段整合
- [ ] 返回整合后的数据结果
- [ ] 返回数据预览（前 100 行）
- [ ] 返回总行数和字段数统计
- [ ] 处理查询超时和错误

---

### US-009: 导出报告 - Excel 格式
**作为** 用户  
**我希望** 将整合后的报告导出为 Excel 文件  
**以便** 在本地进行进一步分析

**验收标准：**
- [ ] 提供 Excel 导出 API
- [ ] 生成标准 .xlsx 格式文件
- [ ] 文件包含正确的列标题（字段名称）
- [ ] 支持数据类型格式化（日期、数字、货币）
- [ ] 支持大数据量导出（最多 10,000 行）
- [ ] 文件名格式：`report_YYYYMMDD_HHmmss.xlsx`
- [ ] 返回文件下载流或临时下载链接

---

### US-010: 导出报告 - CSV 格式
**作为** 用户  
**我希望** 将整合后的报告导出为 CSV 文件  
**以便** 导入其他系统使用

**验收标准：**
- [ ] 提供 CSV 导出 API
- [ ] 生成 UTF-8 编码（带 BOM）的 .csv 文件
- [ ] 正确处理特殊字符（逗号、引号、换行）
- [ ] 支持大数据量导出（最多 10,000 行）
- [ ] 文件名格式：`report_YYYYMMDD_HHmmss.csv`
- [ ] 返回文件下载流或临时下载链接

---

## API 端点

### GET /workspaces
获取用户可访问的 Workspace 列表

**Headers:**
- `Authorization: Bearer <accessToken>`

**Response:**
```json
{
  "workspaces": [
    {
      "id": "workspace-uuid",
      "name": "Sales Workspace",
      "type": "Workspace"
    }
  ]
}
```

### GET /workspaces/:workspaceId/reports
获取指定 Workspace 下的报告列表

**Headers:**
- `Authorization: Bearer <accessToken>`

**Response:**
```json
{
  "reports": [
    {
      "id": "report-uuid",
      "name": "Sales Report",
      "datasetId": "dataset-uuid",
      "createdAt": "2024-01-01T00:00:00Z",
      "modifiedAt": "2024-01-15T00:00:00Z"
    }
  ]
}
```

### POST /workspaces/:workspaceId/fields/search
搜索匹配的字段

**Headers:**
- `Authorization: Bearer <accessToken>`

**Request:**
```json
{
  "keywords": ["销售额", "产品", "日期"],
  "matchType": "fuzzy"
}
```

**Response:**
```json
{
  "fields": [
    {
      "id": "field-uuid",
      "fieldName": "SalesAmount",
      "displayName": "销售额",
      "dataType": "Decimal",
      "tableName": "Sales",
      "datasetId": "dataset-uuid",
      "datasetName": "Sales Dataset",
      "reportId": "report-uuid",
      "reportName": "Sales Report",
      "description": "总销售金额",
      "matchScore": 0.95,
      "isDuplicate": true,
      "recommendReason": "直接匹配用户输入'销售额'",
      "recommendLevel": "high"
    }
  ],
  "recommendations": {
    "high": ["field-uuid-1", "field-uuid-2"],
    "medium": ["field-uuid-3"],
    "low": ["field-uuid-4"]
  },
  "duplicateGroups": [
    {
      "keyword": "销售额",
      "fieldIds": ["field-uuid-1", "field-uuid-2"]
    }
  ]
}
```

### POST /workspaces/:workspaceId/query
执行数据查询

**Headers:**
- `Authorization: Bearer <accessToken>`

**Request:**
```json
{
  "fields": [
    {
      "datasetId": "dataset-uuid",
      "tableName": "Sales",
      "fieldName": "SalesAmount"
    },
    {
      "datasetId": "dataset-uuid",
      "tableName": "Products",
      "fieldName": "ProductName"
    }
  ],
  "limit": 10000
}
```

**Response:**
```json
{
  "data": [
    {"SalesAmount": 1000, "ProductName": "Product A"},
    {"SalesAmount": 2000, "ProductName": "Product B"}
  ],
  "preview": [...],
  "totalRows": 5000,
  "fieldCount": 2,
  "queryId": "query-uuid"
}
```

### GET /export/:queryId/excel
导出 Excel 文件

**Headers:**
- `Authorization: Bearer <accessToken>`

**Response:**
- Content-Type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Content-Disposition: `attachment; filename="report_20240115_143052.xlsx"`
- Body: 文件二进制流

### GET /export/:queryId/csv
导出 CSV 文件

**Headers:**
- `Authorization: Bearer <accessToken>`

**Response:**
- Content-Type: `text/csv; charset=utf-8`
- Content-Disposition: `attachment; filename="report_20240115_143052.csv"`
- Body: 文件内容

---

## 技术约束
- Node.js + Express
- Power BI REST API
- ExcelJS（Excel 生成）
- 查询结果缓存（Redis 可选）

## 依赖服务
- Auth Service：Token 验证
- Power BI REST API

## 对外暴露
- REST API 端点供 Chrome Extension 调用
