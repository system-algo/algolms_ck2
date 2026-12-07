import test from 'node:test';
import assert from 'node:assert/strict';
import { getDisplayedTaskIds, getDisplayedPageProgress } from '../src/lib/taskExtractors.js';

test('dashboard ignores hidden, disabled and removed manifest tasks', () => {
  const manifest = { tasks: ['a','b','hidden','disabled','removed'].map(id => ({id, taskId:id})) };
  const map = { tasks: { a: {}, b: {}, hidden: {hidden:true}, disabled: {disabled:true} } };
  const ids = getDisplayedTaskIds(manifest, map);
  assert.deepEqual(ids, ['a','b']);
  assert.deepEqual(getDisplayedPageProgress(ids, ['a','b']), {totalCount:2,correctCount:2,isCompleted:true});
});
test('stale completion IDs and duplicates cannot complete another task', () => {
  assert.deepEqual(getDisplayedPageProgress(['a','b'], ['a','a','removed']), {totalCount:2,correctCount:1,isCompleted:false});
});
test('empty and unavailable manifests cannot mark a page done', () => {
  assert.equal(getDisplayedPageProgress(undefined, ['a']).isCompleted,false);
  assert.equal(getDisplayedPageProgress([], ['a']).isCompleted,false);
});
test('no manual map retains manifest task IDs and normalizes whitespace', () => {
  assert.deepEqual(getDisplayedTaskIds({tasks:[{id:' a '},{taskId:'b'}]},null),['a','b']);
  assert.equal(getDisplayedPageProgress(['a','b'],[' a ','b']).isCompleted,true);
});
