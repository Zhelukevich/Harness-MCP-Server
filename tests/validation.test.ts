import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InputSchema } from '../src/tools/types.js';
import { validateToolArguments } from '../src/tools/validation.js';

const schema: InputSchema = {
  type: 'object',
  properties: {
    project_type: { type: 'string', enum: ['new', 'existing'] },
    stack: { type: 'string', minLength: 1 },
    detected_stack: { type: 'string' },
  },
  required: ['project_type', 'stack'],
  additionalProperties: false,
};

test('valid arguments include optional fields and preserve their values', () => {
  const toolArguments = {
    project_type: 'new',
    stack: ' Go ',
    detected_stack: '',
  };
  validateToolArguments(schema, toolArguments);
  assert.equal(toolArguments.stack, ' Go ');
  assert.doesNotThrow(() =>
    validateToolArguments(schema, { project_type: 'existing', stack: 'Go' }),
  );
});

for (const invalidArguments of [null, undefined, [], 'text', 1, true]) {
  test(`rejects non-object arguments: ${JSON.stringify(invalidArguments)}`, () => {
    assert.throws(
      () => validateToolArguments(schema, invalidArguments),
      /Expected object/,
    );
  });
}

const invalidFields = [
  { arguments: {}, message: 'Missing project_type' },
  { arguments: { project_type: 'new' }, message: 'Missing stack' },
  {
    arguments: { project_type: 'invalid', stack: 'Go' },
    message: 'Invalid project_type',
  },
  {
    arguments: { project_type: 1, stack: 'Go' },
    message: 'Invalid project_type',
  },
  { arguments: { project_type: 'new', stack: '' }, message: 'Invalid stack' },
  { arguments: { project_type: 'new', stack: '  ' }, message: 'Invalid stack' },
  {
    arguments: { project_type: 'new', stack: 'Go', extra: 'value' },
    message: 'Invalid extra',
  },
];

for (const invalidCase of invalidFields) {
  test(`rejects invalid fields: ${invalidCase.message}`, () => {
    assert.throws(() => validateToolArguments(schema, invalidCase.arguments), {
      message: invalidCase.message,
    });
  });
}

test('tools without arguments reject additional fields', () => {
  const emptySchema: InputSchema = {
    type: 'object',
    properties: {},
    required: [],
    additionalProperties: false,
  };
  assert.doesNotThrow(() => validateToolArguments(emptySchema, {}));
  assert.throws(
    () => validateToolArguments(emptySchema, { extra: 'value' }),
    /Invalid extra/,
  );
});
