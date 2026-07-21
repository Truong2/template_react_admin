#!/usr/bin/env node

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import process from 'node:process';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const VERSION = '2.4.1';
const here = path.dirname(fileURLToPath(import.meta.url));
const kitRoot = path.resolve(here, '..');
const rawArgv = process.argv.slice(2);
const parsed = parseArgs(rawArgv);
const command = parsed.positionals[0] || 'help';
const helpRequested = rawArgv.includes('--help') || rawArgv.includes('-h');

function parseArgs(argv) {
  const positionals = [];
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }
    const equalIndex = token.indexOf('=');
    if (equalIndex > 2) {
      options[token.slice(2, equalIndex)] = token.slice(equalIndex + 1);
      continue;
    }
    const key = token.slice(2);
    const next = argv[index + 1];
    if (next !== undefined && !next.startsWith('--')) {
      options[key] = next;
      index += 1;
    } else {
      options[key] = true;
    }
  }
  return { positionals, options };
}

function option(name, fallback = '') {
  return parsed.options[name] ?? fallback;
}

function flag(name) {
  return parsed.options[name] === true || parsed.options[name] === 'true';
}

function fail(message, details = []) {
  console.error(message);
  for (const detail of details) console.error(`- ${detail}`);
  process.exitCode = 1;
}

function exists(file) {
  return fs.existsSync(file);
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function readText(file) {
  return exists(file) ? fs.readFileSync(file, 'utf8') : '';
}

function writeText(file, text) {
  ensureDir(path.dirname(file));
  fs.writeFileSync(file, text);
}

function hash(value) {
  return crypto.createHash('sha256').update(value ?? '').digest('hex');
}

function readJson(file, fallback) {
  if (!exists(file)) {
    if (fallback !== undefined) return structuredClone(fallback);
    throw new Error(`Missing JSON file: ${file}`);
  }
  const text = readText(file).trim();
  if (!text) throw new Error(`Empty JSON file: ${file}`);
  try {
    return JSON.parse(text);
  } catch (error) {
    throw new Error(`Invalid JSON in ${file}: ${error.message}`);
  }
}

function writeJson(file, data) {
  writeText(file, `${JSON.stringify(data, null, 2)}\n`);
}

function jsonHash(data) {
  return hash(JSON.stringify(data));
}

function revisionDirectory(taskDir, kind) {
  return path.join(taskDir, 'revisions', kind);
}

function writeVersionedArtifact(taskDir, kind, currentFile, data) {
  const previous = readJson(currentFile, null);
  const revision = Number(previous?.revision || 0) + 1;
  const record = {
    ...data,
    revision,
    parentRevisionHash: previous ? jsonHash(previous) : null
  };
  const revisionDir = revisionDirectory(taskDir, kind);
  ensureDir(revisionDir);
  const revisionName = `${String(revision).padStart(4, '0')}-${jsonHash(record).slice(0, 12)}.json`;
  writeJson(path.join(revisionDir, revisionName), record);
  writeJson(currentFile, record);
  return record;
}

function invalidationPath(taskDir) {
  return path.join(taskDir, 'revisions', 'invalidations.json');
}

function invalidateArtifact(taskDir, kind, file, reason) {
  if (!exists(file)) return false;
  const current = readJson(file, null);
  if (current) {
    const dir = revisionDirectory(taskDir, kind);
    ensureDir(dir);
    const name = `invalidated-${new Date().toISOString().replace(/[:.]/g, '-')}-${jsonHash(current).slice(0, 12)}.json`;
    writeJson(path.join(dir, name), { ...current, invalidatedAt: now(), invalidationReason: reason });
  }
  fs.rmSync(file, { force: true });
  const history = readJson(invalidationPath(taskDir), { schemaVersion: 1, events: [] });
  history.events.push({ at: now(), kind, reason, previousHash: current ? jsonHash(current) : null });
  writeJson(invalidationPath(taskDir), history);
  return true;
}

function invalidateDownstream(taskDir, reason, from = 'plan') {
  const order = ['plan', 'implement', 'review', 'verify', 'handoff'];
  const index = Math.max(0, order.indexOf(from));
  const map = {
    plan: ['contract', 'task-contract.json'],
    review: ['review', 'review.json'],
    verify: ['evidence', 'evidence.json'],
    handoff: ['handoff', 'handoff.json']
  };
  for (const step of order.slice(index)) {
    if (!map[step]) continue;
    const [kind, name] = map[step];
    invalidateArtifact(taskDir, kind, path.join(taskDir, name), reason);
  }
  if (index <= order.indexOf('handoff')) fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
}


function schemaTypeMatches(value, expected) {
  if (expected === 'null') return value === null;
  if (expected === 'array') return Array.isArray(value);
  if (expected === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
  if (expected === 'integer') return Number.isInteger(value);
  return typeof value === expected;
}

function validateSchemaValue(value, schema, location = '$') {
  const errors = [];
  if (!schema || typeof schema !== 'object') return errors;
  const types = Array.isArray(schema.type) ? schema.type : schema.type ? [schema.type] : [];
  if (types.length && !types.some((type) => schemaTypeMatches(value, type))) return [`${location} must be ${types.join('|')}`];
  if (schema.oneOf) {
    const matches = schema.oneOf.filter((candidate) => validateSchemaValue(value, candidate, location).length === 0);
    if (matches.length !== 1) errors.push(`${location} must match exactly one schema variant`);
  }
  if (Object.prototype.hasOwnProperty.call(schema, 'const') && value !== schema.const) errors.push(`${location} must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.includes(value)) errors.push(`${location} must be one of ${schema.enum.join(', ')}`);
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) errors.push(`${location} must be >= ${schema.minimum}`);
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${location} is shorter than ${schema.minLength}`);
    if (schema.maxLength !== undefined && value.length > schema.maxLength) errors.push(`${location} is longer than ${schema.maxLength}`);
    if (schema.pattern && !(new RegExp(schema.pattern).test(value))) errors.push(`${location} does not match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${location} needs at least ${schema.minItems} items`);
    if (schema.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) errors.push(`${location} items must be unique`);
    if (schema.items) value.forEach((item, index) => errors.push(...validateSchemaValue(item, schema.items, `${location}[${index}]`)));
  }
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
    for (const key of schema.required || []) if (!Object.prototype.hasOwnProperty.call(value, key)) errors.push(`${location}.${key} is required`);
    for (const [key, child] of Object.entries(schema.properties || {})) if (Object.prototype.hasOwnProperty.call(value, key)) errors.push(...validateSchemaValue(value[key], child, `${location}.${key}`));
    if (schema.additionalProperties === false) {
      for (const key of Object.keys(value)) if (!(key in (schema.properties || {}))) errors.push(`${location}.${key} is not allowed`);
    } else if (schema.additionalProperties && typeof schema.additionalProperties === 'object') {
      for (const [key, childValue] of Object.entries(value)) if (!(key in (schema.properties || {}))) errors.push(...validateSchemaValue(childValue, schema.additionalProperties, `${location}.${key}`));
    }
  }
  return errors;
}

function validateWithBundledSchema(target, name, data) {
  const schemaPath = path.join(installedRoot(target), 'core', 'schemas', `${name}.schema.json`);
  const fallbackPath = path.join(kitRoot, 'core', 'schemas', `${name}.schema.json`);
  const file = exists(schemaPath) ? schemaPath : fallbackPath;
  if (!exists(file)) return [];
  return validateSchemaValue(data, readJson(file));
}

function splitList(value) {
  if (Array.isArray(value)) return value;
  return String(value || '')
    .split(/[;,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function now() {
  return new Date().toISOString();
}

function targetRoot() {
  return path.resolve(String(option('target', process.cwd())));
}

function installedRoot(target = targetRoot()) {
  return path.join(target, '.frontend-delivery');
}

function rel(file, target = targetRoot()) {
  return path.relative(target, file).replaceAll('\\', '/');
}

function coreFile(name, target = targetRoot()) {
  const installed = path.join(installedRoot(target), 'core', name);
  return exists(installed) ? installed : path.join(kitRoot, 'core', name);
}

function referenceFile(name, target = targetRoot()) {
  const installed = path.join(installedRoot(target), 'references', name);
  return exists(installed) ? installed : path.join(kitRoot, 'references', name);
}

function templateFile(name, target = targetRoot()) {
  const installed = path.join(installedRoot(target), 'templates', name);
  return exists(installed) ? installed : path.join(kitRoot, 'templates', name);
}

function configPath(target = targetRoot()) {
  return path.join(target, 'fe-kit.config.json');
}

function loadConfig(target = targetRoot()) {
  return readJson(configPath(target));
}

function modeAgentPolicy(config, step) {
  const policy = config.agents?.modePolicy || {};
  const selected = policy[step] || null;
  if (selected) return selected;
  const defaults = {
    plan: { agent: 'plan-agent', execution: 'isolated-llm', modelClass: 'strong-reasoning', effort: 'high' },
    implement: { agent: 'build-agent', execution: 'isolated-llm', modelClass: 'strong-coding', effort: 'high', oneChecklistItemPerRun: true },
    review: { agent: 'review-agent', execution: 'isolated-llm', modelClass: 'independent-code-review', effort: 'high', mustDifferFrom: 'implement' },
    fix: { agent: 'fix-agent', execution: 'isolated-llm', modelClass: 'strong-coding', effort: 'medium', freshContext: true, oneTargetPerRun: true },
    verify: { agent: null, execution: 'deterministic-cli' },
    handoff: { agent: null, execution: 'deterministic-template' }
  };
  return defaults[step] || { agent: null, execution: 'deterministic-cli' };
}

function providerModelFor(config, provider, step) {
  return config.agents?.providerModelMap?.[provider]?.[step] || null;
}

function loadProfiles(target = targetRoot()) {
  return readJson(coreFile('profiles.json', target)).profiles || {};
}

function loadFacets(target = targetRoot()) {
  return readJson(coreFile('facets.json', target));
}

function taskRoot(target = targetRoot()) {
  return path.join(target, 'docs', 'frontend-tasks');
}

function taskPath(taskDir) {
  return path.join(taskDir, 'task.json');
}

function lockPath(target = targetRoot()) {
  return path.join(installedRoot(target), 'worktree-lock.json');
}

function realPathIfExists(file) {
  if (!exists(file)) return null;
  return fs.realpathSync.native ? fs.realpathSync.native(file) : fs.realpathSync(file);
}

function nearestExistingParent(file) {
  let current = path.resolve(file);
  while (!exists(current)) {
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
  return current;
}

function isInsideRealRoot(realRoot, candidateReal) {
  const relative = path.relative(realRoot, candidateReal);
  return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

function safeRelativePath(root, candidate, { mustExist = false, allowDirectory = false } = {}) {
  if (typeof candidate !== 'string' || !candidate.trim()) throw new Error('Path is empty');
  if (path.isAbsolute(candidate)) throw new Error(`Absolute path is not allowed: ${candidate}`);
  const resolvedRoot = path.resolve(root);
  const resolved = path.resolve(root, candidate);
  const lexicalRelative = path.relative(resolvedRoot, resolved);
  if (lexicalRelative === '' || lexicalRelative.startsWith('..') || path.isAbsolute(lexicalRelative)) {
    throw new Error(`Path escapes repository root: ${candidate}`);
  }
  const rootAnchor = nearestExistingParent(resolvedRoot);
  const realRoot = realPathIfExists(rootAnchor) || path.resolve(rootAnchor);
  const checkTarget = exists(resolved) ? resolved : nearestExistingParent(resolved);
  const realTarget = realPathIfExists(checkTarget) || path.resolve(checkTarget);
  if (!isInsideRealRoot(realRoot, realTarget)) throw new Error(`Path escapes repository root through symlink: ${candidate}`);
  if (mustExist && !exists(resolved)) throw new Error(`Path does not exist: ${candidate}`);
  if (exists(resolved)) {
    const actual = realPathIfExists(resolved);
    if (!actual || !isInsideRealRoot(realRoot, actual)) throw new Error(`Path escapes repository root through symlink: ${candidate}`);
    if (!allowDirectory && fs.statSync(resolved).isDirectory()) throw new Error(`Path is a directory: ${candidate}`);
  }
  return lexicalRelative.replaceAll('\\\\', '/');
}

function sensitivePath(file) {
  const normalized = String(file || '').replaceAll('\\', '/').toLowerCase();
  return /(^|\/)\.env($|\.)/.test(normalized)
    || /(^|\/)(secrets?|credentials?)(\/|\.|$)/.test(normalized)
    || /(^|\/)id_rsa($|\.)/.test(normalized)
    || /\.(pem|key|p12|pfx)$/.test(normalized);
}

function internalSourcePath(file) {
  const normalized = String(file || '').replaceAll('\\', '/');
  return normalized.startsWith('.frontend-delivery/')
    || normalized.startsWith('.claude/')
    || normalized.startsWith('.codex/')
    || normalized.startsWith('.agents/')
    || normalized.startsWith('docs/frontend-tasks/')
    || normalized.startsWith('docs/frontend-context/');
}

function normalizeRepoPath(target, candidate, options = {}) {
  const normalized = safeRelativePath(target, candidate, options);
  if (sensitivePath(normalized)) throw new Error(`Sensitive file is not allowed: ${normalized}`);
  return normalized;
}

function taskInputPath(item) {
  return typeof item === 'string' ? item : item?.path;
}

function normalizeAcceptance(items) {
  return (items || []).map((item, index) => {
    if (typeof item === 'object' && item && item.id && item.text) return { id: String(item.id), text: String(item.text) };
    return { id: `AC-${String(index + 1).padStart(2, '0')}`, text: String(item) };
  });
}

function loadTask(taskDir) {
  const task = readJson(taskPath(taskDir));
  task.acceptance = normalizeAcceptance(task.acceptance);
  task.inputs = (task.inputs || []).map((item) => typeof item === 'string' ? { path: item } : item);
  return task;
}

function saveTask(taskDir, task) {
  task.updatedAt = now();
  const target = path.resolve(taskDir, '..', '..', '..');
  const errors = validateWithBundledSchema(target, 'task', task);
  if (errors.length) throw new Error(`Task schema validation failed: ${errors.join('; ')}`);
  writeJson(taskPath(taskDir), task);
}

function resolveTask(input, target = targetRoot()) {
  if (!input) return '';
  try {
    const direct = path.resolve(target, input);
    if (exists(taskPath(direct))) return direct;
  } catch {
    // Continue with task id lookup.
  }
  const nested = path.join(taskRoot(target), input);
  return exists(taskPath(nested)) ? nested : '';
}

function backupFile(target, file) {
  if (!exists(file)) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backup = path.join(installedRoot(target), 'backups', stamp, rel(file, target));
  ensureDir(path.dirname(backup));
  fs.copyFileSync(file, backup);
}

function copyManagedFile(src, dest, target) {
  if (!exists(src)) return;
  const next = readText(src);
  if (exists(dest) && readText(dest) === next) return;
  if (exists(dest)) backupFile(target, dest);
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

function copyManagedTree(src, dest, target) {
  if (!exists(src)) return;
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) copyManagedTree(from, to, target);
    else copyManagedFile(from, to, target);
  }
}

function copyIfMissing(src, dest) {
  if (exists(dest)) return false;
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
  return true;
}

function mergeManagedSection(src, dest, target) {
  const incoming = readText(src).trim();
  const start = '<!-- FE-KIT:START -->';
  const end = '<!-- FE-KIT:END -->';
  const sectionStart = incoming.indexOf(start);
  const sectionEnd = incoming.indexOf(end);
  const section = sectionStart >= 0 && sectionEnd > sectionStart
    ? incoming.slice(sectionStart, sectionEnd + end.length)
    : `${start}\n${incoming}\n${end}`;
  if (!exists(dest)) {
    writeText(dest, `${incoming}\n`);
    return;
  }
  const current = readText(dest);
  const oldStart = current.indexOf(start);
  const oldEnd = current.indexOf(end);
  const next = oldStart >= 0 && oldEnd > oldStart
    ? `${current.slice(0, oldStart)}${section}${current.slice(oldEnd + end.length)}`
    : `${current.trimEnd()}\n\n${section}\n`;
  if (next !== current) {
    backupFile(target, dest);
    writeText(dest, next);
  }
}

function migrateJsonCompatibleFile(target, legacyRelative, nextRelative) {
  const legacy = path.join(target, legacyRelative);
  const next = path.join(target, nextRelative);
  if (!exists(legacy) || exists(next)) return;
  const data = readJson(legacy);
  backupFile(target, legacy);
  writeJson(next, data);
}

function migrateLegacyTasks(target) {
  if (!exists(taskRoot(target))) return;
  for (const name of fs.readdirSync(taskRoot(target))) {
    const dir = path.join(taskRoot(target), name);
    if (!fs.statSync(dir).isDirectory()) continue;
    const legacy = path.join(dir, 'task.yaml');
    const next = path.join(dir, 'task.json');
    if (!exists(legacy) || exists(next)) continue;
    const data = readJson(legacy);
    data.acceptance = normalizeAcceptance(data.acceptance);
    data.inputs = (data.inputs || []).map((item) => typeof item === 'string' ? { path: item } : item);
    backupFile(target, legacy);
    writeJson(next, data);
  }
}

function cleanDeprecated(target) {
  const paths = [
    '.codex/prompts',
    '.github/copilot-instructions.md',
    '.github/instructions/frontend-review.instructions.md',
    '.github/instructions/frontend-task.instructions.md',
    '.cursor/rules',
    '.claude/commands/fe'
  ];
  for (const relative of paths) {
    const file = path.join(target, relative);
    if (!exists(file)) continue;
    if (fs.statSync(file).isDirectory()) {
      for (const child of fs.readdirSync(file)) backupFile(target, path.join(file, child));
      fs.rmSync(file, { recursive: true, force: true });
    } else {
      backupFile(target, file);
      fs.rmSync(file, { force: true });
    }
  }
}

function installOrUpgrade(kind = 'init') {
  const target = targetRoot();
  ensureDir(target);
  const agents = splitList(option('agents', 'claude,codex'));
  const allowed = new Set(['claude', 'codex']);
  const invalid = agents.filter((agent) => !allowed.has(agent));
  if (invalid.length) {
    fail('Unsupported agent.', [`Only claude and codex are accepted. Received: ${invalid.join(', ')}`]);
    return;
  }

  try {
    if (kind === 'upgrade') {
      migrateJsonCompatibleFile(target, 'fe-kit.config.yaml', 'fe-kit.config.json');
      migrateLegacyTasks(target);
    }
  } catch (error) {
    fail('Legacy migration failed.', [error.message]);
    return;
  }
  if (kind === 'upgrade' || flag('clean-deprecated')) cleanDeprecated(target);

  copyManagedFile(path.join(kitRoot, 'bin', 'fe-kit.mjs'), path.join(target, 'bin', 'fe-kit.mjs'), target);
  copyManagedTree(path.join(kitRoot, 'core'), path.join(installedRoot(target), 'core'), target);
  copyManagedTree(path.join(kitRoot, 'references'), path.join(installedRoot(target), 'references'), target);
  copyManagedTree(path.join(kitRoot, 'templates'), path.join(installedRoot(target), 'templates'), target);
  copyIfMissing(path.join(kitRoot, 'templates', 'fe-kit.config.json'), configPath(target));
  copyIfMissing(path.join(kitRoot, 'templates', 'engineering.md'), path.join(target, 'docs', 'frontend-context', 'engineering.md'));
  ensureDir(taskRoot(target));

  const sharedSkill = path.join(kitRoot, 'adapters', 'shared', 'skills', 'frontend-delivery');
  if (agents.includes('claude')) {
    copyManagedTree(path.join(kitRoot, 'adapters', 'claude', 'commands'), path.join(target, '.claude', 'commands'), target);
    copyManagedTree(sharedSkill, path.join(target, '.claude', 'skills', 'frontend-delivery'), target);
    mergeManagedSection(path.join(kitRoot, 'templates', 'root', 'CLAUDE.md'), path.join(target, 'CLAUDE.md'), target);
  }
  if (agents.includes('codex')) {
    copyManagedTree(sharedSkill, path.join(target, '.agents', 'skills', 'frontend-delivery'), target);
    mergeManagedSection(path.join(kitRoot, 'templates', 'root', 'AGENTS.md'), path.join(target, 'AGENTS.md'), target);
  }
  if (flag('ci')) {
    copyManagedFile(
      path.join(kitRoot, 'integrations', 'github-actions', 'frontend-delivery.yml'),
      path.join(target, '.github', 'workflows', 'frontend-delivery.yml'),
      target
    );
  }
  writeJson(path.join(installedRoot(target), 'install.json'), {
    version: VERSION,
    agents,
    installedAt: now(),
    mode: kind
  });
  console.log(`${kind === 'upgrade' ? 'Upgraded' : 'Installed'} Frontend Delivery Agents Kit v${VERSION}`);
  console.log(`Agents: ${agents.join(', ')}`);
  console.log(`Target: ${target}`);
}

function localDateKey() {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}${map.month}${map.day}`;
}

function nextLocalId(target) {
  const prefix = `LOCAL-${localDateKey()}-`;
  const dirs = exists(taskRoot(target)) ? fs.readdirSync(taskRoot(target)) : [];
  const max = dirs
    .filter((name) => name.startsWith(prefix))
    .map((name) => Number(name.slice(prefix.length)))
    .filter(Number.isFinite)
    .reduce((left, right) => Math.max(left, right), 0);
  return `${prefix}${String(max + 1).padStart(3, '0')}`;
}

function words(text) {
  const stop = new Set(['them', 'sua', 'loi', 'cho', 'voi', 'trong', 'from', 'with', 'this', 'that', 'task', 'frontend', 'feature']);
  return [...new Set(String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .split(/[^a-z0-9_-]+/)
    .filter((word) => word.length >= 4 && !stop.has(word)))];
}

function inferFacets(text, explicit, target) {
  const data = loadFacets(target);
  const selected = new Set(splitList(explicit));
  const haystack = String(text || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  for (const [name, info] of Object.entries(data.facets || {})) {
    if ((info.keywords || []).some((keyword) => haystack.includes(String(keyword).toLowerCase()))) selected.add(name);
  }
  return [...selected];
}

function inferProfile(text, facets, requested, target) {
  const profiles = loadProfiles(target);
  const config = loadConfig(target);
  const policy = config.context?.profilePolicy || {};
  const rank = { quick: 0, standard: 1, strict: 2 };
  if (requested && requested !== 'auto') {
    if (!profiles[requested]) throw new Error(`Invalid profile: ${requested}`);
    return { requested, candidate: requested, selected: requested, reasons: ['Explicit profile request'] };
  }
  const data = loadFacets(target);
  const haystack = String(text || '').toLowerCase();
  let candidate = String(policy.default || 'standard');
  const reasons = [];
  if ((data.quick_keywords || []).some((keyword) => haystack.includes(String(keyword).toLowerCase()))) {
    candidate = 'quick';
    reasons.push('Matched quick-task keyword');
  }
  if ((data.strict_triggers || []).some((facet) => facets.includes(facet))) {
    candidate = 'strict';
    reasons.push(`Matched strict facet: ${(data.strict_triggers || []).filter((facet) => facets.includes(facet)).join(', ')}`);
  }
  const strictKeyword = (data.strict_keywords || []).find((keyword) => haystack.includes(String(keyword).toLowerCase()));
  if (strictKeyword) {
    candidate = 'strict';
    reasons.push(`Matched strict keyword: ${strictKeyword}`);
  }
  const maxAuto = profiles[policy.maxAutoProfile] ? policy.maxAutoProfile : 'standard';
  const selected = rank[candidate] > rank[maxAuto] ? maxAuto : candidate;
  if (selected !== candidate) reasons.push(`Auto profile capped at ${maxAuto}; use --profile ${candidate} to opt in`);
  if (!reasons.length) reasons.push(`Used default auto profile: ${selected}`);
  return { requested: 'auto', candidate, selected, reasons };
}

function parentScope(file) {
  const directory = path.posix.dirname(file.replaceAll('\\', '/'));
  return directory === '.' ? file : directory;
}

function defaultAllowedPaths(config, facets, sources) {
  const allowed = new Set(sources.map(parentScope));
  const addPath = (value) => { if (value) allowed.add(String(value)); };
  if (facets.some((facet) => ['ui', 'form', 'responsive', 'accessibility', 'bugfix', 'refactor', 'performance'].includes(facet))) {
    addPath(config.paths?.features);
    addPath(config.paths?.sharedComponents);
  }
  if (facets.some((facet) => ['api', 'server-state', 'client-state', 'permission', 'security'].includes(facet))) addPath(config.paths?.api);
  if (facets.includes('testing') || facets.includes('bugfix') || facets.includes('refactor')) addPath(config.paths?.tests);
  if (facets.includes('build')) {
    ['package.json', 'tsconfig.json', 'next.config.js', 'next.config.mjs', 'vite.config.ts', 'vite.config.js'].forEach((file) => allowed.add(file));
  }
  return [...allowed].filter(Boolean);
}

function createTaskData({ target, id, title, description, facetsText, profileText, sourcesText, acceptanceText, scopeInText, scopeOutText, allowedPathsText, inputsText, commandsText, scopeMode, agent }) {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) throw new Error('Task ID may contain only letters, numbers, dot, dash and underscore.');
  const combined = `${title}\n${description}\n${facetsText || ''}`;
  const facets = inferFacets(combined, facetsText, target);
  const profileDecision = inferProfile(combined, facets, profileText || 'auto', target);
  const profile = profileDecision.selected;
  const profiles = loadProfiles(target);
  const sources = splitList(sourcesText).map((file) => normalizeRepoPath(target, file, { mustExist: true }));
  const inputPaths = splitList(inputsText).map((file) => normalizeRepoPath(target, file, { mustExist: true }));
  const acceptanceTexts = splitList(acceptanceText);
  if (!acceptanceTexts.length) acceptanceTexts.push(`The result satisfies the task description: ${description}`);
  const acceptance = normalizeAcceptance(acceptanceTexts);
  const config = loadConfig(target);
  const explicitAllowed = splitList(allowedPathsText).map((file) => normalizeRepoPath(target, file, { mustExist: false, allowDirectory: true }));
  const allowedPaths = explicitAllowed.length ? explicitAllowed : defaultAllowedPaths(config, facets, sources);
  if (!allowedPaths.length && scopeMode !== 'repository-wide') {
    throw new Error('allowedPaths is empty. Provide --source, --allowed-paths, a recognized facet, or --scope-mode repository-wide.');
  }
  for (const file of sources) if (internalSourcePath(file)) throw new Error(`Internal kit path cannot be a source: ${file}`);
  const steps = profiles[profile]?.steps || [];
  const template = readJson(templateFile('task.json', target));
  return {
    ...template,
    schemaVersion: 2,
    id,
    title,
    description,
    profile,
    profileDecision,
    facets,
    acceptance,
    scope: {
      mode: scopeMode || 'bounded',
      in: splitList(scopeInText || description),
      out: splitList(scopeOutText || 'Do not change unrelated behavior'),
      allowedPaths
    },
    sources,
    inputs: inputPaths.map((file) => ({ path: file })),
    verification: { requiredCommands: splitList(commandsText) },
    workflow: { status: 'active', currentStep: steps[0] || 'implement', completedSteps: ['understand'], blocked: null },
    context: { expandedFiles: [], expandedFilesByStep: {}, expansionHistory: [] },
    execution: {
      createdBy: agent || 'human', plannedBy: null, implementedBy: null, reviewedBy: null,
      branch: gitBranch(target), worktree: target
    },
    compiledContract: null,
    capabilities: detectCapabilities(target, config),
    decisions: [],
    createdAt: now(),
    updatedAt: now()
  };
}

function taskCreate({ textOverride = '', printContext = false } = {}) {
  const target = targetRoot();
  const idArg = (command === 'new-task' ? parsed.positionals[1] : parsed.positionals[2]) || '';
  const text = String(textOverride || option('text', '')).trim();
  const id = idArg || nextLocalId(target);
  const dir = path.join(taskRoot(target), id);
  if (exists(dir)) throw new Error(`Task already exists: ${id}`);
  const title = String(option('title', text || id)).trim();
  const description = String(option('description', text || title)).trim();
  const task = createTaskData({
    target,
    id,
    title,
    description,
    facetsText: option('facets', ''),
    profileText: option('profile', 'auto'),
    sourcesText: option('source', ''),
    acceptanceText: option('acceptance', ''),
    scopeInText: option('in-scope', ''),
    scopeOutText: option('out-scope', ''),
    allowedPathsText: option('allowed-paths', ''),
    inputsText: option('input', ''),
    commandsText: option('commands', ''),
    scopeMode: option('scope-mode', ''),
    agent: option('agent', 'human')
  });
  ensureDir(path.join(dir, 'logs'));
  writeJson(taskPath(dir), task);
  if (loadProfiles(target)[task.profile]?.plan_required) {
    writeText(path.join(dir, 'plan.md'), readText(templateFile('plan.md', target)).replaceAll('<TASK_ID>', id));
  }
  if (!printContext) {
    console.log(`Created ${id}`);
    console.log(`Profile: ${task.profile}`);
    console.log(`Profile decision: ${(task.profileDecision?.reasons || []).join('; ')}`);
    console.log(`Facets: ${task.facets.join(', ') || 'none'}`);
    console.log(`Current step: ${task.workflow.currentStep}`);
  }
  return { id, dir, task };
}

function taskList() {
  const target = targetRoot();
  const rows = [];
  for (const name of exists(taskRoot(target)) ? fs.readdirSync(taskRoot(target)) : []) {
    const dir = path.join(taskRoot(target), name);
    if (!exists(taskPath(dir))) continue;
    const task = loadTask(dir);
    rows.push(`${task.id}\t${task.profile}\t${task.workflow?.status}\t${task.workflow?.currentStep || '-'}\t${task.title}`);
  }
  console.log(rows.join('\n'));
}

function gitOutput(cwd, gitArgs) {
  try {
    return execFileSync('git', gitArgs, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function isGitRepo(target) {
  return gitOutput(target, ['rev-parse', '--is-inside-work-tree']) === 'true';
}

function gitHead(target) {
  return gitOutput(target, ['rev-parse', 'HEAD']);
}

function gitBranch(target) {
  return gitOutput(target, ['branch', '--show-current']);
}

function gitChangedFiles(target, base = '') {
  if (!isGitRepo(target)) return [];
  const found = new Set();
  const commands = base
    ? [['diff', '--name-only', `${base}...HEAD`], ['diff', '--name-only', 'HEAD']]
    : [['diff', '--name-only', 'HEAD']];
  for (const args of commands) for (const file of gitOutput(target, args).split(/\r?\n/).filter(Boolean)) found.add(file.replaceAll('\\', '/'));
  for (const file of gitOutput(target, ['ls-files', '--others', '--exclude-standard']).split(/\r?\n/).filter(Boolean)) found.add(file.replaceAll('\\', '/'));
  return [...found];
}

function fileStateHash(target, file) {
  const absolute = path.join(target, file);
  if (!exists(absolute)) return '__missing__';
  if (fs.statSync(absolute).isDirectory()) return '__directory__';
  return hash(fs.readFileSync(absolute));
}

function ignoredChangedPath(target, file) {
  const ignore = loadConfig(target).verification?.ignoreChangedPaths || [];
  return ignore.some((prefix) => file === prefix || file.startsWith(prefix));
}

function hashDirectory(root, ignored = []) {
  const parts = [];
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignored.includes(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else parts.push(rel(file, root), hash(fs.readFileSync(file)));
    }
  }
  if (exists(root)) walk(root);
  return hash(parts.sort().join('\n'));
}

function worktreeHash(target) {
  if (!isGitRepo(target)) return hashDirectory(target, ['node_modules', '.git', 'dist', 'build', '.next', '.frontend-delivery']);
  const parts = [gitHead(target)];
  const files = gitChangedFiles(target).filter((file) => !ignoredChangedPath(target, file)).sort();
  for (const file of files) parts.push(file, fileStateHash(target, file));
  return hash(parts.join('\n'));
}

function taskChangedFiles(taskDir, target) {
  const baseline = readJson(path.join(taskDir, 'baseline.json'), {});
  const found = new Set();
  const currentWorking = gitChangedFiles(target);
  const baselineHashes = baseline.changedFileHashes || {};
  for (const file of currentWorking) {
    if (!(file in baselineHashes) || baselineHashes[file] !== fileStateHash(target, file)) found.add(file);
  }
  if (baseline.headCommit && gitHead(target) && baseline.headCommit !== gitHead(target)) {
    for (const file of gitOutput(target, ['diff', '--name-only', `${baseline.headCommit}..HEAD`]).split(/\r?\n/).filter(Boolean)) found.add(file.replaceAll('\\', '/'));
  }
  return [...found];
}

function deliveryChangedFiles(taskDir, target) {
  return taskChangedFiles(taskDir, target).filter((file) => !ignoredChangedPath(target, file));
}

function taskChangeSetHash(taskDir, target) {
  const files = taskChangedFiles(taskDir, target).filter((file) => !ignoredChangedPath(target, file)).sort();
  const parts = [];
  for (const file of files) parts.push(file, fileStateHash(target, file));
  return hash(parts.join('\n'));
}

function releaseTaskLock(target, taskId) {
  const lock = readJson(lockPath(target), {});
  if (lock.taskId === taskId && exists(lockPath(target))) fs.rmSync(lockPath(target), { force: true });
}

function claimTaskLock(target, task, agent) {
  const file = lockPath(target);
  const lock = readJson(file, {});
  if (lock.taskId && lock.taskId !== task.id) {
    const otherDir = resolveTask(lock.taskId, target);
    const other = otherDir ? loadTask(otherDir) : {};
    if (['active', 'blocked'].includes(other.workflow?.status) && !flag('switch')) {
      fail(`Worktree is already claimed by task ${lock.taskId}.`, [`Use --switch to intentionally move WIP to ${task.id}.`]);
      return false;
    }
  }
  writeJson(file, { taskId: task.id, agent, branch: gitBranch(target), worktree: target, claimedAt: now() });
  return true;
}


function projectConfigErrors(target, config = loadConfig(target)) {
  const errors = validateWithBundledSchema(target, 'project', config);
  if (!config.project?.name || /^<.*>$/.test(config.project.name)) errors.push('Project name is not detected/configured');
  if (!config.project?.framework || config.project.framework === 'unknown') errors.push('Project framework is unknown; configure fe-kit.config.json');
  if (!config.project?.sourceRoot) errors.push('Project sourceRoot is missing');
  else {
    try { normalizeRepoPath(target, config.project.sourceRoot, { mustExist: true, allowDirectory: true }); }
    catch (error) { errors.push(`Project sourceRoot is invalid: ${error.message}`); }
  }
  return errors;
}

function validateTaskBasics(task, target) {
  const errors = [...projectConfigErrors(target)];
  let profiles = {};
  let facets = {};
  try { profiles = loadProfiles(target); } catch (error) { errors.push(error.message); }
  try { facets = loadFacets(target).facets || {}; } catch (error) { errors.push(error.message); }
  if (task.schemaVersion !== 2) errors.push('task.json requires schemaVersion=2');
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(String(task.id || ''))) errors.push('Invalid task id');
  for (const key of ['title', 'description', 'profile', 'facets', 'acceptance', 'scope', 'workflow']) {
    if (task[key] === undefined || task[key] === null || task[key] === '') errors.push(`Missing ${key}`);
  }
  if (!profiles[task.profile]) errors.push(`Invalid profile: ${task.profile}`);
  if (!Array.isArray(task.facets)) errors.push('facets must be an array');
  else for (const facet of task.facets) if (!facets[facet]) errors.push(`Unsupported facet: ${facet}`);
  const acceptance = normalizeAcceptance(task.acceptance);
  if (!acceptance.length || acceptance.some((item) => !/^AC-\d+$/.test(item.id) || item.text.trim().length < 8)) errors.push('Acceptance items require unique AC ids and clear text');
  if (new Set(acceptance.map((item) => item.id)).size !== acceptance.length) errors.push('Acceptance ids must be unique');
  if (!Array.isArray(task.scope?.allowedPaths) || (!task.scope.allowedPaths.length && task.scope?.mode !== 'repository-wide')) errors.push('allowedPaths cannot be empty unless scope.mode=repository-wide');
  for (const candidate of task.scope?.allowedPaths || []) {
    try { normalizeRepoPath(target, candidate, { allowDirectory: true }); } catch (error) { errors.push(error.message); }
  }
  for (const candidate of task.sources || []) {
    try {
      const normalized = normalizeRepoPath(target, candidate, { mustExist: true });
      if (internalSourcePath(normalized)) errors.push(`Internal kit path cannot be a source: ${normalized}`);
    } catch (error) { errors.push(error.message); }
  }
  for (const item of task.inputs || []) {
    try { normalizeRepoPath(target, taskInputPath(item), { mustExist: true }); } catch (error) { errors.push(error.message); }
  }
  if (task.workflow?.blocked) errors.push(`Task is blocked: ${task.workflow.blocked.question || task.workflow.blocked.type}`);
  return [...new Set(errors)];
}

function section(text, heading) {
  const regex = new RegExp(`^##\\s+${heading}\\s*$`, 'im');
  const match = regex.exec(text);
  if (!match) return '';
  const rest = text.slice(match.index + match[0].length);
  const next = rest.search(/^##\s+/m);
  return (next >= 0 ? rest.slice(0, next) : rest).trim();
}

function planMappedAcceptanceIds(text) {
  const mapped = new Set();
  for (const line of section(text, 'Acceptance mapping').split(/\r?\n/)) {
    if (!/^\|/.test(line) || /Acceptance\s*\||---/i.test(line)) continue;
    const cells = line.split('|').map((cell) => cell.trim()).filter(Boolean);
    if (cells.length >= 3 && /^AC-\d+$/.test(cells[0]) && cells[1].length >= 3 && cells[2].length >= 3) mapped.add(cells[0]);
  }
  return mapped;
}


function tableRows(text, heading) {
  const rows = [];
  for (const line of section(text, heading).split(/\r?\n/)) {
    if (!/^\s*\|/.test(line) || /\|\s*-{3,}/.test(line)) continue;
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((cell) => cell.trim());
    if (!cells.length || /^(ID|File\/path|Acceptance)$/i.test(cells[0])) continue;
    rows.push(cells);
  }
  return rows;
}


function fileLineCount(file) {
  return readText(file).split(/\r?\n/).length;
}

function symbolDeclarationLine(file, symbol) {
  const escaped = String(symbol).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`\\b(?:export\\s+)?(?:default\\s+)?(?:async\\s+)?function\\s+${escaped}\\b`),
    new RegExp(`\\b(?:export\\s+)?(?:default\\s+)?class\\s+${escaped}\\b`),
    new RegExp(`\\b(?:export\\s+)?(?:interface|type|enum|namespace)\\s+${escaped}\\b`),
    new RegExp(`\\b(?:export\\s+)?(?:const|let|var)\\s+${escaped}\\b`),
    new RegExp(`\\b${escaped}\\s*[:=]\\s*(?:async\\s*)?(?:\\([^)]*\\)|[A-Za-z_$][\\w$]*)\\s*=>`)
  ];
  const lines = readText(file).split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) if (patterns.some((pattern) => pattern.test(lines[index]))) return index + 1;
  return 0;
}

function validateSourceSelector(item, target, label = 'source context') {
  const errors = [];
  let normalized;
  try { normalized = normalizeRepoPath(target, item.path, { mustExist: true }); }
  catch (error) { return [`${label} path is invalid: ${item.path} (${error.message})`]; }
  const file = path.join(target, normalized);
  const lineCount = fileLineCount(file);
  for (const range of item.ranges || []) {
    if (!Number.isInteger(range.start) || !Number.isInteger(range.end) || range.start < 1 || range.end < range.start || range.end > lineCount) {
      errors.push(`${label} range is invalid for ${normalized}: ${range.start}-${range.end}; lines=${lineCount}`);
    }
  }
  for (const symbol of item.symbols || []) if (!symbolDeclarationLine(file, symbol)) errors.push(`${label} symbol does not exist in ${normalized}: ${symbol}`);
  return errors;
}

function explicitSelectorRanges(file, candidate, maxLines = 220) {
  if (candidate.ranges?.length) return candidate.ranges;
  if (!candidate.symbols?.length) return null;
  const lineCount = fileLineCount(file);
  const ranges = [];
  for (const symbol of candidate.symbols) {
    const line = symbolDeclarationLine(file, symbol);
    if (!line) throw new Error(`Explicit source symbol not found: ${candidate.path}#${symbol}`);
    const start = Math.max(1, line - 12);
    const end = Math.min(lineCount, start + Math.min(maxLines, 120) - 1);
    ranges.push({ start, end });
  }
  return ranges;
}

function parseSourceContext(value, target) {
  const items = [];
  for (const raw of String(value || '').split(';').map((item) => item.trim()).filter(Boolean)) {
    const rangeMatch = raw.match(/^(.+?):(\d+)-(\d+)$/);
    const symbolMatch = raw.match(/^(.+?)#(.+)$/);
    const candidate = rangeMatch ? rangeMatch[1] : symbolMatch ? symbolMatch[1] : raw;
    let normalized;
    try { normalized = normalizeRepoPath(target, candidate, { mustExist: false }); } catch { normalized = candidate.replaceAll('\\', '/'); }
    const item = { path: normalized };
    if (rangeMatch) item.ranges = [{ start: Number(rangeMatch[2]), end: Number(rangeMatch[3]) }];
    if (symbolMatch) item.symbols = splitList(symbolMatch[2].replaceAll('+', ','));
    items.push(item);
  }
  return items;
}

function parsePatternReferences(value, target) {
  const result = [];
  for (const raw of String(value || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean)) {
    if (/^baseline:/i.test(raw)) {
      const ruleIds = raw.slice(raw.indexOf(':') + 1).split(',').map((item) => item.trim()).filter(Boolean);
      for (const ruleId of ruleIds) result.push({ type: 'baseline', ruleId });
      continue;
    }
    for (const item of parseSourceContext(raw, target)) result.push({ type: 'source', ...item });
  }
  return result;
}

function parseQualityContracts(text, target) {
  const result = new Map();
  for (const cells of tableRows(text, 'Quality contract')) {
    const [id, patternReferences, reuseTargets, architectureRules, forbiddenChanges, qualityCriteria, qualityChecks] = cells;
    if (!id) continue;
    result.set(id, {
      patternReferences: parsePatternReferences(patternReferences, target),
      reuseTargets: String(reuseTargets || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean),
      architectureRules: String(architectureRules || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean),
      forbiddenChanges: String(forbiddenChanges || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean),
      qualityCriteria: String(qualityCriteria || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean),
      qualityChecks: String(qualityChecks || '').split(';').map((item) => item.trim().replace(/^`|`$/g, '')).filter(Boolean),
    });
  }
  return result;
}

function checklistContractHash(item) {
  return hash(JSON.stringify({
    goal: item.goal,
    dependsOn: item.dependsOn,
    allowedPaths: item.allowedPaths,
    sourceContext: item.sourceContext,
    acceptanceIds: item.acceptanceIds,
    verification: item.verification,
    patternReferences: item.patternReferences,
    reuseTargets: item.reuseTargets,
    architectureRules: item.architectureRules,
    forbiddenChanges: item.forbiddenChanges,
    qualityCriteria: item.qualityCriteria,
    qualityChecks: item.qualityChecks,
  }));
}

function parseBuildChecklist(text, target) {
  const qualityById = parseQualityContracts(text, target);
  return tableRows(text, 'Build checklist').map((cells, index) => {
    const [id, goal, dependsOn, allowedPaths, sourceContext, acceptance, verification] = cells;
    const itemId = id || `BUILD-${String(index + 1).padStart(2, '0')}`;
    const quality = qualityById.get(itemId) || {
      patternReferences: [], reuseTargets: [], architectureRules: [], forbiddenChanges: [], qualityCriteria: [], qualityChecks: []
    };
    const item = {
      id: itemId,
      goal: goal || '',
      dependsOn: /^(none|-)?$/i.test(dependsOn || '') ? [] : splitList(dependsOn),
      allowedPaths: String(allowedPaths || '').split(';').map((item) => item.trim()).filter(Boolean),
      sourceContext: parseSourceContext(sourceContext, target),
      acceptanceIds: String(acceptance || '').match(/AC-\d+/g) || [],
      verification: String(verification || '').split(';').map((entry) => entry.trim()).filter(Boolean),
      ...quality,
      status: 'ready',
      evidence: []
    };
    item.contractHash = checklistContractHash(item);
    return item;
  });
}

function taskContractPath(taskDir) {
  return path.join(taskDir, 'task-contract.json');
}

function loadTaskContract(taskDir) {
  return readJson(taskContractPath(taskDir), null);
}

function compileTaskContract(task, taskDir, target) {
  const planText = readText(path.join(taskDir, 'plan.md'));
  const previous = loadTaskContract(taskDir);
  const checklist = parseBuildChecklist(planText, target);
  const previousById = new Map((previous?.checklist || []).map((item) => [item.id, item]));
  for (const item of checklist) {
    const old = previousById.get(item.id);
    if (old && old.contractHash === item.contractHash) {
      item.status = old.status || 'ready';
      item.evidence = old.evidence || [];
      item.completedAt = old.completedAt || null;
    }
  }
  const version = Number(previous?.version || 0) + 1;
  const contract = {
    schemaVersion: 2,
    version,
    generatedAt: now(),
    task: { id: task.id, title: task.title, profile: task.profile, facets: task.facets },
    scope: task.scope,
    effectiveRequirements: normalizeAcceptance(task.acceptance),
    projectPatternProfile: section(planText, 'Project pattern profile'),
    designContract: section(planText, 'Design contract'),
    decisions: section(planText, 'Risks and decisions'),
    checklist,
    verification: section(planText, 'Verification'),
    executionPolicy: loadConfig(target).agents?.modePolicy || {},
    coreVersion: VERSION,
    projectConfigHash: hash(readText(configPath(target))),
    projectContextHash: hash(readText(path.join(target, 'docs', 'frontend-context', 'engineering.md'))),
    frontendRulesHash: hash(readText(referenceFile('frontend-engineering.md', target))),
    sourcePlanHash: hash(planText)
  };
  const schemaErrors = validateWithBundledSchema(target, 'task-contract', contract);
  if (schemaErrors.length) throw new Error(`Task contract schema validation failed: ${schemaErrors.join('; ')}`);
  const written = writeVersionedArtifact(taskDir, 'contract', taskContractPath(taskDir), contract);
  invalidateArtifact(taskDir, 'review', path.join(taskDir, 'review.json'), 'Compiled task contract changed');
  invalidateArtifact(taskDir, 'evidence', path.join(taskDir, 'evidence.json'), 'Compiled task contract changed');
  invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), 'Compiled task contract changed');
  fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
  task.compiledContract = { path: rel(taskContractPath(taskDir), target), version, hash: jsonHash(written) };
  saveTask(taskDir, task);
  return written;
}

function selectedChecklistItem(contract, requested = '') {
  if (!contract?.checklist?.length) return null;
  if (requested) return contract.checklist.find((item) => item.id === requested) || null;
  return contract.checklist.find((item) => item.status === 'ready') || contract.checklist.find((item) => item.status !== 'completed') || null;
}

function requireCurrentStep(task, expected, action) {
  const actual = task.workflow?.currentStep || null;
  if (task.workflow?.status === 'completed') throw new Error(`${action} is not allowed after task completion; use input sync to reopen authoritative work`);
  if (actual !== expected) throw new Error(`${action} requires current step ${expected}; current=${actual || 'none'}`);
}

function checklistCommand() {
  const target = targetRoot();
  const action = parsed.positionals[1] || 'list';
  const input = parsed.positionals[2];
  const taskDir = resolveTask(input, target);
  if (!taskDir) throw new Error(`Task not found: ${input || '(empty)'}`);
  const task = loadTask(taskDir);
  const contract = loadTaskContract(taskDir);
  if (!contract) throw new Error('Missing task-contract.json; complete Plan first');
  if (action === 'list') {
    const checklist = contract.checklist || [];
    if (flag('json') || flag('audit')) {
      console.log(JSON.stringify(checklist, null, flag('json') ? 0 : 2));
      return;
    }
    if (!checklist.length) {
      console.log('Checklist: empty');
      return;
    }
    for (const item of checklist) {
      const dependencies = (item.dependsOn || []).join(',') || '-';
      console.log(`${item.id}	${item.status}	deps=${dependencies}	${item.goal}`);
    }
    return;
  }
  if (action === 'complete') {
    requireCurrentStep(task, 'implement', 'checklist complete');
    const id = parsed.positionals[3] || String(option('id', ''));
    const item = (contract.checklist || []).find((entry) => entry.id === id);
    if (!item) throw new Error(`Checklist item not found: ${id || '(empty)'}`);
    const incompleteDependency = (item.dependsOn || []).find((dependency) => contract.checklist.find((entry) => entry.id === dependency)?.status !== 'completed');
    if (incompleteDependency) throw new Error(`Checklist dependency is not complete: ${incompleteDependency}`);
    const evidence = splitList(option('evidence', ''));
    if (!evidence.length) throw new Error('Checklist completion requires --evidence');
    item.status = 'completed';
    item.evidence = [...new Set([...(item.evidence || []), ...evidence])];
    item.completedAt = now();
    const contractErrors = validateWithBundledSchema(target, 'task-contract', contract);
    if (contractErrors.length) throw new Error(`Task contract schema validation failed: ${contractErrors.join('; ')}`);
    const writtenContract = writeVersionedArtifact(taskDir, 'contract', taskContractPath(taskDir), contract);
    invalidateArtifact(taskDir, 'review', path.join(taskDir, 'review.json'), `Checklist ${id} completion changed`);
    invalidateArtifact(taskDir, 'evidence', path.join(taskDir, 'evidence.json'), `Checklist ${id} completion changed`);
    invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), `Checklist ${id} completion changed`);
    fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
    task.compiledContract = { path: rel(taskContractPath(taskDir), target), version: writtenContract.version, hash: jsonHash(writtenContract) };
    saveTask(taskDir, task);
    console.log(`Completed checklist ${id}`);
    return;
  }
  if (action === 'reset') {
    if (!['implement', 'fix'].includes(task.workflow?.currentStep)) throw new Error(`checklist reset requires current step implement or fix; current=${task.workflow?.currentStep || 'none'}`);
    const id = parsed.positionals[3] || String(option('id', ''));
    const item = (contract.checklist || []).find((entry) => entry.id === id);
    if (!item) throw new Error(`Checklist item not found: ${id || '(empty)'}`);
    item.status = 'ready'; item.evidence = []; item.completedAt = null;
    const contractErrors = validateWithBundledSchema(target, 'task-contract', contract);
    if (contractErrors.length) throw new Error(`Task contract schema validation failed: ${contractErrors.join('; ')}`);
    writeVersionedArtifact(taskDir, 'contract', taskContractPath(taskDir), contract);
    invalidateArtifact(taskDir, 'review', path.join(taskDir, 'review.json'), `Checklist ${id} reset`);
    invalidateArtifact(taskDir, 'evidence', path.join(taskDir, 'evidence.json'), `Checklist ${id} reset`);
    invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), `Checklist ${id} reset`);
    fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
    console.log(`Reset checklist ${id}`);
    return;
  }
  throw new Error(`Unsupported checklist action: ${action}`);
}

function baselineRuleIds(target) {
  const file = referenceFile('frontend-engineering.md', target);
  if (!exists(file)) return new Set();
  const ids = new Set();
  for (const line of readText(file).split(/\r?\n/)) {
    const match = line.match(/^- `([A-Z]+-\d+)`\s+/);
    if (match) ids.add(match[1]);
  }
  return ids;
}

function validateChecklistQualityReferences(item, target) {
  const errors = [];
  const validRules = baselineRuleIds(target);
  for (const reference of item.patternReferences || []) {
    if (reference.type === 'baseline') {
      if (!validRules.has(reference.ruleId)) errors.push(`Checklist ${item.id} references unknown baseline rule: ${reference.ruleId}`);
      continue;
    }
    if (reference.type === 'source') {
      errors.push(...validateSourceSelector(reference, target, `Checklist ${item.id} pattern reference`));
    }
  }
  for (const rule of item.architectureRules || []) {
    const match = String(rule).trim().match(/^([A-Z]+-\d+)$/);
    if (match && !validRules.has(match[1])) errors.push(`Checklist ${item.id} references unknown architecture rule: ${match[1]}`);
  }
  for (const targetValue of item.reuseTargets || []) {
    const value = String(targetValue).trim();
    if (/^none$/i.test(value) || /^none\s*:\s*$/i.test(value)) errors.push(`Checklist ${item.id} reuse none requires a concrete reason: none: <reason>`);
  }
  for (const source of item.sourceContext || []) errors.push(...validateSourceSelector(source, target, `Checklist ${item.id} source context`));
  return errors;
}


function planCapabilityErrors(task, taskDir, target) {
  const config = loadConfig(target);
  if (config.verification?.allowMissingAtPlan === true) return [];
  const report = capabilityReport(target);
  const planText = readText(path.join(taskDir, 'plan.md'));
  const checklist = planText ? parseBuildChecklist(planText, target) : [];
  const configuredNames = new Set([
    ...(config.verification?.profiles?.[task.profile] || []),
    ...(task.verification?.requiredCommands || []),
    ...checklist.flatMap((item) => [...(item.verification || []), ...(item.qualityChecks || [])])
  ]);
  const errors = [];
  const configuredPolicy = config.quality?.reviewIndependencePolicy;
  const independencePolicy = typeof configuredPolicy === 'object' ? (configuredPolicy[task.profile] || configuredPolicy.default) : configuredPolicy;
  if (task.profile === 'strict' && independencePolicy === 'verified' && !report.runtimeExecutionReceipt) errors.push('Strict profile requires configured runtime execution receipts for independent Review');
  for (const name of configuredNames) {
    const capability = report.commands?.[name];
    if (!capability?.configured) errors.push(`Required verification command is not configured: ${name}`);
    else if (!capability.scriptExists) errors.push(`Required verification package script is missing: ${name}`);
    else if (!capability.runnableNow) errors.push(`Required verification command is not runnable now: ${name} (${capability.dependencyReadiness || 'unavailable'})`);
  }
  return [...new Set(errors)];
}

function validatePlan(task, taskDir) {
  const text = readText(path.join(taskDir, 'plan.md'));
  const errors = [];
  if (!text) return ['Missing plan.md'];
  if (/<TASK_ID>|TODO|TBD/i.test(text)) errors.push('plan.md still contains placeholders');
  const approach = section(text, 'Approach');
  if (!approach || !approach.split(/\r?\n/).some((line) => /^[-*]\s+\S.{3,}/.test(line.trim()))) errors.push('Approach has no concrete step');
  const patternProfile = section(text, 'Project pattern profile');
  const concretePatternLines = patternProfile.split(/\r?\n/).filter((line) => /^[-*]\s+[^:]+:\s+\S.+/.test(line.trim()));
  if (!patternProfile || concretePatternLines.length < 3) errors.push('Project pattern profile is incomplete');
  const files = tableRows(text, 'Files and boundaries');
  if (!files.length || !files.some((cells) => cells[0] && cells[2])) errors.push('Files and boundaries are not mapped');
  const checklist = parseBuildChecklist(text, targetRoot());
  if (!checklist.length) errors.push('Build checklist is empty');
  const checklistIds = new Set();
  for (const item of checklist) {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(item.id)) errors.push(`Invalid checklist id: ${item.id}`);
    if (checklistIds.has(item.id)) errors.push(`Duplicate checklist id: ${item.id}`);
    checklistIds.add(item.id);
    if (item.goal.length < 8) errors.push(`Checklist ${item.id} needs a concrete goal`);
    if (!item.allowedPaths.length) errors.push(`Checklist ${item.id} has no allowed paths`);
    if (!item.sourceContext.length) errors.push(`Checklist ${item.id} has no source context`);
    if (!item.acceptanceIds.length) errors.push(`Checklist ${item.id} has no acceptance mapping`);
    if (!item.verification.length) errors.push(`Checklist ${item.id} has no verification`);
    if (!item.patternReferences.length) errors.push(`Checklist ${item.id} has no pattern references or baseline rule fallback`);
    if (!item.reuseTargets.length) errors.push(`Checklist ${item.id} has no reuse target or explicit none reason`);
    if (!item.architectureRules.length) errors.push(`Checklist ${item.id} has no architecture rules`);
    if (!item.forbiddenChanges.length) errors.push(`Checklist ${item.id} has no forbidden changes`);
    if (!item.qualityCriteria.length) errors.push(`Checklist ${item.id} has no quality criteria`);
    if (!item.qualityChecks.length) errors.push(`Checklist ${item.id} has no quality checks`);
    else if (!item.qualityChecks.some((name) => Boolean(loadConfig(targetRoot()).commands?.[name]))) errors.push(`Checklist ${item.id} has no configured deterministic quality check`);
    errors.push(...validateChecklistQualityReferences(item, targetRoot()));
  }
  const mapped = planMappedAcceptanceIds(text);
  for (const acceptance of normalizeAcceptance(task.acceptance)) if (!mapped.has(acceptance.id)) errors.push(`Acceptance is not mapped: ${acceptance.id}`);
  const verification = section(text, 'Verification');
  if (!verification || !verification.split(/\r?\n/).some((line) => /^[-*]\s+\S.+/.test(line.trim()))) errors.push('Verification has no command or check');
  errors.push(...planCapabilityErrors(task, taskDir, targetRoot()));
  return [...new Set(errors)];
}

function keywordsForTask(task) {
  return words([task.title, task.description, ...normalizeAcceptance(task.acceptance).map((item) => item.text), ...(task.facets || [])].join(' '));
}

function sourceExtensions(file) {
  return /\.(tsx?|jsx?|vue|svelte|css|scss|less|json|html)$/i.test(file);
}

function documentExtensions(file) {
  return /\.(md|txt|html|json|ya?ml)$/i.test(file);
}

function trackedFiles(target) {
  if (isGitRepo(target)) return gitOutput(target, ['ls-files']).split(/\r?\n/).filter(Boolean);
  const result = [];
  const ignored = new Set(['node_modules', '.git', '.next', 'dist', 'build', 'coverage']);
  function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ignored.has(entry.name)) continue;
      const file = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(file);
      else result.push(rel(file, target));
    }
  }
  walk(target);
  return result;
}

function gitGrepFiles(target, tokens) {
  if (!isGitRepo(target)) return [];
  const found = new Set();
  for (const token of tokens.slice(0, 3)) {
    const output = gitOutput(target, ['grep', '-l', '-I', '-e', token, '--', '*.ts', '*.tsx', '*.js', '*.jsx', '*.vue', '*.svelte']);
    for (const file of output.split(/\r?\n/).filter(Boolean)) found.add(file);
  }
  return [...found];
}

function profileBudget(profile, step, config) {
  const fallback = profile.budget || { source_files: 6, source_lines: 1200, reference_files: 3, input_files: 3, input_lines: 500 };
  const selected = profile.budgets?.[step] || (step === 'fix' ? profile.budgets?.implement : null) || fallback;
  const configuredLimit = config.context?.tokenBudgets?.[step];
  return { ...selected, token_limit: Number(configuredLimit || selected.token_limit || 0) };
}

function runtimeReceiptCapability(config) {
  const value = config.capabilities?.runtimeExecutionReceipt;
  if (!value || value === false) return { enabled: false, verifierCommand: null };
  if (typeof value === 'object') {
    const verifierCommand = String(value.verifierCommand || '').trim();
    return { enabled: value.enabled === true && Boolean(verifierCommand), verifierCommand: verifierCommand || null };
  }
  return { enabled: false, verifierCommand: null };
}

function detectCapabilities(target, config = loadConfig(target)) {
  const pkg = readJson(path.join(target, 'package.json'), { scripts: {} });
  const nodeModules = exists(path.join(target, 'node_modules'));
  const commands = {};
  for (const [name, commandText] of Object.entries(config.commands || {})) {
    const text = String(commandText || '');
    const npmMatch = text.match(/^(?:npm|pnpm|yarn)\s+(?:run\s+)?([^\s]+)/);
    const script = npmMatch ? npmMatch[1] : null;
    const configured = Boolean(text);
    const scriptExists = script ? Boolean(pkg.scripts?.[script]) : configured;
    const scriptBody = script ? String(pkg.scripts?.[script] || '') : text;
    const dependencyFree = /^(?:node(?:\s|$)|bun(?:\s|$)|deno(?:\s|$))/.test(scriptBody.trim()) && !/node_modules|npx|tsx|ts-node/.test(scriptBody);
    const packageCommand = /^(?:npm|pnpm|yarn)\s/.test(text);
    commands[name] = {
      command: text || null,
      configured,
      script,
      scriptExists,
      dependencyReadiness: packageCommand ? (nodeModules || dependencyFree ? 'ready' : 'missing-node-modules') : 'not-required',
      runnableNow: configured && scriptExists && (!packageCommand || nodeModules || dependencyFree)
    };
  }
  return {
    generatedAt: now(),
    packageManager: exists(path.join(target, 'pnpm-lock.yaml')) ? 'pnpm' : exists(path.join(target, 'yarn.lock')) ? 'yarn' : 'npm',
    nodeModules,
    git: isGitRepo(target),
    commands,
    browser: Boolean(config.capabilities?.browser),
    visualDiff: Boolean(config.capabilities?.visualDiff),
    runtimeExecutionReceipt: runtimeReceiptCapability(config).enabled,
    executionReceiptVerifier: runtimeReceiptCapability(config)
  };
}

function capabilityReport(target) {
  const report = detectCapabilities(target);
  ensureDir(path.join(installedRoot(target), 'cache'));
  writeJson(path.join(installedRoot(target), 'cache', 'capabilities.json'), report);
  return report;
}

function capabilitiesCommand() {
  const report = capabilityReport(targetRoot());
  if (flag('json') || flag('audit')) {
    console.log(JSON.stringify(report, null, flag('json') ? 0 : 2));
    return;
  }
  const unavailable = Object.entries(report.commands || {})
    .filter(([, value]) => !value.runnableNow)
    .map(([name]) => name);
  console.log(`Package manager: ${report.packageManager}`);
  console.log(`node_modules: ${report.nodeModules ? 'available' : 'missing'}`);
  console.log(`Git: ${report.git ? 'available' : 'missing'}`);
  console.log(`Browser/visual diff: ${report.browser ? 'yes' : 'no'}/${report.visualDiff ? 'yes' : 'no'}`);
  console.log(`Commands unavailable now: ${unavailable.join(', ') || 'none'}`);
  console.log(`Full report: .frontend-delivery/cache/capabilities.json (use --json to print)`);
}

function expandedFilesForStep(task, step, checklistId = '') {
  const key = step === 'implement' && checklistId ? `${step}:${checklistId}` : step;
  return [...new Set([...(task.context?.expandedFilesByStep?.[key] || []), ...(task.context?.expandedFiles || [])])];
}

function pathPatternMatches(file, pattern) {
  const normalizedFile = String(file || '').replace(/\\/g, '/');
  const normalizedPattern = String(pattern || '').replace(/\\/g, '/').replace(/^\.\//, '');
  if (!normalizedPattern) return false;
  if (!/[?*]/.test(normalizedPattern)) {
    const base = normalizedPattern.replace(/\/$/, '');
    return normalizedFile === base || normalizedFile.startsWith(`${base}/`);
  }
  let expression = '^';
  for (let index = 0; index < normalizedPattern.length; index += 1) {
    const char = normalizedPattern[index];
    if (char === '*' && normalizedPattern[index + 1] === '*') {
      expression += '.*';
      index += 1;
    } else if (char === '*') expression += '[^/]*';
    else if (char === '?') expression += '[^/]';
    else expression += char.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  expression += '$';
  return new RegExp(expression).test(normalizedFile);
}

function pathAllowedByChecklist(file, item) {
  if (!item?.allowedPaths?.length) return true;
  return item.allowedPaths.some((allowed) => pathPatternMatches(file, allowed));
}

function resolveFixTarget(taskDir) {
  const task = loadTask(taskDir);
  const selected = String(task.workflow?.fixTarget || '').trim();
  const requested = String(option('fix-target', option('finding', option('target', option('failure', selected))))).trim();
  const requestedFinding = requested;
  const requestedFailure = requested;
  const review = readJson(path.join(taskDir, 'review.json'), {});
  const findings = review.findings || [];
  const finding = requestedFinding
    ? findings.find((item) => item.id === requestedFinding) || null
    : findings.find((item) => ['critical', 'high', 'medium'].includes(item.severity)) || null;
  if (finding) return { type: 'review-finding', id: finding.id, finding };
  const evidence = readJson(path.join(taskDir, 'evidence.json'), {});
  const failures = (evidence.commands || []).filter((item) => Number(item.exitCode) !== 0);
  const failure = requestedFailure
    ? failures.find((item) => item.name === requestedFailure || item.command === requestedFailure) || null
    : failures[0] || null;
  if (failure) return { type: 'verification-failure', id: failure.name || failure.command, failure };
  return null;
}

function resolveSourceCandidates(task, taskDir, target, step, checklistItem = null) {
  const tokens = keywordsForTask(task);
  const found = [];
  const add = (candidate, reason = 'Related source', explicitRanges = null, symbols = []) => {
    try {
      const normalized = normalizeRepoPath(target, candidate, { mustExist: true });
      if (internalSourcePath(normalized) || !sourceExtensions(normalized)) return;
      // allowedPaths is a write boundary. Read-only sourceContext, patternReferences,
      // and explicitly approved expansions may live outside the writable paths.
      const existing = found.find((item) => item.path === normalized);
      if (existing) {
        if (explicitRanges?.length) existing.ranges = explicitRanges;
        return;
      }
      found.push({ path: normalized, reason, ranges: explicitRanges, symbols });
    } catch {
      // Invalid candidates are reported by task validation or expansion.
    }
  };
  for (const file of expandedFilesForStep(task, step, checklistItem?.id || '')) add(file, `Expanded context for ${step}${checklistItem?.id ? `:${checklistItem.id}` : ''}`);
  if (step === 'verify' || step === 'handoff') return found;
  if (step === 'fix') {
    const fixTarget = resolveFixTarget(taskDir);
    if (fixTarget?.finding?.path) add(fixTarget.finding.path, `Fix target ${fixTarget.id}`, fixTarget.finding.startLine && fixTarget.finding.endLine ? [{ start: Number(fixTarget.finding.startLine), end: Number(fixTarget.finding.endLine) }] : null);
    if (fixTarget?.failure) for (const file of deliveryChangedFiles(taskDir, target)) add(file, `Changed source for failed command ${fixTarget.id}`);
    return found;
  }
  if (step === 'implement' && checklistItem) {
    for (const item of checklistItem.sourceContext || []) add(item.path, `Checklist ${checklistItem.id} source`, item.ranges || null, item.symbols || []);
    for (const item of checklistItem.patternReferences || []) {
      if (item.type === 'source' && item.path) add(item.path, `Checklist ${checklistItem.id} pattern reference`, item.ranges || null, item.symbols || []);
    }
    return found;
  }
  if (step === 'review') {
    for (const file of taskChangedFiles(taskDir, target)) add(file, 'Changed source for independent review');
    return found;
  }
  for (const file of task.sources || []) add(file, 'Explicit task source');
  if (step !== 'plan') return found;
  for (const file of gitGrepFiles(target, tokens)) add(file, 'Keyword-matched source');
  const scored = trackedFiles(target)
    .filter((file) => sourceExtensions(file) && !internalSourcePath(file))
    .map((file) => {
      const lower = file.toLowerCase();
      let score = 0;
      for (const token of tokens) if (lower.includes(token)) score += 4;
      for (const facet of task.facets || []) if (lower.includes(facet.replace('-', ''))) score += 2;
      return { file, score };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score || left.file.localeCompare(right.file));
  for (const item of scored) add(item.file, 'Ranked source candidate');
  return found;
}

function mergeRanges(ranges) {
  const sorted = ranges.sort((left, right) => left[0] - right[0]);
  const merged = [];
  for (const range of sorted) {
    const last = merged.at(-1);
    if (last && range[0] <= last[1] + 2) last[1] = Math.max(last[1], range[1]);
    else merged.push([...range]);
  }
  return merged;
}

function selectRanges(file, tokens, maxLines = 240, windows = 2) {
  const lines = readText(file).split(/\r?\n/);
  if (!lines.length) return [];
  const matches = [];
  for (let index = 0; index < lines.length; index += 1) {
    const lower = lines[index].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (tokens.some((token) => lower.includes(token))) matches.push(index + 1);
  }
  const ranges = matches.length
    ? mergeRanges(matches.slice(0, 12).map((line) => [Math.max(1, line - 15), Math.min(lines.length, line + 20)])).slice(0, windows)
    : [[1, Math.min(lines.length, Math.min(maxLines, 120))]];
  const capped = [];
  let remaining = maxLines;
  for (const [start, end] of ranges) {
    if (remaining <= 0) break;
    const actualEnd = Math.min(end, start + remaining - 1);
    capped.push({ start, end: actualEnd });
    remaining -= actualEnd - start + 1;
  }
  return capped;
}

const referencePriority = {
  'frontend-engineering.md': 120,
  'typescript.md': 75,
  'security.md': 100,
  'testing.md': 90,
  'quality.md': 80,
  'architecture.md': 70,
  'forms.md': 60,
  'data.md': 60,
  'ui.md': 50
};

function selectReferences(task, target, step, maxFiles) {
  if (!maxFiles) return [];
  const facetData = loadFacets(target).facets || {};
  const names = new Set();
  if (step === 'plan') {
    names.add('frontend-engineering.md');
    for (const facet of task.facets || []) for (const name of facetData[facet]?.references || []) names.add(name);
    names.add('architecture.md');
  } else if (step === 'implement') {
    if ((task.facets || []).includes('ui')) names.add('ui.md');
    else names.add('architecture.md');
  } else if (step === 'review') {
    names.add('quality.md');
    if ((task.facets || []).some((facet) => ['security', 'permission'].includes(facet))) names.add('security.md');
  } else if (step === 'verify') names.add('testing.md');
  else if (step === 'fix') { names.add('quality.md'); names.add('testing.md'); }
  return [...names].sort((left, right) => (referencePriority[right] || 0) - (referencePriority[left] || 0) || left.localeCompare(right)).slice(0, maxFiles);
}

function inputContext(task, target, tokens, budget, step) {
  if (step !== 'plan' || !budget.input_files || !budget.input_lines) return { items: [], remaining: budget.input_lines || 0 };
  const result = [];
  let remaining = budget.input_lines || 500;
  for (const item of (task.inputs || []).slice(0, budget.input_files || 3)) {
    const candidate = taskInputPath(item);
    const normalized = normalizeRepoPath(target, candidate, { mustExist: true });
    if (!documentExtensions(normalized)) continue;
    const explicitRanges = Array.isArray(item.ranges) ? item.ranges : null;
    const ranges = explicitRanges || selectRanges(path.join(target, normalized), tokens, Math.min(remaining, 240), 3);
    const used = ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0);
    if (!used) continue;
    result.push({ path: normalized, ranges, reason: item.reason || 'Task input/specification' });
    remaining -= used;
    if (remaining <= 0) break;
  }
  return { items: result, remaining };
}

function checklistRuleIds(items = []) {
  const ids = new Set();
  for (const item of items || []) {
    for (const reference of item?.patternReferences || []) {
      if (reference?.type === 'baseline' && reference.ruleId) ids.add(String(reference.ruleId));
    }
    for (const value of item?.architectureRules || []) {
      const match = String(value).trim().match(/^([A-Z]+-\d+)$/);
      if (match) ids.add(match[1]);
    }
  }
  return [...ids].sort();
}

function baselineRuleDefinitions(target, items = []) {
  const requested = new Set(checklistRuleIds(items));
  if (!requested.size) return [];
  const file = referenceFile('frontend-engineering.md', target);
  if (!exists(file)) return [];
  const definitions = [];
  for (const line of readText(file).split(/\r?\n/)) {
    const match = line.match(/^- `([A-Z]+-\d+)`\s+(.+)$/);
    if (match && requested.has(match[1])) definitions.push({ id: match[1], text: match[2].trim() });
  }
  return definitions;
}

function contractQualityCommandNames(contract, config) {
  const configured = new Set(Object.keys(config.commands || {}));
  const names = new Set();
  for (const item of contract?.checklist || []) {
    for (const value of [...(item.verification || []), ...(item.qualityChecks || [])]) {
      const name = String(value).trim();
      if (configured.has(name)) names.add(name);
    }
  }
  return [...names];
}

function requiredVerificationCommandNames(task, taskDir, config) {
  const contract = loadTaskContract(taskDir);
  return [...new Set([
    ...(config.verification?.profiles?.[task.profile] || []),
    ...(task.verification?.requiredCommands || []),
    ...contractQualityCommandNames(contract, config)
  ])];
}

function compactContractForStep(contract, step, checklistItem, target) {
  if (!contract) return null;
  const base = { version: contract.version, sourcePlanHash: contract.sourcePlanHash, projectPatternProfile: contract.projectPatternProfile };
  if (step === 'implement') {
    const ids = new Set(checklistItem?.acceptanceIds || []);
    return {
      ...base,
      designContract: contract.designContract,
      decisions: contract.decisions,
      acceptance: (contract.effectiveRequirements || []).filter((item) => ids.has(item.id)),
      checklistItem,
      ruleDefinitions: baselineRuleDefinitions(target, checklistItem ? [checklistItem] : [])
    };
  }
  if (step === 'review') return { ...base, designContract: contract.designContract, acceptance: contract.effectiveRequirements, checklist: contract.checklist, ruleDefinitions: baselineRuleDefinitions(target, contract.checklist || []) };
  if (step === 'fix') return { ...base, acceptance: contract.effectiveRequirements, checklist: (contract.checklist || []).map(({ id, status, acceptanceIds, verification, patternReferences, reuseTargets, architectureRules, forbiddenChanges, qualityCriteria, qualityChecks }) => ({ id, status, acceptanceIds, verification, patternReferences, reuseTargets, architectureRules, forbiddenChanges, qualityCriteria, qualityChecks })), ruleDefinitions: baselineRuleDefinitions(target, contract.checklist || []) };
  if (step === 'verify') return { ...base, verification: contract.verification, checklist: (contract.checklist || []).map(({ id, status, verification }) => ({ id, status, verification })) };
  if (step === 'handoff') return { ...base, checklist: (contract.checklist || []).map(({ id, status }) => ({ id, status })) };
  return contract;
}

function packetTokenDetails(packet, target) {
  const itemTokens = (items) => (items || []).map((item) => ({
    path: item.path,
    tokens: Math.ceil(rangesText(path.join(target, item.path), item.ranges || []).length / 4)
  }));
  const referenceItems = itemTokens(packet.references);
  const inputItems = itemTokens(packet.inputs);
  const sourceItems = itemTokens(packet.sources);
  const stripped = { ...packet };
  delete stripped.tokenEstimate;
  delete stripped.budgetStatus;
  delete stripped.references;
  delete stripped.inputs;
  delete stripped.sources;
  const metadata = Math.ceil(JSON.stringify(stripped).length / 4);
  const references = referenceItems.reduce((sum, item) => sum + item.tokens, 0);
  const inputs = inputItems.reduce((sum, item) => sum + item.tokens, 0);
  const source = sourceItems.reduce((sum, item) => sum + item.tokens, 0);
  return { total: metadata + references + inputs + source, breakdown: { metadata, references, inputs, source }, referenceItems, inputItems, sourceItems };
}

function budgetSuggestions(details, packet) {
  const suggestions = [];
  if ((packet.inputs || []).length && packet.currentStep !== 'plan') suggestions.push('Replace raw inputs with the compiled task contract');
  if (details.breakdown.source > 1500) suggestions.push('Split Build by checklist item or narrow source ranges');
  if (details.breakdown.references > 800) suggestions.push('Reduce mode references to the single relevant facet guide');
  if ((packet.sources || []).some((item) => (item.ranges || []).reduce((sum, range) => sum + range.end - range.start + 1, 0) > 180)) suggestions.push('Use symbol or explicit line-range source context');
  return suggestions;
}


function snapshotRoot(taskDir, snapshotId) {
  return path.join(taskDir, 'snapshots', snapshotId);
}

function createReviewSnapshot(taskDir, target, task, sources, changeSet) {
  const snapshotId = `REVIEW-${Date.now()}-${changeSet.hash.slice(0, 10)}`;
  const root = snapshotRoot(taskDir, snapshotId);
  const sourceMap = [];
  for (const source of sources) {
    const original = normalizeRepoPath(target, source.path, { mustExist: true });
    const snapshotRelative = path.posix.join('docs/frontend-tasks', task.id, 'snapshots', snapshotId, 'files', original);
    const destination = path.join(target, snapshotRelative);
    ensureDir(path.dirname(destination));
    fs.copyFileSync(path.join(target, original), destination);
    sourceMap.push({ original, snapshot: snapshotRelative, ranges: source.ranges, reason: source.reason, contentHash: hash(fs.readFileSync(destination)) });
  }
  const metadata = {
    schemaVersion: 1,
    snapshotId,
    taskId: task.id,
    createdAt: now(),
    changeSetHash: changeSet.hash,
    headCommit: gitHead(target),
    worktreeHash: worktreeHash(target),
    sourceMap
  };
  writeJson(path.join(root, 'snapshot.json'), metadata);
  return metadata;
}

function packetHashValue(packet) {
  const clone = structuredClone(packet);
  delete clone.packetHash;
  delete clone.tokenEstimate;
  delete clone.budgetStatus;
  return jsonHash(clone);
}


function validateReviewSnapshotFiles(snapshot, target) {
  const errors = [];
  for (const item of snapshot.sourceMap || []) {
    try {
      const normalized = normalizeRepoPath(target, item.snapshot, { mustExist: true });
      const actual = hash(fs.readFileSync(path.join(target, normalized)));
      if (actual !== item.contentHash) errors.push(`Snapshot file changed: ${item.snapshot}`);
    } catch (error) { errors.push(error.message); }
  }
  return errors;
}

function loadReviewSnapshot(taskDir, snapshotId) {
  if (!snapshotId || !/^[A-Za-z0-9._-]+$/.test(snapshotId)) throw new Error('Review requires a valid --snapshot <snapshot-id>');
  return readJson(path.join(snapshotRoot(taskDir, snapshotId), 'snapshot.json'));
}

function buildContextPacket(taskDir, target, agent, overrideStep = '', persist = true) {
  const task = loadTask(taskDir);
  const profile = loadProfiles(target)[task.profile] || loadProfiles(target).standard;
  const step = overrideStep || task.workflow?.currentStep || 'implement';
  const config = loadConfig(target);
  const tokens = keywordsForTask(task);
  const budget = profileBudget(profile, step, config);
  const fixTarget = step === 'fix' ? resolveFixTarget(taskDir) : null;
  const contract = step === 'plan' ? null : loadTaskContract(taskDir);
  const checklistItem = step === 'implement' ? selectedChecklistItem(contract, String(option('checklist', ''))) : null;
  if (step === 'implement' && contract && !checklistItem) throw new Error('No ready checklist item remains');
  const references = [];
  if (step === 'plan') {
    const coreContract = coreFile('contract.md', target);
    references.push({ path: rel(coreContract, target), ranges: selectRanges(coreContract, [...tokens, 'plan'], 120, 1), reason: 'Core planning contract' });
    const engineering = path.join(target, 'docs', 'frontend-context', 'engineering.md');
    if (exists(engineering)) references.push({ path: rel(engineering, target), ranges: selectRanges(engineering, [...tokens, ...(task.facets || [])], 140, 2), reason: 'Project conventions' });
  } else if (step === 'implement') {
    const engineering = path.join(target, 'docs', 'frontend-context', 'engineering.md');
    if (exists(engineering) && budget.reference_files) references.push({ path: rel(engineering, target), ranges: selectRanges(engineering, [...tokens, ...(task.facets || [])], 100, 1), reason: 'Implementation conventions' });
  }
  if (step === 'fix' && fixTarget?.failure?.log && references.length < Number(budget.reference_files || 0)) {
    const logPath = normalizeRepoPath(target, fixTarget.failure.log, { mustExist: true });
    const logFile = path.join(target, logPath);
    references.push({ path: logPath, ranges: selectRanges(logFile, [...tokens, fixTarget.id, 'error', 'failed'], 120, 2), reason: `Failure log for ${fixTarget.id}` });
  }
  const remainingRefSlots = Math.max(0, Number(budget.reference_files || 0) - references.length);
  for (const name of selectReferences(task, target, step, remainingRefSlots)) {
    const file = referenceFile(name, target);
    if (exists(file)) references.push({ path: rel(file, target), ranges: selectRanges(file, [...tokens, step, ...(task.facets || [])], 120, 1), reason: `Mode reference: ${name}` });
  }
  const inputs = inputContext(task, target, tokens, budget, step);
  const sources = [];
  let remainingLines = Number(budget.source_lines || 0);
  for (const candidate of resolveSourceCandidates(task, taskDir, target, step, checklistItem).slice(0, Number(budget.source_files || 0))) {
    if (remainingLines <= 0) break;
    const file = path.join(target, candidate.path);
    const explicitRanges = explicitSelectorRanges(file, candidate, Math.min(remainingLines, 220));
    const ranges = explicitRanges || selectRanges(file, tokens, Math.min(remainingLines, 220), 2);
    const used = ranges.reduce((sum, range) => sum + range.end - range.start + 1, 0);
    if (!used) continue;
    sources.push({ path: candidate.path, ranges, reason: candidate.reason });
    remainingLines -= used;
  }
  const commandNames = step === 'review' || step === 'handoff' ? [] : requiredVerificationCommandNames(task, taskDir, config);
  const capability = capabilityReport(target);
  const executionPolicy = modeAgentPolicy(config, step);
  const changeSet = ['review', 'verify', 'handoff'].includes(step) ? { files: deliveryChangedFiles(taskDir, target), hash: taskChangeSetHash(taskDir, target) } : null;
  const reviewSnapshot = step === 'review' && persist ? createReviewSnapshot(taskDir, target, task, sources, changeSet) : null;
  const packetSources = reviewSnapshot
    ? reviewSnapshot.sourceMap.map((item) => ({ path: item.snapshot, originalPath: item.original, ranges: item.ranges, reason: item.reason }))
    : sources;
  const packet = {
    schemaVersion: 5,
    generatedAt: now(),
    agent,
    modelIdentity: String(option('model', '')).trim() || null,
    expectedModelIdentity: providerModelFor(config, agent, step),
    modeAgentPolicy: executionPolicy,
    fixTarget,
    task: { id: task.id, title: task.title, profile: task.profile, profileDecision: task.profileDecision, facets: task.facets },
    currentStep: step,
    objective: task.description,
    acceptance: step === 'plan' ? normalizeAcceptance(task.acceptance) : [],
    scope: task.scope,
    compiledContract: compactContractForStep(contract, step, checklistItem, target),
    selectedChecklistId: checklistItem?.id || null,
    inputs: inputs.items,
    references,
    sources: packetSources,
    changeSet,
    snapshot: reviewSnapshot ? { snapshotId: reviewSnapshot.snapshotId, changeSetHash: reviewSnapshot.changeSetHash, headCommit: reviewSnapshot.headCommit } : null,
    capabilities: capability,
    commands: commandNames.map((name) => ({ name, command: config.commands?.[name] || null, capability: capability.commands?.[name] || null })),
    excluded: {
      rawInputs: step !== 'plan',
      unrelatedSources: true,
      fullRepositoryScan: true,
      originalDesignAssets: step !== 'plan' && step !== 'review'
    },
    budget: {
      sourceFiles: budget.source_files || 0,
      sourceLines: budget.source_lines || 0,
      referenceFiles: budget.reference_files || 0,
      inputFiles: budget.input_files || 0,
      inputLines: budget.input_lines || 0,
      tokenLimit: budget.token_limit || null,
      remainingSourceLines: remainingLines,
      remainingInputLines: inputs.remaining,
      expansion: profile.expansion
    },
    rules: step === 'implement'
      ? ['Run one isolated Build Agent for one checklist item.', 'Follow the compiled pattern references, reuse targets, architecture rules, forbidden changes, quality criteria and checks.', 'Read only listed paths and ranges; report rule conflicts instead of inventing another pattern.', 'Record evidence, then complete the checklist item.']
      : step === 'review'
        ? ['Run one isolated read-only Review Agent.', 'Use a model identity different from Build when required.', 'Validate every checklist quality contract and cite a governing rule for each finding.', 'Do not read Build history or edit source; record pass or findings through the CLI.']
        : step === 'fix'
          ? ['Run one isolated Fix Agent for one target.', 'Use fresh context and only relevant diff/log/source.', 'Do not load unrelated findings or raw inputs.', 'Return to Review or Verify after recording the fix.']
          : step === 'verify'
            ? ['Run deterministic locked verification commands.', 'Do not launch an LLM by default.', 'Route one failed command to Fix only when needed.', 'Record actual command evidence.']
            : step === 'handoff'
              ? ['Render deterministic handoff from current artifacts.', 'Do not launch an LLM unless polished prose is requested.', 'Do not reload source or raw requirements.']
              : ['Run one isolated Plan Agent.', 'Resolve project conventions and canonical source before baseline rules.', 'Compile one rule-backed quality contract per checklist item.', 'Read only listed paths/ranges and do not create nested specialist agents.'],
    nextCli: nextCliForStep(task.id, step, checklistItem?.id)
  };
  packet.packetHash = packetHashValue(packet);
  if (reviewSnapshot) {
    reviewSnapshot.packetHash = packet.packetHash;
    writeJson(path.join(snapshotRoot(taskDir, reviewSnapshot.snapshotId), 'snapshot.json'), reviewSnapshot);
    writeJson(path.join(snapshotRoot(taskDir, reviewSnapshot.snapshotId), 'packet.json'), packet);
  }
  const details = packetTokenDetails(packet, target);
  packet.tokenEstimate = { method: 'characters-divided-by-four', estimatedTokens: details.total, breakdown: details.breakdown };
  packet.budgetStatus = {
    limit: budget.token_limit || null,
    exceeded: Boolean(budget.token_limit && details.total > budget.token_limit),
    suggestions: budgetSuggestions(details, packet)
  };
  if (persist) {
    ensureDir(path.join(installedRoot(target), 'cache'));
    writeJson(path.join(installedRoot(target), 'cache', `${task.id}-${step}-context.json`), packet);
    writeJson(path.join(installedRoot(target), 'cache', `${task.id}-context.json`), packet);
  }
  return packet;
}

function nextCliForStep(id, step, checklistId = '') {
  if (step === 'implement') return [
    `node bin/fe-kit.mjs baseline record ${id}`,
    checklistId ? `node bin/fe-kit.mjs checklist complete ${id} ${checklistId} --evidence "<files-or-checks>"` : `node bin/fe-kit.mjs checklist list ${id}`,
    `node bin/fe-kit.mjs context ${id} --step implement --agent <claude|codex>`,
    `node bin/fe-kit.mjs advance ${id} --agent <claude|codex> --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash>`
  ];
  if (step === 'review') return [`node bin/fe-kit.mjs review record ${id} --snapshot <snapshot-id> --packet-hash <packet-hash> --run-id <run-id> --agent <claude|codex> --model <actual-model-id> --result <passed|changes_requested> --summary "..."`, `node bin/fe-kit.mjs advance ${id} --agent <claude|codex> --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash>`];
  if (step === 'fix') return [`node bin/fe-kit.mjs fix record ${id} --fix-target <finding-or-command> --agent <claude|codex> --model <model-id> --run-id <run-id> --packet-hash <packet-hash> --summary "..." --files "..." --evidence "..."`, `node bin/fe-kit.mjs context ${id} --step <returned-review-or-verify> --agent <claude|codex>`];
  if (step === 'verify') return [`node bin/fe-kit.mjs evidence run ${id}`, `node bin/fe-kit.mjs advance ${id}`];
  if (step === 'handoff') return [`node bin/fe-kit.mjs handoff render ${id}`, `node bin/fe-kit.mjs advance ${id}`];
  return [`node bin/fe-kit.mjs advance ${id} --agent <claude|codex> --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash>`];
}

function contextCommand() {
  const target = targetRoot();
  if (parsed.positionals[1] === 'expand') {
    contextExpand();
    return;
  }
  const input = parsed.positionals[1];
  const taskDir = resolveTask(input, target);
  if (!taskDir) throw new Error(`Task not found: ${input || '(empty)'}`);
  const task = loadTask(taskDir);
  const errors = validateTaskBasics(task, target).filter((error) => !error.startsWith('Task is blocked'));
  if (errors.length) {
    fail('Task manifest is invalid.', errors);
    return;
  }
  const requestedStep = String(option('step', '')).trim();
  const effectiveStep = requestedStep || task.workflow?.currentStep;
  if (!effectiveStep) throw new Error('Task has no active step');
  if (effectiveStep !== task.workflow?.currentStep) throw new Error(`context step must match current task step; requested=${effectiveStep}; current=${task.workflow?.currentStep || 'none'}`);
  const agent = String(option('agent', 'unknown'));
  if (effectiveStep !== 'review' && !claimTaskLock(target, task, agent)) return;
  console.log(JSON.stringify(buildContextPacket(taskDir, target, agent, effectiveStep), null, flag('json') ? 0 : 2));
}

function runTask() {
  const target = targetRoot();
  const raw = parsed.positionals.slice(1).join(' ').trim();
  if (!raw) throw new Error('run requires a task id or description');
  let taskDir = resolveTask(raw, target);
  let id = raw;
  if (!taskDir) {
    const created = taskCreate({ textOverride: raw, printContext: true });
    taskDir = created.dir;
    id = created.id;
  }
  const task = loadTask(taskDir);
  const errors = validateTaskBasics(task, target).filter((error) => !error.startsWith('Task is blocked'));
  if (errors.length) throw new Error(errors.join('; '));
  if (!claimTaskLock(target, task, String(option('agent', 'unknown')))) return;
  const packet = buildContextPacket(taskDir, target, String(option('agent', 'unknown')));
  packet.resolvedTaskId = id;
  console.log(JSON.stringify(packet, null, 2));
}

function contextExpand() {
  const target = targetRoot();
  const input = parsed.positionals[2];
  const taskDir = resolveTask(input, target);
  if (!taskDir) throw new Error(`Task not found: ${input || '(empty)'}`);
  const task = loadTask(taskDir);
  const step = String(option('step', task.workflow?.currentStep || 'implement'));
  if (step !== task.workflow?.currentStep) throw new Error(`context expand step must match current task step; requested=${step}; current=${task.workflow?.currentStep || 'none'}`);
  const activeContract = step === 'implement' ? loadTaskContract(taskDir) : null;
  const activeChecklist = step === 'implement' ? selectedChecklistItem(activeContract, String(option('checklist', ''))) : null;
  const expansionKey = step === 'implement' && activeChecklist ? `${step}:${activeChecklist.id}` : step;
  const profile = loadProfiles(target)[task.profile] || loadProfiles(target).standard;
  const config = loadConfig(target);
  const maxRounds = Number(config.context?.maxExpansionRounds ?? profile.expansion?.max_rounds ?? 2);
  const perRound = Number(config.context?.filesPerExpansion ?? profile.expansion?.files_per_round ?? 3);
  const history = (task.context?.expansionHistory || []).filter((item) => (item.expansionKey || item.step || task.workflow?.currentStep) === expansionKey);
  if (history.length >= maxRounds) throw new Error(`Context expansion limit reached for ${step}: ${maxRounds}`);
  const reason = String(option('reason', '')).trim();
  if (reason.length < 8) throw new Error('Expansion requires a reason of at least 8 characters');
  const requested = splitList(option('files', '')).slice(0, perRound);
  if (!requested.length) throw new Error('Pass --files file1,file2');
  const files = [];
  for (const candidate of requested) {
    const normalized = normalizeRepoPath(target, candidate, { mustExist: true });
    if (internalSourcePath(normalized)) throw new Error(`Internal kit path cannot be expanded as source: ${normalized}`);
    files.push(normalized);
  }
  const before = buildContextPacket(taskDir, target, String(option('agent', 'unknown')), step, false);
  task.context ||= { expandedFiles: [], expandedFilesByStep: {}, expansionHistory: [] };
  task.context.expandedFilesByStep ||= {};
  task.context.expandedFilesByStep[expansionKey] = [...new Set([...(task.context.expandedFilesByStep[expansionKey] || []), ...files])];
  task.context.expansionHistory = [...(task.context.expansionHistory || []), { at: now(), step, expansionKey, checklistId: activeChecklist?.id || null, files, reason, agent: option('agent', 'unknown') }];
  saveTask(taskDir, task);
  const after = buildContextPacket(taskDir, target, String(option('agent', 'unknown')), step);
  const included = files.filter((file) => after.sources.some((item) => (item.originalPath || item.path) === file));
  if (included.length !== files.length) throw new Error(`Expansion was recorded but not included: ${files.filter((file) => !included.includes(file)).join(', ')}`);
  console.log(JSON.stringify({
    step,
    checklistId: activeChecklist?.id || null,
    expansionKey,
    round: history.length + 1,
    maxRounds,
    files,
    reason,
    beforeTokens: before.tokenEstimate?.estimatedTokens || null,
    afterTokens: after.tokenEstimate?.estimatedTokens || null,
    tokenDelta: (after.tokenEstimate?.estimatedTokens || 0) - (before.tokenEstimate?.estimatedTokens || 0),
    packetHash: after.packetHash
  }, null, 2));
}

function runCommands(target, taskDir, names, config, label) {
  const records = [];
  const timeout = Number(config.verification?.timeoutSeconds || 180) * 1000;
  ensureDir(path.join(taskDir, 'logs'));
  for (const name of names) {
    if (!/^[A-Za-z0-9._-]+$/.test(name)) {
      records.push({ name, command: null, exitCode: null, skipped: true, reason: 'Invalid command name' });
      continue;
    }
    const commandText = config.commands?.[name];
    if (!commandText) {
      records.push({ name, command: null, exitCode: null, skipped: true, reason: 'Command is not configured' });
      continue;
    }
    const startedAt = now();
    const started = Date.now();
    const result = spawnSync(String(commandText), {
      cwd: target,
      shell: true,
      encoding: 'utf8',
      timeout,
      maxBuffer: 20 * 1024 * 1024,
      env: { ...process.env, CI: process.env.CI || '1' }
    });
    const output = `${result.stdout || ''}\n${result.stderr || ''}`.trim();
    const exitCode = result.status ?? (result.error ? 1 : 0);
    const record = { name, command: commandText, exitCode, startedAt, durationMs: Date.now() - started, outputHash: hash(output) };
    if (result.error) record.error = result.error.message;
    if (exitCode !== 0) {
      const logFile = path.join(taskDir, 'logs', `${label}-${name}.log`);
      writeText(logFile, `${output}\n`);
      record.log = rel(logFile, target);
    }
    records.push(record);
  }
  return records;
}

function baselineRecord() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  requireCurrentStep(task, 'implement', 'baseline record');
  const config = loadConfig(target);
  const names = flag('run') ? (config.verification?.profiles?.[task.profile] || []) : [];
  const commands = names.length ? runCommands(target, taskDir, names, config, 'baseline') : [];
  const changed = gitChangedFiles(target);
  writeJson(path.join(taskDir, 'baseline.json'), {
    taskId: task.id,
    recordedAt: now(),
    headCommit: gitHead(target),
    branch: gitBranch(target),
    worktreeHash: worktreeHash(target),
    changedFiles: changed,
    changedFileHashes: Object.fromEntries(changed.map((file) => [file, fileStateHash(target, file)])),
    existingFailures: commands.filter((item) => item.exitCode !== 0),
    commands
  });
  console.log(`Baseline recorded for ${task.id}`);
}

function evidenceRun() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  requireCurrentStep(task, 'verify', 'evidence run');
  const config = loadConfig(target);
  const requested = splitList(option('commands', ''));
  const names = requested.length ? requested : requiredVerificationCommandNames(task, taskDir, config);
  if (!names.length) throw new Error('No verification commands are configured');
  const records = runCommands(target, taskDir, names, config, 'evidence');
  const evidence = {
    schemaVersion: 2,
    taskId: task.id,
    recordedAt: now(),
    agent: option('agent', 'unknown'),
    headCommit: gitHead(target),
    branch: gitBranch(target),
    worktreeHash: worktreeHash(target),
    changeSetHash: taskChangeSetHash(taskDir, target),
    configHash: hash(readText(configPath(target))),
    changedFiles: taskChangedFiles(taskDir, target),
    commands: records,
    passed: records.length > 0 && records.every((item) => item.exitCode === 0)
  };
  const schemaErrors = validateWithBundledSchema(target, 'evidence', evidence);
  if (schemaErrors.length) throw new Error(`Evidence schema validation failed: ${schemaErrors.join('; ')}`);
  writeVersionedArtifact(taskDir, 'evidence', path.join(taskDir, 'evidence.json'), evidence);
  invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), 'Verification evidence changed');
  fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
  if (!evidence.passed) {
    fail(`Evidence failed for ${task.id}.`, records.filter((item) => item.exitCode !== 0).map((item) => `${item.name}: exit ${item.exitCode ?? 'skipped'}`));
    return;
  }
  console.log(`Evidence passed for ${task.id}: ${names.join(', ')}`);
}

function parseFindings() {
  const rawJson = String(option('findings-json', '')).trim();
  if (rawJson) {
    const parsedFindings = JSON.parse(rawJson);
    if (!Array.isArray(parsedFindings)) throw new Error('findings-json must be an array');
    return parsedFindings;
  }
  return splitList(option('findings', '')).map((text, index) => ({
    id: `F-${String(index + 1).padStart(2, '0')}`,
    severity: 'medium',
    path: null,
    startLine: null,
    endLine: null,
    impact: text,
    recommendation: null
  }));
}

function findingRuleValid(finding, taskDir, target) {
  const rule = finding.rule;
  if (!rule) return false;
  const contract = loadTaskContract(taskDir);
  const baseline = baselineRuleIds(target);
  if (typeof rule === 'string') return baseline.has(rule) || (contract?.checklist || []).some((item) => (item.architectureRules || []).includes(rule));
  if (rule.type === 'baseline') return baseline.has(rule.id);
  if (rule.type === 'project') return Boolean(rule.id || rule.section);
  if (rule.type === 'source') {
    try { normalizeRepoPath(target, rule.path, { mustExist: true }); return true; } catch { return false; }
  }
  return false;
}

function validateFindings(findings, taskDir = '', target = targetRoot()) {
  const errors = [];
  const allowedSeverity = new Set(['critical', 'high', 'medium', 'low', 'info']);
  const requireRule = loadConfig(target).quality?.requireRuleBackedReviewFindings === true;
  for (const finding of findings) {
    if (!finding.id || !allowedSeverity.has(finding.severity) || String(finding.impact || '').length < 5) {
      errors.push(`Invalid review finding: ${JSON.stringify(finding)}`);
      continue;
    }
    if (requireRule) {
      if (!finding.facet) errors.push(`Finding ${finding.id} is missing facet`);
      if (!finding.path) errors.push(`Finding ${finding.id} is missing path`);
      else {
        try { normalizeRepoPath(target, finding.path, { mustExist: true }); } catch (error) { errors.push(`Finding ${finding.id} path is invalid: ${error.message}`); }
      }
      if (!Number.isInteger(finding.startLine) || finding.startLine < 1) errors.push(`Finding ${finding.id} needs startLine`);
      if (!Number.isInteger(finding.endLine) || finding.endLine < finding.startLine) errors.push(`Finding ${finding.id} needs valid endLine`);
      if (String(finding.evidence || '').length < 5) errors.push(`Finding ${finding.id} needs evidence`);
      if (String(finding.recommendation || '').length < 5) errors.push(`Finding ${finding.id} needs recommendation`);
      if (!findingRuleValid(finding, taskDir, target)) errors.push(`Finding ${finding.id} is not backed by a valid rule`);
      if (!Array.isArray(finding.acceptanceIds)) errors.push(`Finding ${finding.id} needs acceptanceIds array`);
      if (!Array.isArray(finding.checklistIds)) errors.push(`Finding ${finding.id} needs checklistIds array`);
    }
  }
  return errors;
}

function validateExecutionReceiptTrust(receipt, receiptFile, task, reviewer, reviewModel, runId, suppliedPacketHash, snapshotId, target) {
  if (receipt.provider !== reviewer) throw new Error('Execution receipt provider does not match the Review agent');
  if (receipt.taskId !== task.id || receipt.step !== 'review' || receipt.snapshotId !== snapshotId) throw new Error('Execution receipt does not match task/step/snapshot');
  if (receipt.runId !== runId || receipt.model !== reviewModel || receipt.packetHash !== suppliedPacketHash) throw new Error('Execution receipt does not match review run/model/packet');
  if (receipt.verified !== true) return false;
  const capability = runtimeReceiptCapability(loadConfig(target));
  if (!capability.enabled || !capability.verifierCommand) throw new Error('Verified execution receipt requires a configured deterministic verifier command');
  const result = spawnSync(capability.verifierCommand, {
    cwd: target,
    shell: true,
    encoding: 'utf8',
    timeout: 30000,
    maxBuffer: 2 * 1024 * 1024,
    env: {
      ...process.env,
      FE_RECEIPT_FILE: receiptFile,
      FE_TASK_ID: task.id,
      FE_STEP: 'review',
      FE_AGENT: reviewer,
      FE_MODEL: reviewModel,
      FE_RUN_ID: runId,
      FE_PACKET_HASH: suppliedPacketHash,
      FE_SNAPSHOT_ID: snapshotId
    }
  });
  if ((result.status ?? 1) !== 0) {
    const detail = `${result.stdout || ''}
${result.stderr || ''}`.trim();
    throw new Error(`Execution receipt verifier rejected the receipt${detail ? `: ${detail}` : ''}`);
  }
  return true;
}

function reviewRecord() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const result = String(option('result', '')).trim();
  if (!['passed', 'changes_requested'].includes(result)) throw new Error('Review result must be passed or changes_requested');
  const summary = String(option('summary', '')).trim();
  if (summary.length < 8) throw new Error('Review summary is too short');
  const task = loadTask(taskDir);
  requireCurrentStep(task, 'review', 'review record');
  const reviewer = String(option('agent', 'unknown'));
  const reviewModel = String(option('model', '')).trim();
  const runId = String(option('run-id', '')).trim();
  const snapshotId = String(option('snapshot', '')).trim();
  const suppliedPacketHash = String(option('packet-hash', '')).trim();
  if (!['claude', 'codex'].includes(reviewer)) throw new Error('Review requires --agent claude or --agent codex');
  if (!reviewModel) throw new Error('Review requires --model <actual-model-identity>');
  if (!runId) throw new Error('Review requires --run-id <runtime-run-id>');
  const snapshot = loadReviewSnapshot(taskDir, snapshotId);
  const snapshotErrors = validateReviewSnapshotFiles(snapshot, target);
  if (snapshotErrors.length) throw new Error(snapshotErrors.join('; '));
  if (!suppliedPacketHash || suppliedPacketHash !== snapshot.packetHash) throw new Error('Review packet hash does not match the issued snapshot packet');
  const issuedPacket = readJson(path.join(snapshotRoot(taskDir, snapshotId), 'packet.json'));
  if (packetHashValue(issuedPacket) !== suppliedPacketHash) throw new Error('Issued Review packet was modified after creation');
  const currentHash = taskChangeSetHash(taskDir, target);
  if (currentHash !== snapshot.changeSetHash) throw new Error('Change set changed after the Review packet was issued');
  const reviewPolicy = modeAgentPolicy(loadConfig(target), 'review');
  const implementedModel = task.execution?.implementedModel || null;
  const implementedRunId = task.execution?.implementedRunId || null;
  if (reviewPolicy.mustDifferFrom === 'implement' && implementedModel && implementedModel === reviewModel) throw new Error('Review model identity must differ from implementation model identity');
  if (implementedRunId && implementedRunId === runId) throw new Error('Review run identity must differ from implementation run identity');
  const findings = parseFindings();
  const findingErrors = validateFindings(findings, taskDir, target);
  if (findingErrors.length) throw new Error(findingErrors.join('; '));
  if (result === 'changes_requested' && !findings.length) throw new Error('changes_requested requires at least one structured finding');
  if (result === 'passed' && findings.some((finding) => ['critical', 'high'].includes(finding.severity))) throw new Error('passed review cannot contain critical/high findings');
  const receiptFile = String(option('receipt-file', '')).trim();
  let receipt = null;
  let receiptTrusted = false;
  if (receiptFile) {
    const normalizedReceipt = normalizeRepoPath(target, receiptFile, { mustExist: true });
    const receiptPath = path.join(target, normalizedReceipt);
    receipt = readJson(receiptPath);
    const receiptErrors = validateWithBundledSchema(target, 'execution-receipt', receipt);
    if (receiptErrors.length) throw new Error(`Execution receipt schema validation failed: ${receiptErrors.join('; ')}`);
    receiptTrusted = validateExecutionReceiptTrust(receipt, normalizedReceipt, task, reviewer, reviewModel, runId, suppliedPacketHash, snapshotId, target);
  }
  const independenceStatus = receiptTrusted ? 'verified' : (implementedModel && implementedModel !== reviewModel && (!implementedRunId || implementedRunId !== runId) ? 'attested-model-separated' : 'unverified');
  const review = {
    schemaVersion: 3,
    taskId: task.id,
    recordedAt: now(),
    reviewer,
    runId,
    modelIdentity: reviewModel,
    executionReceipt: receipt ? { ...receipt, verified: receiptTrusted } : { verified: false, source: 'cli-attestation' },
    independenceStatus,
    independent: independenceStatus === 'verified',
    result,
    summary,
    findings,
    snapshotId,
    packetHash: suppliedPacketHash,
    headCommit: snapshot.headCommit,
    worktreeHash: snapshot.worktreeHash,
    changeSetHash: snapshot.changeSetHash
  };
  const schemaErrors = validateWithBundledSchema(target, 'review', review);
  if (schemaErrors.length) throw new Error(`Review schema validation failed: ${schemaErrors.join('; ')}`);
  writeVersionedArtifact(taskDir, 'review', path.join(taskDir, 'review.json'), review);
  invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), 'Review result changed');
  fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
  console.log(`Review ${result} for ${task.id}; independence=${independenceStatus}`);
}

function fixStart() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const origin = task.workflow?.currentStep;
  if (!['review', 'verify'].includes(origin)) throw new Error(`fix start requires current step review or verify; current=${origin || 'none'}`);
  const fixTarget = resolveFixTarget(taskDir);
  if (!fixTarget) throw new Error('No matching review finding or verification failure is available to fix');
  const profile = loadProfiles(target)[task.profile] || {};
  const returnStep = origin === 'verify' && profile.review_required ? 'review' : origin;
  task.workflow.fixOriginStep = origin;
  task.workflow.fixReturnStep = returnStep;
  task.workflow.fixTarget = fixTarget.id;
  task.workflow.currentStep = 'fix';
  task.workflow.status = 'active';
  saveTask(taskDir, task);
  console.log(`Fix started for ${task.id}: ${fixTarget.id}; return=${returnStep}`);
}

function fixRecord() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  requireCurrentStep(task, 'fix', 'fix record');
  const summary = String(option('summary', '')).trim();
  if (summary.length < 8) throw new Error('Fix summary is too short');
  const targetId = String(option('fix-target', option('finding', option('failure', '')))).trim();
  if (!targetId) throw new Error('Fix record requires --fix-target <finding-or-command>');
  if (targetId !== task.workflow?.fixTarget) throw new Error(`Fix target does not match active target: ${task.workflow?.fixTarget || 'none'}`);
  const agent = String(option('agent', 'unknown'));
  const modelIdentity = String(option('model', '')).trim();
  const runId = String(option('run-id', '')).trim();
  const packetHash = String(option('packet-hash', '')).trim();
  if (!['claude', 'codex'].includes(agent)) throw new Error('Fix requires --agent claude or --agent codex');
  if (!modelIdentity) throw new Error('Fix requires --model <model-identity>');
  if (!runId || !packetHash) throw new Error('Fix requires --run-id and --packet-hash from the issued Fix packet');
  const cached = readJson(path.join(installedRoot(target), 'cache', `${task.id}-fix-context.json`), {});
  if (!cached.packetHash || cached.packetHash !== packetHash) throw new Error('Fix packet hash does not match the latest issued packet');
  const file = path.join(taskDir, 'fixes.json');
  const existing = readJson(file, { schemaVersion: 1, taskId: task.id, attempts: [] });
  existing.attempts.push({
    id: `FIX-${String(existing.attempts.length + 1).padStart(2, '0')}`,
    recordedAt: now(),
    target: targetId,
    agent,
    modelIdentity,
    runId,
    packetHash,
    summary,
    files: splitList(option('files', '')),
    evidence: splitList(option('evidence', '')),
    headCommit: gitHead(target),
    worktreeHash: worktreeHash(target),
    changeSetHash: taskChangeSetHash(taskDir, target)
  });
  writeVersionedArtifact(taskDir, 'fixes', file, existing);
  invalidateArtifact(taskDir, 'review', path.join(taskDir, 'review.json'), `Fix recorded for ${targetId}`);
  invalidateArtifact(taskDir, 'evidence', path.join(taskDir, 'evidence.json'), `Fix recorded for ${targetId}`);
  invalidateArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), `Fix recorded for ${targetId}`);
  fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
  const returnStep = task.workflow?.fixReturnStep;
  if (!['review', 'verify'].includes(returnStep)) throw new Error('Fix return step is missing or invalid');
  task.workflow.currentStep = returnStep;
  task.workflow.status = 'active';
  task.workflow.fixTarget = null;
  task.workflow.fixReturnStep = null;
  task.workflow.fixOriginStep = null;
  task.execution = task.execution || {};
  task.execution.lastFix = { agent, modelIdentity, runId, packetHash, target: targetId, recordedAt: now() };
  saveTask(taskDir, task);
  console.log(`Fix recorded for ${task.id}: ${targetId}; return=${returnStep}`);
}

function handoffRender() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  if (task.workflow?.currentStep !== 'handoff' && !flag('preview')) throw new Error('handoff render is only allowed during the handoff step; use --preview for a non-authoritative preview');
  const contract = loadTaskContract(taskDir);
  const review = readJson(path.join(taskDir, 'review.json'), null);
  const evidence = readJson(path.join(taskDir, 'evidence.json'), null);
  const checklist = contract?.checklist || [];
  const changedFiles = deliveryChangedFiles(taskDir, target);
  const summary = `${task.title}: ${checklist.filter((item) => item.status === 'completed').length}/${checklist.length} checklist items completed; verification=${evidence?.passed ? 'passed' : 'not-passed'}${review ? `; review=${review.result}` : ''}.`;
  const remaining = [];
  if (checklist.some((item) => item.status !== 'completed')) remaining.push('Incomplete checklist items remain');
  if (!evidence?.passed) remaining.push('Verification is not passing');
  if (review && review.result !== 'passed') remaining.push('Review is not passing');
  const record = {
    schemaVersion: 3,
    taskId: task.id,
    recordedAt: now(),
    agent: 'cli',
    execution: 'deterministic-template',
    summary,
    remaining,
    decisions: [],
    changedFiles,
    headCommit: gitHead(target),
    worktreeHash: worktreeHash(target),
    changeSetHash: taskChangeSetHash(taskDir, target),
    contractHash: contract ? jsonHash(contract) : null,
    reviewHash: review ? jsonHash(review) : null,
    evidenceHash: evidence ? jsonHash(evidence) : null,
    authoritative: !flag('preview')
  };
  if (!flag('preview')) writeVersionedArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), record);
  const report = [
    `# ${task.id} - Final Report`,
    '',
    '## Summary',
    '',
    summary,
    '',
    '## Checklist',
    '',
    ...(checklist.length ? checklist.map((item) => `- ${item.status === 'completed' ? '[x]' : '[ ]'} ${item.id}: ${item.goal}`) : ['- No compiled checklist']),
    '',
    '## Changed files',
    '',
    ...(changedFiles.length ? changedFiles.map((file) => `- ${file}`) : ['- None']),
    '',
    '## Review',
    '',
    review ? `- Result: ${review.result}` : '- Not required or not recorded',
    '',
    '## Verification',
    '',
    evidence ? `- Result: ${evidence.passed ? 'passed' : 'failed or blocked'}` : '- Not recorded',
    '',
    '## Remaining',
    '',
    ...(remaining.length ? remaining.map((item) => `- ${item}`) : ['- None']),
    ''
  ].join('\n');
  writeText(path.join(taskDir, flag('preview') ? 'final-report.preview.md' : 'final-report.md'), report);
  console.log(`Deterministic handoff rendered for ${task.id}`);
}

function handoffRecord() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const taskState = loadTask(taskDir);
  if (taskState.workflow?.currentStep !== 'handoff') throw new Error('handoff record is only allowed during the handoff step');
  const summary = String(option('summary', '')).trim();
  if (summary.length < 8) throw new Error('Handoff summary is too short');
  const task = loadTask(taskDir);
  const contract = loadTaskContract(taskDir);
  const review = readJson(path.join(taskDir, 'review.json'), null);
  const evidence = readJson(path.join(taskDir, 'evidence.json'), null);
  writeVersionedArtifact(taskDir, 'handoff', path.join(taskDir, 'handoff.json'), {
    schemaVersion: 3,
    taskId: task.id,
    recordedAt: now(),
    agent: option('agent', 'unknown'),
    summary,
    remaining: splitList(option('remaining', '')),
    decisions: splitList(option('decisions', '')),
    headCommit: gitHead(target),
    worktreeHash: worktreeHash(target),
    changeSetHash: taskChangeSetHash(taskDir, target),
    contractHash: contract ? jsonHash(contract) : null,
    reviewHash: review ? jsonHash(review) : null,
    evidenceHash: evidence ? jsonHash(evidence) : null,
    authoritative: true
  });
  console.log(`Handoff recorded for ${task.id}`);
}

function scopeErrors(task, taskDir, target) {
  const ignore = loadConfig(target).verification?.ignoreChangedPaths || [];
  const allowed = task.scope?.allowedPaths || [];
  if (!allowed.length && task.scope?.mode !== 'repository-wide') return ['allowedPaths cannot be empty'];
  if (task.scope?.mode === 'repository-wide') return [];
  const changed = taskChangedFiles(taskDir, target).filter((file) => !ignore.some((prefix) => file === prefix || file.startsWith(prefix)));
  return changed
    .filter((file) => !allowed.some((pattern) => pathPatternMatches(file, pattern)))
    .map((file) => `File is outside allowedPaths: ${file}`);
}

function validateEvidence(task, taskDir, target) {
  const errors = [];
  const evidence = readJson(path.join(taskDir, 'evidence.json'), {});
  const config = loadConfig(target);
  const required = requiredVerificationCommandNames(task, taskDir, config);
  if (!evidence.taskId) return ['Missing evidence.json'];
  if (evidence.taskId !== task.id) errors.push('Evidence taskId does not match');
  if (!evidence.passed) errors.push('Evidence is not passed');
  if (isGitRepo(target) && (!evidence.headCommit || !gitOutput(target, ['rev-parse', '--verify', `${evidence.headCommit}^{commit}`]))) errors.push('Evidence commit does not exist');
  if (evidence.changeSetHash !== taskChangeSetHash(taskDir, target)) errors.push('Change set changed after evidence');
  if (evidence.configHash !== hash(readText(configPath(target)))) errors.push('Verification config changed after evidence');
  const passedNames = new Set((evidence.commands || []).filter((item) => item.exitCode === 0).map((item) => item.name));
  for (const name of required) if (!passedNames.has(name)) errors.push(`Missing passed command: ${name}`);
  return errors;
}

function validateReview(task, taskDir, target) {
  const review = readJson(path.join(taskDir, 'review.json'), {});
  const errors = [];
  if (!review.taskId) return ['Missing review.json'];
  if (review.result !== 'passed') errors.push('Review is not passed');
  const configuredPolicy = loadConfig(target).quality?.reviewIndependencePolicy;
  const policy = typeof configuredPolicy === 'object' ? (configuredPolicy[task.profile] || configuredPolicy.default) : (configuredPolicy || (task.profile === 'strict' ? 'verified' : 'attested'));
  if (policy === 'verified' && review.independenceStatus !== 'verified') errors.push('Review independence is not verified');
  if (policy === 'attested' && !['verified', 'attested-model-separated'].includes(review.independenceStatus)) errors.push('Review is not model/run separated');
  if (isGitRepo(target) && (!review.headCommit || !gitOutput(target, ['rev-parse', '--verify', `${review.headCommit}^{commit}`]))) errors.push('Review commit does not exist');
  if (review.changeSetHash !== taskChangeSetHash(taskDir, target)) errors.push('Change set changed after review');
  if (!review.snapshotId || !review.packetHash) errors.push('Review is not bound to an issued snapshot packet');
  for (const error of validateFindings(review.findings || [], taskDir, target)) errors.push(error);
  const blocking = (review.findings || []).filter((finding) => ['critical', 'high'].includes(finding.severity));
  if (blocking.length) errors.push('Review contains blocking findings');
  return errors;
}


function validateHandoff(task, taskDir, target) {
  const handoff = readJson(path.join(taskDir, 'handoff.json'), {});
  if (!handoff.taskId) return ['Missing handoff.json'];
  const contract = loadTaskContract(taskDir);
  const review = readJson(path.join(taskDir, 'review.json'), null);
  const evidence = readJson(path.join(taskDir, 'evidence.json'), null);
  const errors = [];
  if (handoff.authoritative !== true) errors.push('Handoff is not authoritative');
  if (handoff.changeSetHash !== taskChangeSetHash(taskDir, target)) errors.push('Handoff change set is stale');
  if (handoff.contractHash !== (contract ? jsonHash(contract) : null)) errors.push('Handoff contract is stale');
  if (handoff.reviewHash !== (review ? jsonHash(review) : null)) errors.push('Handoff review is stale');
  if (handoff.evidenceHash !== (evidence ? jsonHash(evidence) : null)) errors.push('Handoff evidence is stale');
  return errors;
}

function contractBindingErrors(contract, target) {
  if (!contract) return [];
  const errors = [];
  if (!contract.coreVersion || !contract.projectConfigHash || !contract.projectContextHash || !contract.frontendRulesHash) {
    errors.push('Compiled contract predates runtime binding; rerun Plan after the kit upgrade');
    return errors;
  }
  if (contract.coreVersion !== VERSION) errors.push(`Compiled contract core version is stale: ${contract.coreVersion} != ${VERSION}`);
  if (contract.projectConfigHash !== hash(readText(configPath(target)))) errors.push('Project config changed after Plan; rerun Plan or input sync');
  if (contract.projectContextHash !== hash(readText(path.join(target, 'docs', 'frontend-context', 'engineering.md')))) errors.push('Project engineering conventions changed after Plan; rerun Plan or input sync');
  if (contract.frontendRulesHash !== hash(readText(referenceFile('frontend-engineering.md', target)))) errors.push('Frontend baseline rules changed after Plan; rerun Plan');
  return errors;
}

function validateImplementation(task, taskDir, target) {
  const errors = [];
  if (!exists(path.join(taskDir, 'baseline.json'))) errors.push('Missing baseline.json; record baseline before implementation');
  const contract = loadTaskContract(taskDir);
  errors.push(...contractBindingErrors(contract, target));
  if (contract?.checklist?.length) {
    for (const item of contract.checklist) if (item.status !== 'completed') errors.push(`Checklist item is not completed: ${item.id}`);
  } else if (loadProfiles(target)[task.profile]?.plan_required) errors.push('Missing compiled task contract; complete Plan first');
  const changed = taskChangedFiles(taskDir, target);
  const ignored = loadConfig(target).verification?.ignoreChangedPaths || [];
  const codeChanged = changed.filter((file) => !ignored.some((prefix) => file === prefix || file.startsWith(prefix)));
  if (!codeChanged.length) errors.push('No source or config change found since baseline');
  errors.push(...scopeErrors(task, taskDir, target));
  return errors;
}

function validateReady(task, taskDir, target) {
  const profile = loadProfiles(target)[task.profile] || {};
  const errors = validateTaskBasics(task, target);
  if (profile.plan_required) errors.push(...validatePlan(task, taskDir));
  errors.push(...validateImplementation(task, taskDir, target));
  if (profile.review_required) errors.push(...validateReview(task, taskDir, target));
  errors.push(...validateEvidence(task, taskDir, target));
  return [...new Set(errors)];
}

function validateStep(task, taskDir, target, step) {
  if (step === 'plan') return [...validateTaskBasics(task, target), ...validatePlan(task, taskDir)];
  if (step === 'implement') return validateImplementation(task, taskDir, target);
  if (step === 'review') return validateReview(task, taskDir, target);
  if (step === 'verify') return validateReady(task, taskDir, target);
  if (step === 'handoff') return validateHandoff(task, taskDir, target);
  return [];
}

function advance() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const step = task.workflow?.currentStep;
  const errors = validateStep(task, taskDir, target, step);
  if (errors.length) {
    fail(`Cannot advance step ${step}.`, errors);
    return;
  }
  if (step === 'plan') compileTaskContract(task, taskDir, target);
  const steps = loadProfiles(target)[task.profile]?.steps || [];
  const index = steps.indexOf(step);
  const agent = String(option('agent', step === 'verify' || step === 'handoff' ? 'cli' : 'unknown'));
  const modelIdentity = String(option('model', '')).trim();
  const runId = String(option('run-id', '')).trim();
  const packetHash = String(option('packet-hash', '')).trim();
  const stepPolicy = modeAgentPolicy(loadConfig(target), step);
  if (stepPolicy.execution === 'isolated-llm' && !['claude', 'codex'].includes(agent)) {
    fail(`${step} requires --agent claude or --agent codex.`);
    return;
  }
  if (stepPolicy.execution === 'isolated-llm' && !modelIdentity) {
    fail(`${step} requires --model <actual-model-identity>.`);
    return;
  }
  if (stepPolicy.execution === 'isolated-llm' && (!runId || !packetHash)) {
    fail(`${step} requires --run-id and --packet-hash from the issued context packet.`);
    return;
  }
  if (stepPolicy.execution === 'isolated-llm') {
    const cached = readJson(path.join(installedRoot(target), 'cache', `${task.id}-${step}-context.json`), {});
    if (!cached.packetHash || cached.packetHash !== packetHash) { fail(`${step} packet hash does not match the latest issued packet.`); return; }
  }
  task.workflow.completedSteps = [...new Set([...(task.workflow.completedSteps || []), step])];
  const next = steps[index + 1];
  if (next) {
    task.workflow.currentStep = next;
    task.workflow.status = 'active';
  } else {
    task.workflow.currentStep = null;
    task.workflow.status = 'ready';
    releaseTaskLock(target, task.id);
  }
  if (step === 'plan') { task.execution.plannedBy = agent; task.execution.plannedModel = modelIdentity; task.execution.plannedRunId = runId; task.execution.plannedPacketHash = packetHash; }
  if (step === 'implement') { task.execution.implementedBy = agent; task.execution.implementedModel = modelIdentity; task.execution.implementedRunId = runId; task.execution.implementedPacketHash = packetHash; }
  if (step === 'review') { task.execution.reviewedBy = agent; task.execution.reviewedModel = modelIdentity; task.execution.reviewedRunId = runId; task.execution.reviewedPacketHash = packetHash; }
  saveTask(taskDir, task);
  console.log(`${task.id}: completed ${step}`);
  if (step === 'plan') console.log(`Compiled contract: ${task.compiledContract?.path || 'task-contract.json'}`);
  console.log(next ? `Next step: ${next}` : 'Task is ready to complete.');
}

function verifyCommand() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const errors = validateReady(task, taskDir, target);
  if (errors.length) {
    fail(`Verify failed for ${task.id}.`, errors);
    return;
  }
  console.log(`Verify passed for ${task.id}`);
}

function complete() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const errors = validateReady(task, taskDir, target);
  errors.push(...validateHandoff(task, taskDir, target));
  if (task.workflow?.status !== 'ready') errors.push(`Task is not ready; status=${task.workflow?.status}`);
  if (errors.length) {
    fail(`Cannot complete ${task.id}.`, [...new Set(errors)]);
    return;
  }
  task.workflow.status = 'completed';
  task.workflow.currentStep = null;
  saveTask(taskDir, task);
  releaseTaskLock(target, task.id);
  console.log(`Completed ${task.id}`);
}


function archiveArtifactIfPresent(taskDir, kind, name, reason) {
  invalidateArtifact(taskDir, kind, path.join(taskDir, name), reason);
}

function inputSync() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[2], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const reason = String(option('reason', 'Authoritative input synchronization')).trim();
  const impact = String(option('impact', 'plan')).trim();
  if (!['plan', 'implement', 'review', 'verify', 'handoff'].includes(impact)) throw new Error('input sync --impact must be plan|implement|review|verify|handoff');
  const before = structuredClone(task);
  const answersFile = String(option('answers-file', '')).trim();
  const answersJson = String(option('answers-json', '')).trim();
  let answers = [];
  if (answersFile) {
    const normalized = normalizeRepoPath(target, answersFile, { mustExist: true });
    const data = readJson(path.join(target, normalized));
    answers = Array.isArray(data) ? data : data.answers || [];
  } else if (answersJson) {
    const data = JSON.parse(answersJson);
    answers = Array.isArray(data) ? data : data.answers || [];
  }
  const newInputs = splitList(option('inputs', '')).map((file) => ({ path: normalizeRepoPath(target, file, { mustExist: true }), reason }));
  const newSources = splitList(option('sources', '')).map((file) => normalizeRepoPath(target, file, { mustExist: true }));
  const replacementAcceptance = splitList(option('acceptance', ''));
  const addAcceptance = splitList(option('add-acceptance', ''));
  if (!answers.length && !newInputs.length && !newSources.length && !replacementAcceptance.length && !addAcceptance.length) throw new Error('input sync requires answers, inputs, sources or acceptance changes');
  task.decisions = [...(task.decisions || []), ...answers.map((item, index) => typeof item === 'object' ? { ...item, acceptedAt: now() } : { id: `DEC-${Date.now()}-${index + 1}`, text: String(item), acceptedAt: now() })];
  task.inputs = [...(task.inputs || []), ...newInputs];
  task.sources = [...new Set([...(task.sources || []), ...newSources])];
  if (replacementAcceptance.length) task.acceptance = normalizeAcceptance(replacementAcceptance);
  else if (addAcceptance.length) task.acceptance = normalizeAcceptance([...(task.acceptance || []).map((item) => item.text), ...addAcceptance]);
  task.inputRevision = Number(task.inputRevision || 0) + 1;
  task.workflow.status = 'active';
  task.workflow.blocked = null;
  const steps = loadProfiles(target)[task.profile]?.steps || [];
  const targetStep = steps.includes(impact) ? impact : steps[0] || 'plan';
  task.workflow.currentStep = targetStep;
  task.execution ||= {};
  const impactOrder = ['plan', 'implement', 'review', 'verify', 'handoff'];
  if (impactOrder.indexOf(impact) <= impactOrder.indexOf('plan')) {
    for (const key of ['plannedBy','plannedModel','plannedRunId','plannedPacketHash','implementedBy','implementedModel','implementedRunId','implementedPacketHash','reviewedBy','reviewedModel','reviewedRunId','reviewedPacketHash']) task.execution[key] = null;
  } else if (impactOrder.indexOf(impact) <= impactOrder.indexOf('implement')) {
    for (const key of ['implementedBy','implementedModel','implementedRunId','implementedPacketHash','reviewedBy','reviewedModel','reviewedRunId','reviewedPacketHash']) task.execution[key] = null;
  } else if (impactOrder.indexOf(impact) <= impactOrder.indexOf('review')) {
    for (const key of ['reviewedBy','reviewedModel','reviewedRunId','reviewedPacketHash']) task.execution[key] = null;
  }
  const targetIndex = steps.indexOf(targetStep);
  task.workflow.completedSteps = (task.workflow.completedSteps || []).filter((step) => steps.indexOf(step) < targetIndex);
  if (impact === 'plan') {
    archiveArtifactIfPresent(taskDir, 'contract', 'task-contract.json', reason);
    task.compiledContract = null;
  } else if (impact === 'implement') {
    const contract = loadTaskContract(taskDir);
    const affected = new Set(splitList(option('affected-checklist', '')));
    if (contract) {
      for (const item of contract.checklist || []) if (!affected.size || affected.has(item.id)) { item.status = 'ready'; item.evidence = []; item.completedAt = null; }
      const contractErrors = validateWithBundledSchema(target, 'task-contract', contract);
      if (contractErrors.length) throw new Error(`Task contract schema validation failed: ${contractErrors.join('; ')}`);
      writeVersionedArtifact(taskDir, 'contract', taskContractPath(taskDir), contract);
    }
  }
  if (['plan', 'implement', 'review'].includes(impact)) archiveArtifactIfPresent(taskDir, 'review', 'review.json', reason);
  if (['plan', 'implement', 'review', 'verify'].includes(impact)) archiveArtifactIfPresent(taskDir, 'evidence', 'evidence.json', reason);
  archiveArtifactIfPresent(taskDir, 'handoff', 'handoff.json', reason);
  fs.rmSync(path.join(taskDir, 'final-report.md'), { force: true });
  saveTask(taskDir, task);
  writeVersionedArtifact(taskDir, 'inputs', path.join(taskDir, 'input-sync.json'), {
    schemaVersion: 1,
    taskId: task.id,
    recordedAt: now(),
    reason,
    impact,
    beforeHash: jsonHash(before),
    afterHash: jsonHash(task),
    answers,
    addedInputs: newInputs,
    addedSources: newSources,
    acceptanceChanged: Boolean(replacementAcceptance.length || addAcceptance.length)
  });
  console.log(`Input sync recorded for ${task.id}; revision=${task.inputRevision}; resume=${targetStep}`);
}

function blockTask() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const question = String(option('question', '')).trim();
  if (question.length < 8) throw new Error('Blocker question is too short');
  const task = loadTask(taskDir);
  task.workflow.status = 'blocked';
  task.workflow.blocked = { type: option('type', 'missing-input'), question, evidence: splitList(option('evidence', '')), at: now() };
  saveTask(taskDir, task);
  releaseTaskLock(target, task.id);
  console.log(`Blocked ${task.id}: ${question}`);
}

function unblockTask() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  task.workflow.status = 'active';
  task.workflow.blocked = null;
  saveTask(taskDir, task);
  console.log(`Unblocked ${task.id}`);
}

function statusCommand() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const task = loadTask(taskDir);
  const contract = loadTaskContract(taskDir);
  const checklist = contract?.checklist || [];
  const completed = checklist.filter((item) => item.status === 'completed').length;
  const next = checklist.find((item) => item.status === 'ready');
  const step = task.workflow?.currentStep || 'handoff';
  const cache = readJson(path.join(installedRoot(target), 'cache', `${task.id}-${step}-context.json`), {});
  if (flag('json') || flag('audit')) {
    console.log(JSON.stringify({ task, compiledContract: contract, latestContext: cache, worktreeLock: readJson(lockPath(target), {}) }, null, 2));
    return;
  }
  console.log(`Task: ${task.id} - ${task.title}`);
  console.log(`Profile: ${task.profile} (${(task.profileDecision?.reasons || []).join('; ') || 'no reason recorded'})`);
  console.log(`Status/mode: ${task.workflow?.status} / ${task.workflow?.currentStep || '-'}`);
  const currentPolicy = modeAgentPolicy(loadConfig(target), task.workflow?.currentStep || 'handoff');
  console.log(`Executor: ${currentPolicy.execution}${currentPolicy.agent ? ` / ${currentPolicy.agent} / ${currentPolicy.modelClass || 'model'}` : ''}`);
  console.log(`Contract: ${contract ? `v${contract.version}` : 'not compiled'}`);
  console.log(`Checklist: ${completed}/${checklist.length}${next ? `; next=${next.id}` : ''}`);
  if (cache.tokenEstimate) console.log(`Context: ~${cache.tokenEstimate.estimatedTokens} tokens; budget=${cache.budgetStatus?.exceeded ? 'exceeded' : 'ok'}`);
  if (task.workflow?.blocked) console.log(`Blocked: ${task.workflow.blocked.question}`);
  console.log(`Worktree lock: ${readJson(lockPath(target), {}).taskId || 'none'}`);
}

function rangesText(file, ranges) {
  const lines = readText(file).split(/\r?\n/);
  return ranges.map(({ start, end }) => lines.slice(start - 1, end).join('\n')).join('\n');
}

function benchmark() {
  const target = targetRoot();
  const taskDir = resolveTask(parsed.positionals[1], target);
  if (!taskDir) throw new Error('Task not found');
  const packet = buildContextPacket(taskDir, target, String(option('agent', 'benchmark')), String(option('step', '')), false);
  const details = packetTokenDetails(packet, target);
  const contributors = [
    ...details.sourceItems.map((item) => ({ category: 'source', ...item })),
    ...details.inputItems.map((item) => ({ category: 'input', ...item })),
    ...details.referenceItems.map((item) => ({ category: 'reference', ...item }))
  ].sort((left, right) => right.tokens - left.tokens);
  const result = {
    task: packet.task.id,
    step: packet.currentStep,
    selectedChecklistId: packet.selectedChecklistId,
    estimateMethod: 'characters-divided-by-four',
    estimatedTokens: details.total,
    breakdown: details.breakdown,
    tokenLimit: packet.budget?.tokenLimit || null,
    exceeded: Boolean(packet.budget?.tokenLimit && details.total > packet.budget.tokenLimit),
    largestContributors: contributors.slice(0, 8),
    excluded: packet.excluded,
    suggestions: budgetSuggestions(details, packet),
    budget: packet.budget
  };
  if (flag('json') || flag('audit')) {
    console.log(JSON.stringify(result, null, flag('json') ? 0 : 2));
    return;
  }
  console.log(`Task/step: ${result.task}/${result.step}${result.selectedChecklistId ? `/${result.selectedChecklistId}` : ''}`);
  console.log(`Context estimate: ~${result.estimatedTokens} tokens (${result.estimateMethod})`);
  console.log(`Breakdown: ${Object.entries(result.breakdown || {}).map(([key, value]) => `${key}=${value}`).join(', ')}`);
  console.log(`Budget: ${result.tokenLimit || 'none'}; status=${result.exceeded ? 'exceeded' : 'ok'}`);
  for (const item of result.largestContributors.slice(0, 5)) console.log(`- ${item.category}: ${item.path || item.name || 'item'} ~${item.tokens} tokens`);
  if (result.suggestions?.length) console.log(`Suggestions: ${result.suggestions.join(' | ')}`);
  console.log('Use --json or --audit for full exclusions and contributor details.');
}

function doctor() {
  const target = targetRoot();
  const errors = [];
  const warnings = [];
  if (Number(process.versions.node.split('.')[0]) < 18) errors.push(`Node >=18 required; current=${process.versions.node}`);
  const required = [
    path.join(target, 'bin', 'fe-kit.mjs'),
    path.join(installedRoot(target), 'core', 'profiles.json'),
    path.join(installedRoot(target), 'core', 'facets.json'),
    configPath(target),
    path.join(target, 'docs', 'frontend-context', 'engineering.md')
  ];
  for (const file of required) if (!exists(file)) errors.push(`Missing ${rel(file, target)}`);
  let config;
  try {
    config = loadConfig(target);
    if (config.schemaVersion !== 5) errors.push('fe-kit.config.json requires schemaVersion=5');
    if (!config.project?.sourceRoot) errors.push('config.project.sourceRoot is required');
    if (!config.commands || typeof config.commands !== 'object') errors.push('config.commands is required');
    if (config.agents?.nestedAgents !== false) errors.push('config.agents.nestedAgents must be false');
    for (const step of ['plan', 'implement', 'review', 'fix', 'verify', 'handoff']) if (!config.agents?.modePolicy?.[step]) errors.push(`Missing agents.modePolicy.${step}`);
    loadProfiles(target);
    loadFacets(target);
  } catch (error) {
    errors.push(error.message);
  }
  try {
    const install = readJson(path.join(installedRoot(target), 'install.json'), {});
    for (const agent of install.agents || []) if (!['claude', 'codex'].includes(agent)) errors.push(`Unsupported installed adapter: ${agent}`);
    if ((install.agents || []).includes('codex') && !exists(path.join(target, '.agents', 'skills', 'frontend-delivery', 'SKILL.md'))) errors.push('Codex project skill is missing');
  } catch (error) {
    errors.push(error.message);
  }
  if (!isGitRepo(target)) warnings.push('Project is not a Git repository; evidence is less precise.');
  if (config) errors.push(...projectConfigErrors(target, config));
  for (const file of trackedFiles(target)) {
    try { normalizeRepoPath(target, file, { mustExist: true }); }
    catch (error) { if (/symlink|escapes repository/.test(error.message)) errors.push(`Unsafe repository path ${file}: ${error.message}`); }
  }
  const capabilities = config ? capabilityReport(target) : null;
  if (capabilities) {
    if (!capabilities.nodeModules && Object.values(capabilities.commands || {}).some((item) => item.dependencyReadiness === 'missing-node-modules')) warnings.push('node_modules is missing and one or more verification commands require installed dependencies.');
    for (const [name, info] of Object.entries(capabilities.commands || {})) {
      if (!info.configured) warnings.push(`Command ${name} is not configured.`);
      else if (!info.scriptExists) warnings.push(`Command ${name} references a missing package script: ${info.script || info.command}`);
    }
    if (!capabilities.browser) warnings.push('Browser capability is not configured; visual review cannot pass strict fidelity gates.');
  }
  if (errors.length) {
    fail('doctor: failed', errors);
    return;
  }
  if (flag('json')) {
    console.log(JSON.stringify({ status: 'passed', warnings, capabilities }, null, 2));
    return;
  }
  console.log('doctor: passed');
  console.log(`capability report: ${rel(path.join(installedRoot(target), 'cache', 'capabilities.json'), target)}`);
  for (const warning of warnings) console.log(`warning: ${warning}`);
}

function validateChanged() {
  const target = targetRoot();
  const changed = gitChangedFiles(target, String(option('base', 'HEAD~1')));
  const taskIds = new Set();
  for (const file of changed) {
    const match = file.match(/^docs\/frontend-tasks\/([^/]+)\//);
    if (match) taskIds.add(match[1]);
  }
  const ignore = loadConfig(target).verification?.ignoreChangedPaths || [];
  const codeChanges = changed.filter((file) => !ignore.some((prefix) => file === prefix || file.startsWith(prefix)));
  if (codeChanges.length && taskIds.size === 0) {
    fail('Code changed but no task artifact changed in the PR.', codeChanges.slice(0, 20));
    return;
  }
  const errors = [];
  for (const id of taskIds) {
    const dir = resolveTask(id, target);
    if (!dir) { errors.push(`Task not found: ${id}`); continue; }
    for (const error of validateReady(loadTask(dir), dir, target)) errors.push(`${id}: ${error}`);
  }
  if (errors.length) {
    fail('validate-changed: failed', errors);
    return;
  }
  console.log(`validate-changed: passed (${taskIds.size} task)`);
}

const HELP_PAGES = {
  main: `Frontend Delivery Agents Kit core v${VERSION}

Run this CLI from the target project after the bootstrap init command has
installed the kit.

Common terminal commands:
  node bin/fe-kit.mjs doctor --target .
  node bin/fe-kit.mjs task create --text "Add login form"
  node bin/fe-kit.mjs run <task-id-or-description> --agent claude|codex
  node bin/fe-kit.mjs status <task-id>
  node bin/fe-kit.mjs help <command>

Agent-facing actions (run inside the coding agent, not the terminal):
  Claude Code: /fe-plan /fe-input-sync /fe-build /fe-review
               /fe-test /fe-fix /fe-pr /fe-status
  Codex:       $fe-plan $fe-input-sync $fe-build $fe-review
               $fe-test $fe-fix $fe-pr $fe-status

Command groups:
  Setup        doctor, capabilities, version
  Tasks        task create, task list, run, status, block, unblock
  Context      context, context expand, benchmark, checklist
  Delivery     input sync, baseline record, advance, review record, evidence run
               fix start/record, handoff render/record, verify, complete
  CI           validate-changed

Useful help topics:
  help commands            List every terminal command
  help workflow            Explain Plan -> Build -> Review -> Test -> PR
  help actions             Explain /fe-* and $fe-* actions
  help task create         Task creation options and examples
  help context             Context packet options
  help evidence run        Verification execution options

Any command also accepts --help:
  node bin/fe-kit.mjs task create --help
  node bin/fe-kit.mjs evidence run --help
`,

  help: `Show CLI help

Usage:
  node bin/fe-kit.mjs help [topic]
  node bin/fe-kit.mjs <command> --help

Examples:
  node bin/fe-kit.mjs help commands
  node bin/fe-kit.mjs help workflow
  node bin/fe-kit.mjs help task create
`,

  version: `Print the installed core version

Usage:
  node bin/fe-kit.mjs version
  node bin/fe-kit.mjs -v
`,

  commands: `Terminal command reference

  help [topic]                         Show global or command help
  version                              Print the installed core version
  doctor [--target <repo>]             Validate installation and write capabilities
  capabilities [--target <repo>]       Print compact capabilities; --json for full

  task create [TASK-ID] [options]      Create a versioned task
  task list [--target <repo>]          List tasks
  run <task-id|description> [options]  Create/resume and print a context packet
  status <task-id>                     Show current task state
  block <task-id> [options]            Mark a task blocked with a question
  unblock <task-id>                    Resume a blocked task

  context <task-id> [options]          Print the bounded context packet
  context expand <task-id> [options]   Add bounded files with a reason
  benchmark <task-id> [options]        Print compact estimate; --json for full
  checklist list <task-id> [--json]     List compact items; --json for full
  checklist complete <task-id> <id>     Complete one item with evidence
  checklist reset <task-id> <id>        Reopen one checklist item

  baseline record <task-id> [--run]    Record implementation baseline
  advance <task-id> [identity flags]   Validate and move to the next step
  review record <task-id> [options]    Record snapshot-bound review evidence
  evidence run <task-id> [options]     Execute configured verification
  fix start <task-id> [options]        Enter Fix for one finding/failure
  fix record <task-id> [options]       Record one bounded Fix Agent attempt
  handoff render <task-id>             Render deterministic final report
  handoff record <task-id> [options]   Record custom delivery summary
  verify <task-id>                     Validate all readiness gates
  complete <task-id>                   Mark a ready task completed

  validate-changed [--base <git-ref>]  Validate tasks affected by a diff

Use: node bin/fe-kit.mjs help <command>
`,

  workflow: `Frontend Delivery workflow

  Agent action       Core workflow step       Main terminal records
  Plan               plan                     run/context -> advance
  Build              implement                baseline record -> advance
  Review             review                   review record -> advance
  Test               verify                   evidence run -> advance
  PR                  handoff                  handoff render -> advance

  Review failure:    Review -> Fix -> Review
  Test failure:      Test -> Fix -> Test
  Missing input:     current step -> block -> input sync -> unblock

The coding agent performs analysis or source changes. The CLI owns task state,
context packets, transitions, evidence, and readiness. Use /fe-* in Claude Code
or $fe-* in Codex; use terminal commands only for deterministic state actions.
`,

  actions: `Agent-facing action reference

Claude Code                 Codex                    Purpose
  /fe-plan                    $fe-plan                 Create/update the plan
  /fe-input-sync              $fe-input-sync           Sync answers/new inputs
  /fe-build                   $fe-build                Implement ready work
  /fe-review                  $fe-review               Independent review
  /fe-test                    $fe-test                 Run verification policy
  /fe-fix                     $fe-fix                  Fix review/test issues
  /fe-pr                      $fe-pr                   Prepare authorized delivery
  /fe-status                  $fe-status               Show task state

These are entered inside Claude Code or Codex, not in the operating-system
terminal. For an individual action, run for example:
  node bin/fe-kit.mjs help plan
  node bin/fe-kit.mjs help build
`,

  plan: `Plan action

Claude Code:
  /fe-plan <task-id> [@small-files] [URLs] [scope notes]

Codex:
  $fe-plan <task-id> [paths] [URLs] [scope notes]

Core commands used by the agent:
  node bin/fe-kit.mjs run <task-id-or-description> --agent claude|codex
  node bin/fe-kit.mjs context <task-id> --agent claude|codex --step plan
  node bin/fe-kit.mjs advance <task-id> --agent claude|codex --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash>

Advancing Plan validates the executable checklist and compiles task-contract.json.
Later modes consume that contract instead of reloading raw SRS and design inputs.

Plan stops before implementation. For large SRS files, pass a normal path and a
focused scope rather than injecting the entire file into the conversation.
`,

  'input-sync': `Input Sync action

Claude Code: /fe-input-sync <task-id> <answers, paths, URLs, notes>
Codex:       $fe-input-sync <task-id> <answers, paths, URLs, notes>

Use this action after a blocking question or authoritative input change. The agent must run:
  node bin/fe-kit.mjs input sync <task-id> ... --impact <mode> --reason "..."
The CLI preserves revisions and invalidates affected work. Never edit runtime JSON manually.
`,

  build: `Build action

Claude Code: /fe-build <task-id> [checklist-id|--ready]
Codex:       $fe-build <task-id> [checklist-id|ready scope]

Core commands used by the agent:
  node bin/fe-kit.mjs context <task-id> --agent claude|codex --step implement \
    [--checklist BUILD-01]
  node bin/fe-kit.mjs baseline record <task-id> [--run]
  node bin/fe-kit.mjs checklist complete <task-id> BUILD-01 --evidence "..."
  node bin/fe-kit.mjs advance <task-id> --agent claude|codex --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash>

Build receives one bounded checklist item by default, not the raw SRS. Repeat context + checklist complete until every item is complete. Build does not mark Review or Test passed.
`,

  review: `Review action and review record command

Agent actions:
  Claude Code: /fe-review <task-id> [facet|--all]
  Codex:       $fe-review <task-id> [facet|all]

Issue an immutable Review packet:
  node bin/fe-kit.mjs context <task-id> --agent claude|codex \
    --model <actual-model-id> --step review

Record exactly the issued packet and snapshot:
  node bin/fe-kit.mjs review record <task-id> --agent claude|codex \
    --model <actual-model-id> --run-id <run-id> \
    --snapshot <snapshot-id> --packet-hash <packet-hash> \
    --result passed|changes_requested --summary "..." \
    [--findings-json "[]"] [--receipt-file <path>]

Review is read-only. The CLI rejects changed source, stale packets, invalid
findings, and insufficient model-independence evidence for the selected policy.
`,

  test: `Test action

Claude Code: /fe-test <task-id> [targeted scope]
Codex:       $fe-test <task-id> [targeted scope]

Run deterministic verification in the terminal:
  node bin/fe-kit.mjs evidence run <task-id> [--commands lint,test,build] \\
    [--agent claude|codex]

Then validate and advance only when evidence is current and passed.
`,

  fix: `Fix action

Claude Code: /fe-fix <task-id> <finding-id|failure-id>
Codex:       $fe-fix <task-id> <finding-id|failure-id>

Core sequence:
  node bin/fe-kit.mjs fix start <task-id> --fix-target <finding-or-command>
  node bin/fe-kit.mjs context <task-id> --step fix --agent claude|codex --model <model-id>
  node bin/fe-kit.mjs fix record <task-id> --fix-target <finding-or-command> \
    --agent claude|codex --model <model-id> --run-id <run-id> \
    --packet-hash <packet-hash> --summary "..." --files "..." --evidence "..."

Fix uses fresh context for one target, invalidates stale Review/Evidence/Handoff,
and returns to Review when the profile requires independent review; otherwise it returns to Review when required by the profile, otherwise to the originating gate.
`,

  pr: `PR action

Claude Code: /fe-pr <task-id>
Codex:       $fe-pr <task-id>

Before delivery, terminal gates are:
  node bin/fe-kit.mjs verify <task-id>
  node bin/fe-kit.mjs handoff render <task-id>
  node bin/fe-kit.mjs complete <task-id>

Commit, push, or PR creation requires explicit authorization or repository
policy. The core CLI does not force-push or rewrite history.
`,

  doctor: `Validate installation and project configuration

Usage:
  node bin/fe-kit.mjs doctor [--target <repo>]

Checks include Node version, installed core files, fe-kit.config.json,
engineering context, selected adapters, and configured npm scripts. Warnings do
not fail the command; missing required files or invalid config do.
`,

  'task create': `Create a task

Usage:
  node bin/fe-kit.mjs task create [TASK-ID] [options]
  node bin/fe-kit.mjs task create --text "small task description"

Options:
  --title <text>            Human-readable title
  --description <text>      Full objective
  --facets <list>           ui,api,form,testing,security,...
  --profile <name>          auto | quick | standard | strict
  --source <paths>          Existing source paths, comma/semicolon separated
  --input <paths>           SRS/API/design documents in the repository
  --acceptance <items>      Acceptance criteria, comma/semicolon separated
  --in-scope <items>        Included behavior
  --out-scope <items>       Explicit exclusions
  --allowed-paths <paths>   Writable path boundaries
  --commands <names>        Additional verification command names
  --scope-mode <mode>       bounded | repository-wide
  --agent <name>            human | claude | codex | cli
  --model <identity>        Provider model identity for isolated mode runs
  --target <repo>           Defaults to the current directory

Examples:
  node bin/fe-kit.mjs task create AUTH-001 --title "Login form" \\
    --description "Implement login UI" --facets ui,form \\
    --source src/features/auth --input docs/srs/auth.md

  node bin/fe-kit.mjs task create --text "Fix mobile header overflow"
`,

  'task list': `List tasks

Usage:
  node bin/fe-kit.mjs task list [--target <repo>]

Output columns:
  task id, profile, workflow status, current step, title
`,

  run: `Create or resume a task and print its bounded context packet

Usage:
  node bin/fe-kit.mjs run <task-id-or-description> --agent claude|codex \\
    [--target <repo>]

When the value does not match an existing task ID, run creates a local task from
the description. The command claims the task worktree lock and prints only the
allowed context packet.
`,

  context: `Print a bounded task context packet

Usage:
  node bin/fe-kit.mjs context <task-id> --agent claude|codex \
    [--model <actual-model-id>] \
    [--step plan|implement|review|fix|verify|handoff] \
    [--checklist <item-id>] [--fix-target <finding-or-command>] \
    [--json] [--target <repo>]

The packet is mode-specific. Plan may include focused raw inputs; Build uses one
compiled checklist item; Review creates immutable snapshot copies; Fix uses one
finding/failure; Verify excludes source. LLM mode transitions must return the
issued packet hash, runtime run ID, and actual model identity.
`,

  'context expand': `Request bounded additional source context

Usage:
  node bin/fe-kit.mjs context expand <task-id> --files a.ts,b.ts \\
    --reason "Why these files are required" [--agent claude|codex]

Expansion is scoped to one mode, prioritized in the rebuilt packet, and fails if the requested files were not actually included. Output includes before/after token estimates and packet hash.
`,

  'baseline record': `Record the implementation baseline

Usage:
  node bin/fe-kit.mjs baseline record <task-id> [--run] [--target <repo>]

Records the current commit, branch, worktree, changed-file hashes, config hash,
and source baseline. --run additionally executes the configured baseline checks.
`,

  advance: `Validate the current step and move to the next step

Usage:
  node bin/fe-kit.mjs advance <task-id> --agent claude|codex --model <actual-model-id> --run-id <run-id> --packet-hash <packet-hash> [--target <repo>]

Advance refuses incomplete or stale gates. Strict implementation requires the
agent identity. The CLI chooses the next step from the task profile.
`,

  'review record': `Record an independent snapshot-bound review result

Usage:
  node bin/fe-kit.mjs review record <task-id> --agent claude|codex \
    --model <actual-model-id> --run-id <run-id> \
    --snapshot <snapshot-id> --packet-hash <packet-hash> \
    --result passed|changes_requested --summary "..." \
    [--findings-json "[]"] [--receipt-file <path>] [--target <repo>]

The CLI validates the issued packet, immutable snapshot, current change set,
model-independence policy, and rule-backed finding schema before recording an
append-only review revision.
`,

  'evidence run': `Execute the locked verification policy

Usage:
  node bin/fe-kit.mjs evidence run <task-id> \\
    [--commands typecheck,lint,test,build] [--agent claude|codex] \\
    [--target <repo>]

Without --commands, the CLI uses the project profile plus task-required commands.
It records command text, output, exit status, commit, change-set hash, and config
hash in evidence.json.
`,

  'fix start': `Enter Fix for one review finding or failed command

Usage:
  node bin/fe-kit.mjs fix start <task-id> --fix-target <finding-or-command>

The current step must be Review or Verify. The CLI stores the return step and
selects exactly one target for a fresh Fix Agent packet.
`,

  'fix record': `Record one bounded Fix Agent attempt

Usage:
  node bin/fe-kit.mjs fix record <task-id> --fix-target <finding-or-command> \
    --agent claude|codex --model <model-id> --run-id <run-id> \
    --packet-hash <packet-hash> --summary "..." \
    [--files "a,b"] [--evidence "test,log"]

Requires the active Fix target and latest issued Fix packet. Recording invalidates
stale Review/Evidence/Handoff and returns to Review when required by the profile, otherwise to the originating gate.
`,

  'handoff render': `Render deterministic handoff information

Usage:
  node bin/fe-kit.mjs handoff render <task-id>

Writes handoff.json and final-report.md from current contract, checklist, review, evidence, changed files, and limitations. No LLM is used.
`,

  'handoff record': `Record custom delivery handoff information

Usage:
  node bin/fe-kit.mjs handoff record <task-id> --summary "..." \\
    [--remaining "..."] [--decisions "..."] [--agent claude|codex]

Use after verification and before completion/PR delivery.
`,

  verify: `Validate task readiness

Usage:
  node bin/fe-kit.mjs verify <task-id> [--target <repo>]

Checks task basics, plan, implementation scope, review, evidence, revisions, and
profile-required commands. It does not execute missing tests; use evidence run.
`,

  complete: `Mark a fully ready task completed

Usage:
  node bin/fe-kit.mjs complete <task-id> [--target <repo>]

Requires verify to pass, a handoff record, and workflow status ready. Releases
the task worktree lock.
`,

  block: `Block a task on a human or external decision

Usage:
  node bin/fe-kit.mjs block <task-id> --question "..." \\
    [--type missing-input|conflict|permission|other] [--evidence <paths>]

The question must be specific. Blocking releases the task worktree lock.
`,

  unblock: `Resume a blocked task

Usage:
  node bin/fe-kit.mjs unblock <task-id> [--target <repo>]

Use only after the authoritative answer or replacement input has been recorded.
`,

  status: `Show task state

Terminal:
  node bin/fe-kit.mjs status <task-id> [--target <repo>]

Agent actions:
  Claude Code: /fe-status [task-id]
  Codex:       $fe-status [task-id]

Reports profile, facets, status, current/completed steps, blocker, and worktree
lock. It does not modify source or runtime state.
`,

  benchmark: `Estimate bounded context packet size

Usage:
  node bin/fe-kit.mjs benchmark <task-id> \\
    [--agent claude|codex] [--step <step>] [--target <repo>]

Uses the documented characters-divided-by-four estimate and reports the largest contributors across source, inputs, and references, plus exclusions, budget overage, and reduction suggestions.
`,

  capabilities: `Print the preflight capability report

Usage:
  node bin/fe-kit.mjs capabilities [--json] [--target <repo>]

Prints a compact readiness summary by default. Use --json or --audit for the complete command and capability map. Doctor writes the same report before planning.
`,

  checklist: `Manage the compiled executable checklist

Usage:
  node bin/fe-kit.mjs checklist list <task-id> [--json]
  node bin/fe-kit.mjs checklist complete <task-id> <checklist-id> --evidence "file,test"
  node bin/fe-kit.mjs checklist reset <task-id> <checklist-id>

Build packets select one ready item. Dependencies must be completed first. Advancing Implement requires every compiled checklist item to be completed.
`,

  'input sync': `Synchronize authoritative answers or replacement inputs

Usage:
  node bin/fe-kit.mjs input sync <task-id> \
    [--answers-file <json>] [--answers-json <json>] \
    [--inputs <paths>] [--sources <paths>] \
    [--acceptance <replacement>] [--add-acceptance <items>] \
    [--impact plan|implement|review|verify|handoff] \
    [--affected-checklist <ids>] --reason "..."

Creates an immutable input revision, preserves previous artifacts, invalidates only the selected downstream scope, and resumes from the earliest affected mode.
`,

  'validate-changed': `Validate tasks affected by a Git diff

Usage:
  node bin/fe-kit.mjs validate-changed [--base <git-ref>] [--target <repo>]

Intended for CI. Code changes without a corresponding task artifact fail. Every
changed task must pass the same readiness validation as verify.
`,
};

function normalizeHelpTopic(topic) {
  const normalized = String(topic || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const aliases = {
    'task': 'task create',
    'new-task': 'task create',
    'baseline': 'baseline record',
    'evidence': 'evidence run',
    'handoff': 'handoff render',
    'review-record': 'review record',
    'fix-record': 'fix record',
    'handoff-record': 'handoff record',
    'context-expand': 'context expand',
    'validate changed': 'validate-changed',
  };
  return aliases[normalized] || normalized || 'main';
}

function helpTopicFromPositionals(positionals) {
  const clean = positionals.filter((item) => item !== '-h');
  if (!clean.length) return 'main';
  if (clean[0] === 'help') return normalizeHelpTopic(clean.slice(1).join(' '));
  const compoundParents = new Set(['task', 'input', 'context', 'baseline', 'evidence', 'review', 'fix', 'handoff', 'checklist']);
  if (compoundParents.has(clean[0]) && clean[1]) return normalizeHelpTopic(`${clean[0]} ${clean[1]}`);
  return normalizeHelpTopic(clean[0]);
}

function printHelp(topic = 'main') {
  const normalized = normalizeHelpTopic(topic);
  const page = HELP_PAGES[normalized];
  if (!page) {
    console.error(`Unknown help topic: ${topic}\n`);
    console.log(HELP_PAGES.main.trimEnd());
    process.exitCode = 2;
    return;
  }
  console.log(page.trimEnd());
}

function printActionGuidance(action) {
  printHelp(action);
  console.log(`\nNote: '${action}' is an agent-facing action. Run it as /fe-${action} in Claude Code or $fe-${action} in Codex.`);
}

try {
  if (command === 'help' || helpRequested) printHelp(helpTopicFromPositionals(parsed.positionals));
  else if (command === 'version' || command === '--version' || command === '-v') console.log(VERSION);
  else if (command === 'task' && parsed.positionals[1] === 'create') taskCreate();
  else if (command === 'task' && parsed.positionals[1] === 'list') taskList();
  else if (command === 'input' && parsed.positionals[1] === 'sync') inputSync();
  else if (command === 'new-task') taskCreate();
  else if (command === 'run') runTask();
  else if (command === 'context') contextCommand();
  else if (command === 'baseline' && parsed.positionals[1] === 'record') baselineRecord();
  else if (command === 'evidence' && parsed.positionals[1] === 'run') evidenceRun();
  else if (command === 'review' && parsed.positionals[1] === 'record') reviewRecord();
  else if (command === 'fix' && parsed.positionals[1] === 'start') fixStart();
  else if (command === 'fix' && parsed.positionals[1] === 'record') fixRecord();
  else if (command === 'handoff' && parsed.positionals[1] === 'render') handoffRender();
  else if (command === 'handoff' && parsed.positionals[1] === 'record') handoffRecord();
  else if (command === 'advance') advance();
  else if (command === 'verify') verifyCommand();
  else if (command === 'complete') complete();
  else if (command === 'block') blockTask();
  else if (command === 'unblock') unblockTask();
  else if (command === 'status') statusCommand();
  else if (command === 'benchmark') benchmark();
  else if (command === 'checklist') checklistCommand();
  else if (command === 'capabilities') capabilitiesCommand();
  else if (command === 'doctor') doctor();
  else if (command === 'validate-changed') validateChanged();
  else if (['plan', 'input-sync', 'build', 'test', 'fix', 'pr'].includes(command)) printActionGuidance(command);
  else if (command === 'review') printActionGuidance('review');
  else {
    fail(`Unknown command: ${command}`, ['Run node bin/fe-kit.mjs help commands']);
  }
} catch (error) {
  fail(error.message || String(error));
}
