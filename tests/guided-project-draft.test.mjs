import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';
import { spawnSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const out = mkdtempSync(join(tmpdir(), 'cenolab-guided-draft-'));
const compiled = spawnSync(process.execPath, [require.resolve('typescript/bin/tsc'), '--target','ES2022','--module','commonjs',
    '--moduleResolution','node','--strict','--skipLibCheck','--esModuleInterop','--outDir',out,
    'lib/guided-project-draft.ts','lib/free-scene-draft.ts'], {encoding:'utf8'});
assert.equal(compiled.status,0,compiled.stdout+compiled.stderr);
writeFileSync(join(out,'package.json'),'{"type":"commonjs"}');
const {createGuidedProjectDraft} = require(join(out,'guided-project-draft.js'));
const {createFreeSceneDraft} = require(join(out,'free-scene-draft.js'));
const {createProjectConfig} = require(join(out,'project-types.js'));
const {emptyFreeScene} = require(join(out,'free-scene.js'));

// Model transaction completion and abortion, including a storage quota failure.
function memoryStorage() {
    const data = new Map();
    let failWrite = false;
    const database = {
        createObjectStore() {}, close() {},
        transaction(_store, mode) {
            let operation = () => {};
            const transaction = {
                error: null,
                objectStore: () => ({
                    get: key => ({result:data.get(key)}),
                    put: (value,key) => { operation = () => data.set(key,value); },
                }),
            };
            queueMicrotask(() => {
                if (mode === 'readwrite' && failWrite) {
                    transaction.error = new DOMException('Quota exceeded','QuotaExceededError');
                    transaction.onabort();
                } else { operation(); transaction.oncomplete(); }
            });
            return transaction;
        },
    };
    const factory = {open() {
        const request = {result:database};
        queueMicrotask(() => {request.onupgradeneeded();request.onsuccess();});
        return request;
    }};
    return {factory,data,fail: value => {failWrite=value;}};
}


test('projeto guiado é salvo e recuperado com seus parâmetros',async()=>{
    const storage = memoryStorage();
    const draft = createGuidedProjectDraft(storage.factory);
    assert.equal(await draft.read(),null);
    const project = {...createProjectConfig('lounge'),name:'Lounge do cliente'};
    await draft.write(project);
    draft.close();
    const restored = await createGuidedProjectDraft(storage.factory).read();
    assert.equal(restored.name,'Lounge do cliente');
    assert.equal(restored.projectType,'lounge');
});

test('rascunho guiado e cena livre ficam em chaves separadas',async()=>{
    const storage = memoryStorage();
    await createFreeSceneDraft(storage.factory).write({...emptyFreeScene(),name:'Cena'});
    await createGuidedProjectDraft(storage.factory).write({...createProjectConfig('stand'),name:'Stand'});
    assert.equal((await createFreeSceneDraft(storage.factory).read()).name,'Cena');
    assert.equal((await createGuidedProjectDraft(storage.factory).read()).name,'Stand');
    assert.deepEqual([...storage.data.keys()].sort(),['current','guided']);
});

test('projeto inválido não substitui o último rascunho válido',async()=>{
    const storage = memoryStorage();
    const draft = createGuidedProjectDraft(storage.factory);
    await draft.write({...createProjectConfig('stand'),name:'Válido'});
    await assert.rejects(draft.write({...createProjectConfig('stand'),projectType:'outro'}));
    assert.equal((await draft.read()).name,'Válido');
    storage.data.set('guided','{quebrado');
    await assert.rejects(draft.read());
});
