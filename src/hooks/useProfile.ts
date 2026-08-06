import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import type { Profile } from '../types';
import type { User } from '@supabase/supabase-js';

export function useProfile(user: User | null) {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }

    async function fetchProfile() {
      if (!user) return;
      const userId = user.id;
      setLoading(true);
      setError('');
      try {
        const { data, error } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', userId)
          .single();

        if (error) {
          // The trigger should have created a profile, but if not, we can handle it.
          if (error.code === 'PGRST116') {
            // "Not a single row" error
            console.warn('No profile found for user, but one should exist. RLS might be blocking.');
            setProfile(null);
          } else {
            throw error;
          }
        }
        setProfile(data);
      } catch (e) {
        const message = e instanceof Error ? e.message : 'Ошибка загрузки профиля';
        setError(message);
        console.error('Error fetching profile:', message);
      } finally {
        setLoading(false);
      }
    }

    fetchProfile();
  }, [user]);

  const updateProfile = async (updates: Partial<Profile>) => {
    if (!user) return;
    const { error } = await supabase.from('profiles').update(updates).eq('id', user.id);
    if (error) setError(error.message);
    else setProfile(prev => (prev ? { ...prev, ...updates } : null));
  };

  return { profile, loading, error, updateProfile };
}
