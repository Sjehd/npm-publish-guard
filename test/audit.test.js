'use strict'

const test = require('node:test')
const assert = require('node:assert/strict')
const { auditPackage, validSemver } = require('../src/audit')

const valid = {
  name: 'example-package',
  version: '1.2.3',
  description: 'A useful example.',
  license: 'MIT',
  repository: 'https://github.com/example/example-package',
  files: ['src/', 'bin/'],
  main: 'index.js'
}

test('accepts complete semantic versions and rejects incomplete or malformed values', () => {
  assert.equal(validSemver('1.2.3'), true)
  assert.equal(validSemver('0.0.0-beta.1'), true)
  assert.equal(validSemver('1.2'), false)
  assert.equal(validSemver('01.2.3'), false)
  assert.equal(validSemver('v1.2.3'), false)
})

test('reports invalid manifests without throwing', () => {
  assert.equal(auditPackage(null)[0].code, 'INVALID_MANIFEST')
  assert.equal(auditPackage([])[0].code, 'INVALID_MANIFEST')
})

test('reports missing required metadata and private packages', () => {
  const findings = auditPackage({ name: '', version: '1.2', private: true })
  const codes = findings.map(f => f.code)
  assert.ok(codes.includes('MISSING_NAME'))
  assert.ok(codes.includes('INVALID_VERSION'))
  assert.ok(codes.includes('PRIVATE_PACKAGE'))
  assert.ok(codes.includes('MISSING_LICENSE'))
})

test('accepts a clean package archive', () => {
  const findings = auditPackage(valid, ['README.md', 'LICENSE', 'index.js', 'src/index.js'])
  assert.deepEqual(findings, [])
})

test('detects common secrets and development-only paths in packed files', () => {
  const files = ['README.md', 'LICENSE', 'index.js', '.env.production', '.npmrc', 'certs/private.pem', '.git/config', 'node_modules/pkg/index.js']
  const findings = auditPackage(valid, files)
  assert.equal(findings.filter(f => f.code === 'SENSITIVE_FILE_PACKED').length, 5)
})

test('warns when documented entrypoint is absent from the archive', () => {
  const findings = auditPackage(valid, ['README.md', 'LICENSE', 'src/index.js'])
  assert.ok(findings.some(f => f.code === 'ENTRYPOINT_NOT_PACKED'))
})

test('normalizes Windows separators before checking sensitive paths', () => {
  const findings = auditPackage(valid, ['README.md', 'LICENSE', 'certs\\private.key'])
  assert.ok(findings.some(f => f.code === 'SENSITIVE_FILE_PACKED'))
})
