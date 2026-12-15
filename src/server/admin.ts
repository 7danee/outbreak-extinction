// Admin commands for server owners. Registered as RESTRICTED commands, so only
// principals with the matching ACE may run them (the server console always can):
//
//   add_ace group.admin command.obext_gcoins allow
//   add_ace group.admin command.obext_cash allow
//   add_ace group.admin command.obext_give allow
//
// Usage (chat with a leading "/" or the server console without it):
//   obext_gcoins <serverId> <amount>        amount may be negative
//   obext_cash   <serverId> <amount>        amount may be negative
//   obext_give   <serverId> <itemId> [qty]  bag first, locker if the bag is full
import { Net } from '../shared/events';
import { getItem } from './content';
import { ensurePlayer, markDirty } from './players';

function reply(src: number, message: string): void {
  if (src === 0) console.log(`[outbreak-extinction] ${message}`);
  else emitNet(Net.notify, src, { type: 'info', message });
}

function isOnline(id: number): boolean {
  return id > 0 && !!GetPlayerName(String(id));
}

RegisterCommand(
  'obext_gcoins',
  (src: number, args: string[]) => {
    const id = Number(args[0]);
    const amount = Math.trunc(Number(args[1]));
    if (!id || !Number.isFinite(amount)) {
      reply(src, 'Usage: obext_gcoins <serverId> <amount>');
      return;
    }
    if (!isOnline(id)) {
      reply(src, `No player online with id ${id}.`);
      return;
    }
    void (async () => {
      const p = await ensurePlayer(id);
      p.identity.gcoins = Math.max(0, p.identity.gcoins + amount);
      markDirty(id);
      emitNet(Net.identitySync, id, p.identity);
      reply(src, `${p.identity.name || `#${id}`} now has ${p.identity.gcoins} G-Coins.`);
    })();
  },
  true,
);

RegisterCommand(
  'obext_cash',
  (src: number, args: string[]) => {
    const id = Number(args[0]);
    const amount = Math.trunc(Number(args[1]));
    if (!id || !Number.isFinite(amount)) {
      reply(src, 'Usage: obext_cash <serverId> <amount>');
      return;
    }
    if (!isOnline(id)) {
      reply(src, `No player online with id ${id}.`);
      return;
    }
    void (async () => {
      const p = await ensurePlayer(id);
      p.identity.cash = Math.max(0, p.identity.cash + amount);
      markDirty(id);
      emitNet(Net.identitySync, id, p.identity);
      reply(src, `${p.identity.name || `#${id}`} now has $${p.identity.cash.toLocaleString('en-US')}.`);
    })();
  },
  true,
);

RegisterCommand(
  'obext_give',
  (src: number, args: string[]) => {
    const id = Number(args[0]);
    const itemId = String(args[1] ?? '');
    const qty = Math.max(1, Math.trunc(Number(args[2] ?? 1)) || 1);
    if (!id || !itemId) {
      reply(src, 'Usage: obext_give <serverId> <itemId> [qty]');
      return;
    }
    if (!isOnline(id)) {
      reply(src, `No player online with id ${id}.`);
      return;
    }
    const def = getItem(itemId);
    if (!def) {
      reply(src, `Unknown item "${itemId}".`);
      return;
    }
    void (async () => {
      const p = await ensurePlayer(id);
      let rest = p.inventory.add(itemId, qty);
      if (rest > 0) rest = p.stash.add(itemId, rest);
      const given = qty - rest;
      markDirty(id);
      emitNet(Net.inventorySync, id, p.inventory.toState());
      emitNet(Net.stashSync, id, p.stash.toState());
      if (given > 0) emitNet(Net.notify, id, { type: 'success', message: `Received ${given}x ${def.label}.` });
      reply(src, `Gave ${given}x ${def.label} to ${p.identity.name || `#${id}`}${rest > 0 ? ` (${rest} did not fit)` : ''}.`);
    })();
  },
  true,
);
