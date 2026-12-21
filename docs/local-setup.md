# Local Setup Guide (Notun PC/Laptop)

Ei guideline follow kore AmarMenu project notun PC/laptop e setup kora jabe.

## 1. Proyojoniyo jinish install korun

Notun machine e age thekei thakte hobe:

- **Git**
- **Docker + Docker Compose** (`docker compose version` kaj korle thik ache)
- **Node.js 22 + npm** (frontend lokali chole, Docker e noy)
- Free port: `8081` (Nginx/API) ebong `3000` (Astro frontend)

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

Default value gulo local development er jonno jotheshto. Chaile `backend/.env` e `SEED_ADMIN_PASSWORD` ityadi bodlate paren. `.env` file kokhono Git e commit korben na.

## 4. Docker service chalu korun

```bash
docker compose up -d --build
```

Eta Nginx, Laravel backend, queue, scheduler, PostgreSQL ar Redis chalu korbe. Prothom bar image build hote ektu somoy lagbe.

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

## 7. Frontend chalu korun

Notun terminal khule:

```bash
cd frontend
npm ci
npm run dev -- --port 3000
```

> Gurutwopurno: shudhu `npm run dev` dile Astro `4321` port e chole, kintu Nginx ar documentation `3000` dhore ney. Tai `--port 3000` din. Nginx diye `http://localhost:8081` khulte chaile proyojone `npm run dev -- --port 3000 --host 0.0.0.0` use korun.

## 8. App jachai korun

- Frontend: `http://localhost:3000`
- API health: `http://localhost:8081/api/v1/health`
- Public demo menu: `http://localhost:3000/menu/demo-restaurant`
- Nginx diye: `http://localhost:8081`

## 9. Poroborti din gulo te chalu/bondho kora

Chalu korte:

```bash
docker compose up -d
```

Tarpor frontend terminal e:

```bash
cd frontend
npm run dev -- --port 3000
```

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
- **Frontend 4321 e khulche / Nginx 502 dichche** — `--port 3000` diye chalan.
- **Port already in use** — onno project `8081` ba `3000` use korche kina dekhen. Port bodlale `docker-compose.yml` ar `frontend/.env` er `API_BASE_URL` milie rakhen.
- **Menu chobi dekha jacche na** — `storage:link` command abar chalan.
- **Docker build er por o purono code cholche** — `docker compose up -d --build --force-recreate` chalan.
- **`.env` bodlechen** — service restart korun: `docker compose up -d --force-recreate`.
