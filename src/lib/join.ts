import * as Linking from 'expo-linking';
import { supabase } from './supabase';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sin 0/O ni 1/I para leerlo sin dudas

export function newJoinCode(): string {
  let code = '';
  for (let i = 0; i < 6; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return code;
}

/** Devuelve el código vigente de la partida o crea uno nuevo (válido 24 h). */
export async function ensureJoinCode(matchId: string): Promise<string> {
  const { data } = await supabase
    .from('match_join_codes')
    .select('code, expires_at')
    .eq('match_id', matchId)
    .maybeSingle();
  if (data && new Date(data.expires_at).getTime() > Date.now() + 60 * 60 * 1000) return data.code as string;
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = newJoinCode();
    const { error } = await supabase.from('match_join_codes').upsert({
      match_id: matchId,
      code,
      expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    });
    if (!error) return code;
    if (!error.message.includes('duplicate')) throw error;
  }
  throw new Error('No se pudo crear el código');
}

/** Enlace que abre la app en la pantalla de unirse (fortyk://join/CODE, o exp:// en Expo Go). */
export const joinUrl = (code: string) => Linking.createURL(`join/${code}`);

/** Saca el código de 6 caracteres de un enlace escaneado o de lo que escribe el usuario. */
export function parseJoinCode(text: string): string | null {
  const m = text.toUpperCase().match(/(?:JOIN\/)?([A-Z0-9]{6})\s*$/);
  return m ? m[1] : null;
}

/** Une al usuario a la partida del código y devuelve su id. */
export async function joinMatch(code: string): Promise<string> {
  const { data, error } = await supabase.rpc('join_match', { p_code: code });
  if (error) throw new Error(error.message);
  return data as string;
}
