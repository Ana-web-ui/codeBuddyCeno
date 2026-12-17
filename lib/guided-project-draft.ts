import { createDraftStore } from './draft-store';
import { parseProject, serializeProject } from './project-file';
import type { Config } from './generator';

/** Projeto guiado salvo no mesmo banco da Cena livre, em uma chave separada. */
export function createGuidedProjectDraft(factory: IDBFactory) {
    return createDraftStore<Config>(factory, 'guided', serializeProject, parseProject);
}
