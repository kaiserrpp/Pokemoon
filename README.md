# PokeMoon

Prototipo personal para probar el loop principal de una app de entrenamiento y captura de Pokemon sin backend ni autenticacion.

## Stack recomendado

- React 18
- TypeScript
- Vite
- CSS modular simple sin dependencias visuales extra
- PokeAPI como fuente de datos

## MVP implementado en este scaffold

- Elegir un Pokemon inicial
- Entrenarlo y subir nivel
- Darle de comer y recuperar PS
- Encontrar Pokemon salvajes
- Combatir por turnos con ataques disponibles segun nivel
- Intentar capturarlos
- Evolucionar cuando exista una evolucion por nivel
- Guardar progreso en `localStorage`

## Scripts

```bash
npm install
npm run dev
npm run build
```

## Direccion tecnica

Para este primer corte he evitado backend y auth a proposito. La idea es validar primero:

1. Si el loop de juego engancha.
2. Si las reglas base se sienten bien.
3. Si la UI y la progresion merecen pasar a una version persistente multiusuario.

Cuando eso este validado, el siguiente salto natural seria:

- `Supabase` para auth y persistencia
- inventario y equipo mas ricos
- sistema de PvP asincrono o en tiempo real
- economia, objetos y balanceo

## Nota legal

Esto esta pensado como prototipo personal/test. Si en algun momento quieres hacerlo publico o comercial, conviene redisenar IP y assets propios para evitar depender de la marca Pokemon.
