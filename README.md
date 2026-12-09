# 40k Tracker

App para iOS y Android para registrar partidas de **Warhammer 40,000 (11ª edición)**: listas, destacamentos, misiones, puntuación por ronda, torneos y estadísticas por jugador.

Stack: **Expo (React Native) + Expo Router + Supabase** (Postgres, autenticación y RLS).

## Qué hace ya (MVP)

- Registro e inicio de sesión con email, con perfil de usuario.
- **Partida 1 vs 1**, creada en 5 pasos:
  1. Tu ejército: tamaño de partida, facción y destacamentos (con límite de Detachment Points).
  2. Ejército rival: rival (registrado o invitado), facción y destacamentos.
  3. Misiones: la misión principal de cada jugador sale del color (Force Disposition) de sus destacamentos; si tiene varios colores, elige uno.
  4. Layout: los 3 layouts de ese cruce dibujados por la app; se toca para elegir y se abre en grande con las medidas.
  5. Inicio: quién despliega primero y quién tiene el primer turno (con tirada de dados opcional) y Battle Ready.
  - Durante la partida, cada jugador roba secundarias tácticas hasta tener 2 en la mano y las marca como conseguidas (con sus PV) o descartadas.
  - Puntuación ronda a ronda (5 rondas) con los límites del mazo: principal 15 por ronda y 45 en total, secundaria 15 por ronda y 45 en total, 20 por carta fija, Battle Ready +10, máximo 100.
  - El rival puede ser un usuario registrado (cuenta en sus estadísticas) o un invitado.
- **Mi perfil**: partidas, V/D/E, % de victorias, PV medios y desglose por facción.
- **Metagame**: % de victorias por facción y destacamento, PV medios por misión principal y por secundaria.

- **Torneos** individuales o por equipos (3, 5 u 8 jugadores):
  - Inscripción con facción, destacamento y lista. En equipos, cada jugador crea un equipo (y queda como capitán) o se une a uno.
  - El organizador empareja cada ronda por sistema suizo: sin repetir rival, bye al peor clasificado que no lo haya tenido y la primera ronda al azar. Cada ronda lleva un despliegue aleatorio.
  - En equipos, los capitanes emparejan las mesas jugador contra jugador dentro de cada enfrentamiento entre equipos.
  - El resultado se reporta a mano (PV) o jugando la partida en la app desde el emparejamiento; al terminarla, el resultado se vuelca solo.
  - Clasificación: victoria 3, empate 1. Desempates por diferencia de PV, PV a favor y fuerza de calendario. En equipos gana el enfrentamiento quien suma más PV entre todas sus mesas.

## Puesta en marcha

1. **Supabase**: crea un proyecto gratuito en [supabase.com](https://supabase.com). En *SQL Editor* ejecuta `supabase/migrations/20261209000000_init.sql`, o usa la CLI con `supabase db push`.
   Ejecuta después el resto de ficheros de esa carpeta, en orden.
2. **Variables**: copia `.env.example` a `.env` y pon la URL y la *anon key* (Project Settings → API).
3. **Instala y arranca** (Node 22 o superior, ver `.nvmrc`):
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
npm test            # tests de puntuación y emparejamientos suizos
```

## Datos de juego

- `src/data/factions.ts`: facciones y destacamentos con su coste en DP y sus Force Dispositions (fuente: Wahapedia 11ª ed.).
- `src/data/missions.ts`: Force Dispositions, matriz de misiones principales, despliegues, twists y secundarias del mazo **Chapter Approved 2026-27**.
- `src/lib/scoring.ts`: límites de puntuación y cálculo del total.
- `src/lib/swiss.ts`: emparejamientos suizos y clasificación.

GW cambia destacamentos y misiones con los dataslates. Cuando eso pase, actualiza estos ficheros.
