import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Grid2x2,
  Medal,
  PenLine,
  Play,
  RefreshCw,
  RotateCcw,
  Save,
  Trophy,
  Tv,
  Users,
  Wifi,
} from 'lucide-react';
import { EmptyState } from '../../../components/EmptyState.jsx';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { LeaderboardList } from '../../leaderboard/components/LeaderboardList.jsx';
import {
  MIN_CUSTOM_WORDS,
  MIN_WORD_LENGTH,
  WORDSEARCH_SIZES,
  WORDSEARCH_THEMES,
  parseAndValidateCustomWords,
} from '../../wordsearch/utils/wordsearchEngine.js';
import { formatTimer } from '../../memory/utils/memoryDeck.js';
import { MaxPlayersControl } from './MaxPlayersControl.jsx';

const ROUND_META = {
  waiting: {
    label: 'Sala de espera',
    dot: 'bg-gold-400',
    desc: 'Los invitados en /wordsearch esperan hasta que pulses «Iniciar Sopa (5s)».',
  },
  countdown: {
    label: 'Cuenta regresiva (5s)',
    dot: 'bg-gold-300 animate-ping',
    desc: 'Todos los dispositivos están contando 5 → 1 para mostrar la sopa de letras.',
  },
  playing: {
    label: 'Partida en curso',
    dot: 'bg-success',
    desc: 'Los invitados están buscando las palabras en vivo.',
  },
};

const HOTEL_SAMPLE_WORDS = 'JARDINES\nLAGO\nMUSEO\nPINTURA\nNOCHE\nGALERIA\nMARCO\nHOTEL';

export function WordSearchControlPanel({
  wordsearch,
  busy,
  onUpdateSettings,
  onSetMaxPlayers,
  onStartRound,
  onReset,
  onRefresh,
}) {
  const game = wordsearch?.game || null;
  const stats = wordsearch?.stats || null;
  const leaderboard = wordsearch?.leaderboard || null;

  const [editingCustom, setEditingCustom] = useState(game?.theme === 'custom');
  const [draftSize, setDraftSize] = useState(Number(game?.gridSize || 10));
  const [rawCustomText, setRawCustomText] = useState(() =>
    Array.isArray(game?.customWords) && game.customWords.length > 0
      ? game.customWords.join('\n')
      : '',
  );

  // Sincroniza tamaño si cambia desde el servidor (sin borrar lo que el admin está escribiendo)
  useEffect(() => {
    if (game?.gridSize) setDraftSize(Number(game.gridSize));
  }, [game?.gridSize]);

  useEffect(() => {
    if (game?.theme === 'custom') setEditingCustom(true);
    if (Array.isArray(game?.customWords) && game.customWords.length > 0 && !rawCustomText) {
      setRawCustomText(game.customWords.join('\n'));
    }
  }, [game?.theme, game?.customWords]); // eslint-disable-line react-hooks/exhaustive-deps

  const validation = useMemo(
    () => parseAndValidateCustomWords(rawCustomText, draftSize),
    [rawCustomText, draftSize],
  );

  if (!wordsearch || !game) return null;

  const roundStatus = game?.round?.status || 'waiting';
  const meta = ROUND_META[roundStatus] || ROUND_META.waiting;
  const top = leaderboard?.top || [];
  const onlinePlayers = stats?.onlinePlayers ?? 0;

  const handleThemeClick = (themeKey) => {
    if (themeKey === 'custom') {
      setEditingCustom(true);
      if (!rawCustomText.trim() && Array.isArray(game.customWords) && game.customWords.length > 0) {
        setRawCustomText(game.customWords.join('\n'));
      }
      return;
    }
    setEditingCustom(false);
    if (game.theme !== themeKey) {
      onUpdateSettings({ theme: themeKey, gridSize: draftSize });
    }
  };

  const handleSizeClick = (size) => {
    setDraftSize(size);
    if (!editingCustom && Number(game.gridSize) !== size) {
      onUpdateSettings({ theme: game.theme, gridSize: size });
    }
  };

  const handleSaveCustomWords = () => {
    if (!validation.canSubmit) return;
    onUpdateSettings({
      theme: 'custom',
      gridSize: draftSize,
      customWords: validation.validWords,
    });
  };

  return (
    <div className="space-y-5">
      <section className="glass-panel rounded-[24px] border-gold-400/30 p-4 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow flex items-center gap-1.5">
              <Grid2x2 size={13} aria-hidden="true" />
              Sala III · Sopa de Letras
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
              to="/tv?game=wordsearch"
              target="_blank"
              rel="noopener noreferrer"
              className="btn-secondary !min-h-[40px] !px-3.5 !py-1.5 !text-xs"
            >
              <Tv size={14} aria-hidden="true" />
              Pantalla TV Sopa
            </Link>
          </div>
        </div>

        {/* Selector de tamaño */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-cream-400">
            Tamaño de cuadrícula (define el máximo de letras por palabra)
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.values(WORDSEARCH_SIZES).map((item) => {
              const active = Number(draftSize) === item.size;
              return (
                <button
                  key={item.size}
                  type="button"
                  disabled={Boolean(busy)}
                  aria-pressed={active}
                  onClick={() => handleSizeClick(item.size)}
                  className={`rounded-xl border px-4 py-2 text-left transition ${
                    active
                      ? 'border-gold-300/75 bg-gold-500/20 text-cream-50'
                      : 'border-cream-50/10 bg-ink-950/45 text-cream-300 hover:border-gold-400/40'
                  }`}
                >
                  <span className="block text-xs font-bold">{item.label}</span>
                  <span className="block text-[10px] opacity-80">
                    3–{item.size} letras · máx. {item.maxCustomWords} palabras
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selector de tema + modo Personalizado */}
        <div className="mt-4">
          <p className="mb-2 text-[11px] font-bold uppercase tracking-[0.16em] text-cream-400">
            Tema o palabras personalizadas
          </p>
          <div className="flex flex-wrap gap-2">
            {Object.values(WORDSEARCH_THEMES).map((item) => {
              const active = !editingCustom && game.theme === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={Boolean(busy)}
                  aria-pressed={active}
                  onClick={() => handleThemeClick(item.key)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                    active
                      ? 'border-gold-300/75 bg-gold-500/20 text-cream-50'
                      : 'border-cream-50/10 bg-ink-950/45 text-cream-300 hover:border-gold-400/40'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              disabled={Boolean(busy)}
              aria-pressed={editingCustom}
              onClick={() => handleThemeClick('custom')}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                editingCustom
                  ? 'border-gold-300/80 bg-gold-500/25 text-gold-100'
                  : 'border-gold-400/30 bg-ink-950/45 text-gold-200 hover:border-gold-300/60'
              }`}
            >
              <PenLine size={13} aria-hidden="true" />
              Mis palabras (Personalizado)
            </button>
          </div>
        </div>

        {/* Editor de palabras personalizadas con validación de longitud en tiempo real */}
        {editingCustom ? (
          <div className="mt-4 rounded-2xl border border-gold-400/30 bg-ink-950/55 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-gold-300">
                  Escribe tus palabras personalizadas
                </p>
                <p className="mt-0.5 text-[11px] text-cream-300">
                  Una palabra por línea o separadas por coma. Restricciones para{' '}
                  <strong className="text-gold-200">
                    {draftSize}×{draftSize}
                  </strong>
                  : entre <strong className="text-cream-50">{MIN_WORD_LENGTH} y {validation.maxLen} letras</strong> por palabra, y de{' '}
                  <strong className="text-cream-50">{MIN_CUSTOM_WORDS} a {validation.maxCount} palabras</strong>. Se permite Ñ (las tildes se normalizan).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRawCustomText(HOTEL_SAMPLE_WORDS)}
                className="btn-ghost !min-h-[32px] !px-2.5 !py-1 !text-[11px] text-gold-300"
              >
                Cargar ejemplo
              </button>
            </div>

            <textarea
              rows={5}
              value={rawCustomText}
              disabled={Boolean(busy)}
              onChange={(e) => setRawCustomText(e.target.value)}
              placeholder={'JARDINES\nLAGO\nMUSEO\nPINTURA\nNOCHE\nGALERIA'}
              aria-label="Lista de palabras personalizadas para la sopa de letras"
              className="field mt-3 font-mono text-sm uppercase tracking-[0.08em]"
            />

            {/* Validación visual por cada palabra escrita */}
            {validation.items.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {validation.items.map((item, idx) => {
                  const isOk = item.status === 'ok';
                  const isDup = item.status === 'duplicate';
                  return (
                    <span
                      key={`${item.word}-${idx}`}
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                        isOk
                          ? 'border-success/40 bg-success/10 text-cream-100'
                          : isDup
                            ? 'border-gold-400/35 bg-gold-500/10 text-gold-200'
                            : 'border-danger/60 bg-danger/15 text-danger'
                      }`}
                    >
                      {isOk ? (
                        <Check size={12} className="text-success" aria-hidden="true" />
                      ) : (
                        <AlertCircle size={12} aria-hidden="true" />
                      )}
                      <span>{item.word}</span>
                      <span className="text-[10px] opacity-80">
                        {isOk ? `${item.word.length}/${validation.maxLen}` : item.reason}
                      </span>
                    </span>
                  );
                })}
              </div>
            ) : null}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-cream-400">
              <span>
                Palabras válidas:{' '}
                <strong
                  className={
                    validation.validWords.length >= MIN_CUSTOM_WORDS &&
                    validation.validWords.length <= validation.maxCount
                      ? 'text-success'
                      : 'text-gold-200'
                  }
                >
                  {validation.validWords.length} / {validation.maxCount}
                </strong>
              </span>
              <span>Tamaño activo al guardar: {draftSize}×{draftSize}</span>
            </div>

            {validation.summaryError ? (
              <InlineNotice type="error" className="mt-3">
                {validation.summaryError}
              </InlineNotice>
            ) : null}

            <button
              type="button"
              onClick={handleSaveCustomWords}
              disabled={Boolean(busy) || !validation.canSubmit}
              className="btn-primary mt-3.5 !min-h-[44px] !px-4 !text-sm"
            >
              <Save size={15} aria-hidden="true" />
              {busy === 'wsSettings'
                ? 'Guardando tablero…'
                : `Guardar ${validation.validWords.length} palabras y mezclar`}
            </button>
          </div>
        ) : null}

        {/* Vista rápida de palabras activas actualmente en el tablero */}
        {Array.isArray(game.words) && game.words.length > 0 ? (
          <div className="mt-4 rounded-2xl border border-cream-50/8 bg-ink-950/35 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">
              Palabras activas en esta ronda ({game.themeLabel} · {game.gridSize}×{game.gridSize})
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {game.words.map((w) => (
                <span
                  key={w}
                  className="rounded-full border border-gold-400/25 bg-ink-900/70 px-2.5 py-0.5 text-[11px] font-semibold tracking-[0.06em] text-gold-200"
                >
                  {w}
                </span>
              ))}
            </div>
          </div>
        ) : null}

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
            {busy === 'wsStart'
              ? 'Iniciando…'
              : roundStatus === 'countdown'
                ? 'Contando 5 segundos…'
                : 'Iniciar Sopa (5s)'}
          </button>

          <button
            type="button"
            onClick={() => {
              if (window.confirm('¿Mezclar un tablero nuevo y regresar a todos a la sala de espera?')) {
                onReset();
              }
            }}
            disabled={Boolean(busy)}
            className="btn-secondary !min-h-[48px] !px-4 !text-sm"
          >
            <RotateCcw size={16} aria-hidden="true" />
            {busy === 'wsReset' ? 'Reiniciando…' : 'Mezclar / Sala de espera'}
          </button>
        </div>

        <MaxPlayersControl
          maxPlayers={game.maxPlayers ?? 0}
          seatsUsed={game.seatsUsed ?? 0}
          busy={Boolean(busy)}
          onSave={onSetMaxPlayers}
        />
      </section>

      {/* Métricas y ganador */}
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
              <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-cream-400">Palabras</p>
              <Grid2x2 size={15} className="text-gold-300" aria-hidden="true" />
            </div>
            <p className="mt-2 font-sans text-[1.85rem] font-extrabold leading-none text-cream-50 tabular-nums">
              {game.wordCount}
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
                Ganador de Sopa de Letras
              </p>
              <p className="mt-0.5 font-display text-2xl font-semibold leading-tight text-cream-50">
                {game.winner?.displayName || 'Aún sin ganador'}
              </p>
            </div>
          </div>
          {game.winner ? (
            <p className="text-xs font-semibold text-gold-200">
              {formatTimer(game.winner.elapsedMs)} · {game.winner.hintsUsed} pistas
            </p>
          ) : null}
        </div>
      </section>

      {/* Ranking en vivo */}
      <section className="glass-panel rounded-[24px] p-4 sm:p-6">
        <div className="mb-4 flex items-end justify-between gap-2">
          <div>
            <p className="eyebrow">En directo</p>
            <h3 className="mt-1 font-display text-[2rem] font-semibold leading-none text-cream-50">
              {roundStatus === 'waiting' ? 'Invitados conectados' : 'Progreso en Sopa de Letras'}
            </h3>
          </div>
        </div>

        {top.length === 0 ? (
          <EmptyState
            icon={Users}
            title="Esperando invitados en Sopa de Letras"
            description="Los invitados pueden elegir «3. Sopa de Letras» desde el menú principal y aparecerán aquí en tiempo real."
          />
        ) : (
          <LeaderboardList
            entries={top.slice(0, 20)}
            targetPuzzles={game.wordCount}
            emptyText="Sin jugadores activos en Sopa de Letras."
          />
        )}
      </section>
    </div>
  );
}
