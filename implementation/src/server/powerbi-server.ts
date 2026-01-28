/**
 * Power BI Integration Service - API Server
 * Port: 3002
 */

import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import { FieldMatchingService } from '../unit3-powerbi/domain/services/field-matching.service';
import { DataIntegrationService } from '../unit3-powerbi/domain/services/data-integration.service';
import { InMemoryWorkspaceRepository } from '../unit3-powerbi/infrastructure/repositories/workspace.repository';

const app = express();
const PORT = 3002;

// Middleware
app.use(cors());
app.use(express.json());

// 初始化服务
const workspaceRepo = new InMemoryWorkspaceRepository();
const fieldMatchingService = new FieldMatchingService();
const dataIntegrationService = new DataIntegrationService();

// 日志中间件
app.use((req: Request, res: Response, next: NextFunction) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
  next();
});

// ============================================
// API Routes
// ============================================

// 获取 Workspace 列表
app.get('/api/v1/workspaces', (req: Request, res: Response) => {
  const workspaces = workspaceRepo.findAll().map(ws => ({
    id: ws.workspaceId,
    name: ws.name,
    datasetCount: ws.datasets.length,
  }));
  res.json({ workspaces });
});

// 获取 Workspace 详情
app.get('/api/v1/workspaces/:workspaceId', (req: Request, res: Response) => {
  const workspace = workspaceRepo.findById(req.params.workspaceId);
  if (!workspace) {
    return res.status(404).json({ error: 'WORKSPACE_NOT_FOUND' });
  }
  res.json(workspace);
});

// 获取报告列表
app.get('/api/v1/workspaces/:workspaceId/reports', (req: Request, res: Response) => {
  const workspace = workspaceRepo.findById(req.params.workspaceId);
  if (!workspace) {
    return res.status(404).json({ error: 'WORKSPACE_NOT_FOUND' });
  }

  // 简化：将 Dataset 作为报告返回
  const reports = workspace.datasets.map(ds => ({
    id: ds.datasetId,
    name: ds.name,
    datasetId: ds.datasetId,
    tableCount: ds.tables.length,
  }));

  res.json({ reports });
});

// 搜索字段
app.post('/api/v1/workspaces/:workspaceId/fields/search', (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  const { keywords, expandedKeywords, matchType } = req.body;

  const allFields = workspaceRepo.getAllFields(workspaceId);
  if (allFields.length === 0) {
    return res.status(404).json({ error: 'WORKSPACE_NOT_FOUND' });
  }

  const result = fieldMatchingService.searchFields(allFields, {
    keywords: keywords || [],
    expandedKeywords: expandedKeywords || [],
    matchType: matchType || 'fuzzy',
  });

  res.json(result);
});

// 执行查询/生成整合计划
app.post('/api/v1/workspaces/:workspaceId/query', (req: Request, res: Response) => {
  const { workspaceId } = req.params;
  const { fields } = req.body;

  if (!fields || fields.length === 0) {
    return res.status(400).json({ error: 'INVALID_FIELDS', message: '请选择至少一个字段' });
  }

  const allFields = workspaceRepo.getAllFields(workspaceId);
  const plan = dataIntegrationService.createIntegrationPlan(fields, allFields);

  res.json({
    ...plan,
    queryId: `query-${Date.now()}`,
    totalRows: plan.canIntegrate ? 100 : 0, // 模拟数据
  });
});

// 健康检查
app.get('/api/v1/health', (req: Request, res: Response) => {
  res.json({ status: 'healthy', service: 'powerbi-integration', port: PORT });
});

// 错误处理
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Error:', err);
  res.status(500).json({ error: 'INTERNAL_ERROR', message: err.message });
});

// 启动服务器
app.listen(PORT, () => {
  console.log(`\n🚀 Power BI Integration Service running on http://localhost:${PORT}`);
  console.log(`   Health check: http://localhost:${PORT}/api/v1/health`);
  console.log(`   Workspaces: http://localhost:${PORT}/api/v1/workspaces\n`);
});

export default app;
