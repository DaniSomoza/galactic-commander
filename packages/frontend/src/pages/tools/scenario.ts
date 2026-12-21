import { combatUnit, type CombatUnit, type Force } from 'game-engine/src/domain/combat/combat'
import type { BattleResult } from 'game-engine/src/domain/combat/resolveBattle'
import type { RaceType } from 'game-api-microservice/src/types/Race'
import type { IBonus } from 'game-engine/src/domain/types/IBonus'
import type { UnitType } from 'game-api-microservice/src/types/Unit'
import { bonusTypes } from 'game-engine/src/domain/bonus/computedBonus'
import upgradeBonus from 'game-engine/src/domain/bonus/upgradeBonus'

export const maxSimulationUnits = 1_000_000

export type Commander = {
  name: string
  side: string
  race: string
  landing: boolean
  extra: IBonus
  army: { unit: CombatUnit; amount: number; custom: boolean }[]
}
export type Simulation = { time: number; players: Commander[]; result: BattleResult }
export function commander(race: RaceType, side: number, name: string): Commander {
  return { name, side: String(side + 1), race: race.name, landing: side !== 0, extra: {}, army: [] }
}

// Older history entries had free-form sides and a landing switch per player.
export function restoreSides(players: Commander[], races: RaceType[]) {
  const sides = [...new Set(players.map((p) => p.side.trim()))]
  const defender = players.find((p) => !p.landing)?.side.trim()
  const order = [defender, ...sides.filter((s) => s !== defender)]
  return order.map((side, i) =>
    players
      .filter((p) => p.side.trim() === side)
      .map((p) => {
        const race = races.find((r) => r.name === p.race)
        const army = p.army
          .filter((e) => i === 0 || !['ground', 'orbital'].includes(e.unit.role))
          .flatMap((e) => {
            if (e.custom) {
              return [e]
            }
            const unit = race?.units.find((u) => u.name === e.unit.name && !u.isSpecial)
            return unit
              ? [{ unit: combatUnit(unit), amount: unit.isHero ? 1 : e.amount, custom: false }]
              : []
          })
        return { ...p, army, side: String(i + 1), landing: i !== 0 }
      })
  )
}
const template: CombatUnit = {
  name: '',
  role: 'ship',
  attack: 100,
  health: 100,
  shield: 0,
  cost: 100,
  organic: false,
  invisible: false,
  piercing: false,
  airborne: false
}
export function customUnit() {
  return { unit: { ...template }, amount: 1, custom: true }
}

export function setAmount(player: Commander, unit: UnitType, value: number) {
  if (unit.isSpecial || (player.landing && unit.type === 'DEFENSE')) {
    return player.army
  }
  const amount = Math.max(0, Math.min(unit.isHero ? 1 : maxSimulationUnits, Math.trunc(value)))
  const index = player.army.findIndex((e) => !e.custom && e.unit.name === unit.name)
  if (!amount) {
    return player.army.filter((_, i) => i !== index)
  }
  const entry = { unit: combatUnit(unit), amount, custom: false }
  return index < 0
    ? [...player.army, entry]
    : player.army.map((item, i) => (i === index ? entry : item))
}

export function totalBonuses(p: Commander, race: RaceType): IBonus {
  const sources = [race.bonus ?? {}, p.extra]
  for (const entry of p.army) {
    if (entry.custom) {
      continue
    }
    const unit = race.units.find((u) => !u.isSpecial && u.name === entry.unit.name)
    if (unit?.bonus) {
      sources.push(upgradeBonus(unit.bonus, unit.isHero ? 1 : entry.amount))
    }
  }
  const totals: IBonus = {}
  for (const key of Object.keys(bonusTypes) as (keyof IBonus)[]) {
    const value =
      bonusTypes[key] === 'ACTIVATABLE_BONUS_TYPE'
        ? sources.some((b) => b[key] === true)
        : sources.reduce((n, b) => n + Number(b[key] ?? 0), 0)
    if (value) {
      Object.assign(totals, { [key]: value })
    }
  }
  return totals
}

export function forcesFor(players: Commander[], races: RaceType[]): Force[] {
  return players.map((p, i) => {
    const race = races.find((r) => r.name === p.race)!
    const bonuses = [totalBonuses(p, race)]
    return {
      player: p.name.trim(),
      side: p.side.trim(),
      source: 'F' + i,
      landing: p.landing,
      bonuses,
      units: p.army
    }
  })
}
export function validScenario(players: Commander[]) {
  const names = new Set(players.map((p) => p.name.trim()))
  return (
    players.length > 0 &&
    names.size === players.length &&
    players.every(
      (p) =>
        p.name.trim() &&
        p.side.trim() &&
        p.army.length &&
        p.army.every(
          ({ amount, unit }) =>
            unit.name.trim() &&
            amount > 0 &&
            unit.health > 0 &&
            [amount, unit.attack, unit.health, unit.shield, unit.cost].every(
              (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1000000
            )
        )
    ) &&
    players.flatMap((p) => p.army).reduce((sum, u) => sum + u.amount, 0) <= maxSimulationUnits
  )
}
export function loadHistory(key: string): Simulation[] {
  try {
    const history = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(history)
      ? history.filter((h) => h?.result?.players && validScenario(h.players)).slice(0, 10)
      : []
  } catch {
    return []
  }
}
