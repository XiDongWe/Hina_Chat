"""
小奈 (Xiao Nai) — AI 虚拟角色 CLI 交互入口
"""

import sys
from core.chat import ChatSession
from core.personality import EmotionState


def print_banner():
    print("""
╔══════════════════════════════════════════╗
║          ✨ 小奈 · AI 虚拟角色 ✨        ║
║                                          ║
║  一个有性格、有情绪的 AI 生命体           ║
║                                          ║
║  /help    — 显示帮助                      ║
║  /reset   — 重置对话                      ║
║  /mood    — 查看当前心情                  ║
║  /exit    — 退出                          ║
╚══════════════════════════════════════════╝
""")


def print_help():
    print("""
可用命令:
  /help        — 显示此帮助
  /reset       — 清空对话历史
  /mood        — 查看小奈当前心情状态
  /emotion <k=v> — 调整情绪参数
                  (happiness, energy, curiosity, playfulness, 值 0~1)
  /exit        — 退出程序

直接输入文字即可和小奈对话！
""")


def main():
    session = ChatSession()
    print_banner()
    print(f"  {session.character.name} 已经醒来，正在等你说话...\n")

    while True:
        try:
            user_input = input("🙂 > ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\n👋 下次再聊~")
            sys.exit(0)

        if not user_input:
            continue

        # Handle commands
        if user_input.startswith("/"):
            cmd = user_input.lower().split()
            if cmd[0] == "/exit":
                print("👋 下次再聊~")
                break
            elif cmd[0] == "/help":
                print_help()
                continue
            elif cmd[0] == "/reset":
                session.reset()
                print("🔁 对话已重置，但小奈还是那个小奈~\n")
                continue
            elif cmd[0] == "/mood":
                print(f"  {session.emotion.summary()}\n")
                continue
            elif cmd[0] == "/emotion" and len(cmd) > 1:
                for pair in cmd[1:]:
                    if "=" in pair:
                        k, v = pair.split("=", 1)
                        try:
                            session.update_emotion(**{k: float(v)})
                            print(f"  ✅ {k} 已设为 {v}")
                        except (ValueError, TypeError):
                            print(f"  ❌ 无效的参数: {pair}")
                print()
                continue
            else:
                print(f"  未知命令: {cmd[0]}   输入 /help 查看帮助\n")
                continue

        # Normal chat — streaming response
        print(f"\r  {session.character.name} > ", end="", flush=True)
        try:
            for chunk in session.say_stream(user_input):
                print(chunk, end="", flush=True)
            print("\n")
        except Exception as e:
            print(f"\n💥 出错了: {e}\n")


if __name__ == "__main__":
    main()
