import getRandomNumber from '../shared/getRandomNumber'

// Every start ends in a consonant and every ending begins with a vowel, so any pair can be read.
const STARTS =
  `Hydr Cry Pyr Heli Aster Astr Aur Bor Cael Calyps Cer Chron Cinder Cobalt Cor Corv Cygn Cyr
  Dael Dar Delph Dorn Drac Drax Dun Eld Elys Ember Eris Eth Fel Ferr Fjord Frost Gal Geth Glac
  Gorg Grav Hal Harkon Hesp Hex Horiz Ign Ilk Ind Ion Iris Ith Jor Jov Kad Kael Kald Karn Kelv
  Kep Khar Kor Kryl Kyr Lac Lazar Leth Lith Lum Lun Lyr Mag Maer Mal Mar Mer Meteor Mir Mor
  Myr Naut Neb Necr Nept Ner Nim Noct Nov Nyx Ocean Octar Olymp Omn Onyx Oph Orb Orph Osir
  Pall Perth Phaed Phob Phoen Plas Pol Prax Prism Prot Puls Quant Quas Rad Rav Reg Rhod Rig
  Sab Sagan Sar Saturn Sel Ser Seraph Silv Spectr Stell Styg Sylv Tal Tarn Taur Tect Tell
  Tempest Ter Thal Ther Thor Torr Trit Tund Umbr Ur Val Vand Vect Veg Vel Verd Vesp Vol Vort
  Vulc Xan Xen Xer Yav Ygg Zan Zeph Zer Zyr`.split(/\s+/)

const ENDINGS =
  `ador aea akar elia elis andra ania anthe ara aris arion aron ath athea avar axis eida elion
  ella emis enia enor entis era eron essa eth etis eus ia ides ilon ion ios ira iria is ium
  odan odia olis on onia onis opia opolis opolisia ora orion oria oris os otheon ova ovia ura
  uria us uvia`.split(/\s+/)

export const PLANET_NAMES = [
  ...new Set(STARTS.flatMap((start) => ENDINGS.map((ending) => start + ending)))
]

// Returns different names, in a random order. The amount cannot exceed the possible names.
function generatePlanetNames(amount: number): string[] {
  const names = [...PLANET_NAMES]

  if (amount > names.length) {
    throw new Error(`Only ${names.length} planet names are available, ${amount} are needed`)
  }

  for (let index = 0; index < amount; index++) {
    const other = getRandomNumber(index, names.length - 1)
    ;[names[index], names[other]] = [names[other], names[index]]
  }

  return names.slice(0, amount)
}

export default generatePlanetNames
