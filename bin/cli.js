#!/usr/bin/env node
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const { spawnSync } = require('node:child_process')
const { auditPackage } = require('../src/audit')

function main () {
  const args = process.argv.slice(2)
  const json = args.includes('--json')
  const positional = args.filter(arg => arg !== '--json')
  if (positional.length > 1 || positional.some(arg => arg.startsWith('-'))) {
    process.stderr.write('Usage: npm-publish-guard [package-directory] [--json]\n')
    process.exitCode = 2
    return
  }

  const directory = path.resolve(positional[0] || '.')
  let manifest
  try {
    manifest = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'))
  } catch (error) {
    const finding = { severity: 'error', code: 'MANIFEST_READ_FAILED', message: 'Cannot read package.json: ' + error.message }
    output([finding], json)
    process.exitCode = 1
    return
  }

  const pack = spawnSync('npm', ['pack', '--dry-run', '--json', '--ignore-scripts'], {
    cwd: directory,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 4 * 1024 * 1024,
    windowsHide: true
  })

  if (pack.error || pack.status !== 0) {
    const detail = pack.error ? pack.error.message : (pack.stderr || 'npm pack exited with status ' + pack.status).trim()
    output([{ severity: 'error', code: 'PACK_FAILED', message: detail }], json)
    process.exitCode = 1
    return
  }

  let files
  try {
    const result = JSON.parse(pack.stdout)
    if (!Array.isArray(result) || !Array.isArray(result[0]?.files)) throw new Error('Unexpected npm pack output.')
    files = result[0].files.map(file => file.path)
  } catch (error) {
    output([{ severity: 'error', code: 'PACK_OUTPUT_INVALID', message: error.message }], json)
    process.exitCode = 1
    return
  }

  const findings = auditPackage(manifest, files)
  output(findings, json)
  if (findings.some(finding => finding.severity === 'error')) process.exitCode = 1
}

function output (findings, json) {
  if (json) {
    process.stdout.write(JSON.stringify({ ok: !findings.some(f => f.severity === 'error'), findings }, null, 2) + '\n')
    return
  }
  if (findings.length === 0) {
    process.stdout.write('No release issues found.\n')
    return
  }
  for (const finding of findings) {
    process.stdout.write('[' + finding.severity.toUpperCase() + '] ' + finding.code + ': ' + finding.message + (finding.file ? ' (' + finding.file + ')' : '') + '\n')
  }
  process.stdout.write(findings.filter(f => f.severity === 'error').length + ' error(s), ' + findings.filter(f => f.severity === 'warning').length + ' warning(s).\n')
}

main()
