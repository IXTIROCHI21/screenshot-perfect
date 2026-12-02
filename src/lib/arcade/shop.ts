import type { Player } from './rules';
export const SKINS = [
  { id: 'cyber', name: ['Cyber Knight', 'Киберрыцарь'], price: 0, premium: false },
  { id: 'ninja', name: ['Ninja Shadow', 'Ниндзя Тень'], price: 150, premium: false },
  { id: 'astronaut', name: ['Space Astronaut', 'Астронавт'], price: 250, premium: false },
  { id: 'golden', name: ['Golden Mech', 'Золотой мех'], price: 600, premium: true },
  { id: 'viking', name: ['Viking Warrior', 'Викинг'], price: 350, premium: false },
  { id: 'samurai', name: ['Neon Samurai', 'Неон Самурай'], price: 500, premium: true },
] as const;
export const TRAILS = [
  { id: 'standard', name: ['Standard Blue / Red', 'Синий / красный'], price: 0, premium: false },
  { id: 'plasma', name: ['Plasma Green', 'Зелёная плазма'], price: 200, premium: false },
  { id: 'fire', name: ['Dragon Fire', 'Огонь дракона'], price: 300, premium: false },
  { id: 'rainbow', name: ['Rainbow Void', 'Радужная бездна'], price: 500, premium: true },
] as const;
export type SkinId = typeof SKINS[number]['id'];
export type TrailId = typeof TRAILS[number]['id'];
export type Equipment = { skin: SkinId; trail: TrailId };
export type Wallet = { coins: number; owned: string[]; equipment: [Equipment, Equipment] };
export const STORAGE_KEY = 'button-battles-wallet-v2';
export const newWallet = (): Wallet => ({ coins: 0, owned: ['cyber', 'standard'], equipment: [{ skin: 'cyber', trail: 'standard' }, { skin: 'cyber', trail: 'standard' }] });
export function decodeWallet(raw: string | null): Wallet {
  const fallback = newWallet();
  try {
    const value: unknown = JSON.parse(raw ?? 'null');
    if (!value || typeof value !== 'object') return fallback;
    const v = value as Record<string, unknown>;
    const items = [...SKINS, ...TRAILS];
    const owned = Array.isArray(v['owned']) ? v['owned'].filter((id): id is string => typeof id === 'string' && items.some(item => item.id === id)) : [];
    const equipment: [Equipment, Equipment] = [{ ...fallback.equipment[0] }, { ...fallback.equipment[1] }];
    for (const p of [0, 1] as const) {
      const e: unknown = Array.isArray(v['equipment']) ? v['equipment'][p] : null;
      if (!e || typeof e !== 'object') continue;
      const row = e as Record<string, unknown>;
      const skin = SKINS.find(s => s.id === row['skin'] && owned.includes(s.id));
      const trail = TRAILS.find(s => s.id === row['trail'] && owned.includes(s.id));
      equipment[p] = { skin: skin?.id ?? 'cyber', trail: trail?.id ?? 'standard' };
    }
    return { coins: typeof v['coins'] === 'number' && Number.isFinite(v['coins']) ? Math.max(0, Math.floor(v['coins'])) : 0, owned: [...new Set(['cyber', 'standard', ...owned])], equipment };
  } catch { return fallback; }
}
export function equipItem(wallet: Wallet, id: string, player: Player, rewarded = false): Wallet {
  const item = [...SKINS, ...TRAILS].find(s => s.id === id);
  if (!item || (rewarded && !item.premium)) return wallet;
  const owned = wallet.owned.includes(id);
  if (!owned && !rewarded && wallet.coins < item.price) return wallet;
  const equipment: [Equipment, Equipment] = [{ ...wallet.equipment[0] }, { ...wallet.equipment[1] }];
  const skin = SKINS.find(s => s.id === id);
  const trail = TRAILS.find(s => s.id === id);
  if (skin) equipment[player].skin = skin.id;
  if (trail) equipment[player].trail = trail.id;
  return { coins: wallet.coins - (!owned && !rewarded ? item.price : 0), owned: owned ? wallet.owned : [...wallet.owned, id], equipment };
}