import { Field, createField } from '../../domain/entities/field';

export interface Workspace {
  workspaceId: string;
  name: string;
  datasets: Dataset[];
}

export interface Dataset {
  datasetId: string;
  name: string;
  tables: Table[];
}

export interface Table {
  tableName: string;
  fields: Field[];
}

/**
 * 内存存储的 Workspace 仓储
 */
export class InMemoryWorkspaceRepository {
  private workspaces: Map<string, Workspace> = new Map();

  constructor() {
    // 初始化示例数据
    this.initSampleData();
  }

  /**
   * 获取 Workspace
   */
  findById(workspaceId: string): Workspace | undefined {
    return this.workspaces.get(workspaceId);
  }

  /**
   * 获取所有 Workspace
   */
  findAll(): Workspace[] {
    return Array.from(this.workspaces.values());
  }

  /**
   * 获取 Workspace 下所有字段
   */
  getAllFields(workspaceId: string): Field[] {
    const workspace = this.workspaces.get(workspaceId);
    if (!workspace) return [];

    const fields: Field[] = [];
    for (const dataset of workspace.datasets) {
      for (const table of dataset.tables) {
        fields.push(...table.fields);
      }
    }
    return fields;
  }

  /**
   * 初始化示例数据
   */
  private initSampleData(): void {
    const salesWorkspace: Workspace = {
      workspaceId: 'ws-001',
      name: 'Sales Analytics',
      datasets: [
        {
          datasetId: 'ds-sales',
          name: 'Sales Dataset',
          tables: [
            {
              tableName: 'Sales',
              fields: [
                createField({
                  fieldId: 'f-001',
                  fieldName: 'SalesAmount',
                  displayName: '销售额',
                  dataType: 'decimal',
                  fieldType: 'measure',
                  tableName: 'Sales',
                  datasetId: 'ds-sales',
                  datasetName: 'Sales Dataset',
                  description: '总销售金额',
                }),
                createField({
                  fieldId: 'f-002',
                  fieldName: 'Quantity',
                  displayName: '数量',
                  dataType: 'integer',
                  fieldType: 'measure',
                  tableName: 'Sales',
                  datasetId: 'ds-sales',
                  datasetName: 'Sales Dataset',
                }),
                createField({
                  fieldId: 'f-003',
                  fieldName: 'OrderDate',
                  displayName: '订单日期',
                  dataType: 'datetime',
                  fieldType: 'dimension',
                  tableName: 'Sales',
                  datasetId: 'ds-sales',
                  datasetName: 'Sales Dataset',
                }),
              ],
            },
            {
              tableName: 'Products',
              fields: [
                createField({
                  fieldId: 'f-004',
                  fieldName: 'ProductName',
                  displayName: '产品名称',
                  dataType: 'string',
                  fieldType: 'dimension',
                  tableName: 'Products',
                  datasetId: 'ds-sales',
                  datasetName: 'Sales Dataset',
                }),
                createField({
                  fieldId: 'f-005',
                  fieldName: 'Category',
                  displayName: '产品类别',
                  dataType: 'string',
                  fieldType: 'dimension',
                  tableName: 'Products',
                  datasetId: 'ds-sales',
                  datasetName: 'Sales Dataset',
                }),
              ],
            },
          ],
        },
        {
          datasetId: 'ds-customers',
          name: 'Customer Dataset',
          tables: [
            {
              tableName: 'Customers',
              fields: [
                createField({
                  fieldId: 'f-006',
                  fieldName: 'CustomerName',
                  displayName: '客户名称',
                  dataType: 'string',
                  fieldType: 'dimension',
                  tableName: 'Customers',
                  datasetId: 'ds-customers',
                  datasetName: 'Customer Dataset',
                }),
                createField({
                  fieldId: 'f-007',
                  fieldName: 'Region',
                  displayName: '区域',
                  dataType: 'string',
                  fieldType: 'dimension',
                  tableName: 'Customers',
                  datasetId: 'ds-customers',
                  datasetName: 'Customer Dataset',
                }),
                createField({
                  fieldId: 'f-008',
                  fieldName: 'OrderDate',
                  displayName: '订单日期',
                  dataType: 'datetime',
                  fieldType: 'dimension',
                  tableName: 'Customers',
                  datasetId: 'ds-customers',
                  datasetName: 'Customer Dataset',
                  description: '公共维度字段',
                }),
              ],
            },
          ],
        },
      ],
    };

    this.workspaces.set(salesWorkspace.workspaceId, salesWorkspace);
  }
}
