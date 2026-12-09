# 40k Tracker

App para iOS y Android para registrar partidas de **Warhammer 40,000 (11ª edición)**: listas, destacamentos, misiones, puntuación por ronda, torneos y estadísticas por jugador.

Stack: **Expo (React Native) + Expo Router + Supabase** (Postgres, autenticación y RLS).

## Qué hace ya (MVP)

- Registro e inicio de sesión con email, con perfil de usuario.
- **Partida 1 vs 1**:
  - Las 28 facciones con sus destacamentos y la lista de ejército pegada como texto.
  - *Force Disposition* y misión principal, despliegue, *Twist*, layout de escenografía, atacante/defensor y primer turno.
  - Secundarias fijas (2 cartas) o tácticas, con registro de descartes.
  - Puntuación ronda a ronda (5 rondas) con los límites del mazo: principal 15 por ronda y 45 en total, secundaria 15 por ronda y 45 en total, 20 por carta fija, Battle Ready +10, máximo 100.
  - El rival puede ser un usuario registrado (cuenta en sus estadísticas) o un invitado.
- **Mi perfil**: partidas, V/D/E, % de victorias, PV medios y desglose por facción.
- **Metagame**: % de victorias por facción y destacamento, PV medios por misión principal y por secundaria.

## Pendiente (fase 2)

- Torneos individuales y por equipos: inscripción, rondas, emparejamientos suizos y clasificación. Las tablas ya están en el esquema (`tournaments`, `tournament_entries`, `tournament_teams`, `tournament_rounds`, `pairings`); falta la interfaz y la lógica de emparejamiento.

## Puesta en marcha

1. **Supabase**: crea un proyecto gratuito en [supabase.com](https://supabase.com). En *SQL Editor* ejecuta `supabase/migrations/20261209000000_init.sql`, o usa la CLI con `supabase db push`.
2. **Variables**: copia `.env.example` a `.env` y pon la URL y la *anon key* (Project Settings → API).
3. **Instala y arranca**:
   ```bash
   npm install
   npx expo start
   ```
   Escanea el QR con **Expo Go** en el móvil, o pulsa `i` para abrir el simulador de iOS (necesita Xcode).
4. Para una build nativa: `npx expo run:ios`, o en la nube con `npx eas-cli@latest build`.

## Desarrollo

```bash
npm run typecheck   # TypeScript
npx expo lint       # ESLint
npm test            # tests de la lógica de puntuación
```

## Datos de juego

- `src/data/factions.ts`: facciones y destacamentos, sacados de los Faction Packs de 11ª (junio 2026).
- `src/data/missions.ts`: Force Dispositions, misiones principales, despliegues, twists y secundarias del mazo **Chapter Approved 2026-27**.
- `src/lib/scoring.ts`: límites de puntuación y cálculo del total.

GW cambia destacamentos y misiones con los dataslates. Cuando eso pase, actualiza estos ficheros.
