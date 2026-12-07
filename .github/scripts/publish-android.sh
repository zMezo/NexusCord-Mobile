#!/usr/bin/env bash
set -euo pipefail

build_commit=${1:?Pass the commit used to build the signed release}
build_dir=$(pwd)
release_files=(
  release/NexusCord-Mobile.apk
  release/NexusCord-Loader.apk
  release/nexuscord.min.js
  release/nexuscord-release.json
  release/nexuscord-release.sig
  release/mobile-update-key.txt
  release/upstream-revision.txt
)

temp_dir=$(mktemp -d)
publish_dir="$temp_dir/publish"
cleanup() {
  if [[ -d "$publish_dir" ]]; then
    git worktree remove --force "$publish_dir"
  fi
  rmdir "$temp_dir"
}
trap cleanup EXIT

previous_base=
for attempt in 1 2 3; do
  git fetch --no-tags --depth=1 origin refs/heads/main
  base=$(git rev-parse FETCH_HEAD)
  # Bundle-only builds can reuse APKs from the build checkout, so guard all release files.
  if ! git diff --quiet "$build_commit" "$base" -- "${release_files[@]}"; then
    echo 'Android release files differ from the build checkout. Rebuild from current main.' >&2
    exit 1
  fi
  if [[ "$base" == "$previous_base" ]]; then
    echo 'Push failed while main stayed at the same commit.' >&2
    exit 1
  fi

  # Keep the signed artifacts and source archive in the build checkout for release upload.
  if [[ "$attempt" == 1 ]]; then
    git worktree add --detach "$publish_dir" "$base"
  else
    git -C "$publish_dir" reset --hard "$base"
  fi
  mkdir -p "$publish_dir/release"
  for file in "${release_files[@]}"; do
    cp -- "$build_dir/$file" "$publish_dir/$file"
  done
  git -C "$publish_dir" add -- "${release_files[@]}"
  if ! git -C "$publish_dir" diff --cached --quiet; then
    git -C "$publish_dir" -c user.name='NexusCord Publisher' \
      -c user.email='github-actions[bot]@users.noreply.github.com' \
      commit -m 'Publish signed NexusCord Mobile'
  fi
  if git -C "$publish_dir" push origin HEAD:refs/heads/main; then
    exit 0
  fi
  previous_base=$base
done

echo 'Android release push failed after three attempts.' >&2
exit 1
