import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { groupSummarySchema } from '@recipes/shared';
import { apiGet } from '../lib/api';

export const groupsKey = ['groups'] as const;
export function useGroups() {
  return useQuery({ queryKey: groupsKey, queryFn: () => apiGet('/api/groups', z.array(groupSummarySchema)) });
}
