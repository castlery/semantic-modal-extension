# Power BI 数据分析 Chrome 插件 - 开发计划

## 第一阶段：初始化

### 步骤 1.1：创建用户故事

- [x] 1. 分析需求并确认关键问题 ✅
- [x] 2. 创建 /inception/ 目录 ✅
- [x] 3. 编写用户故事文档 (user_stories.md) ✅

---

## 需求确认问题

### [Question] 1. 用户认证方式
插件如何与 Power BI 服务进行认证？
- A) 使用 Microsoft OAuth 登录
- B) 使用 API Key
- C) 其他方式

[Answer] 
- 使用 Microsoft OAuth 登录

### [Question] 2. 后端服务技术栈
后端服务您希望使用什么技术？
- A) Node.js
- B) Python
- C) .NET
- D) 其他

[Answer] 
- A) Node.js

### [Question] 3. 报告导出格式优先级
您提到支持 Excel、Word 等格式，请按优先级排序：
- Excel (.xlsx)
- Word (.docx)
- PDF
- CSV
- 其他

[Answer] 
- Excel (.xlsx) / CSV

### [Question] 4. 字段分析的智能程度
"分析用户请求"具体指什么？
- A) 简单的关键字匹配
- B) 自然语言处理 (NLP) 理解用户意图
- C) AI 驱动的语义分析

[Answer] 
- - C) AI 驱动的语义分析，初步接入本地运行的qwen2.5-coder:7b，支持拓展其他大模型

### [Question] 5. 多 Workspace 支持
是否需要支持跨多个 Power BI Workspace 查询？
- A) 仅当前 Workspace
- B) 支持选择多个 Workspace

[Answer] 
- 初步默认支持当前workspace，后期支持多个

### [Question] 6. 数据权限
插件是否需要遵循 Power BI 中的数据权限（RLS）？
- A) 是，必须遵循
- B) 否，管理员级别访问

[Answer] 
- A) 是，必须遵循

---

**请审核以上问题并填写答案，我将根据您的回答继续创建详细的用户故事。**

---

## 步骤 1.2：将用户故事分组为单元

- [x] 1. 分析用户故事依赖关系 ✅
- [x] 2. 定义单元划分方案 ✅
- [x] 3. 创建 /inception/units/ 目录 ✅
- [x] 4. 为每个单元编写独立的用户故事文档 ✅
- [x] 5. 创建集成契约文档 (integration_contract.md) ✅

---

## 单元划分方案（待审核）

根据用户故事分析，建议划分为以下 4 个单元：

### Unit 1: Chrome Extension (前端插件)
| 用户故事 | 说明 |
|----------|------|
| US-002 | 打开插件看板 |
| US-004 | 自然语言输入字段需求 |
| US-007 | 重复字段选择器 |

**职责**：Chrome 插件 UI、用户交互、调用后端 API

---

### Unit 2: Auth Service (认证服务)
| 用户故事 | 说明 |
|----------|------|
| US-001 | 用户认证 |

**职责**：Microsoft OAuth 认证、Token 管理、权限验证

---

### Unit 3: Power BI Integration Service (Power BI 集成服务)
| 用户故事 | 说明 |
|----------|------|
| US-003 | 获取 Workspace 报告列表 |
| US-006 | 字段匹配与搜索 |
| US-008 | 生成整合报告 |
| US-009 | 导出报告 - Excel |
| US-010 | 导出报告 - CSV |

**职责**：Power BI API 交互、数据查询、报告生成与导出

---

### Unit 4: AI Analysis Service (AI 分析服务)
| 用户故事 | 说明 |
|----------|------|
| US-005 | AI 语义分析用户请求 |

**职责**：本地 LLM 集成、自然语言解析、字段映射

---

## 单元依赖关系

```
┌─────────────────┐
│ Chrome Extension│
│    (Unit 1)     │
└────────┬────────┘
         │
    ┌────┴────┬──────────────┐
    ▼         ▼              ▼
┌───────┐ ┌───────────┐ ┌─────────────┐
│ Auth  │ │ AI        │ │ Power BI    │
│Service│ │ Analysis  │ │ Integration │
│(Unit2)│ │ (Unit 4)  │ │ (Unit 3)    │
└───────┘ └───────────┘ └─────────────┘
```

---

## 确认问题

### [Question] 1. 单元划分是否合理？
上述 4 个单元的划分是否符合您的预期？是否需要合并或拆分某些单元？

[Answer] 
- 符合预期

### [Question] 2. Auth Service 独立性
认证服务是否需要作为独立单元？还是可以合并到 Power BI Integration Service 中？
- A) 独立单元（便于后期扩展其他认证方式）
- B) 合并到 Power BI Integration（简化架构）

[Answer] 
- 独立单元

### [Question] 3. AI Service 部署方式
AI 分析服务是否需要独立部署？
- A) 独立服务（便于扩展、独立扩容）
- B) 作为 Power BI Integration 的模块（简化部署）

[Answer] 
- 独立服务

---

**请审核以上单元划分方案并回答问题，确认后我将创建各单元的详细文档。**

---

# 第二阶段：构建单元

## 步骤 2.1：选择设计方法论并创建领域模型

- [x] 1. 分析项目复杂度和业务特点 ✅
- [x] 2. 选择合适的设计方法论 ✅ (简化 DDD)
- [x] 3. 创建 /construction/ 目录结构 ✅
- [x] 4. 为 Unit 3 (Power BI Integration) 设计领域模型 ✅
- [x] 5. 为 Unit 4 (AI Analysis) 设计领域模型 ✅
- [x] 6. 为 Unit 2 (Auth Service) 设计领域模型 ✅

---

## 步骤 2.2：创建事件驱动系统逻辑设计

- [x] 1. 分析领域模型和集成契约 ✅
- [x] 2. 设计事件驱动架构 ✅
- [x] 3. 为 Unit 2 (Auth Service) 创建逻辑设计 ✅
- [x] 4. 为 Unit 3 (Power BI Integration) 创建逻辑设计 ✅
- [x] 5. 为 Unit 4 (AI Analysis) 创建逻辑设计 ✅

---

# 第四阶段：开发实现

## 步骤 4.1：开发环境准备

- [x] 1. 创建项目目录结构 ✅
- [x] 2. 创建开发环境搭建指南 ✅
- [x] 3. 配置代码规范 ✅

## 步骤 4.2：核心功能实现

- [x] 1. 实现 Unit 3 (Power BI Integration) 核心代码 ✅
- [x] 2. 实现 Unit 4 (AI Analysis) 核心代码 ✅
- [ ] 3. 实现 Unit 2 (Auth Service) 核心代码
- [x] 4. 创建演示脚本 ✅

## 步骤 4.3：Chrome 插件与 API 服务器实现

- [x] 1. 创建 Chrome Extension (manifest.json, popup.html, popup.js, styles.css) ✅
- [x] 2. 创建 Power BI Integration API 服务器 (Port 3002) ✅
- [x] 3. 创建 AI Analysis API 服务器 (Port 3003) ✅
- [x] 4. 更新开发环境搭建指南 ✅

## 步骤 4.4：功能增强

- [x] 1. 接入 Qwen 大模型 (API Key 已配置) ✅
- [x] 2. 基于 Fortress 2.0 设计系统优化 UI/UX ✅
- [x] 3. 添加用户登录状态检测 ✅
- [x] 4. 实现悬浮图标和 Modal 对话功能 ✅
- [x] 5. 添加 console 调试日志 ✅

---

## 确认问题

### [Question] 1. 实现语言确认
您提到使用 Python 实现，但之前的设计是基于 Node.js。请确认：
- A) 使用 Python 实现（简单演示版本）
- B) 使用 Node.js/TypeScript 实现（按原设计）

[Answer] 
- B) 使用 Node.js/TypeScript 实现（按原设计）

### [Question] 2. 实现范围
由于时间限制，建议先实现核心功能的简化版本。请确认优先实现哪个单元：
- A) Unit 3 (Power BI Integration) - 字段匹配和数据整合核心逻辑
- B) Unit 4 (AI Analysis) - AI 语义分析核心逻辑
- C) 两者都实现简化版本

[Answer] 
- C) 两者都实现简化版本

### [Question] 3. 存储方式
演示版本使用内存存储，是否需要同时提供 MongoDB 连接的实现？
- A) 仅内存存储（简单演示）
- B) 同时提供 MongoDB 实现

[Answer] 
- A) 仅内存存储（简单演示）

---

**请审核以上计划并回答问题，确认后我将开始实现代码。**

---

## 逻辑设计方案

### 事件驱动架构概述

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Event-Driven Architecture                         │
│                                                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐               │
│  │ Auth Service │    │  AI Service  │    │ PowerBI Svc  │               │
│  │   (Unit 2)   │    │   (Unit 4)   │    │   (Unit 3)   │               │
│  └──────┬───────┘    └──────┬───────┘    └──────┬───────┘               │
│         │                   │                   │                        │
│         └───────────────────┼───────────────────┘                        │
│                             │                                            │
│                    ┌────────▼────────┐                                   │
│                    │   Event Bus     │                                   │
│                    │  (Message Queue)│                                   │
│                    └─────────────────┘                                   │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 技术选型建议

| 组件 | 选项 A | 选项 B | 选项 C |
|------|--------|--------|--------|
| 消息队列 | Redis Pub/Sub | RabbitMQ | 内存 EventEmitter |
| 数据存储 | PostgreSQL | MongoDB | SQLite |
| 缓存 | Redis | 内存缓存 | - |
| API 框架 | Express.js | Fastify | NestJS |

---

## 确认问题

### [Question] 1. 消息队列选择
事件驱动架构的消息队列您希望使用哪种？
- A) Redis Pub/Sub（简单、高性能、已有 Redis 可复用）
- B) RabbitMQ（功能完整、支持持久化）
- C) 内存 EventEmitter（最简单、适合单机部署）

[Answer] 
- C) 内存 EventEmitter（最简单、适合单机部署）

### [Question] 2. 数据存储选择
后端服务的数据存储您希望使用哪种？
- A) PostgreSQL（关系型、成熟稳定）
- B) MongoDB（文档型、灵活 Schema）
- C) SQLite（轻量、无需额外部署）

[Answer] 
- B) MongoDB（文档型、灵活 Schema）

### [Question] 3. API 框架选择
Node.js API 框架您希望使用哪种？
- A) Express.js（最流行、生态丰富）
- B) Fastify（高性能、现代化）
- C) NestJS（企业级、TypeScript 原生支持）

[Answer] 
-- A) Express.js（最流行、生态丰富）

### [Question] 4. 部署模式
初期部署模式您希望采用哪种？
- A) 单机部署（所有服务在一台机器）
- B) 容器化部署（Docker Compose）
- C) 云原生部署（Kubernetes）

[Answer] 
-- A) 单机部署（所有服务在一台机器）

---

**请审核以上方案并回答问题，确认后我将开始创建各单元的逻辑设计文档。**

---

## 项目复杂度分析

### 业务特点评估

| 维度 | 评估 | 说明 |
|------|------|------|
| 用户角色 | 单一 | 仅 Power BI 用户 |
| 业务逻辑复杂度 | **高** | 涉及 AI 语义分析、字段匹配、跨数据集整合 |
| 状态变化 | **中高** | 查询会话、字段选择、数据整合状态 |
| 领域概念 | **丰富** | Workspace、Report、Dataset、Field、Query、Export |
| 服务协作 | **复杂** | 4 个服务间的协调调用 |

### 核心复杂点

1. **字段匹配逻辑**：用户输入 → AI 解析 → 关键词提取 → 字段搜索 → 置信度排序
2. **数据整合逻辑**：跨多个 Dataset 的字段选择 → DAX 查询构建 → 数据合并
3. **状态管理**：查询会话的生命周期、缓存策略、导出任务管理

### 方法论选择

| 方法论 | 适用场景 | 本项目匹配度 |
|--------|----------|--------------|
| 敏捷层次化 | 功能独立、交互简单 | ❌ 不适合 |
| **简化 DDD** | 业务逻辑复杂、状态变化频繁 | ✅ **推荐** |

**推荐理由：**
- Unit 3 (Power BI Integration) 包含复杂的字段匹配和数据整合逻辑
- 需要清晰的领域概念边界（Workspace、Dataset、Field、Query）
- 查询会话涉及多步骤状态变化
- 服务间需要明确的领域事件通信

---

## 确认问题

### [Question] 1. 方法论选择确认
是否同意采用简化 DDD 方法论进行领域建模？

[Answer] 
统一

### [Question] 2. 领域模型范围
Unit 1 (Chrome Extension) 是纯前端，是否需要为其创建领域模型？
- A) 需要（包含前端状态管理的领域概念）
- B) 不需要（仅为后端服务创建）

[Answer] 
- 不需要

### [Question] 3. 字段匹配策略优先级
当用户输入模糊时，字段匹配应优先考虑：
- A) 字段名称相似度（基于字符串匹配）
- B) 语义相关性（基于 AI 分析）
- C) 两者结合，AI 优先

[Answer] 
- C 两者结合

### [Question] 4. 跨数据集整合策略
当用户选择的字段来自不同 Dataset 时：
- A) 仅支持同一 Dataset 内的字段整合
- B) 支持跨 Dataset，通过公共维度关联
- C) 支持跨 Dataset，分别查询后合并

[Answer] 

- B支持跨 Dataset，通过公共维度关联

---

**请审核以上分析并回答问题，确认后我将开始创建领域模型文档。**
