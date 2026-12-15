/// <reference lib="webworker" />
import type { CoachRequestExt } from '../domain/ext-l5';
import { coachEngine } from './engine';
import { type WorkerState, handleRequest } from './protocol';

const state: WorkerState = { ctx: null };
const scope = self as unknown as DedicatedWorkerGlobalScope;

scope.onmessage = (e: MessageEvent<CoachRequestExt>) => {
	scope.postMessage(handleRequest(coachEngine, state, e.data));
};
