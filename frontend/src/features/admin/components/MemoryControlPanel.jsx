import { useRef } from 'react';
import { Link } from 'react-router-dom';
import {
  Brain,
  Clock,
  ImagePlus,
  LoaderCircle,
  Medal,
  Play,
  RefreshCw,
  RotateCcw,
  Trash2,
  Trophy,
  Tv,
  Users,
  Wifi,
} from 'lucide-react';
import { assetUrl } from '../../../services/api.js';
import { EmptyState } from '../../../components/EmptyState.jsx';
import { LeaderboardList } from '../../leaderboard/components/LeaderboardList.jsx';
import { MEMORY_DIFFICULTIES, formatTimer } from '../../memory/utils/memoryDeck.js';
import { MaxPlayersControl } from './MaxPlayersControl.jsx';

const ROUND_META = {
  waiting: {
    label: 'Sala de espera',
    dot: 'bg-gold-400',
    desc: 'Los invitados en /memory esperan hasta que pulses «Iniciar Memoria (5s)».',
  },
  countdown: {
    label: 'Cuenta regresiva (5s)',
    dot: 'bg-gold-300 animate-ping',
    desc: 'Todos los dispositivos están contando 5 → 1 para abrir las cartas.',
  },
  playing: {
    label: 'Partida en curso',
    dot: 'bg-success',
    desc: 'Los invitados están buscando parejas en vivo.',
  },
};

export function MemoryControlPanel({
  memory,
  busy,
  onSetDifficulty,
  onSetMaxPlayers,
  onStartRound,
  onReset,
  onUploadCards,
  onDeleteCard,
  onRefresh,
}) {
  const fileInputRef = useRef(null);
  if (!memory) return null;
  const { game, stats, leaderboard } = memory;
  const roundStatus = game?.round?.status || 'waiting';
  const meta = ROUND_META[roundStatus] || ROUND_META.waiting;
  const top = leaderboard?.top || [];
  const cards = Array.isArray(game?.cards) ? game.cards : [];
  const remainingSlots = Math.max(0, 12 - cards.length);
  const onlinePlayers = stats?.onlinePlayers ?? 0;

  const handleFilesSelected = (event) => {
    const selected = event.target.files;
    if (selected && selected.length > 0) {
      onUploadCards?.(selected);
    }
    event.target.value = '';
  };

  return (
    <div className="space-y-5">
      {/* Control de ronda de Memoria */}
      <section className="glass-panel rounded-[24px] border-gold-400/30 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <Brain size={13} aria-hidden="true" />
              Sala II · Memoria (Memotest)
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <h3 className="font-display text-[2rem] font-semibold leading-none text-cream-50">
                {meta.label}
              </h3>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-gold-400/30 bg-ink-950/60 px-2.5 py-1 text-[11px] font-semibold text-gold-200">
                <span className={`h-2 w-2 rounded-full ${meta.dot}`} aria-hidden="true" />
                {onlinePlayers} {onlinePlayers === 1 ? 'conectado' : 'conectados'}
              </span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-cream-300">{meta.desc}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onRefresh}
              disabled={Boolean(busy)}
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              <RefreshCw size={14} className={busy === 'refresh' ? 'animate-spin' : ''} aria-hidden="true" />
              Actualizar
            </button>
            <Link
              to="/tv?game=memory"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              <Tv size={14} aria-hidden="true" />
              Pantalla TV Memoria
            </Link>
          </div>
        </div>

        {/* Selector de dificultad */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-cream-400">
            Dificultad del tablero
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.values(MEMORY_DIFFICULTIES).map((item) => {
              const active = game.difficulty === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={Boolean(busy)}
                  aria-pressed={active}
                  onClick={() => {
                    if (!active) onSetDifficulty(item.key);
                  }}
                  className={`rounded-xl border px-4 py-2.5 text-left transition ${
                    active
                      ? 'border-gold-300/75 bg-gold-500/20 text-cream-50'
                      : 'border-cream-50/10 bg-ink-950/45 text-cream-300 hover:border-gold-400/40'
                  }`}
                >
                  <span className="block text-xs font-bold">{item.label}</span>
                  <span className="block text-[11px] opacity-80">
                    {item.cols}×{item.rows} · {item.totalPairs} parejas
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-5 flex flex-wrap items-center gap-3">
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
            {busy === 'memoryStart'
              ? 'Iniciando…'
              : roundStatus === 'countdown'
                ? 'Contando 5 segundos…'
                : 'Iniciar Memoria (5s)'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Reiniciar la sala de Memoria y regresar a todos a la sala de espera?')) {
                onReset();
              }
            }}
            disabled={Boolean(busy)}
            className="btn-secondary !min-h-[48px] !px-4 !text-sm"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {busy === 'memoryReset' ? 'Reiniciando…' : 'Reiniciar a sala de espera'}
          </button>
        </div>

        <MaxPlayersControl
          maxPlayers={game.maxPlayers ?? 0}
          seatsUsed={game.seatsUsed ?? 0}
          busy={Boolean(busy)}
          onSave={onSetMaxPlayers}
        />
      </section>

      {/* Fotos personalizadas de las tarjetas (subida múltiple) */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Tarjetas personalizadas</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              Fotos del Memotest ({cards.length}/12)
            </h3>
            <p className="mt-2 max-w-2xl text-xs leading-relaxed text-cream-300 sm:text-sm">
              Sube 1 foto por cada pareja (puedes elegir varias fotos a la vez). Esta dificultad usa{' '}
              <strong className="text-gold-200">{game.totalPairs} parejas</strong>; si subes menos, las faltantes usan las reliquias del museo automáticamente.
            </p>
            <p className="mt-1.5 text-[11px] text-gold-200/90">
              Medida recomendada: <strong>600 × 800 px</strong> (proporción vertical <strong>3:4</strong>, mín. 300×400 px, JPG/PNG/WebP/AVIF máx. 8 MB). Se recortan y optimizan solas a WebP.
            </p>
          </div>

          <div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              multiple
              onChange={handleFilesSelected}
              className="hidden"
            />
            <button
              type="button"
              disabled={Boolean(busy) || remainingSlots === 0}
              onClick={() => fileInputRef.current?.click()}
              className="btn-primary !min-h-[44px] !px-4 !text-sm"
            >
              {busy === 'memoryCards' ? (
                <LoaderCircle size={16} className="animate-spin" aria-hidden="true" />
              ) : (
                <ImagePlus size={16} aria-hidden="true" />
              )}
              {busy === 'memoryCards'
                ? 'Optimizando fotos…'
                : remainingSlots === 0
                  ? 'Máximo 12 fotos'
                  : `Subir fotos (hasta ${remainingSlots})`}
            </button>
          </div>
        </div>

        {cards.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-gold-500/25 bg-ink-950/35 px-4 py-6 text-center text-xs text-cream-300">
            Aún no has subido fotos personalizadas. Actualmente se muestran los 12 íconos dorados del museo.
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-6">
            {cards.map((card, index) => (
              <div
                key={card.id}
                className="group relative overflow-hidden rounded-xl border border-gold-400/35 bg-ink-950/70"
              >
                <div className="aspect-[3/4] w-full overflow-hidden">
                  <img
                    src={assetUrl(card.imageUrl)}
                    alt={card.title}
                    loading="lazy"
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="absolute left-1.5 top-1.5 rounded-full bg-ink-950/80 px-1.5 py-0.5 text-[10px] font-bold text-gold-200">
                  #{index + 1}
                </span>
                <button
                  type="button"
                  disabled={Boolean(busy)}
                  onClick={() => {
                    if (window.confirm(`¿Eliminar la foto «${card.title}»?`)) {
                      onDeleteCard?.(card.id);
                    }
                  }}
                  aria-label={`Eliminar foto ${card.title}`}
                  className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-ink-950/85 text-danger transition hover:bg-danger hover:text-ink-950"
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
                <p className="truncate px-2 py-1.5 text-center text-[10px] font-semibold text-cream-200">
                  {card.title}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Métricas y ganador de Memoria */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-4 py-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Conectados</p>
              <Wifi size={15} className="text-success" aria-hidden="true" />
            </div>
            <p className="mt-2 font-sans text-[1.85rem] font-extrabold leading-none text-cream-50 tabular-nums">
              {onlinePlayers}
            </p>
          </div>
          <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-4 py-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Parejas meta</p>
              <Brain size={15} className="text-gold-300" aria-hidden="true" />
            </div>
            <p className="mt-2 font-sans text-[1.85rem] font-extrabold leading-none text-cream-50 tabular-nums">
              {game.totalPairs}
            </p>
          </div>
          <div className="rounded-2xl border border-cream-50/8 bg-ink-950/40 px-4 py-3.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Finalistas</p>
              <Medal size={15} className="text-gold-400" aria-hidden="true" />
            </div>
            <p className="mt-2 font-sans text-[1.85rem] font-extrabold leading-none text-cream-50 tabular-nums">
              {stats?.finishedPlayers ?? 0}
            </p>
          </div>
        </div>

        <div
          className={`mt-3 flex flex-col gap-3 rounded-2xl border px-4 py-4 sm:flex-row sm:items-center sm:justify-between ${
            game.winner ? 'border-gold-400/35 bg-gold-500/10' : 'border-cream-50/8 bg-ink-950/35'
          }`}
        >
          <div className="flex items-center gap-3">
            <span
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full border ${
                game.winner
                  ? 'border-gold-300/60 bg-gradient-to-br from-gold-200 to-gold-500 text-ink-900'
                  : 'border-gold-500/25 bg-gold-500/10 text-gold-300'
              }`}
            >
              <Trophy size={21} aria-hidden="true" />
            </span>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-cream-400">
                Ganador de Memoria
              </p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-tight text-cream-50">
                {game.winner?.displayName || 'Aún sin ganador'}
              </p>
            </div>
          </div>
          {game.winner ? (
            <p className="text-xs font-semibold text-gold-200">
              {formatTimer(game.winner.elapsedMs)} · {game.winner.moves} movimientos
            </p>
          ) : null}
        </div>
      </section>

      {/* Ranking en vivo de Memoria */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <p className="eyebrow">En directo</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              {roundStatus === 'waiting' ? 'Invitados conectados' : 'Progreso en Memoria'}
            </h3>
          </div>
        </div>

        {top.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Esperando invitados en Memoria"
            description="Los invitados pueden elegir «2. Memoria» desde el menú principal y aparecerán aquí en tiempo real."
          />
        ) : (
          <LeaderboardList
            entries={top.slice(0, 20)}
            targetPuzzles={game.totalPairs}
            emptyText="Sin jugadores activos en Memoria."
          />
        )}
      </section>
    </div>
  );
}
