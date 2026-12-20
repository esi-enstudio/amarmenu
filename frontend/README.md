# AmarMenu frontend

The frontend is built with [Astro](https://astro.build/) and uses the
`@astrojs/node` standalone adapter for server-side rendering.

## Requirements

- Node.js 22
- npm

## Getting started

From this directory, install dependencies and start the development server:

```bash
npm ci
npm run dev
```

Open [http://localhost:4321](http://localhost:4321). Configure the backend URL
and application origin in `.env` as needed; see `.env.example`.

## Checks and production

```bash
npm run lint
npm run build
npm run preview
```

`npm run lint` runs `astro check`. The production build is written to `dist/`.
To run the standalone Node server after building:

```bash
npm run start
```

The server honors the `HOST` and `PORT` environment variables.
