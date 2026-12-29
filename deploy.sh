#!/bin/sh
# Run in a freshly uploaded, isolated release directory on Linux.
set -eu
umask 077
base="$HOME/services/math-learning"
release=$(pwd -P)
tag=$(basename "$release")
[ "$release" = "$base/releases/$tag" ] || { echo '请在独立的 math-learning 发布目录运行。' >&2; exit 2; }
[ -f Dockerfile ] && [ -f compose.yaml ] && [ -f server/main.mjs ] || exit 2
mkdir -p "$base/runtime" "$base/backups"
mkdir "$base/.updating" || { echo '已有部署在运行，请先检查。' >&2; exit 1; }
trap 'rmdir "$base/.updating"' EXIT
main=${1:-}
peer=${2:-}
account=${3:-teacher}
check_site(){
  printf '%s\n' "$1" | grep -Eq '^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?$'
}
[ -n "$main" ] && check_site "$main" && [ "$peer" != "$main" ] || { echo '请设置独立学情 HTTPS 站点。' >&2; exit 2; }
if [ -n "$peer" ]; then check_site "$peer" || exit 2; fi
printf '%s\n' "$account" | grep -Eq '^[A-Za-z0-9][A-Za-z0-9_.@+-]{0,79}$' || exit 2
{
  printf 'LEARNING_ORIGIN=%s\nSCHEDULE_ORIGIN=%s\n' "$main" "$peer"
  printf 'LEARNING_UID=%s\nLEARNING_GID=%s\n' "$(id -u)" "$(id -g)"
  printf 'LEARNING_STORAGE=../../runtime\nLEARNING_PORT=18758\n'
} > .env
compose(){ docker compose -p math-learning --env-file .env "$@"; }
compose config --quiet
compose up --help | grep -q -- '--wait-timeout' || { echo '请升级 Docker Compose。'; exit 2; }
previous=''
if [ -L "$base/current" ]; then
  previous=$(readlink -f "$base/current")
  [ "$(dirname "$previous")" = "$base/releases" ] && [ -f "$previous/.env" ] || exit 2
elif [ -e "$base/current" ] || [ -n "$(docker ps -aq --filter label=com.docker.compose.project=math-learning)" ]; then
  echo '已有同名服务，请先核对，未覆盖。' >&2; exit 1
fi
compose build app
if [ -n "$previous" ]; then
  (cd "$previous" && compose exec -T -e "SNAP=$tag" app node --input-type=module <<'BACKUP'
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,chmodSync} from 'node:fs';
const dest='/data/pre-'+process.env.SNAP;
mkdirSync(dest,{mode:0o700});
for(const name of ['learning.sqlite','accounts.sqlite']){
  const db=new DatabaseSync('/data/'+name,{readOnly:true});
  await backup(db,dest+'/'+name);
  db.close();
  chmodSync(dest+'/'+name,0o600);
}
BACKUP
  )
  mv "$base/runtime/pre-$tag" "$base/backups/$tag"
fi
if ! compose up -d --wait --wait-timeout 75 app; then
  echo '新服务未通过检查。' >&2
  if [ -n "$previous" ]; then
    (cd "$previous" && compose up -d --build --wait --wait-timeout 75 app)
  else
    compose down
  fi
  exit 1
fi
ln -s "$release" "$base/.current-$tag"
mv -Tf "$base/.current-$tag" "$base/current"
echo '独立学情已通过容器检查，监听小主机 127.0.0.1:18758。'
echo "请用独立 HTTPS 反向代理保留原 Host，确认 $main/healthz 返回 ok 后再登录。"
if [ "$(compose exec -T app node server/admin.mjs status)" = empty ]; then
  echo '账号尚未激活。以下一次性激活码仅供本人使用，24 小时有效。'
  compose exec -T app node server/admin.mjs invite "$account"
  echo "$main/activate"
fi
