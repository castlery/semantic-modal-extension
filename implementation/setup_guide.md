# Power BI 数据分析插件 - 开发环境搭建指南

## 环境要求

- Node.js >= 18.0.0
- npm >= 9.0.0
- TypeScript >= 5.0.0
- Chrome 浏览器
- Ollama (本地 LLM，可选)

## 项目结构

```
implementation/
├── chrome-extension/              # Chrome 插件
│   ├── manifest.json
│   ├── popup.html
│   ├── popup.js
│   └── styles.css
│
├── src/
│   ├── server/                    # API 服务器
│   │   ├── powerbi-server.ts      # Power BI 服务 (Port 3002)
│   │   └── ai-server.ts           # AI 分析服务 (Port 3003)
│   │
│   ├── shared/                    # 共享模块
│   │   └── event-bus/
│   │
│   ├── unit3-powerbi/             # Power BI 集成服务
│   │   ├── domain/
│   │   │   ├── entities/
│   │   │   ├── value-objects/
│   │   │   └── services/
│   │   └── infrastructure/
│   │       └── repositories/
│   │
│   ├── unit4-ai-analysis/         # AI 分析服务
│   │   └── domain/
│   │       ├── entities/
│   │       ├── value-objects/
│   │       └── services/
│   │
│   └── demo/                      # 演示脚本
│       └── demo.ts
│
├── package.json
└── tsconfig.json
```

## 快速开始

### 1. 安装依赖
```bash
cd implementation
npm install
```

### 2. 启动后端服务

需要同时启动两个服务（在两个终端窗口中）：

**终端 1 - Power BI 服务 (Port 3002)**
```bash
npm run server:powerbi
```

**终端 2 - AI 分析服务 (Port 3003)**
```bash
npm run server:ai
```

### 3. 安装 Chrome 插件

1. 打开 Chrome 浏览器
2. 访问 `chrome://extensions/`
3. 开启右上角的 **开发者模式**
4. 点击 **加载已解压的扩展程序**
5. 选择 `implementation/chrome-extension` 文件夹
6. 插件安装完成，点击工具栏中的插件图标即可使用

### 4. 使用插件

1. 确保后端服务已启动
2. 点击 Chrome 工具栏中的插件图标
3. 在输入框中输入数据需求，例如：
   - "我需要销售额和客户数量"
   - "查询产品名称和订单日期"
4. 点击搜索按钮
5. 从搜索结果中选择需要的字段
6. 点击生成报告
7. 导出为 Excel 或 CSV

### 5. 运行演示脚本
```bash
npm run demo
```

## 代码规范

- 使用 TypeScript 严格模式
- 遵循 ESLint 规则
- 使用 Prettier 格式化代码
- 命名规范：
  - 文件名：kebab-case (如 `field-matching.service.ts`)
  - 类名：PascalCase (如 `FieldMatchingService`)
  - 变量/函数：camelCase (如 `searchFields`)
  - 常量：UPPER_SNAKE_CASE (如 `MAX_EXPORT_ROWS`)

## 依赖说明

| 依赖 | 用途 |
|------|------|
| express | API 框架 |
| cors | 跨域支持 |
| typescript | 类型系统 |
| uuid | 生成唯一 ID |
| axios | HTTP 客户端 |
| fastest-levenshtein | 字符串相似度 |

## API 端点

### Power BI 服务 (Port 3002)

| 方法 | 路径 | 描述 |
|------|------|------|
| GET | /api/v1/workspaces | 获取 Workspace 列表 |
| GET | /api/v1/workspaces/:id | 获取 Workspace 详情 |
| GET | /api/v1/workspaces/:id/reports | 获取报告列表 |
| POST | /api/v1/workspaces/:id/fields/search | 搜索字段 |
| POST | /api/v1/workspaces/:id/query | 执行查询 |
| GET | /api/v1/health | 健康检查 |

### AI 分析服务 (Port 3003)

| 方法 | 路径 | 描述 |
|------|------|------|
| POST | /api/v1/analyze | 分析用户输入 |
| GET | /api/v1/models | 获取模型列表 |
| PUT | /api/v1/models/current | 切换模型 |
| GET | /api/v1/health | 健康检查 |

## 故障排除

### 插件无法连接后端
- 确保两个服务都已启动
- 检查端口 3002 和 3003 是否被占用
- 查看浏览器控制台错误信息

### 字段搜索无结果
- 当前使用模拟数据，包含销售、客户、产品等字段
- 尝试输入相关关键词如"销售额"、"客户"、"产品"
