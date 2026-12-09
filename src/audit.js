'use strict'

const path = require('node:path')

const SECRET_PATTERNS = [
  /(^|\/)\.env(?:\.|$)/i,
  /(^|\/)\.npmrc$/i,
  /(^|\/)(?:id_rsa|id_ed25519)(?:\.pub)?$/i,
  /\.(?:pem|key|p12|pfx)$/i,
  /(^|\/)credentials(?:\.json)?$/i,
  /(^|\/)\.git(?:\/|$)/i,
  /(^|\/)node_modules(?:\/|$)/i
]

function validSemver (value) {
  return typeof value === 'string' &&
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/.test(value)
}

function auditPackage (manifest, packedFiles = []) {
  const findings = []
  const add = (severity, code, message, file) => findings.push({ severity, code, message, ...(file ? { file } : {}) })

  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return [{ severity: 'error', code: 'INVALID_MANIFEST', message: 'package.json must contain a JSON object.' }]
  }

  if (typeof manifest.name !== 'string' || !manifest.name.trim()) add('error', 'MISSING_NAME', 'A non-empty package name is required.')
  if (!validSemver(manifest.version)) add('error', 'INVALID_VERSION', 'version must be a complete MAJOR.MINOR.PATCH version.')
  if (typeof manifest.description !== 'string' || !manifest.description.trim()) add('warning', 'MISSING_DESCRIPTION', 'Add a short package description.')
  if (typeof manifest.license !== 'string' || !manifest.license.trim()) add('warning', 'MISSING_LICENSE', 'Declare the package license.')
  if (manifest.private === true) add('error', 'PRIVATE_PACKAGE', 'private=true prevents publishing this package to npm.')
  if (manifest.deprecated) add('warning', 'DEPRECATED_PACKAGE', 'The manifest declares a deprecation message.')
  if (!manifest.repository) add('warning', 'MISSING_REPOSITORY', 'Add repository metadata so users can find the source.')
  if (!manifest.files || (!Array.isArray(manifest.files) && typeof manifest.files !== 'object')) {
    add('warning', 'NO_FILES_ALLOWLIST', 'Consider a files allowlist to make package contents intentional.')
  }

  const names = new Set(packedFiles.map(file => typeof file === 'string' ? file.replace(/\\/g, '/') : '').filter(Boolean))
  if (packedFiles.length > 0) {
    if (![...names].some(file => /^README(?:\.[^/]*)?$/i.test(path.posix.basename(file)))) {
      add('warning', 'README_NOT_PACKED', 'The package archive does not appear to include a README.')
    }
    if (![...names].some(file => /^LICENSE(?:\.[^/]*)?$/i.test(path.posix.basename(file)))) {
      add('warning', 'LICENSE_NOT_PACKED', 'The package archive does not appear to include a LICENSE file.')
    }
    for (const file of names) {
      if (SECRET_PATTERNS.some(pattern => pattern.test(file))) {
        add('error', 'SENSITIVE_FILE_PACKED', 'A sensitive or development-only path appears in the npm archive.', file)
      }
    }
    for (const field of ['main']) {
      if (typeof manifest[field] === 'string' && !names.has(manifest[field].replace(/^\.\//, ''))) {
        add('warning', 'ENTRYPOINT_NOT_PACKED', field + ' points to a file not listed in the package archive: ' + manifest[field])
      }
    }
  }

  return findings
}

module.exports = { auditPackage, validSemver }
