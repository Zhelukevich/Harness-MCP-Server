import type { InputSchema } from './types.js';

export function validateToolArguments(
  schema: InputSchema,
  toolArguments: unknown,
): asserts toolArguments is Record<string, string> {
  if (
    !toolArguments ||
    typeof toolArguments !== 'object' ||
    Array.isArray(toolArguments)
  ) {
    throw Error('Expected object');
  }

  for (const requiredProperty of schema.required) {
    if (!(requiredProperty in toolArguments))
      throw Error('Missing ' + requiredProperty);
  }

  for (const [propertyName, propertyValue] of Object.entries(toolArguments)) {
    const propertySchema = schema.properties[propertyName];
    if (
      !propertySchema ||
      typeof propertyValue !== 'string' ||
      (propertySchema.minLength && !propertyValue.trim()) ||
      (propertySchema.enum && !propertySchema.enum.includes(propertyValue))
    ) {
      throw Error('Invalid ' + propertyName);
    }
  }
}
