#!/usr/bin/env bash
set -Eeuo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TEST_ROOT="$(mktemp -d)"
trap 'rm -rf "$TEST_ROOT"' EXIT

fail() {
  echo "[FAIL] $1" >&2
  exit 1
}

assert_contains() {
  local file="$1"
  local expected="$2"
  grep -Fq -- "$expected" "$file" || fail "Expected to find '$expected' in $file"
}

run_environment_case() {
  local directory_name="$1"
  local environment_name="$2"
  local case_dir="$TEST_ROOT/$directory_name"
  local expected_name="$environment_name:router:host-router"

  mkdir -p "$case_dir/router" "$case_dir/apps/booklog" "$case_dir/apps/www" "$case_dir/bin"
  touch "$case_dir/router/server.js" "$case_dir/apps/booklog/server.js" "$case_dir/apps/www/server.js"
  cp "$REPO_DIR/start.sh" "$case_dir/start.sh"

  cat > "$case_dir/bin/pm2" <<'MOCK_PM2'
#!/usr/bin/env bash
set -Eeuo pipefail

case "$1" in
  describe)
    if [[ "$2" == "$PM2_EXPECTED_NAME" ]]; then
      exit 1
    fi
    exit 0
    ;;
  delete|start|restart)
    printf '%s\n' "$*" >> "$PM2_LOG"
    ;;
  jlist)
    printf '[{"name":"%s","pm2_env":{"status":"online"}}]\n' "$PM2_EXPECTED_NAME"
    ;;
  *)
    echo "Unexpected pm2 command: $*" >&2
    exit 2
    ;;
esac
MOCK_PM2
  chmod +x "$case_dir/bin/pm2"

  local output
  output="$(
    PATH="$case_dir/bin:$PATH" \
      PM2_LOG="$case_dir/pm2.log" \
      PM2_EXPECTED_NAME="$expected_name" \
      bash "$case_dir/start.sh" 2>&1
  )" || fail "$directory_name startup failed: $output"

  assert_contains "$case_dir/pm2.log" "delete $environment_name:apps:booklog"
  assert_contains "$case_dir/pm2.log" "delete $environment_name:apps:home"
  assert_contains "$case_dir/pm2.log" "delete $environment_name:processes:router"
  assert_contains "$case_dir/pm2.log" "start $case_dir/router/server.js --name $expected_name --cwd $case_dir/router/"
  [[ "$output" == *"[OK] $expected_name is online."* ]] || fail "Startup did not report $expected_name online"
}

run_environment_case "development" "dev"
run_environment_case "production" "prod"

invalid_dir="$TEST_ROOT/unrecognized"
mkdir -p "$invalid_dir"
cp "$REPO_DIR/start.sh" "$invalid_dir/start.sh"
if output="$(bash "$invalid_dir/start.sh" 2>&1)"; then
  fail "Startup unexpectedly accepted an unknown environment directory"
fi
[[ "$output" == *"Unknown environment"* ]] || fail "Unknown environment error was not reported"

echo "[OK] start.sh startup and environment-name tests passed."
