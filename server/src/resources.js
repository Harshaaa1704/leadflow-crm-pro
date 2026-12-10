const statusOptions = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Won', 'Lost'];

export const resources = {
  leads: {
    table: 'leads',
    fields: ['name', 'company', 'email', 'phone', 'source', 'status', 'priority', 'value', 'owner', 'notes'],
    required: 'name',
    enums: { status: statusOptions, priority: ['Low', 'Medium', 'High'] },
    numbers: ['value'],
    emails: ['email']
  },
  contacts: {
    table: 'contacts',
    fields: ['name', 'company', 'email', 'phone', 'title', 'status'],
    required: 'name',
    enums: { status: ['Active', 'Inactive'] },
    emails: ['email']
  },
  tasks: {
    table: 'tasks',
    fields: ['title', 'description', 'due_date', 'priority', 'status', 'related_to'],
    required: 'title',
    enums: { priority: ['Low', 'Medium', 'High'], status: ['Pending', 'Completed'] },
    dates: ['due_date']
  },
  products: {
    table: 'products',
    fields: ['name', 'category', 'price', 'description'],
    required: 'name',
    numbers: ['price']
  }
};

function isValidDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

export function validateResourcePayload(route, body, { partial = false } = {}) {
  const schema = resources[route];
  if (!schema) return { error: 'Unsupported resource' };
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'A JSON object is required' };
  }

  const values = {};
  for (const field of schema.fields) {
    if (body[field] === undefined) continue;

    if (schema.numbers?.includes(field)) {
      const value = Number(body[field]);
      if (!Number.isFinite(value) || value < 0) {
        return { error: `${field} must be a non-negative number` };
      }
      values[field] = value;
      continue;
    }

    if (typeof body[field] !== 'string') {
      return { error: `${field} must be text` };
    }

    const value = body[field].trim();
    if (value.length > 2000) return { error: `${field} must be 2000 characters or fewer` };
    if (schema.enums?.[field] && !schema.enums[field].includes(value)) {
      return { error: `${field} has an unsupported value` };
    }
    if (schema.emails?.includes(field) && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return { error: `${field} must be a valid email address` };
    }
    if (schema.dates?.includes(field) && value && !isValidDate(value)) {
      return { error: `${field} must be a valid date in YYYY-MM-DD format` };
    }
    values[field] = value;
  }

  if (!partial && !String(values[schema.required] || '').trim()) {
    return { error: `${schema.required} is required` };
  }
  if (partial && !Object.keys(values).length) return { error: 'No fields to update' };
  return { values };
}

export function validateActivityPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: 'A JSON object is required' };
  }
  const type = typeof body.type === 'string' ? body.type.trim() : '';
  const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
  if (!['Call', 'Email', 'Meeting', 'Note'].includes(type)) {
    return { error: 'Activity type must be Call, Email, Meeting or Note' };
  }
  if (!subject) return { error: 'Subject is required' };
  if (subject.length > 200) return { error: 'Subject must be 200 characters or fewer' };

  const details = typeof body.details === 'string' ? body.details.trim() : '';
  const relatedTo = typeof body.related_to === 'string' ? body.related_to.trim() : '';
  if (details.length > 2000 || relatedTo.length > 200) {
    return { error: 'Activity details or related contact is too long' };
  }
  return { values: { type, subject, details, related_to: relatedTo } };
}
