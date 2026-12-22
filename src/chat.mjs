// Chat commands for the trade buttons (/invite, /tradewith, /hideout, @whisper): one press = one
// command, as GGG's third-party tool rules require. The text goes to the clipboard and the game gets
// Enter, Ctrl+A, Ctrl+V, Enter (open chat, replace what's typed, paste, send). The trade window can't
// take focus, so the game keeps it; if another window is in front, the game is brought forward first.
// Windows only: a small PowerShell helper stays running so each command is instant.
import { spawn } from "node:child_process";
import security from "./security.js";

const PS = String.raw`
Add-Type -AssemblyName System.Windows.Forms
Add-Type @"
using System; using System.Runtime.InteropServices;
public static class W {
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr h);
  [DllImport("user32.dll")] public static extern void keybd_event(byte k, byte s, uint f, UIntPtr e);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] public static extern short GetAsyncKeyState(int k);
}
"@
while ($true) {
  $line = [Console]::In.ReadLine(); if ($line -eq $null) { break }
  $game = Get-Process -Name "PathOfExile*" -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1
  if (-not $game) { [Console]::Out.WriteLine("nogame"); continue }
  $fg = [W]::GetForegroundWindow(); $fpid = 0; [void][W]::GetWindowThreadProcessId($fg, [ref]$fpid)
  if ($fpid -ne $game.Id) { [W]::keybd_event(0x12, 0, 0, [UIntPtr]::Zero); [W]::keybd_event(0x12, 0, 2, [UIntPtr]::Zero); [void][W]::SetForegroundWindow($game.MainWindowHandle); Start-Sleep -Milliseconds 80 }
  # A hotkey (chat macros) may still hold Ctrl / Alt / Shift: wait up to 1.5 s for them to come up, so the
  # game doesn't read Alt+Enter (fullscreen) or Ctrl+Enter instead of Enter.
  $t = 0; while (((([W]::GetAsyncKeyState(0x11) -band 0x8000) -ne 0) -or (([W]::GetAsyncKeyState(0x12) -band 0x8000) -ne 0) -or (([W]::GetAsyncKeyState(0x10) -band 0x8000) -ne 0)) -and $t -lt 1500) { Start-Sleep -Milliseconds 15; $t += 15 }
  [System.Windows.Forms.SendKeys]::SendWait("{ENTER}^a^v{ENTER}")
  [Console]::Out.WriteLine("ok")
}
`;

export function createChat({ clipboard, onClip }) {
  if (process.platform !== "win32") return { send: async () => ({ ok: false, error: "windows" }), stop() {} };
  let ps = null, waiting = [], busy = Promise.resolve();
  const start = () => {
    ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-Command", "-"], { windowsHide: true });
    ps.stdin.write(PS + "\n");
    let buf = "";
    ps.stdout.on("data", (d) => { buf += d; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (l === "ok" || l === "nogame") waiting.shift()?.(l); } });
    ps.on("exit", () => { ps = null; for (const w of waiting.splice(0)) w("exit"); });
  };
  /** Send one chat line; resolves { ok } or { ok:false, error: "nogame" | "exit" | "timeout" }. */
  const send = (raw) => (busy = busy.then(async () => {
    const text = security.chatLine(raw);
    if (!ps) start();
    // Electron's clipboard calls return promises here: wait for them (a pending promise written back
    // to the clipboard crashed the main process: "conversion failure", 0.7.5).
    const before = String((await clipboard.readText()) ?? "");
    onClip?.(text); await clipboard.writeText(String(text));
    const r = await new Promise((res) => { waiting.push(res); ps.stdin.write("go\n"); setTimeout(() => res("timeout"), 4000); });
    // Give the game time to read the paste, then put the player's clipboard back.
    setTimeout(() => { onClip?.(before); Promise.resolve(clipboard.writeText(before)).catch(() => {}); }, 400);
    return r === "ok" ? { ok: true } : { ok: false, error: r };
  }));
  return { send, stop: () => ps?.kill() };
}

/** The command each trade button sends. */
export const COMMANDS = {
  invite: (r) => `/invite ${r.name}`,
  trade: (r) => `/tradewith ${r.name}`,
  hideout: (r) => `/hideout ${r.name}`,
  kick: (r) => `/kick ${r.name}`,
  leave: () => `/leave`,
  wait: (r) => `@${r.name} One moment please, I'll invite you shortly.`,
  sold: (r) => `@${r.name} Sorry, ${r.item} is already sold.`,
  thanks: (r) => `@${r.name} Thank you! Have a nice day and good luck!`,
  still: (r) => `@${r.name} Hi, is your ${r.item} still available? I'm interested.`,
  whisper: (r) => `@${r.name} `,
};
