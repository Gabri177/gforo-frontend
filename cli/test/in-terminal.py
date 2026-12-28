"""给测试用：在一个真的终端（伪终端）里跑一个程序。in-terminal.py 宽 高 程序 参数…
从标准输入来的原样打进去，屏幕上的原样写到标准输出。一行 \\x1e宽,高\\n 是把窗口改成这么大。"""
import fcntl, os, pty, re, select, signal, struct, sys, termios

columns, rows, command = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3:]


def size(fd, columns, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, columns, 0, 0))


pid, fd = pty.fork()
if pid == 0:
    size(0, columns, rows)
    os.execvp(command[0], command)
size(fd, columns, rows)
signal.signal(signal.SIGTERM, lambda *_: os.kill(pid, signal.SIGHUP))
typing = True
while True:
    try:
        ready, _, _ = select.select([fd] + ([0] if typing else []), [], [])
    except InterruptedError:
        continue
    if 0 in ready:
        data = os.read(0, 65536)
        if not data:
            typing = False
        for part in re.split(rb"(\x1e\d+,\d+\n)", data):
            wanted = re.fullmatch(rb"\x1e(\d+),(\d+)\n", part)
            if wanted:
                size(fd, int(wanted[1]), int(wanted[2]))
                os.kill(pid, signal.SIGWINCH)
            elif part:
                os.write(fd, part)
    if fd in ready:
        try:
            data = os.read(fd, 65536)
        except OSError:
            break
        if not data:
            break
        os.write(1, data)
_, status = os.waitpid(pid, 0)
sys.exit(os.waitstatus_to_exitcode(status) if os.WIFEXITED(status) else 128 + os.WTERMSIG(status))
