import { API_MODE } from '../config';
import { httpApi } from './httpClient';
import { mockApi } from './mockApi';
import type { LearningApi } from './types';

export const api: LearningApi = API_MODE === 'real' ? httpApi : mockApi;

export * from './types';
export { ApiError, toApiError } from './errors';
