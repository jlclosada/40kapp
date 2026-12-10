import { supabase } from '@/lib/supabase';

export interface ArmyList {
  id: string;
  user_id: string;
  name: string;
  faction: string;
  detachments: string[];
  points: number | null;
  raw: string;
  created_at: string;
}

export async function listsOf(userId: string | null | undefined): Promise<ArmyList[]> {
  if (!userId) return [];
  const { data } = await supabase.from('army_lists').select('*').eq('user_id', userId).order('updated_at', { ascending: false });
  return (data as ArmyList[]) ?? [];
}

export async function listsOfMany(userIds: string[]): Promise<ArmyList[]> {
  if (userIds.length === 0) return [];
  const { data } = await supabase.from('army_lists').select('*').in('user_id', userIds).order('updated_at', { ascending: false });
  return (data as ArmyList[]) ?? [];
}
