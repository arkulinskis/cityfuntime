// The engine's file lists, read from the one place that keeps them: theme/assets/cft-kit.js (ALL = the game in load order, DATA = words and
// numbers only). import { ALL, DATA, assets } from './engine_files.mjs'
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
export const assets = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'theme', 'assets');
const kit = readFileSync(path.join(assets, 'cft-kit.js'), 'utf8');
const list = n => [...new RegExp('var ' + n + ' = \\[(.*?)\\]', 's').exec(kit)[1].matchAll(/'([\w.-]+\.js)'/g)].map(m => m[1]);
export const ALL = list('ALL');
export const DATA = list('DATA').filter(f => f !== 'cft-game.js');
