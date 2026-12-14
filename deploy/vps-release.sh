#!/usr/bin/env bash
set -euo pipefail

: "${VPS_DEPLOY_HOST:?set VPS_DEPLOY_HOST}"
: "${VPS_DEPLOY_KEY:?set VPS_DEPLOY_KEY}"
: "${VPS_DEPLOY_KNOWN_HOSTS:?set VPS_DEPLOY_KNOWN_HOSTS}"

revision="${1:?pass the release commit}"
[[ "$revision" =~ ^[0-9a-f]{40,64}$ ]]
archive="${DIST_DIR:-dist}/portal-image.tar.gz"
test -f "$archive"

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
	-o "UserKnownHostsFile=$credentials/known_hosts"
	-i "$credentials/key"
)

stage="$(ssh "${ssh_opts[@]}" "$VPS_DEPLOY_HOST" 'mktemp -d /root/pos-ci.XXXXXXXX')"
[[ "$stage" =~ ^/root/pos-ci\.[a-zA-Z0-9]{8}$ ]]
trap 'ssh "${ssh_opts[@]}" "$VPS_DEPLOY_HOST" "rm -rf -- $stage" || true; rm -rf -- "$credentials"' EXIT

scp "${ssh_opts[@]}" "$archive" "$VPS_DEPLOY_HOST:$stage/portal-image.tar.gz"

ssh "${ssh_opts[@]}" "$VPS_DEPLOY_HOST" "bash -s -- $stage $revision" <<'REMOTE'
set -euo pipefail

stage="$1"
revision="$2"
exec 9>/root/pos-portal-deploy.lock
flock 9

docker load -i "$stage/portal-image.tar.gz" >/dev/null
docker tag pos-portal:release "pos-portal:$revision"
docker tag pos-portal:release pos-portal:latest

# Discover the existing portal container (prefer pos-portal, else match node build / portal).
container="$(
	docker ps -a --format '{{.Names}}' | awk '$0=="pos-portal" {print; found=1; exit} END {if (!found) exit 1}' ||
	docker ps -a --format '{{.Names}}\t{{.Image}}\t{{.Command}}' | awk '$2 ~ /portal/ || $3 ~ /node build/ {print $1; exit}' ||
	true
)"

prev_image=""
net_mode="host"
env_file="$stage/portal.env"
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
if ! grep -q '^EDGE_URL=' "$env_file"; then echo 'EDGE_URL=http://127.0.0.1:18087' >> "$env_file"; fi
if ! grep -q '^ORIGIN=' "$env_file"; then echo 'ORIGIN=https://portal.wajahatkanju.com' >> "$env_file"; fi

target_name="${container:-pos-portal}"
switched=false
healthy=false

rollback() {
	if [ "$healthy" = true ]; then
		return 0
	fi
	if [ "$switched" = true ] && [ -n "$prev_image" ]; then
		docker stop "$target_name" >/dev/null 2>&1 || true
		docker rm "$target_name" >/dev/null 2>&1 || true
		docker run -d \
			--name "$target_name" \
			--restart unless-stopped \
			--network "$net_mode" \
			--env-file "$env_file" \
			"$prev_image" >/dev/null
		echo "Deployment failed; restored previous portal image $prev_image" >&2
	fi
}
trap rollback EXIT

if [ -n "$container" ]; then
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

curl -fsS --max-time 5 "https://portal.wajahatkanju.com/" >/dev/null || {
	echo "Public https://portal.wajahatkanju.com/ check failed" >&2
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
