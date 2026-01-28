export type FieldType = 'measure' | 'dimension';
export type DataType = 'string' | 'integer' | 'decimal' | 'datetime' | 'boolean';

export interface Field {
  fieldId: string;
  fieldName: string;
  displayName: string;
  dataType: DataType;
  description?: string;
  fieldType: FieldType;
  tableName: string;
  datasetId: string;
  datasetName: string;
}

export function createField(params: {
  fieldId: string;
  fieldName: string;
  displayName: string;
  dataType: DataType;
  fieldType: FieldType;
  tableName: string;
  datasetId: string;
  datasetName: string;
  description?: string;
}): Field {
  return { ...params };
}
