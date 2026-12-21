import { combatUnit, type CombatUnit, type Force } from 'game-engine/src/domain/combat/combat'
import type { BattleResult } from 'game-engine/src/domain/combat/resolveBattle'
import type { RaceType } from 'game-api-microservice/src/types/Race'
import type { IBonus } from 'game-engine/src/domain/types/IBonus'
import upgradeBonus from 'game-engine/src/domain/bonus/upgradeBonus'

export type Commander = {
  name: string
  side: string
  race: string
  landing: boolean
  extra: IBonus
  army: { unit: CombatUnit; amount: number; custom: boolean }[]
}
export type Simulation = { time: number; players: Commander[]; result: BattleResult }
export function commander(race: RaceType, index: number, label: string): Commander {
  return {
    name: label + ' ' + index,
    side: String(index),
    race: race.name,
    landing: index !== 1,
    extra: {},
    army: []
  }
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
export function addUnit(player: Commander, race: RaceType, name?: string) {
  const unit = race.units.find((u) => !u.isSpecial && u.name === name)
  return [
    ...player.army,
    { unit: unit ? combatUnit(unit) : { ...template }, amount: 1, custom: !unit }
  ]
}
export function forcesFor(players: Commander[], races: RaceType[]): Force[] {
  return players.map((p, i) => {
    const race = races.find((r) => r.name === p.race)!
    const bonuses = [race.bonus ?? {}, p.extra]
    for (const entry of p.army) {
      const unit = race.units.find((u) => u.name === entry.unit.name && !u.isSpecial)
      if (!entry.custom && unit?.bonus) {
        bonuses.push(upgradeBonus(unit.bonus, entry.amount))
      }
    }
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
    players.flatMap((p) => p.army).reduce((sum, u) => sum + u.amount, 0) <= 100000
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
