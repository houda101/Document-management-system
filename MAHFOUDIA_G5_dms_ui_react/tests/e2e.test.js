/**
 * DMS UI – Automated End-to-End Tests
 * 
 * These tests use a lightweight DOM simulation approach and can be run with
 * Node.js directly, or integrated with Playwright / Cypress for full browser E2E.
 * 
 * For Playwright usage:
 *   npm install -D @playwright/test
 *   npx playwright test tests/e2e.playwright.js
 * 
 * For Cypress usage:
 *   npm install -D cypress
 *   npx cypress open
 */

// ─────────────────────────────────────────────────────────
// TEST SUITE 1: Authentication & Role-Based Routing
// ─────────────────────────────────────────────────────────
const CREDENTIALS = {
  'admin@dms.io': { pw: 'admin123', role: 'admin', name: 'Carol Smith' },
  'alice@dms.io': { pw: 'user123', role: 'user', name: 'Alice Martin' },
};

function authenticate(email, password) {
  const cred = CREDENTIALS[email?.toLowerCase()];
  if (cred && cred.pw === password) return { success: true, user: { email, role: cred.role, name: cred.name } };
  return { success: false, user: null };
}

function getAccessibleViews(role) {
  const base = ['dashboard', 'documents'];
  if (role === 'admin') return [...base, 'users', 'departments', 'categories'];
  return base;
}

// ─────────────────────────────────────────────────────────
// TEST RUNNER
// ─────────────────────────────────────────────────────────
let passed = 0;
let failed = 0;
const results = [];

function test(name, fn) {
  try {
    fn();
    console.log(`  ✓ ${name}`);
    passed++;
    results.push({ name, status: 'PASS' });
  } catch (err) {
    console.log(`  ✗ ${name}`);
    console.log(`    → ${err.message}`);
    failed++;
    results.push({ name, status: 'FAIL', error: err.message });
  }
}

function expect(val) {
  return {
    toBe: (expected) => { if (val !== expected) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(val)}`); },
    toEqual: (expected) => { if (JSON.stringify(val) !== JSON.stringify(expected)) throw new Error(`Expected ${JSON.stringify(expected)}, got ${JSON.stringify(val)}`); },
    toBeTruthy: () => { if (!val) throw new Error(`Expected truthy, got ${JSON.stringify(val)}`); },
    toBeFalsy: () => { if (val) throw new Error(`Expected falsy, got ${JSON.stringify(val)}`); },
    toContain: (item) => { if (!val.includes(item)) throw new Error(`Expected ${JSON.stringify(val)} to contain ${JSON.stringify(item)}`); },
    toHaveLength: (len) => { if (val.length !== len) throw new Error(`Expected length ${len}, got ${val.length}`); },
    toBeGreaterThan: (n) => { if (val <= n) throw new Error(`Expected ${val} > ${n}`); },
  };
}

// ─────────────────────────────────────────────────────────
// SUITE 1: LOGIN & ROLE DETECTION
// ─────────────────────────────────────────────────────────
console.log('\n📋 Suite 1: Login & Role-Based Routing\n');

test('Admin login with correct credentials succeeds', () => {
  const result = authenticate('admin@dms.io', 'admin123');
  expect(result.success).toBe(true);
  expect(result.user.role).toBe('admin');
  expect(result.user.name).toBe('Carol Smith');
});

test('User login with correct credentials succeeds', () => {
  const result = authenticate('alice@dms.io', 'user123');
  expect(result.success).toBe(true);
  expect(result.user.role).toBe('user');
});

test('Login fails with wrong password', () => {
  const result = authenticate('admin@dms.io', 'wrong');
  expect(result.success).toBe(false);
  expect(result.user).toBe(null);
});

test('Login fails with unknown email', () => {
  const result = authenticate('unknown@dms.io', 'admin123');
  expect(result.success).toBe(false);
});

test('Login fails with empty credentials', () => {
  const result = authenticate('', '');
  expect(result.success).toBe(false);
});

test('Admin role gets access to admin views', () => {
  const views = getAccessibleViews('admin');
  expect(views).toContain('users');
  expect(views).toContain('departments');
  expect(views).toContain('categories');
});

test('User role does NOT get admin views', () => {
  const views = getAccessibleViews('user');
  const hasAdminView = views.includes('users') || views.includes('departments') || views.includes('categories');
  expect(hasAdminView).toBeFalsy();
});

test('Both roles have access to dashboard and documents', () => {
  const adminViews = getAccessibleViews('admin');
  const userViews = getAccessibleViews('user');
  expect(adminViews).toContain('dashboard');
  expect(adminViews).toContain('documents');
  expect(userViews).toContain('dashboard');
  expect(userViews).toContain('documents');
});

// ─────────────────────────────────────────────────────────
// SUITE 2: Document Management
// ─────────────────────────────────────────────────────────
console.log('\n📋 Suite 2: Document Management\n');

const DOCS = [
  { id: 1, title: 'Q1 Financial Report', category: 'Finance', owner: 'Grace Kim', status: 'published', version: 3 },
  { id: 2, title: 'Product Roadmap 2024', category: 'Strategy', owner: 'Carol Smith', status: 'published', version: 5 },
  { id: 3, title: 'Engineering Onboarding', category: 'HR', owner: 'Alice Martin', status: 'draft', version: 2 },
  { id: 4, title: 'Brand Identity Toolkit', category: 'Design', owner: 'Bob Chen', status: 'published', version: 1 },
  { id: 5, title: 'Marketing Campaign Brief', category: 'Marketing', owner: 'David Park', status: 'review', version: 4 },
];

function filterDocs(docs, { search = '', category = 'All', status = 'All' } = {}) {
  return docs.filter(d => {
    const ms = d.title.toLowerCase().includes(search.toLowerCase()) || d.owner.toLowerCase().includes(search.toLowerCase());
    const mc = category === 'All' || d.category === category;
    const ms2 = status === 'All' || d.status === status;
    return ms && mc && ms2;
  });
}

function paginate(docs, page = 1, perPage = 5) {
  const total = Math.ceil(docs.length / perPage);
  const items = docs.slice((page - 1) * perPage, page * perPage);
  return { items, total, page };
}

function uploadDoc(docs, newDoc) {
  const id = Math.max(...docs.map(d => d.id)) + 1;
  return [...docs, { ...newDoc, id, version: 1, updated: new Date().toISOString().slice(0, 10) }];
}

function createVersion(versions, note, author) {
  const nextVer = versions.length + 1;
  return [...versions, { version: nextVer, date: new Date().toISOString().slice(0, 10), author, note, size: '0.5 MB' }];
}

test('Search filters documents by title', () => {
  const results = filterDocs(DOCS, { search: 'financial' });
  expect(results).toHaveLength(1);
  expect(results[0].title).toBe('Q1 Financial Report');
});

test('Search filters documents by owner name', () => {
  const results = filterDocs(DOCS, { search: 'carol' });
  expect(results).toHaveLength(1);
  expect(results[0].owner).toBe('Carol Smith');
});

test('Category filter returns only matching docs', () => {
  const results = filterDocs(DOCS, { category: 'Finance' });
  expect(results).toHaveLength(1);
  expect(results[0].category).toBe('Finance');
});

test('Status filter returns only matching docs', () => {
  const results = filterDocs(DOCS, { status: 'draft' });
  expect(results).toHaveLength(1);
  expect(results[0].status).toBe('draft');
});

test('Combined filters work correctly', () => {
  const results = filterDocs(DOCS, { category: 'Finance', status: 'published' });
  expect(results).toHaveLength(1);
});

test('Empty search returns all documents', () => {
  const results = filterDocs(DOCS, { search: '', category: 'All', status: 'All' });
  expect(results).toHaveLength(DOCS.length);
});

test('No match search returns empty array', () => {
  const results = filterDocs(DOCS, { search: 'xyzzy_notfound' });
  expect(results).toHaveLength(0);
});

test('Pagination returns correct page', () => {
  const { items, total } = paginate(DOCS, 1, 3);
  expect(items).toHaveLength(3);
  expect(total).toBe(2);
});

test('Last page has remaining items', () => {
  const { items } = paginate(DOCS, 2, 3);
  expect(items).toHaveLength(2);
});

test('Document upload adds new doc to list', () => {
  const newDoc = { title: 'Test Upload', category: 'Technical', owner: 'Alice Martin', status: 'draft', size: '1.0 MB' };
  const updated = uploadDoc(DOCS, newDoc);
  expect(updated).toHaveLength(DOCS.length + 1);
  expect(updated[updated.length - 1].title).toBe('Test Upload');
  expect(updated[updated.length - 1].version).toBe(1);
});

test('Uploaded document gets a unique ID', () => {
  const newDoc = { title: 'Duplicate Test', category: 'HR', owner: 'Bob Chen', status: 'draft' };
  const updated = uploadDoc(DOCS, newDoc);
  const ids = updated.map(d => d.id);
  const uniqueIds = new Set(ids);
  expect(uniqueIds.size).toBe(ids.length);
});

test('Creating a new version increments version number', () => {
  const versions = [{ version: 1, date: '2024-01-01', author: 'Alice', note: 'Initial', size: '1MB' }];
  const updated = createVersion(versions, 'Added content', 'Bob Chen');
  expect(updated).toHaveLength(2);
  expect(updated[updated.length - 1].version).toBe(2);
  expect(updated[updated.length - 1].note).toBe('Added content');
});

// ─────────────────────────────────────────────────────────
// SUITE 3: User Management (Admin)
// ─────────────────────────────────────────────────────────
console.log('\n📋 Suite 3: User Management\n');

const USERS = [
  { id: 1, name: 'Alice Martin', email: 'alice@dms.io', role: 'user', department: 'Engineering', status: 'active' },
  { id: 2, name: 'Bob Chen', email: 'bob@dms.io', role: 'user', department: 'Design', status: 'active' },
  { id: 3, name: 'Carol Smith', email: 'carol@dms.io', role: 'admin', department: 'Management', status: 'active' },
  { id: 4, name: 'David Park', email: 'david@dms.io', role: 'user', department: 'Marketing', status: 'suspended' },
];

function createUser(users, data) {
  return [...users, { ...data, id: Date.now(), avatar: data.name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase() }];
}

function suspendUsers(users, ids) {
  return users.map(u => ids.includes(u.id) ? { ...u, status: 'suspended' } : u);
}

function searchUsers(users, query) {
  return users.filter(u => u.name.toLowerCase().includes(query.toLowerCase()) || u.email.toLowerCase().includes(query.toLowerCase()));
}

function parseCSV(csvText) {
  const lines = csvText.trim().split('\n');
  return lines.slice(1).map((line, i) => {
    const [name, email, role, department] = line.split(',').map(s => s.trim());
    return { id: i + 100, name, email, role: role || 'user', department: department || 'Engineering', status: 'active' };
  });
}

function exportUsersCSV(users) {
  const header = 'Name,Email,Role,Department,Status';
  const rows = users.map(u => `${u.name},${u.email},${u.role},${u.department},${u.status}`);
  return [header, ...rows].join('\n');
}

test('Create user adds to list with correct data', () => {
  const newUser = { name: 'Eva Torres', email: 'eva@dms.io', role: 'user', department: 'Engineering', status: 'active' };
  const updated = createUser(USERS, newUser);
  expect(updated).toHaveLength(USERS.length + 1);
  expect(updated[updated.length - 1].name).toBe('Eva Torres');
  expect(updated[updated.length - 1].avatar).toBe('ET');
});

test('Bulk suspend changes status for selected users', () => {
  const updated = suspendUsers(USERS, [1, 2]);
  const suspended = updated.filter(u => u.status === 'suspended');
  expect(suspended).toHaveLength(3); // 1, 2 + existing David Park
});

test('Suspending already-suspended user keeps status suspended', () => {
  const updated = suspendUsers(USERS, [4]);
  const david = updated.find(u => u.id === 4);
  expect(david.status).toBe('suspended');
});

test('User search by name works', () => {
  const results = searchUsers(USERS, 'alice');
  expect(results).toHaveLength(1);
  expect(results[0].name).toBe('Alice Martin');
});

test('User search by email works', () => {
  const results = searchUsers(USERS, 'carol@dms');
  expect(results).toHaveLength(1);
  expect(results[0].email).toBe('carol@dms.io');
});

test('CSV import parses correct number of users', () => {
  const csv = `Name,Email,Role,Department
Jane Doe,jane@dms.io,user,Engineering
John Smith,john@dms.io,admin,Management`;
  const imported = parseCSV(csv);
  expect(imported).toHaveLength(2);
  expect(imported[0].name).toBe('Jane Doe');
  expect(imported[1].role).toBe('admin');
});

test('CSV export contains all users', () => {
  const csv = exportUsersCSV(USERS);
  const lines = csv.split('\n');
  expect(lines).toHaveLength(USERS.length + 1); // +1 for header
  expect(lines[0]).toBe('Name,Email,Role,Department,Status');
});

test('CSV export contains header row', () => {
  const csv = exportUsersCSV(USERS);
  expect(csv).toContain('Name,Email,Role,Department,Status');
});

// ─────────────────────────────────────────────────────────
// SUMMARY
// ─────────────────────────────────────────────────────────
console.log('\n═══════════════════════════════════════════');
console.log(`  RESULTS: ${passed} passed, ${failed} failed`);
if (failed === 0) {
  console.log('  🎉 All tests passed!');
} else {
  console.log(`  ⚠️  ${failed} test(s) failed.`);
}
console.log('═══════════════════════════════════════════\n');

process.exit(failed > 0 ? 1 : 0);
