export interface FieldReference {
  datasetId: string;
  tableName: string;
  fieldName: string;
}

export function createFieldReference(
  datasetId: string,
  tableName: string,
  fieldName: string
): FieldReference {
  return { datasetId, tableName, fieldName };
}

export function fieldReferenceToString(ref: FieldReference): string {
  return `${ref.datasetId}.${ref.tableName}.${ref.fieldName}`;
}
