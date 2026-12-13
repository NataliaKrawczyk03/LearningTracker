import { useMemo } from 'react';
import { api, type Goal } from '../api';
import { useLoad } from './useLoad';

export function useGoals() {
  const goals = useLoad(() => api.getGoals(), []);
  const goalById = useMemo(
    () => new Map<number, Goal>((goals.data ?? []).map((goal) => [goal.id, goal])),
    [goals.data],
  );
  return { ...goals, goalById };
}
