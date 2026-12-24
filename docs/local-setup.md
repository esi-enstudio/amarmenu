# Local Setup Guide (Notun PC/Laptop)

Ei guideline follow kore AmarMenu project notun PC/laptop e setup kora jabe.

## 1. Proyojoniyo jinish install korun

Notun machine e age thekei thakte hobe:

- **Git**
- **Docker + Docker Compose** (`docker compose version` kaj korle thik ache)
- **Node.js 22 + npm** (frontend lint, typecheck, build, and optional direct-host development)
- Free port: `8081` (Nginx gateway)

## 2. Project er code nin

```bash
git clone git@github.com:esi-enstudio/amarmenu.git
cd amarmenu
```

> Jodi apnar current machine e kono change thake ja ekhono Git e push kora hoyni, tahole onno PC te segulo pete age commit ebong push kore nin. SSH key na thakle GitHub HTTPS URL use korte paren.

## 3. Environment file toiri korun

Project root theke chalan:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Local QR link thik rakhte `backend/.env` e `APP_ORIGIN=http://localhost:8081`
set korun; example file-er `localhost:8080` value Compose-er published port noy.
Chaile `SEED_ADMIN_PASSWORD` ityadi bodlate paren. `.env` file kokhono Git e
commit korben na.

## 4. Docker service chalu korun

```bash
docker compose up -d --build
```

Eta Nginx, Astro frontend, Laravel backend, queue, scheduler, PostgreSQL ar Redis chalu korbe. Prothom bar image build hote ektu somoy lagbe.

Check korun:

```bash
docker compose ps
```

## 5. Backend dependency ar APP_KEY set korun (prothom bar)

```bash
docker compose run --rm backend composer install
docker compose run --rm backend php artisan key:generate
```

## 6. Database migrate ar seed korun

```bash
docker compose run --rm backend php artisan migrate --seed
docker compose run --rm backend php artisan storage:link
```

`storage:link` menu chobi `/storage/...` diye serve korar jonno dorkar.

Seed data te toiri account gulo:

| Role | Email | Password |
|---|---|---|
| Platform Admin | `admin@amarmenu.test` | `ChangeMe123!` |
| Demo Restaurant Owner | `owner@demo.test` | `ChangeMe123!` |

Demo restaurant slug: `demo-restaurant`

## 7. Frontend access korun

Astro Compose service-e chole; browser-e `http://localhost:8081` khulun.
Frontend container-er Laravel API base URL holo `http://nginx/api/v1`, ar
generated local links `http://localhost:8081` use kore.

Ichchha korle local frontend checks ba standalone UI development-er jonno host
theke alada kore chalu korte paren:

```bash
cd frontend
npm run dev -- --port 3000
```

Host theke direct Astro use korle `frontend/.env`-er direct-host
`API_BASE_URL=http://localhost:8081/api/v1` ebong `APP_ORIGIN=http://localhost:3000`
settings use korun. Ei standalone server root Compose-er Nginx upstream noy.

## 8. App jachai korun

- Frontend: `http://localhost:8081`
- API health: `http://localhost:8081/api/v1/health`
- Public demo menu: `http://localhost:8081/menu/demo-restaurant`

## 9. Poroborti din gulo te chalu/bondho kora

Chalu korte:

```bash
docker compose up -d
```

Frontend-er jonno alada terminal dorkar nei. Optional direct-host server
chalu korle seti sudhu `http://localhost:3000` theke access korun; root Compose
Nginx/Astro stack chalu thakle tar alada server dorkar nei.

Bondho korte:

```bash
docker compose down
```

> `docker compose down` korle database data muchbe na (Docker volume e thake). Tobe `docker compose down -v` dile PostgreSQL/Redis er shob data muche jabe.

## 10. Test ar check command

Frontend:

```bash
cd frontend
npm run lint
npx tsc --noEmit
npm run build
```

Nginx route/log regression tests and development Compose model:

```bash
cd ..
node --test docker-context.test.mjs nginx/config.test.mjs
docker compose config --quiet
docker run --pull=never --rm \
  -v "$PWD/nginx/default.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:1.27-alpine nginx -t
```

Isolated staging model validation (does not start or recreate services):

```bash
docker compose --env-file "$HOME/.config/amarmenu-local-staging/compose.env" \
  -f docker-compose.local-staging.yml config --quiet
```

Backend test (AGENTS.md te dewa explicit testing env soho):

```bash
docker compose run --rm \
  -e APP_ENV=testing \
  -e APP_KEY=base64:AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA= \
  -e APP_MAINTENANCE_DRIVER=file \
  -e BCRYPT_ROUNDS=4 \
  -e BROADCAST_CONNECTION=null \
  -e CACHE_STORE=array \
  -e DB_CONNECTION=sqlite \
  -e DB_DATABASE=:memory: \
  -e DB_URL= \
  -e LOG_CHANNEL=stderr \
  -e MAIL_MAILER=array \
  -e QUEUE_CONNECTION=sync \
  -e SESSION_DRIVER=array \
  -e PULSE_ENABLED=false \
  -e TELESCOPE_ENABLED=false \
  -e NIGHTWATCH_ENABLED=false \
  backend php artisan test
```

PHP file change korle:

```bash
cd backend && vendor/bin/pint --dirty --format agent
```

## Common problem ar solution

- **`TypeError: fetch failed`** — backend Docker service bondho. `docker compose up -d` chalan.
- **`MissingAppKeyException`** — `backend/.env` e `APP_KEY` nai; `docker compose run --rm backend php artisan key:generate` chalan. Test er somoy uporer explicit env command use korun.
- **Nginx 502 dichche** — `docker compose ps` diye frontend service-er obostha dekhen; direct-host mode hole `--port 3000` diye chalan.
- **Port already in use** — onno project `8081` ba `3000` use korche kina dekhen. Port bodlale `docker-compose.yml` ar `frontend/.env` er `API_BASE_URL` milie rakhen.
- **Menu chobi dekha jacche na** — `storage:link` command abar chalan.
- **Docker build er por o purono code cholche** — `docker compose up -d --build --force-recreate` chalan.
- **`.env` bodlechen** — service restart korun: `docker compose up -d --force-recreate`.
