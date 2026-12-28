#!/bin/sh
# GForo in your terminal. Paste this line and follow what it says:
#   curl -fsSL __GFORO_SITE__/install | sh
#
# 它做这些事，别的都不碰：
#   ~/.gforo/app     这个工具，一个文件，下载后核对指纹
#   ~/.gforo/node    电脑上没有 Node 20.9 以上时才有：nodejs.org 的官方版，核对官方公布的指纹
#   gforo            一个小文件，放在终端找得到的地方，不用 sudo
#   shell 的设置      终端找不到时才加一行，结尾写着 # gforo
# 再运行一次没有关系。都拿掉：gforo uninstall
set -eu

site='__GFORO_SITE__'
sum='__GFORO_SHA256__'
dist='https://nodejs.org/dist'

say() { if [ "$zh" = 1 ]; then printf '  %s\n' "$1" >&2; else printf '  %s\n' "$2" >&2; fi; }
stop() { printf '\n' >&2; say "✗ $1" "✗ $2"; [ $# -lt 4 ] || say "  $3" "  $4"; printf '\n' >&2; exit 1; }
again() { printf 'curl -fsSL %s/install | sh' "$site"; }

language() {
  zh=0
  for said in "${LC_ALL:-}" "${LC_MESSAGES:-}" "${LANG:-}"; do
    case "$said" in '' | C | C.* | POSIX) ;; zh* | ZH*) zh=1; return ;; *) return ;; esac
  done
  # 苹果电脑的终端有时不说语言，看系统设置里的第一个
  if [ "$(uname -s)" = Darwin ]; then case "$(defaults read -g AppleLocale 2>/dev/null || true)" in zh*) zh=1 ;; esac; fi
}

# get 网址 文件 [show]：下载。show 是大文件，让人看见走到哪了
get() {
  if command -v curl >/dev/null 2>&1; then
    if [ "${3:-}" = show ] && [ -t 2 ]; then curl -fL --progress-bar --connect-timeout 20 --retry 2 -o "$2" "$1"
    else curl -fsSL --connect-timeout 20 --retry 2 -o "$2" "$1" 2>/dev/null; fi
  else
    if [ "${3:-}" = show ] && [ -t 2 ] && wget --help 2>&1 | grep -q -e --show-progress; then wget -q --show-progress -O "$2" "$1"; else wget -q -O "$2" "$1" 2>/dev/null; fi
  fi
}

fingerprint() {
  if command -v sha256sum >/dev/null 2>&1; then sha256sum "$1" | cut -d ' ' -f 1
  elif command -v shasum >/dev/null 2>&1; then shasum -a 256 "$1" | cut -d ' ' -f 1
  elif command -v openssl >/dev/null 2>&1; then openssl dgst -sha256 "$1" | sed 's/.* //'
  fi
}

# Node 20.9 以上，而且真的能跑
works() { [ -n "$1" ] && [ -x "$1" ] && "$1" -e 'var v = process.versions.node.split("."); process.exit(+v[0] > 20 || (+v[0] === 20 && +v[1] >= 9) ? 0 : 1)' >/dev/null 2>&1; }

get_node() {
  # 长期支持的版本。旧的 macOS 跑不了 24
  major=24
  case "$(uname -s)" in
    Darwin)
      system=darwin
      [ "$(sw_vers -productVersion 2>/dev/null | cut -d . -f 1)" -ge 14 ] 2>/dev/null || major=22 ;;
    Linux)
      system=linux
      # 官方的 Node 要 glibc，Alpine 这样的系统自己有现成的
      if ls /lib/ld-musl-* >/dev/null 2>&1; then
        if command -v apk >/dev/null 2>&1; then
          stop "这台电脑上还没有 Node。" "Node isn't on this computer yet." "请管理员运行 apk add nodejs，再贴一次刚才那一行。" "Ask the administrator to run: apk add nodejs. Then paste the same line again."
        fi
        stop "这台电脑上还没有 Node。" "Node isn't on this computer yet." "用系统自己的办法装 Node 20.9 以上，再贴一次刚才那一行。" "Install Node 20.9 or later the way your system does it, then paste the same line again."
      fi ;;
    *) stop "还不认识这种系统：$(uname -s)" "This kind of system isn't known yet: $(uname -s)" "先从 https://nodejs.org 装 Node 20.9 以上，再贴一次刚才那一行。" "Install Node 20.9 or later from https://nodejs.org first, then paste the same line again." ;;
  esac
  case "$(uname -m)" in
    arm64 | aarch64) chip=arm64 ;;
    x86_64 | amd64)
      chip=x64
      # 苹果芯片的电脑，终端却是用 Rosetta 开的
      if [ "$system" = darwin ] && [ "$(sysctl -n hw.optional.arm64 2>/dev/null || true)" = 1 ]; then chip=arm64; fi ;;
    *) stop "没有给这种处理器的 Node：$(uname -m)" "There's no ready-made Node for this processor: $(uname -m)" "用系统自己的办法装 Node 20.9 以上，再贴一次刚才那一行。" "Install Node 20.9 or later the way your system does it, then paste the same line again." ;;
  esac
  # xz 的小一半
  pack=tar.gz; size=50
  if [ "$system" = darwin ] || command -v xz >/dev/null 2>&1; then pack=tar.xz; size=30; fi

  say "这台电脑上还没有 Node，给你放一份官方的（只放在 ~/.gforo 里，大约 $size MB）…" "Node isn't on this computer yet. Getting the official one (only into ~/.gforo, about $size MB)…"
  get "$dist/latest-v$major.x/SHASUMS256.txt" "$work/sums" || stop "连不上 nodejs.org。" "Couldn't reach nodejs.org." "看看网络，再贴一次；或者自己从 https://nodejs.org 装好 Node 再来。" "Check the network and paste the line again, or install Node from https://nodejs.org yourself first."
  line=$(grep -E "^[0-9a-f]{64}  node-v$major\.[0-9]+\.[0-9]+-$system-$chip\.$pack\$" "$work/sums" | head -n 1) || true
  [ -n "$line" ] || stop "nodejs.org 上没有找到合适的 Node。" "No fitting Node was found on nodejs.org." "先从 https://nodejs.org 装 Node 20.9 以上，再贴一次刚才那一行。" "Install Node 20.9 or later from https://nodejs.org first, then paste the same line again."
  want=${line%% *}; file=${line##* }; name=${file%.$pack}
  get "$dist/latest-v$major.x/$file" "$work/$file" show || stop "Node 没有下载完。" "Node didn't finish downloading." "看看网络，再贴一次刚才那一行。" "Check the network, then paste the same line again."
  [ "$(fingerprint "$work/$file")" = "$want" ] || stop "下载的 Node 和官方公布的指纹对不上，没有用它。" "The downloaded Node doesn't match the official checksum, so it wasn't used." "再贴一次刚才那一行试试。" "Try pasting the same line again."
  # 只要能跑的那一个和它的许可证
  if [ "$pack" = tar.gz ]; then tar -xzf "$work/$file" -C "$work" "$name/bin/node" "$name/LICENSE"; else tar -xJf "$work/$file" -C "$work" "$name/bin/node" "$name/LICENSE"; fi ||
    stop "下载的 Node 解不开。" "The downloaded Node couldn't be unpacked." "看看磁盘是不是满了，再贴一次刚才那一行。" "Check whether the disk is full, then paste the same line again."
  works "$work/$name/bin/node" || stop "官方的 Node 在这台电脑上跑不起来，可能系统太旧了。" "The official Node doesn't run on this computer. The system may be too old." "用系统自己的办法装 Node 20.9 以上，再贴一次刚才那一行。" "Install Node 20.9 or later the way your system does it, then paste the same line again."
  rm -rf "$base/node"
  mv "$work/$name" "$base/node"
  node="$base/node/bin/node"
}

on_path() { case ":$PATH:" in *":$1:"*) return 0 ;; esac; return 1; }
# 是不是我们放的
ours() { [ -f "$1" ] && grep -q '\.gforo/app/' "$1" 2>/dev/null; }

put_launcher() {
  place="$base/bin"
  # 上次放在哪，这次还放在哪
  for folder in "${before%/gforo}" "$HOME/.local/bin" "$HOME/bin"; do
    if on_path "$folder" && [ -d "$folder" ] && [ -w "$folder" ] && { [ ! -e "$folder/gforo" ] || ours "$folder/gforo"; }; then place=$folder; break; fi
  done
  mkdir -p "$place"
  cat > "$work/gforo" <<END
#!/bin/sh
# GForo 的命令行工具，在 ~/.gforo 里。要拿掉：gforo uninstall
app="\$HOME/.gforo/app/gforo.cjs"
for node in "\$HOME/.gforo/node/bin/node" "$(printf '%s' "$node" | sed 's/[\\"$\`]/\\&/g')"; do
  [ -x "\$node" ] && exec "\$node" "\$app" "\$@"
done
command -v node >/dev/null 2>&1 && exec node "\$app" "\$@"
echo "gforo: Node 不见了，再装一次就好 | Node is gone, install again:  $(again)" >&2
exit 127
END
  chmod 755 "$work/gforo"
  mv -f "$work/gforo" "$place/gforo"
}

# 终端找不到 ~/.gforo/bin 时，在 shell 的设置里加一行，只加一次
add_line() {
  added=''; made=false; new_window=0
  case "$(basename "${SHELL:-sh}")" in
    zsh) profile="${ZDOTDIR:-$HOME}/.zshrc" ;;
    bash)
      profile="$HOME/.bashrc"
      if [ "$(uname -s)" = Darwin ]; then
        # 新开的窗口只读这三个里的第一个，多建一个会把别的盖住
        profile="$HOME/.bash_profile"
        for file in .bash_profile .bash_login .profile; do if [ -f "$HOME/$file" ]; then profile="$HOME/$file"; break; fi; done
      fi ;;
    fish) profile="${XDG_CONFIG_HOME:-$HOME/.config}/fish/conf.d/gforo.fish" ;;
    *) profile="$HOME/.profile" ;;
  esac
  # 给人看的：~/.zshrc，不是一长串
  case "$profile" in "$HOME"/*) shown="~${profile#"$HOME"}" ;; *) shown=$profile ;; esac
  line='export PATH="$HOME/.gforo/bin:$PATH" # gforo'
  case "$profile" in *.fish) line='set -gx PATH "$HOME/.gforo/bin" $PATH # gforo' ;; esac
  if [ -f "$profile" ] && grep -qF '/.gforo/bin' "$profile"; then added=$profile; on_path "$place" || new_window=1; return; fi
  on_path "$place" && return
  new_window=1
  [ -e "$profile" ] || made=true
  if mkdir -p "$(dirname "$profile")" 2>/dev/null && { if [ -s "$profile" ] && [ -n "$(tail -c 1 "$profile")" ]; then echo; fi; printf '%s\n' "$line"; } 2>/dev/null >> "$profile"; then
    added=$profile
    say "为了让终端认得 gforo，在 $shown 里加了一行。" "Added one line to $shown so that the terminal knows gforo."
  else
    say "$shown 写不进去。想以后直接打 gforo，把这一行加进去：" "Couldn't write to $shown. To type just gforo later, add this line to it:"
    say "  $line" "  $line"
  fi
}

quoted() { printf '"%s"' "$(printf '%s' "$1" | sed 's/[\\"]/\\&/g')"; }

main() {
  language
  case "${HOME:-}" in /*) ;; *) stop "不知道你的个人文件夹在哪（HOME 是空的）。" "Your home folder isn't known (HOME is empty)." ;; esac
  # sudo 装的，自己反而用不了
  if [ "$(id -u)" = 0 ] && [ -n "${SUDO_USER:-}" ]; then stop "不用加 sudo。" "No sudo needed." "直接贴这一行：$(again)" "Paste just this line: $(again)"; fi
  command -v curl >/dev/null 2>&1 || command -v wget >/dev/null 2>&1 || stop "电脑上没有 curl，也没有 wget。" "There's neither curl nor wget on this computer." "装上其中一个，再贴一次刚才那一行。" "Install one of them, then paste the same line again."
  [ -n "$(fingerprint /dev/null)" ] || stop "电脑上没有核对文件的工具（sha256sum）。" "There's no tool to check files with (sha256sum)." "装上它，再贴一次刚才那一行。" "Install it, then paste the same line again."

  base="$HOME/.gforo"
  mkdir -p "$base/app" 2>/dev/null && [ -w "$base" ] || stop "$base 写不进去。" "Couldn't write to $base." "看看磁盘是不是满了，或者这个文件夹是不是别人的。" "Check whether the disk is full, or the folder belongs to someone else."
  work=$(mktemp -d "$base/new.XXXXXX")
  # 没装成也不留下空的文件夹
  trap 'rm -rf "$work"; rmdir "$base/app" "$base" 2>/dev/null || true' EXIT
  trap 'exit 130' INT TERM HUP

  printf '\n' >&2
  node="$base/node/bin/node"
  if ! works "$node"; then
    node=$(command -v node 2>/dev/null || true)
    works "$node" || get_node
  fi

  get "$site/cli/gforo.cjs" "$work/gforo.cjs" || stop "没有下载到 gforo。" "Couldn't download gforo." "看看网络和 $site 能不能打开，再贴一次刚才那一行。" "Check the network and whether $site opens, then paste the same line again."
  [ "$(fingerprint "$work/gforo.cjs")" = "$sum" ] || stop "下载的 gforo 不完整，没有用它。" "The downloaded gforo isn't complete, so it wasn't used." "再贴一次刚才那一行。" "Paste the same line again."
  mv -f "$work/gforo.cjs" "$base/app/gforo.cjs"

  before=$(sed -n 's/.*"launcher": *"\([^"]*\)".*/\1/p' "$base/installed.json" 2>/dev/null || true)
  had=$(sed -n 's/.*"profile": *"\([^"]*\)".*/\1/p' "$base/installed.json" 2>/dev/null || true)
  was_made=$(sed -n 's/.*"made": *\(true\).*/\1/p' "$base/installed.json" 2>/dev/null || true)
  put_launcher
  if [ -n "$before" ] && [ "$before" != "$place/gforo" ] && ours "$before"; then rm -f "$before"; fi
  added=''; made=false; new_window=0
  [ "$place" != "$base/bin" ] || add_line
  [ "$was_made" != true ] || made=true
  # 上次加过的那一行还在，就还记着，拿掉的时候好一起拿掉
  if [ -z "$added" ] && [ -n "$had" ] && grep -q '# gforo$' "$had" 2>/dev/null; then added=$had; fi
  printf '{"launcher": %s, "profile": %s, "made": %s}\n' "$(quoted "$place/gforo")" "$(if [ -n "$added" ]; then quoted "$added"; else printf null; fi)" "$made" > "$base/installed.json"
  rm -rf "$work"
  trap - EXIT INT TERM HUP

  say "✓ 装好了。" "✓ Installed."
  if [ "$new_window" = 1 ]; then say "以后新开一个终端窗口，打 gforo 就能进来。" "From now on, open a new terminal window and type gforo."
  else say "以后打 gforo 就能进来。" "From now on, just type gforo."; fi

  # 标准输入是下载这个脚本的管道，要从键盘读。没有人在终端前面就不接着登录
  if [ -t 1 ] && [ -t 2 ] && (: < /dev/tty) 2>/dev/null; then
    speak=en; [ "$zh" = 0 ] || speak=zh
    GFORO_INSTALLER=$speak exec "$place/gforo" login < /dev/tty
  fi
  if [ "$new_window" = 1 ]; then say "接下来连上论坛： $place/gforo login" "Next, connect to the forum:  $place/gforo login"
  else say "接下来连上论坛： gforo login" "Next, connect to the forum:  gforo login"; fi
  printf '\n' >&2
}

# 放在最后一行才开始：下载断在半路时，一步都不会做
main "$@"
