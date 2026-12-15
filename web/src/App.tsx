import { type CSSProperties, useEffect, useState } from 'react';
import type {
  CrewInfo,
  CrewSummary,
  FriendInfo,
  InventoryState,
  LeaderboardEntry,
  LootEventState,
  MarketOffer,
  PlayerIdentity,
  ProfileStats,
  Screen,
  ZoneStatus,
} from '@shared/types';
import { replaceItems } from '@shared/items';
import { type Appearance, decodeAppearance, defaultAppearance } from '@shared/appearance';
import { IN_GAME, fetchNui, onNuiMessage } from './nui';
import { type Settings, loadSettings, saveSettings } from './settings';
import { installDevMock } from './devMock';
import { Landing } from './screens/Landing';
import { Hub } from './screens/Hub';
import { InventoryOverlay } from './hub/InventoryPanel';
import { ZoneHud } from './components/ZoneHud';
import { EventHud } from './components/EventHud';
import { PromptHud, type PromptData } from './components/PromptHud';
import { Notifications, type Toast } from './components/Notifications';
import { Icon } from './components/Icon';

const DEFAULT_ZONE: ZoneStatus = { zoneId: null, label: 'Wilderness', type: 'safe', pvp: false };

let toastId = 0;

export function App() {
  const [screen, setScreen] = useState<Screen>('landing');
  const [identity, setIdentity] = useState<PlayerIdentity | null>(null);
  const [inventory, setInventory] = useState<InventoryState | null>(null);
  const [stash, setStash] = useState<InventoryState | null>(null);
  const [market, setMarket] = useState<MarketOffer[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [profile, setProfile] = useState<ProfileStats | null>(null);
  const [zone, setZone] = useState<ZoneStatus>(DEFAULT_ZONE);
  const [lootEvents, setLootEvents] = useState<LootEventState[]>([]);
  const [prompt, setPrompt] = useState<PromptData | null>(null);
  const [settings, setSettings] = useState<Settings>(() => loadSettings());
  const [inventoryOpen, setInventoryOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [appearance, setAppearance] = useState<Appearance>(() => defaultAppearance());
  const [crew, setCrew] = useState<CrewInfo | null>(null);
  const [crews, setCrews] = useState<CrewSummary[]>([]);
  const [friends, setFriends] = useState<FriendInfo[]>([]);
  // Bumped when the server pushes a new item catalogue, to force a re-render.
  const [, setContentVersion] = useState(0);

  useEffect(() => {
    const off = onNuiMessage((evt) => {
      switch (evt.action) {
        case 'setScreen':
          setScreen(evt.payload);
          break;
        case 'setIdentity':
          setIdentity(evt.payload);
          break;
        case 'setInventory':
          setInventory(evt.payload);
          break;
        case 'setStash':
          setStash(evt.payload);
          break;
        case 'setMarket':
          setMarket(evt.payload);
          break;
        case 'setLeaderboard':
          setLeaderboard(evt.payload);
          break;
        case 'setProfile':
          setProfile(evt.payload);
          break;
        case 'setZone':
          setZone(evt.payload);
          break;
        case 'setLootEvents':
          setLootEvents(evt.payload);
          break;
        case 'setPrompt':
          setPrompt(evt.payload);
          break;
        case 'setItems':
          replaceItems(evt.payload);
          setContentVersion((v) => v + 1);
          break;
        case 'setAppearance':
          setAppearance(decodeAppearance(evt.payload));
          break;
        case 'setCrew':
          setCrew(evt.payload.crew);
          setCrews(evt.payload.crews);
          break;
        case 'setFriends':
          setFriends(evt.payload);
          break;
        case 'setInventoryOpen':
          setInventoryOpen(evt.payload);
          break;
        case 'notify': {
          const id = ++toastId;
          setToasts((t) => [...t, { id, ...evt.payload }]);
          setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4000);
          break;
        }
      }
    });

    if (IN_GAME) {
      // Tell the client we're mounted so it can push the initial state reliably.
      void fetchNui('nuiReady');
    } else {
      installDevMock();
    }
    return off;
  }, []);

  // ESC closes the in-game inventory overlay.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && inventoryOpen) {
        setInventoryOpen(false);
        void fetchNui('close');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inventoryOpen]);

  useEffect(() => saveSettings(settings), [settings]);

  const onUseItem = (uid: string) => void fetchNui('useItem', { uid });
  const onMoveItem = (from: number, to: number) => void fetchNui('moveItem', { from, to });
  const onDropItem = (uid: string, quantity: number) => void fetchNui('dropItem', { uid, quantity });

  return (
    <div
      className={`app fx-grain fx-vignette ${IN_GAME ? 'app--game' : 'app--dev'} ${
        settings.toggles.reduceMotion ? 'no-anim' : ''
      } ${settings.toggles.streamer ? 'is-streamer' : ''}`}
      style={{ '--hud-scale': String(settings.sliders.hudscale / 100) } as CSSProperties}
    >
      {screen === 'landing' && (
        <Landing
          identity={identity}
          onPlay={() => {
            setScreen('menu');
            void fetchNui('play');
          }}
          onSetName={(name) => fetchNui('setName', { name })}
        />
      )}

      {screen === 'menu' && (
        <Hub
          identity={identity}
          inventory={inventory}
          stash={stash}
          market={market}
          leaderboard={leaderboard}
          profile={profile}
          onDeploy={(zoneId) => {
            setScreen('ingame');
            void fetchNui('deploy', { zoneId });
          }}
          onUseItem={onUseItem}
          onMoveItem={onMoveItem}
          onDropItem={onDropItem}
          onBuyOffer={(id) => fetchNui('buyOffer', { id })}
          onCreateOffer={(uid, price, quantity) => fetchNui('createOffer', { uid, price, quantity })}
          onCancelOffer={(id) => fetchNui('cancelOffer', { id })}
          appearance={appearance}
          onEditorEnter={() => fetchNui('editorEnter')}
          onEditorExit={() => fetchNui('editorExit')}
          onEditorUpdate={(a) => fetchNui('editorUpdate', a)}
          onEditorSave={(a) => fetchNui('editorSave', a)}
          onEditorCam={(mode) => fetchNui('editorCam', { mode })}
          onEditorRotate={(deg) => fetchNui('editorRotate', { deg })}
          crew={crew}
          crews={crews}
          friends={friends}
          onCreateCrew={(tag, name) => fetchNui('createCrew', { tag, name })}
          onJoinCrew={(tag) => fetchNui('joinCrew', { tag })}
          onLeaveCrew={() => fetchNui('leaveCrew')}
          onRenameCrew={(name) => fetchNui('crewRename', { name })}
          onKickMember={(name) => fetchNui('crewKick', { name })}
          onAddFriend={(name) => fetchNui('addFriend', { name })}
          onRemoveFriend={(id) => fetchNui('removeFriend', { id })}
          onStashDeposit={(uid, quantity) => fetchNui('stashDeposit', { uid, quantity })}
          onStashWithdraw={(uid, quantity) => fetchNui('stashWithdraw', { uid, quantity })}
          onStashMove={(from, to) => fetchNui('stashMove', { from, to })}
          onCraft={(recipeId) => fetchNui('craft', { recipeId })}
          onStoreBuy={(entryId) => fetchNui('storeBuy', { id: entryId })}
          onBuyRename={(name) => fetchNui('buyRename', { name })}
          settings={settings}
          onSettings={setSettings}
        />
      )}

      {screen === 'ingame' && (
        <>
          <div className="hud-brand">
            <Icon name="biohazard" className="hud-brand__icon" />
            <span className="hud-brand__text">
              OUTBREAK
              <span className="hud-brand__sub">EXTINCTION</span>
            </span>
          </div>
          <div className="hud-right">
            <ZoneHud zone={zone} />
            <EventHud events={lootEvents} />
          </div>
          {settings.toggles.crosshair && <div className="crosshair" aria-hidden />}
          {settings.toggles.hints && <PromptHud prompt={prompt} />}
          {inventoryOpen && inventory && (
            <InventoryOverlay
              inventory={inventory}
              onUseItem={onUseItem}
              onMoveItem={onMoveItem}
              onDropItem={onDropItem}
              onClose={() => {
                setInventoryOpen(false);
                void fetchNui('close');
              }}
            />
          )}
        </>
      )}

      <Notifications
        toasts={toasts}
        variant={screen === 'ingame' ? 'hud' : screen === 'menu' ? 'center' : 'center'}
      />
    </div>
  );
}
