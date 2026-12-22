
$ErrorActionPreference = "Stop"

$BRANCH = "dev"
$REMOTE = "origin"

Write-Host "=== Updating repository ==="

# Ensure we're inside a Git repository
git rev-parse --is-inside-work-tree | Out-Null

if ($LASTEXITCODE -ne 0) {
    throw "Not inside a Git repository."
}

# Check current branch
$CURRENT_BRANCH = git branch --show-current

if ($CURRENT_BRANCH -ne $BRANCH) {
    throw "You're on '$CURRENT_BRANCH', not '$BRANCH'."
}

# Commit local changes
git status --porcelain | Out-Null
$CHANGES = git status --porcelain

if ($CHANGES) {
    Write-Host "Changes detected. Committing..."

    git add -A

    if ($LASTEXITCODE -ne 0) {
        throw "Git add failed."
    }

    $TIMESTAMP = Get-Date -Format "yyyy-MM-dd HH:mm:ss"
    git commit -m "Update $TIMESTAMP"

    if ($LASTEXITCODE -ne 0) {
        throw "Git commit failed."
    }
}
else {
    Write-Host "No local changes to commit."
}

# Pull remote changes
Write-Host "Pulling remote changes..."
git pull --rebase $REMOTE $BRANCH

if ($LASTEXITCODE -ne 0) {
    throw "Git pull failed. Resolve any conflicts before continuing."
}

# Push local changes
Write-Host "Pushing changes..."
git push $REMOTE $BRANCH

if ($LASTEXITCODE -ne 0) {
    throw "Git push failed."
}

Write-Host "=== Update complete! ==="
