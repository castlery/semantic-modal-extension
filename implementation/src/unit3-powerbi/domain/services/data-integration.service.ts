import { FieldReference } from '../value-objects/field-reference';
import { Field } from '../entities/field';

export interface JoinCondition {
  leftField: FieldReference;
  rightField: FieldReference;
  joinType: 'inner' | 'left' | 'right' | 'full';
}

export interface IntegrationPlan {
  primaryDatasetId: string;
  joinConditions: JoinCondition[];
  daxQuery: string;
  canIntegrate: boolean;
  errorMessage?: string;
}

export class DataIntegrationService {
  /**
   * 创建数据整合计划
   */
  createIntegrationPlan(
    selectedFields: FieldReference[],
    allFields: Field[]
  ): IntegrationPlan {
    // 按 Dataset 分组
    const datasetGroups = this.groupByDataset(selectedFields);
    const datasetIds = Array.from(datasetGroups.keys());

    // 单一 Dataset，直接构建简单查询
    if (datasetIds.length === 1) {
      const datasetId = datasetIds[0];
      const fields = datasetGroups.get(datasetId)!;
      
      return {
        primaryDatasetId: datasetId,
        joinConditions: [],
        daxQuery: this.buildSimpleDAX(fields, allFields),
        canIntegrate: true,
      };
    }

    // 多个 Dataset，需要查找公共维度
    const commonDimensions = this.findCommonDimensions(datasetIds, allFields);
    
    if (commonDimensions.length === 0) {
      return {
        primaryDatasetId: datasetIds[0],
        joinConditions: [],
        daxQuery: '',
        canIntegrate: false,
        errorMessage: '无法整合：选中的字段来自不同数据集，且没有公共维度可用于关联',
      };
    }

    // 选择主 Dataset（字段最多的）
    const primaryDatasetId = this.selectPrimaryDataset(datasetGroups);
    
    // 生成 Join 条件
    const joinConditions = this.generateJoinConditions(
      primaryDatasetId,
      datasetIds,
      commonDimensions
    );

    // 构建跨 Dataset DAX 查询
    const daxQuery = this.buildCrossDatasetDAX(
      selectedFields,
      allFields,
      primaryDatasetId,
      joinConditions
    );

    return {
      primaryDatasetId,
      joinConditions,
      daxQuery,
      canIntegrate: true,
    };
  }

  /**
   * 按 Dataset 分组
   */
  private groupByDataset(fields: FieldReference[]): Map<string, FieldReference[]> {
    const groups = new Map<string, FieldReference[]>();
    
    for (const field of fields) {
      if (!groups.has(field.datasetId)) {
        groups.set(field.datasetId, []);
      }
      groups.get(field.datasetId)!.push(field);
    }
    
    return groups;
  }

  /**
   * 查找公共维度
   */
  private findCommonDimensions(
    datasetIds: string[],
    allFields: Field[]
  ): Field[] {
    if (datasetIds.length < 2) return [];

    // 获取每个 Dataset 的字段
    const datasetFields = new Map<string, Field[]>();
    for (const datasetId of datasetIds) {
      datasetFields.set(
        datasetId,
        allFields.filter(f => f.datasetId === datasetId)
      );
    }

    // 查找所有 Dataset 中都存在的字段（名称和类型相同）
    const firstDatasetFields = datasetFields.get(datasetIds[0])!;
    const commonFields: Field[] = [];

    for (const field of firstDatasetFields) {
      let isCommon = true;
      
      for (let i = 1; i < datasetIds.length; i++) {
        const otherFields = datasetFields.get(datasetIds[i])!;
        const hasMatch = otherFields.some(
          f => f.fieldName.toLowerCase() === field.fieldName.toLowerCase() &&
               f.dataType === field.dataType
        );
        
        if (!hasMatch) {
          isCommon = false;
          break;
        }
      }
      
      if (isCommon && field.fieldType === 'dimension') {
        commonFields.push(field);
      }
    }

    // 优先选择日期、ID 类型的字段
    return commonFields.sort((a, b) => {
      const priority = ['datetime', 'string', 'integer'];
      const aIndex = priority.indexOf(a.dataType);
      const bIndex = priority.indexOf(b.dataType);
      return aIndex - bIndex;
    });
  }

  /**
   * 选择主 Dataset
   */
  private selectPrimaryDataset(groups: Map<string, FieldReference[]>): string {
    let maxCount = 0;
    let primaryId = '';
    
    for (const [datasetId, fields] of groups) {
      if (fields.length > maxCount) {
        maxCount = fields.length;
        primaryId = datasetId;
      }
    }
    
    return primaryId;
  }

  /**
   * 生成 Join 条件
   */
  private generateJoinConditions(
    primaryDatasetId: string,
    datasetIds: string[],
    commonDimensions: Field[]
  ): JoinCondition[] {
    const conditions: JoinCondition[] = [];
    const commonField = commonDimensions[0]; // 使用第一个公共维度

    for (const datasetId of datasetIds) {
      if (datasetId !== primaryDatasetId) {
        conditions.push({
          leftField: {
            datasetId: primaryDatasetId,
            tableName: commonField.tableName,
            fieldName: commonField.fieldName,
          },
          rightField: {
            datasetId,
            tableName: commonField.tableName,
            fieldName: commonField.fieldName,
          },
          joinType: 'inner',
        });
      }
    }

    return conditions;
  }

  /**
   * 构建简单 DAX 查询
   */
  private buildSimpleDAX(fields: FieldReference[], allFields: Field[]): string {
    const columns = fields.map(f => {
      const field = allFields.find(
        af => af.datasetId === f.datasetId &&
              af.tableName === f.tableName &&
              af.fieldName === f.fieldName
      );
      return `"${field?.displayName || f.fieldName}", ${f.tableName}[${f.fieldName}]`;
    });

    return `EVALUATE SUMMARIZECOLUMNS(\n  ${columns.join(',\n  ')}\n)`;
  }

  /**
   * 构建跨 Dataset DAX 查询
   */
  private buildCrossDatasetDAX(
    selectedFields: FieldReference[],
    allFields: Field[],
    primaryDatasetId: string,
    joinConditions: JoinCondition[]
  ): string {
    // 简化版本：生成注释说明
    const columns = selectedFields.map(f => {
      const field = allFields.find(
        af => af.datasetId === f.datasetId &&
              af.tableName === f.tableName &&
              af.fieldName === f.fieldName
      );
      return `-- ${field?.displayName || f.fieldName} from ${f.datasetId}`;
    });

    const joins = joinConditions.map(j => 
      `-- JOIN ${j.rightField.datasetId} ON ${j.leftField.fieldName} = ${j.rightField.fieldName}`
    );

    return `-- Cross-Dataset Query\n-- Primary Dataset: ${primaryDatasetId}\n${joins.join('\n')}\n${columns.join('\n')}`;
  }
}
