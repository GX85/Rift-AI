import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';

async function fetchProfile(): Promise<Profile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;

  const { data, error } = await supabase
    .from('profiles')
    .select('id, xp, level, has_seen_onboarding')
    .eq('id', user.id)
    .single();

  if (error && error.code !== 'PGRST116') throw error;
  return data as Profile | null;
}

async function updateProfileApi(updates: Partial<Profile>): Promise<Profile> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from('profiles')
    .update(updates)
    .eq('id', user.id)
    .select()
    .single();

  if (error) throw error;
  return data as Profile;
}

export function useProfile() {
  const queryClient = useQueryClient();

  const { data: profile = null, isLoading, error, refetch } = useQuery({
    queryKey: ['profile'],
    queryFn: fetchProfile,
    staleTime: 1000 * 60 * 2, // 2 minutes
  });

  const updateMutation = useMutation({
    mutationFn: (updates: Partial<Profile>) => updateProfileApi(updates),
    onMutate: async (updates) => {
      await queryClient.cancelQueries({ queryKey: ['profile'] });
      const previousProfile = queryClient.getQueryData<Profile | null>(['profile']);
      queryClient.setQueryData<Profile | null>(['profile'], (old) =>
        old ? { ...old, ...updates } : null
      );
      return { previousProfile };
    },
    onError: (_err, _variables, context) => {
      if (context?.previousProfile) {
        queryClient.setQueryData(['profile'], context.previousProfile);
      }
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ['profile'] });
    },
  });

  return {
    profile,
    isLoading,
    error: error?.message ?? '',
    updateProfile: updateMutation.mutateAsync,
    refetch,
    isUpdating: updateMutation.isPending,
  };
}