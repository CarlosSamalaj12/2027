import { Link } from 'react-router-dom';
import {
  Clock,
  Medal,
  MousePointerClick,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
  Tv,
  UserMinus,
  Users,
  Wifi,
} from 'lucide-react';
import { EmptyState } from '../../../components/EmptyState.jsx';
import { LeaderboardList } from '../../leaderboard/components/LeaderboardList.jsx';
import { MaxPlayersControl } from './MaxPlayersControl.jsx';

function StatCard({ icon: Icon, label, value, sub = null, accent = 'text-gold-300' }) {
  return (
    <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">{label}</p>
        <Icon size={16} className={accent} aria-hidden="true" />
      </div>
      <p className="mt-2 font-sans text-[1.85rem] font-extrabold leading-none text-cream-50 tabular-nums">{value}</p>
      {sub ? <p className="mt-1 text-[11px] text-cream-400">{sub}</p> : null}
    </div>
  );
}

const ROUND_BADGES = {
  waiting: {
    label: 'Sala de espera',
    dot: 'bg-gold-400',
    desc: 'Los invitados registrados esperan en la sala hasta que pulses «Iniciar partida (5s)».',
  },
  countdown: {
    label: 'Cuenta regresiva (5s)',
    dot: 'bg-gold-300 animate-ping',
    desc: 'Todos los celulares y la pantalla TV están mostrando el conteo 5 → 1.',
  },
  playing: {
    label: 'Partida en curso',
    dot: 'bg-success',
    desc: 'Los tableros están desbloqueados y los invitados ya están armando las obras.',
  },
};

/**
 * Centro de control de la partida: estado de ronda, botón de inicio 5s,
 * detección de conectados en vivo y limpieza de jugadores acumulados.
 */
export function GameControlPanel({
  config,
  stats,
  leaderboard,
  busy,
  onSetMaxPlayers,
  onStartRound,
  onReset,
  onCleanupInactive,
  onClearAllPlayers,
  onRefresh,
}) {
  const target = Number(config.targetPuzzles || 0);
  const totalRegistered = stats?.players ?? 0;
  const onlinePlayers = stats?.onlinePlayers ?? 0;
  const inactivePlayers = stats?.inactivePlayers ?? Math.max(0, totalRegistered - onlinePlayers);
  const round = stats?.round || config.round || { status: 'waiting' };
  const roundStatus = round.status || 'waiting';
  const roundMeta = ROUND_BADGES[roundStatus] || ROUND_BADGES.waiting;
  const top = leaderboard?.top || [];

  const isStarting = busy === 'start';
  const isResetting = busy === 'reset';
  const isCleaning = busy === 'cleanupInactive';
  const isClearingAll = busy === 'clearAll';
  const isRefreshing = busy === 'refresh';

  const handleReset = () => {
    const ok = window.confirm(
      '¿Reiniciar a sala de espera? Se borrarán el avance y el ganador actual, y todos los invitados volverán a la pantalla de espera hasta que inicies la siguiente ronda.',
    );
    if (ok) onReset();
  };

  const handleCleanupInactive = () => {
    const ok = window.confirm(
      `Se eliminarán ${inactivePlayers} ${inactivePlayers === 1 ? 'jugador desconectado' : 'jugadores desconectados'} y se conservarán los ${onlinePlayers} conectados ahora en sala. ¿Continuar?`,
    );
    if (ok) onCleanupInactive();
  };

  const handleClearAll = () => {
    const ok = window.confirm(
      '¿Vaciar TODOS los jugadores? Se borrará toda la lista registrada, se cerrarán las sesiones actuales y todos los invitados deberán escribir su nombre de nuevo.',
    );
    if (ok) onClearAllPlayers();
  };

  return (
    <div className="space-y-5">
      {/* Control principal de ronda: Sala de espera -> Iniciar 5s -> En curso */}
      <section className="glass-panel rounded-[24px] border-gold-400/30 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Control de ronda</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h3 className="font-display text-[2rem] font-semibold leading-none text-cream-50">
                {roundMeta.label}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-ink-950/60 px-2.5 py-1 text-[11px] font-semibold text-gold-200">
                <span className={`h-2 w-2 rounded-full ${roundMeta.dot}`} aria-hidden="true" />
                {onlinePlayers} {onlinePlayers === 1 ? 'conectado' : 'conectados'} en sala
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream-300">
              {roundMeta.desc}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing || Boolean(busy)}
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              <RefreshCw size={14} className={isRefreshing ? 'animate-spin' : ''} aria-hidden="true" />
              Actualizar
            </button>
            <Link
              to="/tv"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              <Tv size={14} aria-hidden="true" />
              Abrir pantalla TV
            </Link>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onStartRound}
            disabled={Boolean(busy) || roundStatus === 'countdown'}
            className="btn-primary !min-h-[48px] !px-5 !text-sm"
          >
            {roundStatus === 'countdown' ? (
              <Clock size={17} className="animate-pulse" aria-hidden="true" />
            ) : (
              <Play size={17} aria-hidden="true" />
            )}
            {isStarting
              ? 'Iniciando…'
              : roundStatus === 'countdown'
                ? 'Contando 5 segundos…'
                : roundStatus === 'playing' && !config.winner
                  ? 'Relanzar cuenta regresiva (5s)'
                  : 'Iniciar partida (5s)'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            disabled={Boolean(busy)}
            className="btn-secondary !min-h-[48px] !px-4 !text-sm"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {isResetting ? 'Reiniciando…' : 'Reiniciar a sala de espera'}
          </button>
        </div>

        <MaxPlayersControl
          maxPlayers={stats?.maxPlayers ?? 0}
          seatsUsed={stats?.seatsUsed ?? 0}
          busy={Boolean(busy)}
          onSave={onSetMaxPlayers}
        />
      </section>

      {/* Métricas en vivo */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <StatCard
            icon={Wifi}
            label="Conectados ahora"
            value={onlinePlayers}
            sub="Activos en tiempo real"
            accent="text-success"
          />
          <StatCard
            icon={Users}
            label="Registrados"
            value={totalRegistered}
            sub={inactivePlayers > 0 ? `${inactivePlayers} desconectados` : 'Todos conectados'}
          />
          <StatCard
            icon={Medal}
            label="Finalistas"
            value={stats?.finishedPlayers ?? 0}
            accent="text-gold-300"
          />
          <StatCard
            icon={MousePointerClick}
            label="Clics promo"
            value={stats?.totalClicks ?? 0}
            accent="text-gold-400"
          />
        </div>

        <div
          className={`mt-3 flex flex-col gap-3 rounded-2xl border px-4 py-4 sm:flex-row sm:items-center sm:justify-between ${
            config.winner
              ? 'border-gold-400/35 bg-gold-500/10'
              : 'border-cream-50/8 bg-ink-950/35'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                config.winner
                  ? 'border-gold-300/60 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900'
                  : 'border-gold-500/25 bg-gold-500/10 text-gold-300'
              }`}
            >
              <Trophy size={21} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream-400">Ganador actual</p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-tight text-cream-50">
                {stats?.winner?.displayName || config.winner?.displayName || 'Aún sin ganador'}
              </p>
            </div>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Meta</p>
            <p className="mt-0.5 text-sm font-semibold text-cream-100">
              {target} {target === 1 ? 'rompecabezas' : 'rompecabezas'} para ganar
            </p>
          </div>
        </div>
      </section>

      {/* Ranking / Invitados activos */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="eyebrow">En directo</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              {roundStatus === 'waiting' ? 'Invitados conectados en sala' : 'Ranking de invitados'}
            </h3>
          </div>
          <span className="text-[11px] text-cream-400">Punto verde = conectado ahora</span>
        </div>

        {top.length === 0 ? (
          <EmptyState
            icon={Users}
            title={
              roundStatus === 'waiting'
                ? 'Esperando invitados conectados'
                : 'Todavía no hay invitados activos'
            }
            description="Comparte la invitación o proyecta /tv para que entren desde su celular. Aparecerán aquí en vivo al conectarse."
          />
        ) : (
          <LeaderboardList
            entries={top.slice(0, 20)}
            targetPuzzles={target}
            emptyText="Sin invitados conectados en este momento."
          />
        )}
      </section>

      {/* Limpieza de jugadores acumulados */}
      <section className="rounded-[24px] border border-danger/20 bg-danger/[0.04] p-4 sm:p-6">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-danger">Depuración de jugadores</p>
        <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
          Limpiar usuarios acumulados
        </h3>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream-300">
          Evita que se acumulen registros de pruebas o de invitados que ya cerraron su navegador. Puedes borrar solo los desconectados o vaciar toda la lista para que todos vuelvan a registrarse.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleCleanupInactive}
            disabled={Boolean(busy) || inactivePlayers === 0}
            className="btn-secondary !min-h-[44px] !px-4 !text-sm"
          >
            <UserMinus size={16} aria-hidden="true" />
            {isCleaning
              ? 'Limpiando…'
              : `Limpiar inactivos (${inactivePlayers})`}
          </button>

          <button
            type="button"
            onClick={handleClearAll}
            disabled={Boolean(busy) || totalRegistered === 0}
            className="btn-danger !min-h-[44px] !px-4 !text-sm"
          >
            <Trash2 size={16} aria-hidden="true" />
            {isClearingAll ? 'Vaciando…' : `Vaciar todos (${totalRegistered})`}
          </button>
        </div>
      </section>
    </div>
  );
}
