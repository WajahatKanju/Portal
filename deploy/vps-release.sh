#!/usr/bin/env bash
set -euo pipefail

: "${VPS_DEPLOY_HOST:?set VPS_DEPLOY_HOST}"
: "${VPS_DEPLOY_KEY:?set VPS_DEPLOY_KEY}"
: "${VPS_DEPLOY_KNOWN_HOSTS:?set VPS_DEPLOY_KNOWN_HOSTS}"
: "${IMAGE_REF:?set IMAGE_REF}"

revision="${1:?pass the release commit}"
[[ "$revision" =~ ^[0-9a-f]{40,64}$ ]]

umask 077
credentials="$(mktemp -d)"
trap 'rm -rf -- "$credentials"' EXIT
printf '%s\n' "$VPS_DEPLOY_KEY" > "$credentials/key"
printf '%s\n' "$VPS_DEPLOY_KNOWN_HOSTS" > "$credentials/known_hosts"
ssh_opts=(
	-F /dev/null
	-o BatchMode=yes
	-o IdentitiesOnly=yes
	-o StrictHostKeyChecking=yes
	-o ConnectTimeout=20
	-o ServerAliveInterval=15
	-o ServerAliveCountMax=8
	-o "UserKnownHostsFile=$credentials/known_hosts"
	-i "$credentials/key"
)

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
verify_script="$(cat "$script_dir/verify-services.sh")"
messaging_script="$(cat "$script_dir/verify-messaging.sh")"

# Pass optional GHCR credentials on stdin (never via argv) and pass the script via bash -c.
IFS= read -r -d '' remote_script <<'REMOTE' || true
set -euo pipefail

image_ref="$1"
revision="$2"
verify_script="$3"
messaging_script="$4"
IFS= read -r ghcr_user
IFS= read -r ghcr_token

exec 9>/root/pos-portal-deploy.lock
flock 9

stage="$(mktemp -d /root/pos-ci.XXXXXXXX)"
logged_in=false
switched=false
healthy=false
prev_image=""
target_name="pos-portal"
net_mode="host"
env_file="$stage/portal.env"

on_exit() {
	if [ "$healthy" != true ] && [ "$switched" = true ] && [ -n "$prev_image" ]; then
		docker stop "$target_name" >/dev/null 2>&1 || true
		docker rm "$target_name" >/dev/null 2>&1 || true
		docker run -d \
			--name "$target_name" \
			--restart unless-stopped \
			--network "$net_mode" \
			--env-file "$env_file" \
			"$prev_image" >/dev/null || true
		echo "Deployment failed; restored previous portal image $prev_image" >&2
	fi
	if [ "$logged_in" = true ]; then
		docker logout ghcr.io >/dev/null 2>&1 || true
	fi
	rm -rf -- "$stage"
}
trap on_exit EXIT

if [ -n "$ghcr_token" ] && [ -n "$ghcr_user" ]; then
	printf '%s\n' "$ghcr_token" | docker login ghcr.io -u "$ghcr_user" --password-stdin >/dev/null
	logged_in=true
fi
unset ghcr_token

printf '%s\n' "$messaging_script" > "$stage/verify-messaging.sh"
chmod +x "$stage/verify-messaging.sh"
bash "$stage/verify-messaging.sh" "baseline before ${revision:0:8}" || {
	echo "Messaging was already unhealthy before this release; nothing was changed" >&2
	exit 1
}
docker pull "$image_ref" >/dev/null
docker tag "$image_ref" "pos-portal:$revision"
docker tag "$image_ref" pos-portal:latest

# Discover the existing portal container (prefer pos-portal, else match node build / portal).
container="$(
	docker ps -a --format '{{.Names}}' | awk '$0=="pos-portal" {print; found=1; exit} END {if (!found) exit 1}' ||
	docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.Command}}' | awk '$2 ~ /portal/ || $3 ~ /node build/ {print $1; exit}' ||
	true
)"

target_name="${container:-pos-portal}"
: > "$env_file"
chmod 600 "$env_file"

if [ -n "$container" ]; then
	prev_image="$(docker inspect "$container" --format '{{.Image}}')"
	inspected_net="$(docker inspect "$container" --format '{{.HostConfig.NetworkMode}}')"
	if [ -n "$inspected_net" ] && [ "$inspected_net" != "default" ]; then
		net_mode="$inspected_net"
	fi
	docker inspect "$container" --format '{{range .Config.Env}}{{println .}}{{end}}' |
		grep -vE '^(PATH|NODE_VERSION|YARN_VERSION)=' > "$env_file" || true
fi

if ! grep -q '^HOST=' "$env_file"; then echo 'HOST=0.0.0.0' >> "$env_file"; fi
if ! grep -q '^PORT=' "$env_file"; then echo 'PORT=3000' >> "$env_file"; fi
if ! grep -q '^EDGE_URL=' "$env_file"; then echo 'EDGE_URL=https://portal.wajahatkanju.com' >> "$env_file"; fi
if ! grep -q '^ORIGIN=' "$env_file"; then echo 'ORIGIN=https://portal.wajahatkanju.com' >> "$env_file"; fi

if [ -n "$container" ]; then
	switched=true
	docker stop "$container" >/dev/null 2>&1 || true
	docker rm "$container" >/dev/null
fi

docker run -d \
	--name "$target_name" \
	--restart unless-stopped \
	--network "$net_mode" \
	--env-file "$env_file" \
	"pos-portal:$revision" >/dev/null
switched=true

port="$(awk -F= '$1=="PORT" {print $2; exit}' "$env_file")"
port="${port:-3000}"

ready=false
for attempt in $(seq 1 20); do
	if [ "$(docker inspect "$target_name" --format '{{.State.Running}}')" = true ] &&
	   curl -fsS --max-time 2 "http://127.0.0.1:${port}/" >/dev/null; then
		ready=true
		break
	fi
	sleep 1
done
[ "$ready" = true ] || { echo "$target_name did not become ready on :${port}" >&2; exit 1; }

printf '%s\n' "$verify_script" > "$stage/verify-services.sh"
chmod +x "$stage/verify-services.sh"
edge_url="$(awk -F= '$1=="EDGE_URL" {print $2; exit}' "$env_file")"
edge_url="${edge_url:-https://portal.wajahatkanju.com}"
"$stage/verify-services.sh" "$edge_url" "http://127.0.0.1:${port}" || {
	echo "Service verification failed; aborting release" >&2
	exit 1
}

bash "$stage/verify-messaging.sh" "portal ${revision:0:8}" || {
	echo "Messaging gate failed after the new portal went live; rolling back" >&2
	exit 1
}

healthy=true
# Prune older pos-portal:* tags except current revision and latest, plus dangling images.
docker images --format '{{.Repository}}:{{.Tag}}' |
	grep '^pos-portal:' |
	grep -vE "^pos-portal:(${revision}|latest)$" |
	xargs -r docker rmi >/dev/null 2>&1 || true
docker image prune -f >/dev/null 2>&1 || true

echo "Portal release healthy: $target_name ($revision)"
REMOTE

printf '%s\n%s\n' "${GHCR_USER:-}" "${GHCR_TOKEN:-}" |
	ssh "${ssh_opts[@]}" "$VPS_DEPLOY_HOST" "$(printf 'bash -c %q _ %q %q %q %q' "$remote_script" "$IMAGE_REF" "$revision" "$verify_script" "$messaging_script")"
