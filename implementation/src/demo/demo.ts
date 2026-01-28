/**
 * Power BI 数据分析插件 - 演示脚本
 * 
 * 演示核心功能：
 * 1. AI 文本分析 - 解析用户自然语言输入
 * 2. 字段匹配 - 在 Workspace 中搜索匹配的字段
 * 3. 数据整合 - 生成跨 Dataset 的整合计划
 */

import { TextAnalysisService } from '../unit4-ai-analysis/domain/services/text-analysis.service';
import { FieldMatchingService, SearchRequest } from '../unit3-powerbi/domain/services/field-matching.service';
import { DataIntegrationService } from '../unit3-powerbi/domain/services/data-integration.service';
import { InMemoryWorkspaceRepository } from '../unit3-powerbi/infrastructure/repositories/workspace.repository';
import { createFieldReference } from '../unit3-powerbi/domain/value-objects/field-reference';

// 分隔线
const separator = '='.repeat(60);

async function main() {
  console.log(separator);
  console.log('Power BI 数据分析插件 - 功能演示');
  console.log(separator);
  console.log();

  // 初始化服务
  const textAnalysisService = new TextAnalysisService();
  const fieldMatchingService = new FieldMatchingService();
  const dataIntegrationService = new DataIntegrationService();
  const workspaceRepo = new InMemoryWorkspaceRepository();

  // 获取示例 Workspace
  const workspace = workspaceRepo.findById('ws-001');
  if (!workspace) {
    console.error('Workspace not found!');
    return;
  }

  console.log(`📁 Workspace: ${workspace.name}`);
  console.log(`   Datasets: ${workspace.datasets.map(d => d.name).join(', ')}`);
  console.log();

  // ============================================
  // 演示 1: AI 文本分析
  // ============================================
  console.log(separator);
  console.log('📝 演示 1: AI 文本分析');
  console.log(separator);

  const userInputs = [
    '我需要查看销售额、产品名称和订单日期',
    'Show me sales and customer region',
    '帮我找一下销售相关的数据',
  ];

  for (const input of userInputs) {
    console.log(`\n用户输入: "${input}"`);
    
    const analysisResult = textAnalysisService.analyze({
      text: input,
      context: {
        workspaceId: workspace.workspaceId,
        availableFields: workspaceRepo.getAllFields(workspace.workspaceId).map(f => f.fieldName),
      },
    });

    console.log(`  意图: ${analysisResult.intent.type} (置信度: ${analysisResult.intent.confidence})`);
    console.log(`  明确程度: ${analysisResult.inputClarity}`);
    console.log(`  提取的关键词:`);
    for (const kw of analysisResult.keywords) {
      console.log(`    - ${kw.original} → ${kw.normalized} (${kw.type}, ${(kw.confidence * 100).toFixed(0)}%)`);
    }
    if (analysisResult.expandedKeywords.length > 0) {
      console.log(`  扩展关键词:`);
      for (const kw of analysisResult.expandedKeywords) {
        console.log(`    - ${kw.keyword} (${(kw.confidence * 100).toFixed(0)}%) - ${kw.reason}`);
      }
    }
    console.log(`  处理时间: ${analysisResult.processingTime}ms`);
  }

  // ============================================
  // 演示 2: 字段匹配
  // ============================================
  console.log('\n' + separator);
  console.log('🔍 演示 2: 字段匹配');
  console.log(separator);

  const allFields = workspaceRepo.getAllFields(workspace.workspaceId);
  console.log(`\nWorkspace 中的所有字段 (${allFields.length} 个):`);
  for (const field of allFields) {
    console.log(`  - ${field.displayName} (${field.fieldName}) [${field.datasetName}]`);
  }

  // 使用 AI 分析结果进行字段匹配
  const analysisForSearch = textAnalysisService.analyze({
    text: '我需要销售额和客户区域',
  });

  const searchRequest: SearchRequest = {
    keywords: analysisForSearch.keywords.map(k => k.original),
    expandedKeywords: analysisForSearch.expandedKeywords.map(k => ({
      keyword: k.keyword,
      confidence: k.confidence,
      reason: k.reason,
    })),
    matchType: 'fuzzy',
  };

  console.log(`\n搜索关键词: ${searchRequest.keywords.join(', ')}`);
  
  const searchResult = fieldMatchingService.searchFields(allFields, searchRequest);

  console.log(`\n匹配结果 (${searchResult.fields.length} 个字段):`);
  for (const match of searchResult.fields) {
    const level = match.recommendLevel === 'high' ? '🟢' : 
                  match.recommendLevel === 'medium' ? '🟡' : '🔴';
    console.log(`  ${level} ${match.displayName} (${match.fieldName})`);
    console.log(`     来源: ${match.datasetName} / ${match.tableName}`);
    console.log(`     匹配度: ${(match.matchScore.value * 100).toFixed(0)}%`);
    console.log(`     理由: ${match.recommendReason}`);
    if (match.isDuplicate) {
      console.log(`     ⚠️ 存在重复字段`);
    }
  }

  console.log(`\n推荐分组:`);
  console.log(`  高置信度: ${searchResult.recommendations.high.length} 个`);
  console.log(`  中置信度: ${searchResult.recommendations.medium.length} 个`);
  console.log(`  低置信度: ${searchResult.recommendations.low.length} 个`);

  if (searchResult.duplicateGroups.length > 0) {
    console.log(`\n重复字段组:`);
    for (const group of searchResult.duplicateGroups) {
      console.log(`  - "${group.keyword}": ${group.fieldIds.length} 个匹配`);
    }
  }

  // ============================================
  // 演示 3: 数据整合
  // ============================================
  console.log('\n' + separator);
  console.log('🔗 演示 3: 数据整合');
  console.log(separator);

  // 场景 A: 单一 Dataset 整合
  console.log('\n场景 A: 单一 Dataset 字段整合');
  const singleDatasetFields = [
    createFieldReference('ds-sales', 'Sales', 'SalesAmount'),
    createFieldReference('ds-sales', 'Products', 'ProductName'),
  ];

  const planA = dataIntegrationService.createIntegrationPlan(singleDatasetFields, allFields);
  console.log(`  可整合: ${planA.canIntegrate ? '✅ 是' : '❌ 否'}`);
  console.log(`  主数据集: ${planA.primaryDatasetId}`);
  console.log(`  Join 条件: ${planA.joinConditions.length} 个`);
  console.log(`  DAX 查询:\n${planA.daxQuery.split('\n').map(l => '    ' + l).join('\n')}`);

  // 场景 B: 跨 Dataset 整合（有公共维度）
  console.log('\n场景 B: 跨 Dataset 字段整合（有公共维度 OrderDate）');
  const crossDatasetFields = [
    createFieldReference('ds-sales', 'Sales', 'SalesAmount'),
    createFieldReference('ds-customers', 'Customers', 'Region'),
  ];

  const planB = dataIntegrationService.createIntegrationPlan(crossDatasetFields, allFields);
  console.log(`  可整合: ${planB.canIntegrate ? '✅ 是' : '❌ 否'}`);
  if (planB.canIntegrate) {
    console.log(`  主数据集: ${planB.primaryDatasetId}`);
    console.log(`  Join 条件:`);
    for (const join of planB.joinConditions) {
      console.log(`    - ${join.leftField.datasetId}.${join.leftField.fieldName} ${join.joinType.toUpperCase()} ${join.rightField.datasetId}.${join.rightField.fieldName}`);
    }
  } else {
    console.log(`  错误: ${planB.errorMessage}`);
  }

  // ============================================
  // 完整流程演示
  // ============================================
  console.log('\n' + separator);
  console.log('🚀 完整流程演示');
  console.log(separator);

  const userQuery = '我想看销售额按区域的分布';
  console.log(`\n用户输入: "${userQuery}"`);

  // Step 1: AI 分析
  console.log('\n[Step 1] AI 分析用户输入...');
  const analysis = textAnalysisService.analyze({ text: userQuery });
  console.log(`  提取关键词: ${analysis.keywords.map(k => k.original).join(', ')}`);

  // Step 2: 字段匹配
  console.log('\n[Step 2] 搜索匹配字段...');
  const search = fieldMatchingService.searchFields(allFields, {
    keywords: analysis.keywords.map(k => k.original),
    expandedKeywords: analysis.expandedKeywords.map(k => ({
      keyword: k.keyword,
      confidence: k.confidence,
      reason: k.reason,
    })),
    matchType: 'fuzzy',
  });
  console.log(`  找到 ${search.fields.length} 个匹配字段`);

  // Step 3: 模拟用户选择
  console.log('\n[Step 3] 用户选择字段...');
  const selectedFields = search.fields
    .filter(f => f.recommendLevel === 'high')
    .map(f => f.fieldReference);
  console.log(`  选择了 ${selectedFields.length} 个高置信度字段`);

  // Step 4: 生成整合计划
  console.log('\n[Step 4] 生成数据整合计划...');
  const plan = dataIntegrationService.createIntegrationPlan(selectedFields, allFields);
  if (plan.canIntegrate) {
    console.log(`  ✅ 整合计划生成成功`);
    console.log(`  主数据集: ${plan.primaryDatasetId}`);
  } else {
    console.log(`  ❌ 无法整合: ${plan.errorMessage}`);
  }

  console.log('\n' + separator);
  console.log('演示完成！');
  console.log(separator);
}

// 运行演示
main().catch(console.error);
