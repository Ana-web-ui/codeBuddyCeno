import { createDraftStore } from './draft-store';
import { parseFreeScene, stringifyFreeScene } from './free-scene';
import type { FreeScene } from './free-scene';

export function createFreeSceneDraft(factory: IDBFactory) {
    return createDraftStore<FreeScene>(factory, 'current', stringifyFreeScene, parseFreeScene);
}
