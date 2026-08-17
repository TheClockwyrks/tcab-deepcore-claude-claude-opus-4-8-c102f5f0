import { Game } from "./sim/game";
import { Renderer } from "./render/renderer";
import { Audio } from "./audio";
import { Mode } from "./sim/types";
import { WorldSize } from "./sim/constants";

// map physical keys to movement intents
const MOVE: Record<string, string> = {
  KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  KeyW: "thrust", ArrowUp: "thrust", Space: "thrust", KeyS: "down", ArrowDown: "down",
};

export function menuActions(g: Game): string[] {
  switch (g.screen) {
    case "title": {
      const a: string[] = [];
      if (g.hasSave) a.push("menu:continue");
      a.push("menu:new", "menu:howto");
      return a;
    }
    case "mode-select": return ["mode:standard", "mode:hardcore"];
    case "size-select": return ["size:quick", "size:standard", "size:marathon"];
    case "how-to-play": return ["back:title"];
    case "paused": return ["pause:resume", "pause:restart", "pause:quit"];
    case "victory": return ["end:again", "end:menu"];
    case "game-over": return g.mode === "standard" && g.hasSave ? ["end:continue", "end:menu"] : ["end:again", "end:menu"];
    default: return [];
  }
}

export class Input {
  constructor(public game: Game, public renderer: Renderer, public audio: Audio, public onInteract: () => void) {}

  keyDown(code: string) {
    const g = this.game;
    this.onInteract();
    if (code === "Backquote") { this.renderer.debug = !this.renderer.debug; return; }

    if (g.screen === "in-mine") {
      if (g.panel) {
        if (code === "Escape") { g.panel = null; }
        return;
      }
      if (MOVE[code]) { g.held.add(MOVE[code]); return; }
      switch (code) {
        case "KeyE": case "Enter": g.activate(); break;
        case "KeyI": g.panel = "inventory"; break;
        case "KeyM": g.setMuted(!g.muted); this.audio.setMuted(g.muted); break;
        case "KeyJ": g.jettison(); break;
        case "Escape": g.screen = "paused"; g.menuIndex = 0; break;
        case "Digit1": g.useItem("dynamite"); break;
        case "Digit2": g.useItem("plastic-explosives"); break;
        case "Digit3": g.useItem("quantum-teleporter"); break;
        case "Digit4": g.useItem("matter-transmitter"); break;
        case "Digit5": g.useItem("nanobots"); break;
        case "Digit6": g.useItem("emergency-fuel"); break;
        case "Space": g.held.add("thrust"); break;
      }
      // hazard tip dismiss
      if ((code === "Space") && g.tip) g.tip = null;
      return;
    }

    // menu screens
    const acts = menuActions(g);
    if (code === "ArrowUp" || code === "KeyW") { g.menuIndex = (g.menuIndex - 1 + acts.length) % acts.length; this.audio.play("ui", 0.4); }
    else if (code === "ArrowDown" || code === "KeyS") { g.menuIndex = (g.menuIndex + 1) % acts.length; this.audio.play("ui", 0.4); }
    else if (code === "Enter" || code === "Space") { this.dispatch(acts[Math.max(0, Math.min(acts.length - 1, g.menuIndex))]); }
    else if (code === "Escape") {
      if (g.screen === "mode-select" || g.screen === "how-to-play") this.dispatch("back:title");
      else if (g.screen === "size-select") this.dispatch("back:mode");
    }
  }

  keyUp(code: string) {
    if (MOVE[code]) this.game.held.delete(MOVE[code]);
  }

  press(code: string) { this.keyDown(code); this.keyUp(code); }

  click(x: number, y: number) {
    const g = this.game;
    this.onInteract();
    // dismiss tip if clicked
    // find topmost region
    for (let i = this.renderer.regions.length - 1; i >= 0; i--) {
      const r = this.renderer.regions[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        if (r.action.startsWith("hover:")) continue;
        this.dispatch(r.action);
        return;
      }
    }
    // clicking empty space in a menu does nothing
  }

  move(x: number, y: number) {
    this.renderer.mouse.x = x; this.renderer.mouse.y = y;
    // hover highlighting on menus
    for (let i = this.renderer.regions.length - 1; i >= 0; i--) {
      const r = this.renderer.regions[i];
      if (r.action.startsWith("hover:") && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        this.game.menuIndex = parseInt(r.action.slice(6), 10);
        return;
      }
    }
  }

  dispatch(action: string) {
    const g = this.game;
    const [cmd, arg] = action.split(":");
    switch (cmd) {
      case "menu":
        if (arg === "continue") { if (g.continueSave()) { this.audio.play("confirm"); } }
        else if (arg === "new") { g.screen = "mode-select"; g.menuIndex = 0; }
        else if (arg === "howto") { g.screen = "how-to-play"; g.menuIndex = 0; }
        break;
      case "mode": g.mode = arg as Mode; g.screen = "size-select"; g.menuIndex = 1; break;
      case "size": g.seed = g.seed || (Math.floor(Math.random() * 1e9) >>> 0); g.startExpedition(g.mode, arg as WorldSize); this.audio.startMusic(); break;
      case "back": g.screen = arg === "title" ? "title" : "mode-select"; g.menuIndex = 0; break;
      case "pause":
        if (arg === "resume") g.screen = "in-mine";
        else if (arg === "restart") { g.startExpedition(g.mode, g.size); }
        else if (arg === "quit") { g.screen = "title"; g.hasSave = g.loadHasSave(); g.menuIndex = 0; }
        break;
      case "end":
        if (arg === "again") { g.startExpedition(g.mode, g.size); }
        else if (arg === "menu") { g.screen = "title"; g.hasSave = g.loadHasSave(); g.menuIndex = 0; }
        else if (arg === "continue") { if (!g.continueSave()) { g.screen = "title"; } }
        break;
      case "panel": if (arg === "close") g.panel = null; break;
      case "toggle": if (arg === "inventory") g.panel = g.panel === "inventory" ? null : "inventory"; break;
      case "mute": g.setMuted(!g.muted); this.audio.setMuted(g.muted); break;
      case "tip": g.tip = null; break;
      case "building": {
        const b = g.buildings.find((bb) => bb.id === arg);
        if (b) { if (arg === "save-pad") g.save(); else g.openPanel(arg as any); }
        break;
      }
      case "buyfuel": arg === "fill" ? g.fuelFill() : g.buyFuel(25); break;
      case "buyrepair": arg === "full" ? g.repairFull() : g.buyRepair(25); break;
      case "sell": g.sell(); break;
      case "buy": g.buyUpgrade(arg as any); break;
      case "buyitem": g.buyItem(arg); break;
      case "use": g.useItem(arg); break;
      case "drop": g.dropOre(arg); break;
      case "fabricate": g.fabricate(); break;
      case "launch": g.launch(); break;
      case "jettison": g.jettison(); break;
    }
  }
}
