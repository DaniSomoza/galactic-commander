import { Box, Chip, Paper, Stack, Typography } from '@mui/material'
import type { PublicBattleResult, Volley } from 'game-engine/src/domain/combat/resolveBattle'
import CapturedIcon from '../captured-icon/CapturedIcon'
import getImage from '../../utils/getImage'
import { useTranslations } from '../../store/TranslationContext'

type Group = PublicBattleResult['stacks'][number]

function Portrait({ group, amount }: { group: Group; amount: number }) {
  const { translate: t } = useTranslations()
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', minWidth: 0 }}>
      <Box sx={{ position: 'relative', flexShrink: 0 }}>
        <Box
          component="img"
          src={getImage(group.unit.name)}
          alt={t(group.unit.name)}
          loading="lazy"
          sx={{ display: 'block', width: 80, height: 80, borderRadius: 1.5, objectFit: 'cover' }}
        />
        <Typography
          variant="caption"
          sx={{
            position: 'absolute',
            bottom: 3,
            right: 3,
            bgcolor: 'rgba(0,0,0,.84)',
            color: 'white',
            px: 0.75,
            borderRadius: 1,
            fontWeight: 700
          }}
        >
          ×{amount.toLocaleString()}
        </Typography>
      </Box>
      <Box>
        <Typography variant="body2" color="text.secondary">
          {group.player}
        </Typography>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          <CapturedIcon unitName={group.unit.name} /> {t(group.unit.name)}
        </Typography>
        <Typography variant="caption">{t('SIM_' + group.unit.role)}</Typography>
      </Box>
    </Stack>
  )
}

function Target({ hit, victim, shooter }: { hit: Volley; victim: Group; shooter: string }) {
  const { translate: t } = useTranslations()
  const share = (100 * hit.assigned) / hit.firing
  const damaged =
    hit.survivors > 0 && (hit.health < victim.unit.health || hit.shield < victim.unit.shield)
  return (
    <Box sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          alignItems: 'center',
          flexWrap: 'wrap',
          justifyContent: 'space-between'
        }}
      >
        <Portrait group={victim} amount={hit.before} />
        <Chip
          size="small"
          variant="outlined"
          color={hit.jump ? 'warning' : 'info'}
          label={
            hit.jump
              ? t('SIM_JUMP', hit.jump)
              : t(
                  'SIM_SHARE',
                  hit.assigned.toLocaleString(),
                  share.toLocaleString(undefined, { maximumFractionDigits: 2 })
                )
          }
        />
      </Box>
      {hit.jump > 0 && (
        <Typography variant="body2" color="warning.main" sx={{ mt: 1 }}>
          {t(
            'SIM_CARRY',
            hit.transferredFrom.toLocaleString(),
            (hit.transferredFrom - hit.attack).toLocaleString(),
            hit.attack.toLocaleString()
          )}
        </Typography>
      )}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit,minmax(95px,1fr))',
          gap: 1,
          mt: 2
        }}
      >
        {Object.entries({
          INCOMING: hit.attack,
          ABSORBED: hit.absorbed,
          HULL_DAMAGE: hit.damage,
          CASUALTIES: hit.kills
        }).map(([key, value]) => (
          <Box key={key}>
            <Typography variant="caption" color="text.secondary">
              {t('SIM_' + key)}
            </Typography>
            <Typography
              sx={{ fontWeight: 600 }}
              color={key === 'CASUALTIES' && value ? 'error.main' : undefined}
            >
              {value.toLocaleString()}
            </Typography>
          </Box>
        ))}
      </Box>
      <Box
        sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap', mt: 1.5 }}
      >
        <Typography variant="body2" color={hit.survivors ? 'text.primary' : 'error.main'}>
          {hit.survivors
            ? t('SIM_REMAINING', hit.survivors.toLocaleString(), hit.before.toLocaleString())
            : t('SIM_WIPED')}
        </Typography>
        {hit.kills > 0 && (
          <Typography variant="body2" color="success.main">
            {t('SIM_CREDIT', shooter, (hit.kills * victim.unit.cost).toLocaleString())}
          </Typography>
        )}
      </Box>
      <Box sx={{ height: 5, bgcolor: 'action.disabledBackground', borderRadius: 1, my: 1 }}>
        <Box
          sx={{
            height: '100%',
            bgcolor: 'success.main',
            borderRadius: 1,
            width: (100 * hit.survivors) / hit.before + '%'
          }}
        />
      </Box>
      {damaged && (
        <Typography variant="body2" color="text.secondary">
          {t('SIM_FRONT', hit.shield, victim.unit.shield, hit.health, victim.unit.health)}
        </Typography>
      )}
      {hit.excess > 0 && (
        <Typography variant="body2" color="warning.main">
          {t('SIM_EXCESS', hit.excess.toLocaleString())}
        </Typography>
      )}
    </Box>
  )
}

export default function VolleyCards({ hits, stacks }: { hits: Volley[]; stacks: Group[] }) {
  const { translate: t } = useTranslations()
  const shots = new Map<number, Volley[]>()
  for (const hit of hits) {
    const group = shots.get(hit.shot) ?? []
    group.push(hit)
    shots.set(hit.shot, group)
  }
  return (
    <Stack spacing={2} sx={{ mt: 2 }}>
      {[...shots].map(([shot, targets]) => {
        const first = targets[0]
        const shooter = stacks[first.attacker]
        return (
          <Paper variant="outlined" key={shot} sx={{ overflow: 'hidden', borderRadius: 2 }}>
            <Box sx={{ p: 2, bgcolor: 'action.hover', borderLeft: 4, borderColor: 'primary.main' }}>
              <Typography variant="overline" color="primary.main">
                {t('SIM_VOLLEY_NUM', shot)}
              </Typography>
              <Box
                sx={{
                  display: 'flex',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 2
                }}
              >
                <Portrait group={shooter} amount={first.firing} />
                <Box>
                  <Typography variant="caption" color="text.secondary">
                    {t('SIM_POWER')}
                  </Typography>
                  <Typography variant="h6">
                    {(first.firing * shooter.unit.attack).toLocaleString()}
                  </Typography>
                  <Typography variant="body2">
                    {first.firing.toLocaleString()} × {shooter.unit.attack.toLocaleString()}
                    {shooter.unit.piercing && ' · ' + t('SIM_piercing')}
                  </Typography>
                </Box>
              </Box>
            </Box>
            <Typography variant="overline" sx={{ display: 'block', px: 2, py: 0.5 }}>
              {t('SIM_TARGETS')}
            </Typography>
            {targets.map((h, i) => (
              <Target key={i} hit={h} victim={stacks[h.victim]} shooter={shooter.player} />
            ))}
          </Paper>
        )
      })}
    </Stack>
  )
}
