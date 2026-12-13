#!/usr/bin/env bash
# SiteWorld — Copyright (c) 2026 Alp Tuna <contact@alpt.me>. AGPL-3.0-only.
# One-time setup for a fresh Ubuntu server (tested target: Oracle Cloud
# Always Free, Ampere A1, Ubuntu 24.04 aarch64). Installs Docker, adds swap,
# turns on automatic security updates and checks out SiteWorld.
#
#   curl -fsSL https://raw.githubusercontent.com/aalptunaa-ctrl/siteworld/main/deploy/setup-server.sh -o setup.sh
#   bash setup.sh https://github.com/aalptunaa-ctrl/siteworld.git
#
# Nothing is exposed to the internet: the app listens on 127.0.0.1 and is
# published through a Cloudflare Tunnel (outbound only), so no firewall
# ports need opening besides SSH.
set -euo pipefail

REPO_URL="${1:?usage: setup-server.sh <git repo url>}"
APP_DIR="${APP_DIR:-/opt/siteworld}"
SWAP_GB="${SWAP_GB:-4}"

echo "==> System packages"
sudo apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get upgrade -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y git curl ca-certificates unattended-upgrades
sudo dpkg-reconfigure -f noninteractive unattended-upgrades

echo "==> Docker"
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
fi
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker

echo "==> Swap (${SWAP_GB} GB) — headroom for Chromium during builds and scans"
if ! sudo swapon --show | grep -q /swapfile; then
  sudo fallocate -l "${SWAP_GB}G" /swapfile
  sudo chmod 600 /swapfile
  sudo mkswap /swapfile
  sudo swapon /swapfile
  echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab >/dev/null
fi

echo "==> SiteWorld"
if [ ! -d "$APP_DIR/.git" ]; then
  sudo mkdir -p "$APP_DIR"
  sudo chown "$USER":"$USER" "$APP_DIR"
  git clone "$REPO_URL" "$APP_DIR"
fi
cd "$APP_DIR"
if [ ! -f deploy/siteworld.env ]; then
  cp deploy/siteworld.env.example deploy/siteworld.env
  chmod 600 deploy/siteworld.env
  # A fresh salt for the hashed quota records.
  sed -i "s|^SITEWORLD_IP_SALT=.*|SITEWORLD_IP_SALT=$(openssl rand -hex 32)|" deploy/siteworld.env
fi

cat <<EOF

Done. Next:
  1. Log out and back in (so your user can run docker).
  2. Fill in $APP_DIR/deploy/siteworld.env
     (TUNNEL_TOKEN, TURNSTILE_*, SITEWORLD_CONTACT_EMAIL, NEXT_PUBLIC_SITE_URL, LITESTREAM_* ).
  3. cd $APP_DIR && docker compose --profile tunnel --profile backup up -d --build
  4. Check: docker compose ps   and   curl -s localhost:3000/api/health
EOF
