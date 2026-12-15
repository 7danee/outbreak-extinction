// Dev-only mock so the whole NUI can be explored in a browser (`npm run dev:web`).
// Simulates the messages the FiveM client would post.
import {
  MOCK_IDENTITY,
  MOCK_INVENTORY,
  MOCK_LEADERBOARD,
  MOCK_MARKET,
  MOCK_PROFILE,
  MOCK_STASH,
} from './data/mock';

function post(action: string, payload: unknown) {
  window.postMessage({ action, payload }, '*');
}

export function installDevMock(): void {
  post('setIdentity', MOCK_IDENTITY);
  post('setInventory', MOCK_INVENTORY);
  post('setStash', MOCK_STASH);
  post('setMarket', MOCK_MARKET);
  post('setLeaderboard', MOCK_LEADERBOARD);
  post('setProfile', MOCK_PROFILE);
  post('setLootEvents', [
    {
      id: 'airdrop',
      label: 'Airdrop',
      active: true,
      x: 0,
      y: 0,
      z: 0,
      endsAt: Date.now() + 165_000,
      nextAt: 0,
      remaining: 4,
      blipSprite: 306,
      blipColor: 5,
    },
    {
      id: 'cargoship',
      label: 'Cargo Ship',
      active: false,
      x: 0,
      y: 0,
      z: 0,
      endsAt: 0,
      nextAt: Date.now() + 480_000,
      remaining: 0,
      blipSprite: 455,
      blipColor: 3,
    },
  ]);
  post('setAppearance', null);
  post('setCrew', {
    crew: {
      tag: 'RVNT',
      name: 'Revenants',
      isOwner: true,
      memberCount: 3,
      members: [
        { name: 'V0LTAGE', level: 42, online: true },
        { name: 'NyxRP', level: 31, online: true },
        { name: 'DOC_HALO', level: 27, online: false },
      ],
    },
    crews: [
      { tag: 'APEX', name: 'Apex Predators', memberCount: 12 },
      { tag: 'RONIN', name: 'Ronin', memberCount: 8 },
    ],
  });
  post('setFriends', [
    { id: 'a', name: 'GHOST_09', level: 38, online: true },
    { id: 'b', name: 'MULE', level: 19, online: false },
  ]);
  // Dev/screenshot helper: ?screen=menu&tab=inventory jumps straight to a view,
  // ?still freezes all animations so headless screenshots capture the end state.
  const params = new URLSearchParams(window.location.search);
  if (params.has('still')) {
    const s = document.createElement('style');
    s.textContent = '*,*::before,*::after{animation:none!important;transition:none!important}';
    document.head.appendChild(s);
  }
  const screen = params.get('screen');
  post('setScreen', screen === 'menu' || screen === 'ingame' ? screen : 'landing');
}

/** Initial hub tab from the URL (?tab=...) — browser dev preview only. */
export function devInitialTab(): string | null {
  return new URLSearchParams(window.location.search).get('tab');
}
