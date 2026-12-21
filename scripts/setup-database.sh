#!/usr/bin/env bash
# Sets up an EMPTY production database in one go: all tables (migrations),
# the 3 products, shipping rates (Portugal and Europe), settings and the first
# admin. Safe to run again: it never overwrites what an admin changed.
#
#   DATABASE_URL="postgresql://..." npm run db:setup
#
# It asks for the admin email and password, so the password never lands in
# the shell history. Never point it at a database you do not mean to change.
set -euo pipefail

if [[ -z "${DATABASE_URL:-}" ]]; then
  echo "Set DATABASE_URL to the production database first, e.g.:"
  echo '  DATABASE_URL="postgresql://user:pass@host/db?sslmode=require" npm run db:setup'
  exit 1
fi

# Show where it will write, without the password.
host=$(sed -E 's#^[a-z]+://([^@]*@)?([^/?]+).*#\2#' <<<"$DATABASE_URL")
echo "Database: $host"
read -r -p "Set up this database? Type yes: " answer
[[ "$answer" == "yes" ]] || { echo "Stopped."; exit 1; }

if [[ -z "${ADMIN_EMAIL:-}" ]]; then read -r -p "Admin email: " ADMIN_EMAIL; fi
if [[ -z "${ADMIN_PASSWORD:-}" ]]; then
  read -r -s -p "Admin password (10+ characters): " ADMIN_PASSWORD; echo
fi
if (( ${#ADMIN_PASSWORD} < 10 )); then echo "The password needs 10+ characters."; exit 1; fi
export DATABASE_URL ADMIN_EMAIL ADMIN_PASSWORD

npx prisma migrate deploy
npx prisma db seed
echo "Done. Sign in at /account/login with $ADMIN_EMAIL."
