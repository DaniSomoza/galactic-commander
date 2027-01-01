function getImage(item: string) {
  return images[item] || placeholder
}

export default getImage

// TODO: rename to .jpeg

// TODO: add placeholder image
const placeholder = '/placeholder.jpeg'

const unitImages: Record<string, string> = {
  // troops
  TROOP_HUMAN_IMPERIAL_RECRUIT_NAME: '/units/humans/troops/human_imperial_recruit_unit.jpeg',
  TROOP_HUMAN_IMPERIAL_INFANTRY_NAME: '/units/humans/troops/human_imperial_infantry_unit.jpeg',
  TROOP_HUMAN_IMPERIAL_HEAVY_INFANTRY_NAME:
    '/units/humans/troops/human_imperial_heavy_infantry_unit.jpeg',
  TROOP_HUMAN_AURELIO_KANE_HERO_NAME: '/units/humans/troops/human_aurelio_kane_unit.jpeg',
  TROOP_HUMAN_MARCUS_VARN_HERO_NAME: '/units/humans/troops/human_marcus_varn_unit.jpeg',
  TROOP_PIRATE_CADET_NAME: '/units/pirates/troops/pirate_cadet_unit.jpeg',
  TROOP_PIRATE_OFFICER_NAME: '/units/pirates/troops/pirate_officer_unit.jpeg',
  TROOP_PIRATE_CORSAIR_NAME: '/units/pirates/troops/pirate_corsair_unit.jpeg',
  TROOP_PIRATE_JACK_SPACEROW_HERO_NAME: '/units/pirates/troops/pirate_jack_spacerow_unit.jpeg',
  TROOP_PIRATE_BLACKBEARD_HERO_NAME: '/units/pirates/troops/pirate_blackbeard_unit.jpeg',
  TROOP_PIRATE_LUNA_BANE_HERO_NAME: '/units/pirates/troops/pirate_luna_bane_unit.jpeg',
  TROOP_PIRATE_HENRY_EVERY_HERO_NAME: '/units/pirates/troops/pirate_henry_every_unit.jpeg',
  TROOP_FOTOX_LARVA_NAME: '/units/fotox/troops/fotox_larva_unit.jpeg',
  TROOP_FOTOX_WARRIOR_NAME: '/units/fotox/troops/fotox_warrior_unit.jpeg',
  TROOP_FOTOX_TITAN_NAME: '/units/fotox/troops/fotox_titan_unit.jpeg',
  TROOP_FOTOX_XAL_HERO_NAME: '/units/fotox/troops/fotox_xal_unit.jpeg',
  TROOP_FOTOX_NHEA_HERO_NAME: '/units/fotox/troops/fotox_nhea_unit.jpeg',
  // spaceships
  SPACESHIP_HUMAN_IMPERIAL_PROBE_NAME: '/units/humans/spaceships/human_imperial_probe_unit.jpeg',
  SPACESHIP_HUMAN_IMPERIAL_FIGHTER_NAME:
    '/units/humans/spaceships/human_imperial_fighter_unit.jpeg',
  SPACESHIP_HUMAN_IMPERIAL_ASSAULT_FIGHTER_NAME:
    '/units/humans/spaceships/human_imperial_assault_fighter_unit.jpeg',
  SPACESHIP_HUMAN_IMPERIAL_FRIGATE_NAME:
    '/units/humans/spaceships/human_imperial_frigate_unit.jpeg',
  SPACESHIP_PIRATE_RECON_DRONE_NAME: '/units/pirates/spaceships/pirate_recon_drone_unit.jpeg',
  SPACESHIP_PIRATE_STAR_FIGHTER_NAME: '/units/pirates/spaceships/pirate_star_fighter_unit.jpeg',
  SPACESHIP_PIRATE_SCRAP_FIGHTER_NAME: '/units/pirates/spaceships/pirate_scrap_fighter_unit.jpeg',
  SPACESHIP_PIRATE_CRUISER_NAME: '/units/pirates/spaceships/pirate_cruiser_unit.jpeg',
  SPACESHIP_PIRATE_BRIGANTINE_NAME: '/units/pirates/spaceships/pirate_brigantine_unit.jpeg',
  SPACESHIP_PIRATE_IMPERIAL_CORSAIR_FRIGATE_NAME:
    '/units/pirates/spaceships/pirate_imperial_corsair_frigate_unit.jpeg',
  SPACESHIP_PIRATE_QUEEN_ANNES_REVENGE_HERO_NAME:
    '/units/pirates/spaceships/pirate_queen_annes_revenge_unit.jpeg',
  SPACESHIP_PIRATE_ROYAL_FORTUNE_HERO_NAME:
    '/units/pirates/spaceships/pirate_royal_fortune_unit.jpeg',
  SPACESHIP_PIRATE_THE_STELLAR_SPECTRE_HERO_NAME:
    '/units/pirates/spaceships/pirate_stellar_spectre_unit.jpeg',
  SPACESHIP_FOTOX_WANDERING_EYE_NAME: '/units/fotox/spaceships/fotox_wandering_eye_unit.jpeg',
  SPACESHIP_FOTOX_STINGER_NAME: '/units/fotox/spaceships/fotox_stinger_unit.jpeg',
  SPACESHIP_FOTOX_STAR_MANTIS_NAME: '/units/fotox/spaceships/fotox_star_mantis_unit.jpeg',
  SPACESHIP_FOTOX_SOLAR_HORNET_NAME: '/units/fotox/spaceships/fotox_solar_hornet_unit.jpeg',
  SPACESHIP_FOTOX_PREDATOR_NAME: '/units/fotox/spaceships/fotox_predator_unit.jpeg',
  SPACESHIP_FOTOX_ALPHA_PREDATOR_NAME: '/units/fotox/spaceships/fotox_alpha_predator_unit.jpeg',
  SPACESHIP_FOTOX_STAR_JELLYFISH_NAME: '/units/fotox/spaceships/fotox_star_jellyfish_unit.jpeg',
  SPACESHIP_FOTOX_NAUTILUS_NAME: '/units/fotox/spaceships/fotox_nautilus_unit.jpeg',
  SPACESHIP_FOTOX_STAR_KRAKEN_NAME: '/units/fotox/spaceships/fotox_star_kraken_unit.jpeg',
  SPACESHIP_FOTOX_BEHEMOTH_NAME: '/units/fotox/spaceships/fotox_behemoth_unit.jpeg',
  SPACESHIP_FOTOX_SUN_EATER_NAME: '/units/fotox/spaceships/fotox_sun_eater_unit.jpeg',
  SPACESHIP_FOTOX_WANDERING_NEST_NAME: '/units/fotox/spaceships/fotox_wandering_nest_unit.jpeg',
  SPACESHIP_FOTOX_GREAT_NEST_NAME: '/units/fotox/spaceships/fotox_great_nest_unit.jpeg',
  SPACESHIP_FOTOX_LIVING_WORLD_NAME: '/units/fotox/spaceships/fotox_living_world_unit.jpeg',
  SPACESHIP_FOTOX_LEVIATHAN_HERO_NAME: '/units/fotox/spaceships/fotox_leviathan_unit.jpeg',
  SPACESHIP_FOTOX_LIVING_AURORA_HERO_NAME: '/units/fotox/spaceships/fotox_living_aurora_unit.jpeg',
  // defenses
  DEFENSE_FOTOX_VENOMOUS_SPINES_NAME: '/units/fotox/defenses/fotox_venomous_spines_unit.jpeg',
  DEFENSE_FOTOX_EARTH_MAW_NAME: '/units/fotox/defenses/fotox_earth_maw_unit.jpeg',
  DEFENSE_FOTOX_EXPLOSIVE_SPORES_NAME: '/units/fotox/defenses/fotox_explosive_spores_unit.jpeg',
  DEFENSE_FOTOX_SOLAR_FLOWER_NAME: '/units/fotox/defenses/fotox_solar_flower_unit.jpeg',
  DEFENSE_PIRATE_LASER_CANNON_NAME: '/units/pirates/defenses/pirate_laser_cannon_unit.jpeg',
  // neutral planets
  TROOP_INDEPENDENT_MILITIA_NAME: '/units/independent/troops/independent_militia_unit.jpeg',
  TROOP_INDEPENDENT_GUARD_NAME: '/units/independent/troops/independent_guard_unit.jpeg',
  TROOP_INDEPENDENT_MERCENARY_NAME: '/units/independent/troops/independent_mercenary_unit.jpeg',
  SPACESHIP_INDEPENDENT_PATROL_FIGHTER_NAME:
    '/units/independent/spaceships/independent_patrol_fighter_unit.jpeg',
  SPACESHIP_INDEPENDENT_INTERCEPTOR_NAME:
    '/units/independent/spaceships/independent_interceptor_unit.jpeg',
  // special planets
  TROOP_FREMEN_NAME: '/units/specials/troops/fremen_unit.jpeg',
  TROOP_LISAN_AL_GAIB_HERO_NAME: '/units/specials/troops/lisan_al_gaib_unit.jpeg',
  SPACESHIP_MILLENNIUM_FALCON_HERO_NAME: '/units/specials/spaceships/millennium_falcon_unit.jpeg',
  DEFENSE_SANDWORM_NAME: '/units/specials/defenses/sandworm_unit.jpeg'
}

const researchImages: Record<string, string> = {
  PIRATE_COMPUTING_RESEARCH_NAME: '/researches/pirates/pirate_computing_research.jpg',
  PIRATE_DEFENSE_ATTACK_RESEARCH_NAME: '/researches/pirates/pirate_defense_attack_research.jpg',
  PIRATE_DEFENSE_BUILDING_RESEARCH_NAME: '/researches/pirates/pirate_defense_building_research.jpg',
  PIRATE_DEFENSE_HULL_RESEARCH_NAME: '/researches/pirates/pirate_defense_hull_research.jpg',
  PIRATE_DEFENSE_SHIELD_RESEARCH_NAME: '/researches/pirates/pirate_defense_shield_research.jpg',
  PIRATE_FLEET_ATTACK_RESEARCH_NAME: '/researches/pirates/pirate_fleet_attack_research.jpg',
  PIRATE_FLEET_BUILDING_RESEARCH_NAME: '/researches/pirates/pirate_fleet_building_research.jpg',
  PIRATE_FLEET_CARGO_RESEARCH_NAME: '/researches/pirates/pirate_fleet_cargo_research.jpg',
  PIRATE_FLEET_ENERGY_RESEARCH_NAME: '/researches/pirates/pirate_fleet_energy_research.jpg',
  PIRATE_FLEET_HULL_RESEARCH_NAME: '/researches/pirates/pirate_fleet_hull_research.jpg',
  PIRATE_FLEET_SHIELD_RESEARCH_NAME: '/researches/pirates/pirate_fleet_shield_research.jpg',
  PIRATE_FLEET_SPEED_RESEARCH_NAME: '/researches/pirates/pirate_fleet_speed_research.jpg',
  PIRATE_MINING_RESEARCH_NAME: '/researches/pirates/pirate_mining_research.jpg',
  PIRATE_RESEARCH_RESEARCH_NAME: '/researches/pirates/pirate_research_research.jpg',
  PIRATE_TROOPS_ATTACK_RESEARCH_NAME: '/researches/pirates/pirate_troops_attack_research.jpg',
  PIRATE_TROOPS_HEALTH_RESEARCH_NAME: '/researches/pirates/pirate_troops_health_research.jpg',
  PIRATE_TROOPS_POPULATION_RESEARCH_NAME:
    '/researches/pirates/pirate_troops_population_research.jpg',
  PIRATE_TROOPS_SHIELD_RESEARCH_NAME: '/researches/pirates/pirate_troops_shield_research.jpg',
  PIRATE_TROOPS_TRAINING_RESEARCH_NAME: '/researches/pirates/pirate_troops_training_research.jpg',
  FOTOX_COMPUTING_RESEARCH_NAME: '/researches/fotox/fotox_computing_research.jpeg',
  FOTOX_DEFENSE_ATTACK_RESEARCH_NAME: '/researches/fotox/fotox_defense_attack_research.jpeg',
  FOTOX_DEFENSE_BUILDING_RESEARCH_NAME: '/researches/fotox/fotox_defense_building_research.jpeg',
  FOTOX_DEFENSE_HULL_RESEARCH_NAME: '/researches/fotox/fotox_defense_hull_research.jpeg',
  FOTOX_FLEET_ATTACK_RESEARCH_NAME: '/researches/fotox/fotox_fleet_attack_research.jpeg',
  FOTOX_FLEET_BUILDING_RESEARCH_NAME: '/researches/fotox/fotox_fleet_building_research.jpeg',
  FOTOX_FLEET_CARGO_RESEARCH_NAME: '/researches/fotox/fotox_fleet_cargo_research.jpeg',
  FOTOX_FLEET_ENERGY_RESEARCH_NAME: '/researches/fotox/fotox_fleet_energy_research.jpeg',
  FOTOX_FLEET_HULL_RESEARCH_NAME: '/researches/fotox/fotox_fleet_hull_research.jpeg',
  FOTOX_FLEET_SPEED_RESEARCH_NAME: '/researches/fotox/fotox_fleet_speed_research.jpeg',
  FOTOX_MINING_RESEARCH_NAME: '/researches/fotox/fotox_mining_research.jpeg',
  FOTOX_RESEARCH_RESEARCH_NAME: '/researches/fotox/fotox_research_research.jpeg',
  FOTOX_TROOPS_ATTACK_RESEARCH_NAME: '/researches/fotox/fotox_troops_attack_research.jpeg',
  FOTOX_TROOPS_HEALTH_RESEARCH_NAME: '/researches/fotox/fotox_troops_health_research.jpeg',
  FOTOX_TROOPS_POPULATION_RESEARCH_NAME: '/researches/fotox/fotox_troops_population_research.jpeg',
  FOTOX_TROOPS_TRAINING_RESEARCH_NAME: '/researches/fotox/fotox_troops_training_research.jpeg',
  // the rest of the human images are pending
  HUMAN_DEFENSE_ATTACK_RESEARCH_NAME: '/researches/humans/humans_defense_attack_research.jpg',
  HUMAN_FLEET_ATTACK_RESEARCH_NAME: '/researches/humans/humans_fleet_attack_research.jpg',
  HUMAN_FLEET_CARGO_RESEARCH_NAME: '/researches/humans/humans_fleet_cargo_research.jpg',
  HUMAN_FLEET_HULL_RESEARCH_NAME: '/researches/humans/humans_fleet_hull_research.jpg',
  HUMAN_FLEET_SHIELD_RESEARCH_NAME: '/researches/humans/humans_fleet_shield_research.jpg',
  HUMAN_FLEET_SPEED_RESEARCH_NAME: '/researches/humans/humans_fleet_speed_research.jpg',
  HUMAN_MINING_RESEARCH_NAME: '/researches/humans/humans_mining_research.jpg',
  HUMAN_RESEARCH_RESEARCH_NAME: '/researches/humans/humans_research_research.jpg'
}

const bonusImages: Record<string, string> = {
  RESEARCH_BONUS: '/bonus/research_bonus.jpeg',
  RESOURCE_PRODUCTION_BONUS: '/bonus/resource_production_bonus.jpeg',
  STEALTH_FLEETS_BONUS: '/bonus/stealth_fleet_bonus.jpeg',
  STEALTH_FLEETS_DETECTION_BONUS: '/bonus/stealth_fleet_detection_bonus.jpeg',
  EXTRA_PLANETS_BONUS: '/bonus/extra_planets_bonus.jpeg',
  INTERGALACTIC_TRAVEL_BONUS: '/bonus/intergalactic_travel_bonus.jpeg',
  FLEET_ATTACK_BONUS: '/bonus/fleet_attack_bonus.jpeg',
  FLEET_HULL_BONUS: '/bonus/fleet_hull_bonus.jpeg',
  FLEET_HULL_REGENERATION_BONUS: '/bonus/fleet_hull_regeneration_bonus.jpeg',
  FLEET_SHIELD_BONUS: '/bonus/fleet_shield_bonus.jpeg',
  FLEET_SHIELD_PIERCING_BONUS: '/bonus/fleet_shield_piercing_bonus.jpeg',
  FLEET_SHIELD_REGENERATION_BONUS: '/bonus/fleet_shield_regeneration_bonus.jpeg',
  FLEET_SPEED_BONUS: '/bonus/fleet_speed_bonus.jpeg',
  FLEET_CARGO_BONUS: '/bonus/fleet_cargo_bonus.jpeg',
  FLEET_BUILDING_BONUS: '/bonus/fleet_building_bonus.jpeg',
  MAX_FLEETS_ALLOWED_BONUS: '/bonus/max_fleet_allowed_bonus.jpeg',
  TROOPS_ATTACK_BONUS: '/bonus/troops_attack_bonus.jpeg',
  TROOPS_HEALTH_BONUS: '/bonus/troops_health_bonus.jpeg',
  TROOPS_HEALTH_REGENERATION_BONUS: '/bonus/troops_health_regeneration_bonus.jpeg',
  TROOPS_SHIELD_BONUS: '/bonus/troops_shield_bonus.jpeg',
  TROOPS_SHIELD_PIERCING_BONUS: '/bonus/troops_shield_piercing_bonus.jpeg',
  TROOPS_SHIELD_REGENERATION_BONUS: '/bonus/troops_shield_regeneration_bonus.jpeg',
  TROOPS_TRAINING_BONUS: '/bonus/troops_training_bonus.jpeg',
  DEFENSES_ATTACK_BONUS: '/bonus/defenses_attack_bonus.jpeg',
  DEFENSES_HULL_BONUS: '/bonus/defenses_hull_bonus.jpeg',
  DEFENSES_SHIELD_BONUS: '/bonus/defenses_shield_bonus.jpeg',
  DEFENSES_SHIELD_PIERCING_BONUS: '/bonus/defenses_shield_piercing_bonus.jpeg',
  DEFENSES_SHIELD_REGENERATION_BONUS: '/bonus/defenses_shield_regeneration_bonus.jpeg',
  DEFENSES_BUILDING_BONUS: '/bonus/defenses_building_bonus.jpeg',
  FLEET_CAPTURE_BONUS: '/bonus/fleet_capture_bonus.jpeg',
  RESEARCH_ENERGY_BONUS: '/bonus/energy_bonus.jpeg',
  FLEET_ENERGY_BONUS: '/bonus/energy_bonus.jpeg',
  TROOPS_POPULATION_BONUS: '/bonus/population_bonus.jpeg',
  RESEARCH_POPULATION_BONUS: '/bonus/population_bonus.jpeg'
}

const raceImages: Record<string, string> = {
  PIRATES_RACE_NAME: '/races/pirates_race.jpg',
  CYBORGS_RACE_NAME: '/races/cyborgs_race.jpg',
  ELDERS_RACE_NAME: '/races/elders_race.jpg',
  FOTOX_RACE_NAME: '/races/fotox_race.jpg',
  GHOSTS_RACE_NAME: '/races/ghosts_race.jpg',
  HUMANS_RACE_NAME: '/races/humans_race.jpg',
  SAURIANS_RACE_NAME: '/races/saurians_race.jpg'
}

const images: Record<string, string> = {
  ...unitImages,
  ...researchImages,
  ...bonusImages,
  ...raceImages
}
