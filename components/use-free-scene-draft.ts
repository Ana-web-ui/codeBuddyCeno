'use client';

import { createFreeSceneDraft } from '@/lib/free-scene-draft';
import type { FreeScene } from '@/lib/free-scene';
import { useDraft } from './use-draft';

export function useFreeSceneDraft(onRestore: (scene: FreeScene | null) => void) {
    return useDraft<FreeScene>(createFreeSceneDraft, onRestore);
}
