#!/usr/bin/env bash
set -euo pipefail
input=$1
sha=$2
[[ $EUID == 0 && $input =~ ^/var/tmp/lepoglava\.[a-zA-Z0-9]+$ && $sha =~ ^[0-9a-f]{40}$ ]]
root=/var/www/pregrada-lepoglava
web=/var/lib/pregrada-apps-acme/lepoglava
conf=/etc/httpd/conf.d/pregrada-lepoglava.conf
host=apps.pregrada.info
base=https://$host/lepoglava
lock=$3
[[ $lock =~ ^/[a-zA-Z0-9_./-]+/[.]release[.]lock$ ]]
exec 9>>"$lock"
flock -w 30 9
sha256sum /etc/httpd/conf.d/zz-pregrada-apps.conf /etc/httpd/pregrada-apps/tour*.conf > "$input/neighbors.sha256"
[[ $(realpath -m "$root") == "$root" && $(realpath -m "$web") == "$web" && ! -L "$conf" ]]
install -d -m 755 "$root/releases"
before=''
if [[ -f $root/current ]]; then
    before=$(cat "$root/current")
    [[ $before =~ ^[0-9a-f]{40}$ && -f $root/releases/$before/router.php ]]
    cmp "$input/deployment/lepoglava.conf" "$conf"
    for entry in index.php vrijeme.php; do cmp "$input/deployment/index.php" "$web/$entry"; done
else
    [[ ! -e $web && ! -e $conf ]]
fi
printf '{"revision":"%s"}\n' "$sha" > "$input/dist/deployment.json"
[[ -z $(find "$input/dist" ! -type f ! -type d -print -quit) ]]
for file in "$input"/dist/*.php "$input/deployment/index.php"; do php -l "$file"; done
if [[ -d $root/releases/$sha ]]; then
    diff -qr "$root/releases/$sha" "$input/dist"
else
    chmod -R u=rwX,go=rX "$input/dist"
    mv "$input/dist" "$root/releases/$sha"
    restorecon -R "$root/releases/$sha"
fi
activate() {
    printf '%s\n' "$1" > "$root/current.new"
    chmod 644 "$root/current.new"
    mv -Tf "$root/current.new" "$root/current"
}
rollback() {
    echo 'Verification failed. Restoring previous Lepoglava state.' >&2
    if [[ -n $before ]]; then
        activate "$before"
    else
        rm -f "$conf" "$web/index.php" "$web/vrijeme.php" "$root/current"
        rmdir "$web" || true
        apachectl configtest && systemctl reload httpd
    fi
}
fetch() {
    curl -q --noproxy '*' -fsS --max-time 12 --resolve "$host:443:127.0.0.1" "$@"
}
trap rollback EXIT
activate "$sha"
if [[ -z $before ]]; then
    install -d -m 755 "$web"
    for entry in index.php vrijeme.php; do install -m 644 "$input/deployment/index.php" "$web/$entry"; done
    install -m 644 "$input/deployment/lepoglava.conf" "$conf"
    restorecon -R "$web" "$conf"
    apachectl configtest
    systemctl reload httpd
fi
release=$root/releases/$sha
for attempt in {1..10}; do
    if fetch "$base/deployment.json" | cmp -s - "$release/deployment.json"; then break; fi
    sleep 1
done
fetch "$base/deployment.json" | cmp - "$release/deployment.json"
fetch "$base/" > "$input/page"
grep -Fq 'https://apps.pregrada.info/lepoglava/cover.webp' "$input/page"
fetch -A iPhone "$base/" | grep -F 'mobile/opening.js?v=' >/dev/null
fetch "$base/drive.js" | cmp - "$release/drive.js"
fetch -H 'Accept-Encoding: br' "$base/mobile/drive.js" | cmp - "$release/.encoded/drive.br"
fetch "$base/pomoc/" | cmp - "$release/pomoc/index.html"
fetch "$base/vrijeme.php" | grep -F '"station":' >/dev/null
[[ $(curl -q --noproxy '*' -sS --max-time 10 --resolve "$host:443:127.0.0.1" -o /dev/null -w '%{http_code}' "https://$host/lepoglava-unrelated/") == 403 ]]
sha256sum -c "$input/neighbors.sha256"
trap - EXIT
if [[ -n $before && $before != "$sha" ]]; then printf '%s\n' "$before" > "$root/previous"; fi
previous=$(cat "$root/previous" 2>/dev/null || true)
for dir in "$root"/releases/*; do
    name=${dir##*/}
    if [[ $name =~ ^[0-9a-f]{40}$ && $name != "$sha" && $name != "$previous" ]]; then rm -rf -- "$dir"; fi
done
echo "Live at $base/ ($sha)"
