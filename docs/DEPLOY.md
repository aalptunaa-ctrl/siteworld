# Deploying a public demo

This guide runs SiteWorld on one small server, where anyone can scan their own website.

**What the server needs and why:**

- **A real Chromium.** Scans render pages, run audits and take screenshots, so plan for at least 2 GB of RAM; 4 GB is better.
- **Long-running work.** A scan takes minutes, and the in-process queue runs scans one after another.
- **A disk that persists.** The SQLite database and the screenshots are stored on it.

Serverless hosts such as Vercel, Netlify or Render's free tier don't offer these. You need a VM or VPS that stays up.

```
visitor → Cloudflare (DNS, HTTPS, Turnstile) → Cloudflare Tunnel → app container
                                                                  ├─ Next.js (next start)
                                                                  ├─ Chromium
                                                                  └─ /data (SQLite + screenshots)
                                                    backup container → R2 (Litestream)
```

## 1. Server

Any Linux machine (amd64 or arm64) with Docker will do.

- **Oracle Cloud "Always Free":** an Ampere A1 VM with 2 OCPU, 12 GB RAM and 200 GB disk. This is the 2026 limit; it was 4 OCPU / 24 GB before. It is free, but sign-up needs a card for verification, and free capacity in a region can run out. Always Free instances that sit idle for 7 days may be reclaimed. Upgrading the account to Pay As You Go keeps the same free allowance and avoids that. Set a budget alert at 1 USD.
- **A small VPS** with 2 vCPU and 4 GB RAM, for example Hetzner CX22 or similar. It costs a few euros a month and you don't have to fight for capacity.

On a fresh Ubuntu server, [`deploy/setup-server.sh`](../deploy/setup-server.sh) does the one-time setup:

- installs Docker and adds 4 GB of swap;
- turns on security updates;
- clones the repository and creates `deploy/siteworld.env` with a random salt.

```bash
bash deploy/setup-server.sh https://github.com/aalptunaa-ctrl/siteworld.git
```

## 2. Cloudflare

1. **Domain.** Add your domain to Cloudflare; the free plan is enough. You can use a domain you already own or one bought through Cloudflare Registrar, which sells at cost.
2. **Tunnel.** In Zero Trust, go to Networks → Tunnels → Create tunnel and choose Docker. Copy the token, then add a public hostname (for example `siteworld.example.com`) that points to the service `http://app:3000`.
3. **Turnstile.** In the dashboard, go to Turnstile → Add site. Enter your hostname and choose the "Managed" widget. Copy the site key and the secret key.
4. **R2 (optional, for backups).** Create a bucket, then create an API token with read/write access to it.

With the tunnel, the server needs no open inbound port except SSH.

## 3. Run

```bash
git clone https://github.com/aalptunaa-ctrl/siteworld.git && cd siteworld
cp deploy/siteworld.env.example deploy/siteworld.env
nano deploy/siteworld.env        # fill in the keys, salt, contact address and domain
echo "NEXT_PUBLIC_SITE_URL=https://your-domain" > .env   # build-time: canonical links, sitemap, robots.txt
docker compose --profile tunnel --profile backup up -d --build
docker compose logs -f app
```

The public address is needed twice: `NEXT_PUBLIC_SITE_URL` in `deploy/siteworld.env` for the running app, and in `.env` next to `docker-compose.yml` for the build, because Next.js writes it into canonical links, the sitemap and robots.txt when it builds. Without `.env` those point at `http://localhost:3000`.

To use the prebuilt image instead of building on the server, set the repository variable `NEXT_PUBLIC_SITE_URL` (Settings → Secrets and variables → Actions → Variables), then create a `v*` tag on GitHub; the **Docker image** workflow publishes the image to `ghcr.io/aalptunaa-ctrl/siteworld`. Then run:

```bash
SITEWORLD_IMAGE=ghcr.io/aalptunaa-ctrl/siteworld:latest docker compose --profile tunnel --profile backup up -d
```

**Check that it works:**

- `https://your-domain/api/health` returns `"status":"ok"`.
- The `/scan` page lists the demo limits.
- A scan of a site you own finishes.

## 4. Operating it

| Task                       | How                                                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Stop new scans immediately | Set `SITEWORLD_SCANS_ENABLED=false` in `deploy/siteworld.env`, then run `docker compose up -d app`                                 |
| Change limits              | Edit the `SITEWORLD_DEMO_*` values, then run `docker compose up -d app`                                                            |
| Update                     | `git pull && docker compose up -d --build`, or pull a newer image                                                                  |
| Watch it                   | Point a free monitor such as UptimeRobot at `/api/health`                                                                          |
| Remove one scan on request | See below, or wait: results expire after `SITEWORLD_RETENTION_DAYS`                                                                |
| Restore the database       | Stop the app, then run `docker compose run --rm backup restore -o /data/siteworld.db /data/siteworld.db`, then start the app again |

To delete one scan (its id is in the link, `scn_…`):

```bash
ID=scn_xxxxxxxx
docker compose exec app node -e "const {DatabaseSync}=require('node:sqlite');const db=new DatabaseSync('/data/siteworld.db');db.exec('PRAGMA foreign_keys=ON');db.prepare('DELETE FROM scans WHERE id=?').run(process.argv[1])" "$ID"
docker compose exec app rm -rf "/data/artifacts/$ID"
```

## Example cities

Real scans shown to every visitor on the landing and `/scan` pages, with a
screenshot on every building's billboard. They are listed in
`SITEWORLD_FEATURED_SCANS` and are never purged.

Scan them on your own computer, snapshot every page in the city view (or let
the city capture billboards as you fly around), then move them to the server:

```bash
# On your computer: write the scans and their screenshots to a folder
node scripts/scan-bundle.mjs export .data/bundles/examples scn_aaaaaaaa scn_bbbbbbbb
scp -r .data/bundles/examples siteworld@SERVER:/opt/siteworld/examples

# On the server: load them into the running app's database
cd /opt/siteworld
docker compose cp examples app:/data/examples
docker compose exec app node scripts/scan-bundle.mjs import /data/examples
docker compose exec app rm -rf /data/examples
```

Then set `SITEWORLD_FEATURED_SCANS=scn_aaaaaaaa,scn_bbbbbbbb` in
`deploy/siteworld.env` and run `docker compose up -d app`. Importing again
replaces the same scans; other scans are not touched.

## What the demo mode enforces

| Rule                          | Default                | Variable                                     |
| ----------------------------- | ---------------------- | -------------------------------------------- |
| Pages per scan, time per scan | 100 pages, 5 min       | `SITEWORLD_DEMO_MAX_PAGES`                   |
| Scans per visitor per day     | 3                      | `SITEWORLD_DEMO_SCANS_PER_IP_PER_DAY`        |
| Scans per day, whole demo     | 150                    | `SITEWORLD_DEMO_SCANS_PER_DAY`               |
| Scans waiting in the queue    | 10                     | `SITEWORLD_DEMO_MAX_QUEUE`                   |
| Scans crawling at once        | 2                      | `SITEWORLD_MAX_ACTIVE_SCANS`                 |
| Keep results                  | 7 days                 | `SITEWORLD_RETENTION_DAYS`                   |
| Screenshot storage cap        | none                   | `SITEWORLD_MAX_ARTIFACT_MB`                  |
| Bot check before a scan       | when both keys are set | `TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY` |

**Always on, demo mode or not:**

- **Network guard:** private, loopback and link-local addresses are refused, and so is the cloud metadata address 169.254.169.254. The check covers DNS answers and redirects as well as the address typed in.
- **Crawler manners:** robots.txt is followed, including Crawl-delay, and every request identifies itself as SiteWorldBot.

**Privacy:**

- Visitors' addresses are kept only as salted hashes, for two days, for the daily quota.
- There is no public list of scans; each visitor sees the scans their own browser started.

Review `/terms` and `/privacy` (`src/features/legal/legal-content.js`) before you open the demo to the public. They are plain-language summaries, not legal advice.
