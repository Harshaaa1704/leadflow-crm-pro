import test from 'node:test';
import assert from 'node:assert/strict';
import { validateActivityPayload, validateResourcePayload } from '../src/resources.js';

test('resource validation trims text and ignores fields outside the schema', () => {
  const result = validateResourcePayload('leads', {
    name: '  Morgan Lee  ',
    status: 'Qualified',
    is_admin: true
  });

  assert.deepEqual(result, { values: { name: 'Morgan Lee', status: 'Qualified' } });
});

test('resource validation rejects invalid enum, email, and negative amount', () => {
  assert.match(validateResourcePayload('leads', { name: 'Lead', status: 'Archived' }).error, /status/);
  assert.match(validateResourcePayload('contacts', { name: 'Contact', email: 'not-an-email' }).error, /email/);
  assert.match(validateResourcePayload('products', { name: 'Plan', price: '-1' }).error, /non-negative/);
});

test('partial updates must include at least one valid field', () => {
  assert.match(validateResourcePayload('leads', {}, { partial: true }).error, /No fields/);
  assert.deepEqual(
    validateResourcePayload('leads', { value: '1250' }, { partial: true }),
    { values: { value: 1250 } }
  );
});

test('task dates reject impossible calendar days', () => {
  assert.match(
    validateResourcePayload('tasks', { title: 'Call customer', due_date: '2026-02-30' }).error,
    /valid date/
  );
  assert.deepEqual(
    validateResourcePayload('tasks', { title: 'Call customer', due_date: '2026-02-28' }),
    { values: { title: 'Call customer', due_date: '2026-02-28' } }
  );
});

test('activity validation accepts known types and normalizes optional fields', () => {
  assert.deepEqual(
    validateActivityPayload({ type: ' Note ', subject: ' Follow up ', details: '  ' }),
    { values: { type: 'Note', subject: 'Follow up', details: '', related_to: '' } }
  );
  assert.match(validateActivityPayload({ type: 'Ping', subject: 'Follow up' }).error, /Activity type/);
});
