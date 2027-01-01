#!/bin/sh
# Stage and run the demo the README's screenshots are taken from: a HOME of its own with three made-up
# projects (acme-shop, weather-api, docs-site), each a small git repository with a seeded board and
# notes, the manager's pages (demo-page.mdoc as General), projects.yaml naming them, the demo's session.json restoring all three, and a worker cap of 2
# so a third start queues, with a waiting start, two finished jobs and a
# friction log for the manager's screens. Then launch-demo.sh runs it in the foreground until the demo quits.
#
# It copies your Claude login (~/.claude/.credentials.json, the one thing read from your HOME) into
# the demo's HOME, so its main and workers can answer short prompts, and it removes it again: the
# whole demo folder is deleted when this script exits, on Ctrl+C, and on SIGTERM. Only a SIGKILL of
# this script itself leaves the folder, and the login in it, behind.
# usage: stage-screenshots.sh [new demo folder]   (default: a fresh private folder from mktemp -d)
set -eu
if [ -n "${1:-}" ]; then mkdir -m 700 "$1"; demo=$(cd "$1" && pwd); else demo=$(mktemp -d); fi
trap 'rm -rf "$demo"' EXIT
trap 'exit 130' INT TERM
repo=$(cd "$(dirname "$0")/../.." && pwd)
home="$demo/home"
projects="acme-shop weather-api docs-site"
mkdir -p "$home/.dashboard" "$home/.config/dashboard" "$home/.claude" "$demo/userdata"
echo '# demo' > "$home/.zshrc"
[ -f "$HOME/.claude/.credentials.json" ] && cp "$HOME/.claude/.credentials.json" "$home/.claude/" \
  && chmod 600 "$home/.claude/.credentials.json"
echo '{ "workers": { "cap": 2 }, "budget": { "limit": "cap", "weeklyCap": 90 } }' > "$home/.config/dashboard/settings.json"
# A week's reading the manager's status line leads with, until a Claude screen in the demo writes its own.
echo "{ \"usedPercentage\": 41, \"at\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\" }" > "$home/.claude/usage-7d.json"

# board <project> "<title>" [add flags]: one card, through the board command as the app writes it.
board_command() { (cd "$home/projects/$1" && shift && HOME="$home" node "$repo/.vite/build/board-cli-entry.js" "$@"); }
board() { project=$1; shift; board_command "$project" add "$@" >/dev/null; }
# subtask <project> <parent id> "<title>" [add flags]: the command has no flag for a parent, so its file is given one.
subtask() {
  project=$1; parent=$2; shift 2
  id=$(board_command "$project" add "$@" | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}' | head -1)
  find "$home/projects/$project/.dashboard" -name "${id%%-*}-*.md" -exec sed -i "s/^parent: null$/parent: $parent/" {} +
}
# The columns many boards have, for a picture with cards in each: a new board has four.
for project in $projects; do
  mkdir -p "$home/projects/$project/.dashboard/board"
  echo '{ "columns": ["Backlog", "Todo", "Ship", "Doing", "Review", "Done", "Cancelled"] }' > "$home/projects/$project/.dashboard/board/columns.json"
done

# A Review column with no instruction, so its card waits for somebody and is under Needs you.
echo '{ "columns": { "Review": { "type": "in progress", "pullRequestOpened": true } } }' > "$home/projects/acme-shop/.dashboard/board/column-settings.json"

folder="$home/projects/acme-shop"
mkdir -p "$folder/src" "$folder/.dashboard"
printf '# acme-shop\n\nA small storefront: catalogue, cart and checkout.\n' > "$folder/README.md"
printf '{ "name": "acme-shop", "version": "1.4.0", "private": true }\n' > "$folder/package.json"
cat > "$folder/src/cart.ts" <<'EOF'
export type CartItem = { price: number; quantity: number };

export function total(items: CartItem[]): number {
  return items.reduce((sum, item) => sum + item.price * item.quantity, 0);
}
EOF
cat > "$folder/src/checkout.ts" <<'EOF'
import { total, type CartItem } from './cart';

export function receipt(items: CartItem[]): string {
  return `Total: ${total(items).toFixed(2)}`;
}
EOF
cat > "$folder/.dashboard/notes.md" <<'EOF'
# This week

- Discount codes: one per order, never stacked. Ask Sam whether staff codes count.
- Staging deploy is Thursday; freeze the cart work Wednesday night.
- The empty-cart page needs a design before anyone builds it.

# Ideas

- Free shipping over 50, shown as a bar filling up in the cart
- Wishlist that survives logging out
- CSV export of past orders for the accountant
EOF
board acme-shop "Gift cards" --column Backlog --priority low
board acme-shop "Wishlist" --column Backlog --priority low
board acme-shop "CSV export of past orders" --column Backlog --milestone 1.5 --priority low
board acme-shop "Free shipping over 50" --column Todo --milestone v2/beta --priority medium --notes "Show a bar filling up in the cart."
search=$(board_command acme-shop add "Search by category" --column Todo --milestone v2/alpha --priority high | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}' | head -1)
# A card with a list, code, a branch, a pull request and a comment, for the card's window.
discount=$(board_command acme-shop add "Discount codes at checkout" --column Doing --milestone v2/beta --priority high --notes "One code per order, never stacked.

1. A code is checked in \`applyDiscount()\`, before the total.
2. An expired code says so beside the box.
3. The receipt names the code used." | grep -oE '[0-9a-f]{8}-[0-9a-f-]{27}' | head -1)
board_command acme-shop set "$discount" --branch discount-codes-at-checkout --pull-request 42 --assignee "Sam Ahmadi" --agent "terminal 2" >/dev/null
board_command acme-shop comment "$discount" "Opened #42. The **expired** case still needs a test." >/dev/null
board acme-shop "Cart keeps items across sessions" --column Doing --milestone v2/alpha --priority urgent
board acme-shop "Product images load lazily" --column Review --milestone v2/beta --priority medium
board acme-shop "Order confirmation email" --column Done --milestone v2/alpha --priority medium
board acme-shop "Stock count on product page" --column Done --milestone 1.5 --priority low
subtask acme-shop "$discount" "An expired code says so" --column Todo --milestone v2/beta --priority low
subtask acme-shop "$discount" "The receipt names the code" --column Done --milestone v2/beta --priority low

folder="$home/projects/weather-api"
mkdir -p "$folder/src" "$folder/.dashboard"
printf '# weather-api\n\nForecasts by city, cached.\n' > "$folder/README.md"
printf 'export const cacheSeconds = 600;\n' > "$folder/src/cache.ts"
printf -- '- The upstream provider allows 1000 calls a day; the cache is what keeps us under it.\n' > "$folder/.dashboard/notes.md"
board weather-api "Rate limit per API key" --column Todo --priority high
board weather-api "Hourly forecast endpoint" --column Doing --priority medium
board weather-api "Cache responses for ten minutes" --column Done --priority medium

folder="$home/projects/docs-site"
mkdir -p "$folder/pages" "$folder/.dashboard"
printf '# docs-site\n\nThe product handbook.\n' > "$folder/README.md"
printf '# Getting started\n' > "$folder/pages/index.md"
printf -- '- Move the changelog onto its own page.\n' > "$folder/.dashboard/notes.md"
board docs-site "Search across pages" --column Todo --priority medium
board docs-site "Dark theme" --column Done --priority low

# The manager's pages: General with every tag a page may hold (docs/manager/README.md#pages), and one more.
mkdir -p "$home/.dashboard/pages"
cp "$repo/scripts/performance/demo-page.mdoc" "$home/.dashboard/pages/general.md"
printf '# Release\n\n- [ ] Tag it\n' > "$home/.dashboard/pages/release.md"

: > "$home/.dashboard/projects.yaml"
for project in $projects; do
  (cd "$home/projects/$project" && git init -q && git add -A \
    && git -c user.name=demo -c user.email=demo@example.com commit -qm init)
  printf -- '- name: %s\n  path: %s\n' "$project" "$home/projects/$project" >> "$home/.dashboard/projects.yaml"
done
pages=""
for project in $projects; do
  pages="$pages${pages:+,}{\"path\":\"$home/projects/$project\",\"mode\":\"terminals\",\"focused\":0,\"names\":[],\"claude\":[]}"
done
echo "{\"pages\":[$pages],\"activeIndex\":0}" > "$demo/userdata/session.json"

# What the manager lists beside the projects: a start waiting on a card, two finished jobs, one of them
# failed a few minutes ago, and a friction log. No job waits: the app would run it.
shop="$home/projects/acme-shop"
now=$(date -u +%Y-%m-%dT%H:%M:%SZ)
earlier=$(date -u -d '-8 minutes' +%Y-%m-%dT%H:%M:%SZ 2>/dev/null || date -u -v-8M +%Y-%m-%dT%H:%M:%SZ)
cat > "$demo/userdata/pane-queue.json" <<EOF
{ "next": 2, "entries": [{ "id": "q1", "dispatcherPath": "$shop", "projectPath": "$shop", "cardId": "$search", "after": "$discount", "queuedAt": "$earlier", "returnTo": null,
  "work": { "kind": "ship", "title": "Search by category", "choice": { "model": null, "effort": null, "mode": null } } }] }
EOF
# What the drawer lists: two past sessions, one removed into Memory, and a branch with changes for Explorer.
milliseconds=$(($(date +%s) * 1000))
session() { printf '{ "id": "%s", "label": "%s", "directory": "%s", "card": null, "startedAt": %s, "lastUsedAt": %s%s }' "$1" "$2" "$shop" $((milliseconds - $3)) $((milliseconds - $3)) "$4"; }
echo "{ \"$shop\": [$(session 00000000-0000-4000-8000-000000000001 'Discount codes at checkout' 600000 ''), $(session 00000000-0000-4000-8000-000000000002 'Lazy product images' 7200000 ''), $(session 00000000-0000-4000-8000-000000000003 'Order confirmation email' 90000000 ", \"removedAt\": $milliseconds, \"report\": { \"outcome\": \"The email is sent once per order\", \"pullRequest\": \"#38\" }")] }" > "$demo/userdata/session-index.json"
(cd "$shop" && git checkout -qb discount-codes && printf '\nexport const MAXIMUM_CODES = 1;\n' >> src/cart.ts \
  && printf 'export const codes = ["SPRING10"];\n' > src/discount.ts)

mkdir -p "$demo/userdata/jobs"
printf ' FAIL  src/cart.test.ts > total > adds the items\nAssertionError: expected 30 to be 20\n\n Tests  1 failed | 11 passed (12)\n' > "$demo/userdata/jobs/j1.log"
printf ' Tests  12 passed (12)\n' > "$demo/userdata/jobs/j2.log"
job() { printf '{ "id": "%s", "command": "%s", "folder": "%s", "worktree": "%s", "environment": {}, "askers": [{ "pane": "1:2", "paneProject": "%s", "gone": false }], "queuedAt": "%s", "startedAt": "%s", "endedAt": "%s", "log": "%s", "state": "done", "exitCode": %s }' \
  "$1" "$2" "$shop" "$shop" "$shop" "$earlier" "$earlier" "$now" "$demo/userdata/jobs/$1.log" "$3"; }
echo "{ \"next\": 3, \"jobs\": [$(job j1 'pnpm test' 1), $(job j2 'pnpm lint' 0)] }" > "$demo/userdata/jobs.json"
cat > "$demo/userdata/friction.log" <<EOF
{"time":"$earlier","level":"info","kind":"feedback","project":"$shop","pane":"1:2","text":"The cart tests need a seeded catalogue, and nothing says how to make one."}
{"time":"$earlier","level":"warn","kind":"heavy-run","project":"$shop","pane":"1:2","command":"pnpm test","text":"A whole test suite goes through the job queue."}
{"time":"$now","level":"error","kind":"job-failed","project":"$shop","pane":"1:2","command":"pnpm test","text":"The job j1 ended with exit 1."}
EOF
echo "staged $demo; running the demo, which this folder goes with when it quits"
"$repo/scripts/performance/launch-demo.sh" "$demo"
