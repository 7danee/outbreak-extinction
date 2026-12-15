// Central registry of network event names + NUI message/callback names.
// Keeping them here avoids typo drift between client and server.

const P = 'ob-ext';

/** Server <-> Client net events. */
export const Net = {
  /** S->C: full inventory state pushed to the owning client. */
  inventorySync: `${P}:inventory:sync`,
  /** C->S: player requests to use an item (uid). */
  useItem: `${P}:inventory:use`,
  /** C->S: player requests to move an item between slots. */
  moveItem: `${P}:inventory:move`,
  /** C->S: player requests to drop a stack (uid, quantity). */
  dropItem: `${P}:inventory:drop`,
  /** C->S: player attempts to loot a loot point. */
  lootPoint: `${P}:loot:attempt`,
  /** S->C: result of a loot attempt (for feedback/notification). */
  lootResult: `${P}:loot:result`,
  /** C->S: player entered/left a zone (client-detected, server-validated). */
  zoneChanged: `${P}:zone:changed`,
  /** S->C: generic notification toast. */
  notify: `${P}:notify`,
  /** C->S: player pressed DEPLOY in the hub (spawn into a zone). */
  deploy: `${P}:menu:deploy`,
  /** C->S: local player died in a zone (payload: zoneId, killerServerId, weaponHash). */
  playerDied: `${P}:player:died`,
  /** S->C: equip a real weapon on the ped (payload: { weapon, ammo }). */
  equipWeapon: `${P}:combat:equip`,
  /** C->S: local player killed a zombie. */
  zombieKilled: `${P}:combat:zombie-killed`,
  /** S->C: player account summary for the hub. */
  identitySync: `${P}:menu:identity`,
  /** S->C: marketplace offers snapshot. */
  marketSync: `${P}:menu:market`,
  /** S->C: leaderboard snapshot. */
  leaderboardSync: `${P}:menu:leaderboard`,
  /** S->C: profile stats snapshot. */
  profileSync: `${P}:menu:profile`,
  /** C->S: create a marketplace offer (payload: { uid, price, quantity }). */
  createOffer: `${P}:market:create`,
  /** C->S: buy a marketplace offer (payload: offerId). */
  buyOffer: `${P}:market:buy`,
  /** C->S: cancel one of your own offers (payload: offerId). */
  cancelOffer: `${P}:market:cancel`,
  /** S->C: current loot-event states (airdrop/cargoship). */
  lootEventSync: `${P}:events:sync`,
  /** C->S: attempt to loot an active loot event (payload: eventId). */
  lootEventLoot: `${P}:events:loot`,
  /** S->C: editable game content (zones + item catalogue) from the DB. */
  contentSync: `${P}:content:sync`,
  /** S->C: the player's saved character appearance (JSON string). */
  appearanceSync: `${P}:appearance:sync`,
  /** C->S: save the player's character appearance (JSON string). */
  saveAppearance: `${P}:appearance:save`,
  /** S->C: crew snapshot (own crew + joinable list). */
  crewSync: `${P}:crew:sync`,
  createCrew: `${P}:crew:create`,
  joinCrew: `${P}:crew:join`,
  leaveCrew: `${P}:crew:leave`,
  /** C->S: owner renames the crew (payload: newName). */
  crewRename: `${P}:crew:rename`,
  /** C->S: owner kicks a member (payload: memberName). */
  crewKick: `${P}:crew:kick`,
  /** S->C: friend list snapshot. */
  friendsSync: `${P}:friends:sync`,
  addFriend: `${P}:friends:add`,
  removeFriend: `${P}:friends:remove`,
  /** C->S: set the permanent player name (first connect only). */
  setName: `${P}:player:setname`,
  /** C->S: buy a name change with G-Coins (payload: newName). */
  buyRename: `${P}:player:rename`,
  /** C->S: buy an Outstore entry with G-Coins (payload: entryId). */
  storeBuy: `${P}:store:buy`,
  /** S->C: the persistent stash/locker snapshot. */
  stashSync: `${P}:stash:sync`,
  /** C->S: move an item from the bag into the stash (uid, quantity). */
  stashDeposit: `${P}:stash:deposit`,
  /** C->S: move an item from the stash into the bag (uid, quantity). */
  stashWithdraw: `${P}:stash:withdraw`,
  /** C->S: rearrange a stack within the stash (from, to). */
  stashMove: `${P}:stash:move`,
  /** C->S: craft a recipe (payload: recipeId). */
  craft: `${P}:craft:make`,
  /** S->C: spawn a vehicle for this player (payload: { itemId, model }). */
  vehicleSpawn: `${P}:vehicle:spawn`,
  /** C->S: the player left their spawned vehicle → store the item back. */
  vehicleStore: `${P}:vehicle:store`,
} as const;

/** NUI actions: client -> NUI (via SendNUIMessage { action, payload }). */
export const NuiMsg = {
  setScreen: 'setScreen',
  setInventory: 'setInventory',
  setZone: 'setZone',
  setInventoryOpen: 'setInventoryOpen',
  setIdentity: 'setIdentity',
  setMarket: 'setMarket',
  setLeaderboard: 'setLeaderboard',
  setProfile: 'setProfile',
  setLootEvents: 'setLootEvents',
  setItems: 'setItems',
  setAppearance: 'setAppearance',
  setCrew: 'setCrew',
  setFriends: 'setFriends',
  notify: 'notify',
  /** In-world interaction prompt ("Press E to …"), or null to hide. */
  setPrompt: 'setPrompt',
  /** The persistent stash/locker contents. */
  setStash: 'setStash',
} as const;

/** NUI callbacks: NUI -> client (via fetch https://<resource>/<name>). */
export const NuiCb = {
  /** NUI -> client: the React app has mounted and is ready to receive state. */
  ready: 'nuiReady',
  close: 'close',
  play: 'play',
  deploy: 'deploy',
  useItem: 'useItem',
  moveItem: 'moveItem',
  dropItem: 'dropItem',
  buyOffer: 'buyOffer',
  createOffer: 'createOffer',
  cancelOffer: 'cancelOffer',
  editorEnter: 'editorEnter',
  editorExit: 'editorExit',
  editorUpdate: 'editorUpdate',
  editorSave: 'editorSave',
  editorCam: 'editorCam',
  editorRotate: 'editorRotate',
  createCrew: 'createCrew',
  joinCrew: 'joinCrew',
  leaveCrew: 'leaveCrew',
  crewRename: 'crewRename',
  crewKick: 'crewKick',
  addFriend: 'addFriend',
  removeFriend: 'removeFriend',
  setName: 'setName',
  buyRename: 'buyRename',
  storeBuy: 'storeBuy',
  stashDeposit: 'stashDeposit',
  stashWithdraw: 'stashWithdraw',
  stashMove: 'stashMove',
  craft: 'craft',
} as const;
