import { Game } from "./sim/game";
import { Input } from "./input";
import { snapshot, tileAt, findTile } from "./sim/snapshot";
import { Panel } from "./sim/types";

export function installDebug(game: Game, input: Input) {
  const api = {
    version: 1,
    reset: (options?: { seed?: number }) => game.reset(options),
    step: (ticks: number) => game.step(ticks),
    setAutoStep: (enabled: boolean) => game.setAutoStep(enabled),
    snapshot: () => snapshot(game),
    tileAt: (col: number, row: number) => tileAt(game, col, row),
    findTile: (kind: string) => findTile(game, kind),
    buildings: () => game.buildings.map((b) => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h })),
    startExpedition: (mode: any, size: any) => game.startExpedition(mode, size),
    teleport: (col: number, row: number) => game.teleport(col, row),
    setFuel: (v: number) => game.setFuel(v),
    setHull: (v: number) => game.setHull(v),
    grantCredits: (a: number) => game.grantCredits(a),
    grantGear: (tiers: any) => game.grantGear(tiers),
    addCargo: (ore: string, count: number) => game.addCargo(ore, count),
    giveMaterial: (kind: any) => game.giveMaterial(kind),
    dropOre: (ore: string) => game.dropOre(ore),
    spawnCoreSample: () => game.spawnCoreSample(),
    setTile: (col: number, row: number, spec: any) => game.setTile(col, row, spec),
    sell: () => game.sell(),
    buyUpgrade: (track: any) => game.buyUpgrade(track),
    buyFuel: (units: number) => game.buyFuel(units),
    buyRepair: (points: number) => game.buyRepair(points),
    buyItem: (id: string) => game.buyItem(id),
    useItem: (id: string) => game.useItem(id),
    fabricate: () => game.fabricate(),
    launch: () => game.launch(),
    openPanel: (panel: Panel) => game.openPanel(panel),
    openInventory: () => game.openInventory(),
    closePanel: () => game.closePanel(),
    save: () => game.save(),
    setMuted: (muted: boolean) => game.setMuted(muted),
    jettison: () => game.jettison(),
    keyDown: (code: string) => input.keyDown(code),
    keyUp: (code: string) => input.keyUp(code),
    press: (code: string) => input.press(code),
  };
  (window as any).__deepcore = api;
}
