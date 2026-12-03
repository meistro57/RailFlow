// Version stays in step across the web app, package.json, the Go server and the changelog.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../js/version.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('version is semver', () => assert.match(VERSION, /^\d+\.\d+\.\d+$/));
test('package.json matches js/version.js', () => assert.equal(JSON.parse(read('package.json')).version, VERSION));
test('main.go matches js/version.js', () => assert.match(read('main.go'), new RegExp(`const version = "${VERSION.replace(/\./g, '\\.')}"`)));
test('CHANGELOG has an entry for this version', () => assert.ok(read('CHANGELOG.md').includes(`## [${VERSION}]`)));
test('CHANGELOG keeps an [Unreleased] section for the next change', () => assert.ok(read('CHANGELOG.md').includes('## [Unreleased]')));
