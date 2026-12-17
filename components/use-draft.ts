'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { DraftStore } from '@/lib/draft-store';

export type DraftStatus = 'restoring' | 'ready' | 'saving' | 'saved' | 'error' | 'restore-error';

/** Recupera o rascunho ao montar e grava cada edição, avisando antes de fechar com gravação pendente. */
export function useDraft<T>(createStore: (factory: IDBFactory) => DraftStore<T>, onRestore: (value: T | null) => void) {
    const store = useRef<DraftStore<T> | null>(null);
    const revision = useRef(0);
    const unsaved = useRef(false);
    const mounted = useRef(false);
    const [restoring, setRestoring] = useState(true);
    const [status, setStatus] = useState<DraftStatus>('restoring');

    useEffect(() => {
        let active = true;
        mounted.current = true;
        const restore = async () => {
            try {
                const database = createStore(window.indexedDB);
                store.current = database;
                const value = await database.read();
                if (!active) return;
                onRestore(value);
                setStatus(value ? 'saved' : 'ready');
            } catch {
                if (!active) return;
                onRestore(null);
                setStatus('restore-error');
            } finally {
                if (active) setRestoring(false);
            }
        };
        void restore();
        const beforeUnload = (event: BeforeUnloadEvent) => {
            const input = document.activeElement;
            if (input instanceof HTMLInputElement && input.type === 'number') input.blur();
            if (!unsaved.current) return;
            event.preventDefault();
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', beforeUnload);
        return () => {
            active = false;
            mounted.current = false;
            store.current?.close();
            window.removeEventListener('beforeunload', beforeUnload);
        };
    }, [createStore, onRestore]);

    const save = useCallback((value: T) => {
        const ticket = ++revision.current;
        unsaved.current = true;
        setStatus('saving');
        const write = async () => {
            try {
                if (!store.current) store.current = createStore(window.indexedDB);
                await store.current.write(value);
                if (ticket !== revision.current || !mounted.current) return;
                unsaved.current = false;
                setStatus('saved');
            } catch {
                if (ticket === revision.current && mounted.current) setStatus('error');
            }
        };
        void write();
    }, [createStore]);

    return {restoring, status, save};
}
