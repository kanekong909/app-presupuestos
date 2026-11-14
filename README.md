# Cotizador CLIM · frontend (React)

La aplicación visual del cotizador. Solo pinta: todo lo demás lo hace la API (ver `../API.md`).

**Hecho con:** React 19 + TypeScript + Vite, Tailwind CSS 4 (estilos), Motion (animaciones), React Query (datos y progreso en vivo), React Router y los iconos de Lucide.

## Ponerlo en marcha en tu ordenador

Necesitas Node.js (ya lo tienes). En Git Bash, dentro de esta carpeta:

```bash
npm install
npm run dev
```

Abre <http://localhost:5173>. Por defecto usa la API de Hostinger (`https://api-presupuesto.climelectricos.com/api/`). Para usar la de XAMPP, copia `.env.example` como `.env` y cambia `VITE_API_URL`.

## Subirlo a Hostinger

```bash
npm run build
```

Crea la carpeta `dist/`. Sube **todo lo que hay dentro** (incluido el `.htaccess`) a la carpeta del subdominio del frontend, por ejemplo `public_html/presupuestos/` para `presupuestos.climelectricos.com`. No hace falta Node en el servidor.

## Cómo está organizado

```
src/
├── main.tsx              las rutas (qué pantalla va en cada dirección)
├── index.css             colores de CLIM, letras y el fondo de plano técnico
├── lib/
│   ├── api.ts            la conexión con la API (token incluido) y los tipos de datos
│   ├── sesion.tsx        quién ha entrado (y volver al login si caduca)
│   └── formato.ts        euros, fechas y tiempos en español
├── componentes/
│   ├── Marco.tsx         menú lateral (ordenador) y barra de abajo (móvil)
│   ├── Circuito.tsx      el progreso como un circuito que se enciende (el sello de la app)
│   ├── NumeroAnimado.tsx los totales que «cuentan»
│   └── ui.tsx            botón, tarjeta, avisos, estados…
└── paginas/
    ├── Entrar.tsx        login
    ├── Nuevo.tsx         nuevo presupuesto (chat o formulario) + «Tus últimos»
    ├── Trabajo.tsx       el progreso y el resultado
    ├── PreguntasPagina.tsx  las preguntas para cerrarlo y recalcular
    ├── PresupuestoPagina.tsx  el presupuesto: total, desglose, avisos, enviar por WhatsApp
    ├── EditorPagina.tsx  editar con los totales al momento (versión nueva)
    ├── Registro.tsx      la lista con filtros y CSV, y la ficha (versiones, estado, incidencias)
    ├── Sugerencias.tsx   lo aprendido: aceptar, descartar, perfil, ajustes
    └── Admin.tsx         sincronizar hojas (o subir el xlsx) y usuarios
```

**Estilo:** azul `#3B6AB9` y amarillo `#FBC646` de CLIM (el amarillo solo para lo activo), Montserrat en los títulos e Inter en el resto (cifras alineadas).
