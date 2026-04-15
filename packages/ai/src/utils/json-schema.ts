export type JsonSchema = {
  type?: string | string[];
  description?: string;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  required?: string[];
  additionalProperties?: boolean;
  properties?: Record<string, JsonSchema>;
  items?: JsonSchema;
};

export function stringifySchema(schema: JsonSchema) {
  return JSON.stringify(schema, null, 2);
}
