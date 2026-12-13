import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const rules = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules starts with rules_version 2 and default-deny catch-all', () => {
  assert.match(rules, /rules_version\s*=\s*'2';/);
  assert.match(rules, /match \/\{document=\*\*\}\s*\{\s*allow read, write: if false;\s*\}/);
});

test('all blueprint collections have explicit match blocks in firestore.rules', () => {
  const collectionNames = Object.keys(blueprint.firestore).map((p) => p.split('/')[1]);
  for (const col of collectionNames) {
    assert.ok(
      rules.includes(`match /${col}/`),
      `Missing security rule match block for collection /${col}`
    );
  }
});

test('verified email check and bootstrapped super admin are strictly enforced', () => {
  assert.ok(rules.includes('request.auth.token.email_verified == true'));
  assert.ok(rules.includes("request.auth.token.email == 'upendra.matrix@gmail.com'"));
});

test('financial transactions, foundation ledger, and audit logs are strictly immutable', () => {
  const feeSection = rules.slice(rules.indexOf('match /fee_transactions/'), rules.indexOf('match /exam_results/'));
  assert.match(feeSection, /allow update:\s*if false;/);
  assert.match(feeSection, /allow delete:\s*if false;/);

  const foundationSection = rules.slice(rules.indexOf('match /foundation_records/'), rules.indexOf('match /audit_logs/'));
  assert.match(foundationSection, /allow update:\s*if false;/);
  assert.match(foundationSection, /allow delete:\s*if false;/);

  const auditSection = rules.slice(rules.indexOf('match /audit_logs/'));
  assert.match(auditSection, /allow update:\s*if false;/);
  assert.match(auditSection, /allow delete:\s*if false;/);
});

test('guardian PII isolation and unpublished result guard exist on read and list', () => {
  const studentSection = rules.slice(rules.indexOf('match /students/'), rules.indexOf('match /attendance/'));
  assert.ok(studentSection.includes('existing().guardianUid == request.auth.uid'));
  assert.ok(studentSection.includes('resource.data.guardianUid == request.auth.uid'));

  const examSection = rules.slice(rules.indexOf('match /exam_results/'), rules.indexOf('match /notices/'));
  assert.ok(examSection.includes("existing().status == 'published'"));
  assert.ok(examSection.includes("resource.data.status == 'published'"));
});
