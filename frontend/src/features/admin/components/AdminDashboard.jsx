import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Brain, ExternalLink, Frame, Grid2x2, LogOut, Megaphone, QrCode, SlidersHorizontal, Tv } from 'lucide-react';
import { BrandMark } from '../../../components/BrandMark.jsx';
import { InlineNotice } from '../../../components/InlineNotice.jsx';
import { BrandingPanel } from './BrandingPanel.jsx';
import { GameSettingsPanel } from './GameSettingsPanel.jsx';
import { PuzzleManager } from './PuzzleManager.jsx';
import { PromoPanel } from './PromoPanel.jsx';
import { GameControlPanel } from './GameControlPanel.jsx';
import { MemoryControlPanel } from './MemoryControlPanel.jsx';
import { WordSearchControlPanel } from './WordSearchControlPanel.jsx';
import { QrShareModal } from './QrShareModal.jsx';

function configPayload(config, overrides = {}) {
  return {
    eventName: config.eventName,
    eventSubtitle: config.eventSubtitle || '',
    promoTitle: config.promoTitle,
    promoText: config.promoText || '',
    promoLinks: (config.promoLinks || []).map(({ id, label, description, url }) => ({
      id,
      label,
      description: description || '',
      url,
    })),
    ...overrides,
  };
}

const TABS = [
  { key: 'general', label: 'Marca y meta', icon: SlidersHorizontal },
  { key: 'puzzles', label: 'Obras', icon: Frame },
  { key: 'promo', label: 'Publicidad', icon: Megaphone },
  { key: 'game', label: 'Rompecabezas', icon: Activity },
  { key: 'memory', label: 'Memoria', icon: Brain },
  { key: 'wordsearch', label: 'Sopa de Letras', icon: Grid2x2 },
];

/**
 * Panel del anfitrión: marca, meta, obras WebP, publicidad y control de la partida.
 */
export function AdminDashboard({ admin }) {
  const { config, puzzles, stats, leaderboard, memory, wordsearch } = admin.data;
  const [tab, setTab] = useState('general');
  const [qrOpen, setQrOpen] = useState(false);

  const hasProgress = Boolean(stats?.progressPlayers > 0 || config.winner);

  const tabs = useMemo(
    () =>
      TABS.map((item) => ({
        ...item,
        count:
          item.key === 'puzzles'
            ? puzzles.length
            : item.key === 'promo'
              ? (config.promoLinks || []).length
              : item.key === 'game'
                ? (stats?.onlinePlayers ?? 0)
                : null,
      })),
    [puzzles.length, config.promoLinks, stats?.onlinePlayers],
  );

  const handleSaveBranding = (values) => admin.saveConfig(configPayload(config, values));
  const handleSavePromo = (values) => admin.saveConfig(configPayload(config, values));

  return (
    <div className="museum-bg relative min-h-[100dvh] overflow-x-hidden">
      <header className="sticky top-0 z-30 border-b border-gold-500/15 bg-ink-950/88 backdrop-blur-xl">
        <div className="mx-auto w-full max-w-6xl px-4 pt-3 sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <BrandMark logoUrl={config.logoUrl} name={config.eventName} size="sm" />
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-gold-400">Panel del anfitrión</p>
                <p className="truncate font-display text-lg font-semibold leading-tight text-cream-50 sm:text-xl">
                  {config.eventName}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setQrOpen(true)}
                className="btn-primary !min-h-[38px] !gap-1.5 !px-3 !py-1.5 !text-xs"
              >
                <QrCode size={14} aria-hidden="true" />
                <span>Código QR</span>
              </button>
              <Link
                to="/tv"
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary !min-h-[38px] !gap-1.5 !px-3 !py-1.5 !text-xs"
              >
                <Tv size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Pantalla TV</span>
                <ExternalLink size={12} className="hidden sm:inline" aria-hidden="true" />
              </Link>
              <button
                type="button"
                onClick={admin.logout}
                className="btn-ghost !min-h-[38px] !px-3 !py-1.5 !text-xs"
                aria-label="Cerrar sesión de anfitrión"
              >
                <LogOut size={14} aria-hidden="true" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>

          <nav aria-label="Secciones del panel" className="-mx-1 mt-3 flex flex-wrap gap-1.5 px-1 pb-2.5">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-gold-400/60 bg-gold-500/15 text-cream-50'
                      : 'border-transparent text-cream-300 hover:bg-cream-50/5 hover:text-cream-100'
                  }`}
                >
                  <Icon size={15} aria-hidden="true" />
                  {item.label}
                  {item.count !== null ? (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        active ? 'bg-gold-400/25 text-gold-100' : 'bg-cream-50/8 text-cream-300'
                      }`}
                    >
                      {item.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 sm:py-6">
        {admin.notice ? (
          <InlineNotice
            type={admin.notice.type}
            onClose={admin.clearNotice}
            className="mb-5 animate-toast-in"
          >
            {admin.notice.message}
          </InlineNotice>
        ) : null}

        {tab === 'general' ? (
          <div className="space-y-5">
            <BrandingPanel
              config={config}
              busy={admin.busy}
              onSave={handleSaveBranding}
              onLogoSelect={admin.changeLogo}
              onLogoRemove={admin.removeLogo}
            />
            <GameSettingsPanel
              config={config}
              puzzles={puzzles}
              stats={stats}
              busy={admin.busy}
              onSaveTarget={admin.setTarget}
            />
          </div>
        ) : null}

        {tab === 'puzzles' ? (
          <PuzzleManager
            puzzles={puzzles}
            targetPuzzles={config.targetPuzzles}
            hasProgress={hasProgress}
            busy={admin.busy}
            onAdd={admin.addPuzzle}
            onEdit={admin.editPuzzle}
            onDelete={admin.removePuzzle}
          />
        ) : null}

        {tab === 'promo' ? (
          <PromoPanel
            config={config}
            busy={admin.busy}
            onSave={handleSavePromo}
            onBannerSelect={admin.changePromoBanner}
            onBannerRemove={admin.removePromoBanner}
          />
        ) : null}

        {tab === 'game' ? (
          <GameControlPanel
            config={config}
            stats={stats}
            leaderboard={leaderboard}
            busy={admin.busy}
            onSetMaxPlayers={admin.setPuzzleMaxPlayers}
            onStartRound={admin.startRound}
            onReset={admin.resetGame}
            onCleanupInactive={admin.cleanupInactive}
            onClearAllPlayers={admin.clearAllPlayers}
            onRefresh={admin.refresh}
          />
        ) : null}

        {tab === 'memory' ? (
          <MemoryControlPanel
            memory={memory}
            busy={admin.busy}
            onSetDifficulty={admin.setMemoryDifficulty}
            onSetMaxPlayers={admin.setMemoryMaxPlayers}
            onStartRound={admin.startMemoryRound}
            onReset={admin.resetMemoryGame}
            onUploadCards={admin.uploadMemoryCards}
            onDeleteCard={admin.deleteMemoryCard}
            onRefresh={admin.refresh}
          />
        ) : null}

        {tab === 'wordsearch' ? (
          <WordSearchControlPanel
            wordsearch={wordsearch}
            busy={admin.busy}
            onUpdateSettings={admin.updateWordSearchSettings}
            onSetMaxPlayers={admin.setWordSearchMaxPlayers}
            onStartRound={admin.startWordSearchRound}
            onReset={admin.resetWordSearchGame}
            onRefresh={admin.refresh}
          />
        ) : null}

        <p className="mt-8 text-center text-[11px] leading-relaxed text-cream-400">
          Todas las imágenes se almacenan y sirven exclusivamente como WebP con caché inmutable.
          {' · '}
          <Link to="/" className="text-gold-300 underline decoration-gold-500/40 underline-offset-2">
            Ver invitación
          </Link>
        </p>
      </main>

      <QrShareModal
        open={qrOpen}
        onClose={() => setQrOpen(false)}
        eventName={config.eventName}
        eventSubtitle={config.eventSubtitle}
      />
    </div>
  );
}

