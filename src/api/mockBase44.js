import seedData from './mockData.json';

// Deep clone seed data so mutations don't affect the original import
const store = JSON.parse(JSON.stringify(seedData));

let idCounter = Date.now();
function nextId() {
  return `mock_${++idCounter}`;
}

function sortBy(arr, field) {
  if (!field) return arr;
  const desc = field.startsWith('-');
  const key = desc ? field.slice(1) : field;
  return [...arr].sort((a, b) => {
    const av = a[key] ?? '';
    const bv = b[key] ?? '';
    const cmp = av < bv ? -1 : av > bv ? 1 : 0;
    return desc ? -cmp : cmp;
  });
}

function createEntityProxy(entityName) {
  function getData() {
    if (!store[entityName]) store[entityName] = [];
    return store[entityName];
  }

  return {
    async list(sortField, limit) {
      let data = getData();
      if (sortField) data = sortBy(data, sortField);
      if (limit) data = data.slice(0, limit);
      return data;
    },

    async filter(filterObj) {
      let data = getData();
      return data.filter(row =>
        Object.entries(filterObj).every(([key, val]) => row[key] === val)
      );
    },

    async create(record) {
      const now = new Date().toISOString();
      const newRecord = {
        ...record,
        id: nextId(),
        created_date: now,
        updated_date: now,
      };
      getData().push(newRecord);
      return newRecord;
    },

    async update(id, updates) {
      const data = getData();
      const idx = data.findIndex(r => r.id === id);
      if (idx === -1) throw new Error(`${entityName} with id ${id} not found`);
      data[idx] = { ...data[idx], ...updates, updated_date: new Date().toISOString() };
      return data[idx];
    },

    async delete(id) {
      const data = getData();
      const idx = data.findIndex(r => r.id === id);
      if (idx !== -1) data.splice(idx, 1);
    },
  };
}

// Lazily create entity proxies on access
const entitiesProxy = new Proxy({}, {
  get(target, prop) {
    if (!target[prop]) {
      target[prop] = createEntityProxy(prop);
    }
    return target[prop];
  }
});

export const base44 = {
  entities: entitiesProxy,
  auth: {
    async me() {
      return {
        id: 'mock_user_1',
        email: 'local@mock.dev',
        name: 'Local Developer',
      };
    },
    logout(redirectUrl) {
      console.log('[mock] logout called');
    },
    redirectToLogin(redirectUrl) {
      console.log('[mock] redirectToLogin called');
    },
  },
  integrations: {
    async llm(opts) {
      return { choices: [{ message: { content: 'Mock LLM response' } }] };
    },
  },
};
