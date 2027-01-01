import test from 'node:test';
import assert from 'node:assert/strict';
import {formatBytes,formatProgressBar,formatDownloadProgress} from '../src-nodejs/progress.js';

test('formats download sizes using decimal MB and GB',()=>{
 assert.equal(formatBytes(500_000_000),'500 MB');
 assert.equal(formatBytes(3_632_000_000),'3.63 GB');
 assert.equal(formatBytes(750_000),'750 kB');
});

test('renders a bounded fixed-width progress bar',()=>{
 assert.equal(formatProgressBar(0),'[------------------------]');
 assert.equal(formatProgressBar(50),'[############------------]');
 assert.equal(formatProgressBar(100),'[########################]');
 assert.equal(formatProgressBar(150),'[########################]');
});

test('shows percentage and downloaded versus total decimal size',()=>{
 assert.equal(
  formatDownloadProgress({filename:'qwen.gguf',downloadedBytes:1_816_000_000,totalBytes:3_632_000_000}),
  '[############------------] 50.0%  1.82 GB / 3.63 GB  qwen.gguf'
 );
});
