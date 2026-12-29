#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
umask 077
echo '只发布独立数学学情。不会修改其他应用、域名或外网访问规则。'
remote=${LEARNING_SSH:-}
site=${LEARNING_ORIGIN:-}
peer=${SCHEDULE_ORIGIN:-}
user=${LEARNING_ACCOUNT:-teacher}
if [[ -z "$remote" ]]; then read -r -p '小主机 SSH 别名或 用户@主机  ' remote; fi
if [[ -z "$site" ]]; then read -r -p '独立学情网址（https:// 开头）  ' site; fi
if [[ -z "$peer" ]]; then read -r -p '课表网址（可直接回车关闭互跳）  ' peer; fi
site=${site%/}
peer=${peer%/}
valid='^https://[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?(:[0-9]{1,5})?$'
[[ "$remote" =~ ^[A-Za-z0-9][A-Za-z0-9_.@-]*$ && "$site" =~ $valid ]] || { echo '请核对主机和独立学情网址。'; exit 2; }
[[ -z "$peer" || ( "$peer" =~ $valid && "$peer" != "$site" ) ]] || { echo '请使用不同的课表网址。'; exit 2; }
[[ "$user" =~ ^[A-Za-z0-9][A-Za-z0-9_.@+-]{0,79}$ ]] || exit 2
sshTarget=(ssh -o BatchMode=yes -o StrictHostKeyChecking=yes -o ConnectTimeout=8 "$remote")
tag="$(date -u +%Y%m%dT%H%M%SZ)-$$"
dest="services/math-learning/releases/$tag"
"${sshTarget[@]}" "set -eu; umask 077; docker compose version; docker info >/dev/null; mkdir -p ~/services/math-learning/releases; mkdir ~/$dest"
export COPYFILE_DISABLE=1
tar -czf - Dockerfile .dockerignore compose.yaml deploy.sh build.mjs src/*.js src/*.css src/app.html server/*.mjs |
  "${sshTarget[@]}" "set -eu; umask 077; cd ~/$dest; tar -xzf -"
"${sshTarget[@]}" "cd ~/$dest && sh deploy.sh '$site' '$peer' '$user'"
