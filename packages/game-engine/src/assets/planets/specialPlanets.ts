import { ISpecialPlanet } from '../../domain/types/IPlanet'
import arrakisUnits from '../units/specials/arrakisUnits'
import kaminoUnits from '../units/specials/kaminoUnits'
import coruscantUnits from '../units/specials/coruscantUnits'
import vulcanUnits from '../units/specials/vulcanUnits'
import caladanUnits from '../units/specials/caladanUnits'
import giediPrimeUnits from '../units/specials/giediPrimeUnits'
import salusaSecundusUnits from '../units/specials/salusaSecundusUnits'
import terminusUnits from '../units/specials/terminusUnits'
import vegetaUnits from '../units/specials/vegetaUnits'
import taranisUnits from '../units/specials/taranisUnits'
import othalaUnits from '../units/specials/othalaUnits'
import athosUnits from '../units/specials/athosUnits'
import junctionUnits from '../units/specials/junctionUnits'
import capricaUnits from '../units/specials/capricaUnits'
import tannhauserGateUnits from '../units/specials/tannhauserGateUnits'
import epsilonIiiUnits from '../units/specials/epsilonIiiUnits'
import corelliaUnits from '../units/specials/corelliaUnits'
import kuatUnits from '../units/specials/kuatUnits'
import hothUnits from '../units/specials/hothUnits'
import qonosUnits from '../units/specials/qonosUnits'
import cybertronUnits from '../units/specials/cybertronUnits'
import pandoraUnits from '../units/specials/pandoraUnits'
import lv426Units from '../units/specials/lv426Units'
import klendathuUnits from '../units/specials/klendathuUnits'
import gallifreyUnits from '../units/specials/gallifreyUnits'
import skaroUnits from '../units/specials/skaroUnits'
import reachUnits from '../units/specials/reachUnits'
import hyperionUnits from '../units/specials/hyperionUnits'
import solarisUnits from '../units/specials/solarisUnits'
import magratheaUnits from '../units/specials/magratheaUnits'
import aiurUnits from '../units/specials/aiurUnits'

// Placed on random planets when the universe is created. Their coordinates are secret.
// The images of an ordinary planet are provisional. To change one, its file goes in public/planets/special of the frontend.
// The planets of a game that already started also need a migration.
const specialPlanets: ISpecialPlanet[] = [
  {
    name: 'PLANET_ARRAKIS_NAME',
    description: 'PLANET_ARRAKIS_DESCRIPTION',
    imgUrl: '/planets/special/arrakis.jpeg',
    resourceQuality: 300,
    units: arrakisUnits
  },
  {
    name: 'PLANET_KAMINO_NAME',
    description: 'PLANET_KAMINO_DESCRIPTION',
    imgUrl: '/planets/special/kamino.jpeg',
    units: kaminoUnits
  },
  {
    name: 'PLANET_CORUSCANT_NAME',
    description: 'PLANET_CORUSCANT_DESCRIPTION',
    imgUrl: '/planets/special/coruscant.jpeg',
    units: coruscantUnits
  },
  {
    name: 'PLANET_VULCAN_NAME',
    description: 'PLANET_VULCAN_DESCRIPTION',
    imgUrl: '/planets/special/vulcan.jpeg',
    units: vulcanUnits
  },
  {
    name: 'PLANET_CALADAN_NAME',
    description: 'PLANET_CALADAN_DESCRIPTION',
    imgUrl: '/planets/special/caladan.jpeg',
    units: caladanUnits
  },
  {
    name: 'PLANET_GIEDI_PRIME_NAME',
    description: 'PLANET_GIEDI_PRIME_DESCRIPTION',
    imgUrl: '/planets/special/giedi_prime.jpeg',
    units: giediPrimeUnits
  },
  {
    name: 'PLANET_SALUSA_SECUNDUS_NAME',
    description: 'PLANET_SALUSA_SECUNDUS_DESCRIPTION',
    imgUrl: '/planets/special/salusa_secundus.jpeg',
    units: salusaSecundusUnits
  },
  {
    name: 'PLANET_TERMINUS_NAME',
    description: 'PLANET_TERMINUS_DESCRIPTION',
    imgUrl: '/planets/special/terminus.jpeg',
    units: terminusUnits
  },
  {
    name: 'PLANET_VEGETA_NAME',
    description: 'PLANET_VEGETA_DESCRIPTION',
    imgUrl: '/planets/special/vegeta.jpeg',
    units: vegetaUnits
  },
  {
    name: 'PLANET_TARANIS_NAME',
    description: 'PLANET_TARANIS_DESCRIPTION',
    imgUrl: '/planets/special/taranis.jpeg',
    units: taranisUnits
  },
  {
    name: 'PLANET_OTHALA_NAME',
    description: 'PLANET_OTHALA_DESCRIPTION',
    imgUrl: '/planets/special/othala.jpeg',
    units: othalaUnits
  },
  {
    name: 'PLANET_ATHOS_NAME',
    description: 'PLANET_ATHOS_DESCRIPTION',
    imgUrl: '/planets/special/athos.jpeg',
    units: athosUnits
  },
  {
    name: 'PLANET_JUNCTION_NAME',
    description: 'PLANET_JUNCTION_DESCRIPTION',
    imgUrl: '/planets/special/junction.jpeg',
    units: junctionUnits
  },
  {
    name: 'PLANET_CAPRICA_NAME',
    description: 'PLANET_CAPRICA_DESCRIPTION',
    imgUrl: '/planets/special/caprica.jpeg',
    units: capricaUnits
  },
  {
    name: 'PLANET_TANNHAUSER_GATE_NAME',
    description: 'PLANET_TANNHAUSER_GATE_DESCRIPTION',
    imgUrl: '/planets/special/tannhauser_gate.jpeg',
    units: tannhauserGateUnits
  },
  {
    name: 'PLANET_EPSILON_III_NAME',
    description: 'PLANET_EPSILON_III_DESCRIPTION',
    imgUrl: '/planets/special/epsilon_iii.jpeg',
    units: epsilonIiiUnits
  },
  {
    name: 'PLANET_CORELLIA_NAME',
    description: 'PLANET_CORELLIA_DESCRIPTION',
    imgUrl: '/planets/special/corellia.jpeg',
    units: corelliaUnits
  },
  {
    name: 'PLANET_KUAT_NAME',
    description: 'PLANET_KUAT_DESCRIPTION',
    imgUrl: '/planets/special/kuat.jpeg',
    units: kuatUnits
  },
  {
    name: 'PLANET_HOTH_NAME',
    description: 'PLANET_HOTH_DESCRIPTION',
    imgUrl: '/planets/special/hoth.jpeg',
    units: hothUnits
  },
  {
    name: 'PLANET_QONOS_NAME',
    description: 'PLANET_QONOS_DESCRIPTION',
    imgUrl: '/planets/special/qonos.jpeg',
    units: qonosUnits
  },
  {
    name: 'PLANET_CYBERTRON_NAME',
    description: 'PLANET_CYBERTRON_DESCRIPTION',
    imgUrl: '/planets/special/cybertron.jpeg',
    units: cybertronUnits
  },
  {
    name: 'PLANET_PANDORA_NAME',
    description: 'PLANET_PANDORA_DESCRIPTION',
    imgUrl: '/planets/special/pandora.jpeg',
    units: pandoraUnits
  },
  {
    name: 'PLANET_LV_426_NAME',
    description: 'PLANET_LV_426_DESCRIPTION',
    imgUrl: '/planets/special/lv_426.jpeg',
    units: lv426Units
  },
  {
    name: 'PLANET_KLENDATHU_NAME',
    description: 'PLANET_KLENDATHU_DESCRIPTION',
    imgUrl: '/planets/special/klendathu.jpeg',
    units: klendathuUnits
  },
  {
    name: 'PLANET_GALLIFREY_NAME',
    description: 'PLANET_GALLIFREY_DESCRIPTION',
    imgUrl: '/planets/special/gallifrey.jpeg',
    units: gallifreyUnits
  },
  {
    name: 'PLANET_SKARO_NAME',
    description: 'PLANET_SKARO_DESCRIPTION',
    imgUrl: '/planets/special/skaro.jpeg',
    units: skaroUnits
  },
  {
    name: 'PLANET_REACH_NAME',
    description: 'PLANET_REACH_DESCRIPTION',
    imgUrl: '/planets/planet_100_5.jpg',
    units: reachUnits
  },
  {
    name: 'PLANET_HYPERION_NAME',
    description: 'PLANET_HYPERION_DESCRIPTION',
    imgUrl: '/planets/planet_100_6.jpg',
    units: hyperionUnits
  },
  {
    name: 'PLANET_SOLARIS_NAME',
    description: 'PLANET_SOLARIS_DESCRIPTION',
    imgUrl: '/planets/planet_100_7.jpg',
    units: solarisUnits
  },
  {
    name: 'PLANET_MAGRATHEA_NAME',
    description: 'PLANET_MAGRATHEA_DESCRIPTION',
    imgUrl: '/planets/planet_100_8.jpg',
    units: magratheaUnits
  },
  {
    name: 'PLANET_AIUR_NAME',
    description: 'PLANET_AIUR_DESCRIPTION',
    imgUrl: '/planets/planet_100_9.jpg',
    units: aiurUnits
  }
]

export default specialPlanets
