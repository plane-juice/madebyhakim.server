
#!/bin/bash
set -Eeuo pipefail

DIR="$(cd "$(dirname "$0")" && pwd)"

# Determine environment from checkout directory
case "$(basename "$DIR")" in
    development) ENV="dev" ;;
    production)  ENV="prod" ;;
    *)
        echo "[ERROR] Unknown environment: $DIR"
        exit 1
        ;;
esac

if ! command -v pm2 >/dev/null 2>&1; then
    echo "[ERROR] PM2 is not installed or not in PATH!"
    exit 1
fi

echo "================================"
echo " STARTING $ENV SERVICES"
echo "================================"

shopt -s nullglob

# Remove app processes created by the previous per-app startup setup.
for APP in "$DIR"/apps/*/; do
    [[ -f "$APP/server.js" ]] || continue

    OLD_APP_NAME="$ENV:apps:$(basename "$APP")"
    if pm2 describe "$OLD_APP_NAME" >/dev/null 2>&1; then
        echo "Removing previous standalone process $OLD_APP_NAME..."
        pm2 delete "$OLD_APP_NAME"
    fi
done

OLD_HOME_NAME="$ENV:apps:home"
if pm2 describe "$OLD_HOME_NAME" >/dev/null 2>&1; then
    echo "Removing previous Home process $OLD_HOME_NAME..."
    pm2 delete "$OLD_HOME_NAME"
fi

OLD_ROUTER_NAME="$ENV:processes:router"
if pm2 describe "$OLD_ROUTER_NAME" >/dev/null 2>&1; then
    echo "Removing previous router process $OLD_ROUTER_NAME..."
    pm2 delete "$OLD_ROUTER_NAME"
fi

APPS=("$DIR"/router/)

FOUND=0
FAILED=0

for APP in "${APPS[@]}"; do
    [[ -f "$APP/server.js" ]] || continue

    FOUND=$((FOUND + 1))

    # PM2 names follow environment:role:service for easy grouping.
    APP_NAME="$ENV:router:host-router"

    echo ""
    echo "Starting $APP_NAME..."

    if pm2 describe "$APP_NAME" >/dev/null 2>&1; then
        echo "Restarting existing process..."
        pm2 restart "$APP_NAME" --update-env
    else
        echo "Registering new process..."
        pm2 start "$APP/server.js" \
            --name "$APP_NAME" \
            --cwd "$APP"
    fi

    # Wait up to 10 seconds for PM2 to report online
    ONLINE=0

    for ((i = 0; i < 10; i++)); do
        STATUS=$(pm2 jlist | node -e '
            let data = "";
            process.stdin.on("data", chunk => data += chunk);
            process.stdin.on("end", () => {
                try {
                    const apps = JSON.parse(data);
                    const app = apps.find(p => p.name === process.argv[1]);
                    console.log(app?.pm2_env?.status || "missing");
                } catch {
                    console.log("error");
                }
            });
        ' "$APP_NAME")

        if [[ "$STATUS" == "online" ]]; then
            ONLINE=1
            break
        fi

        sleep 1
    done

    if [[ "$ONLINE" -eq 1 ]]; then
        echo "[OK] $APP_NAME is online."
    else
        echo "[ERROR] $APP_NAME failed to start. Status: $STATUS"
        FAILED=$((FAILED + 1))
    fi
done

echo ""
echo "================================"
echo " STARTUP SUMMARY"
echo "================================"
echo "Found: $FOUND"
echo "Failed: $FAILED"

if [[ "$FOUND" -eq 0 ]]; then
    echo "[ERROR] No applications found!"
    exit 1
fi

if [[ "$FAILED" -gt 0 ]]; then
    echo "[ERROR] Some applications failed to start!"
    exit 1
fi

echo "[OK] All applications started successfully."
