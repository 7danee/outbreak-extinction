// Central FontAwesome wrapper. No emojis anywhere — icons come from here.
import { config, library, type IconDefinition } from '@fortawesome/fontawesome-svg-core';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import '@fortawesome/fontawesome-svg-core/styles.css';
import {
  faBiohazard,
  faPlay,
  faBoxOpen,
  faScaleBalanced,
  faUser,
  faRankingStar,
  faGear,
  faSkull,
  faRadiation,
  faShieldHalved,
  faCrosshairs,
  faLocationDot,
  faCircle,
  faCoins,
  faSackDollar,
  faWeightHanging,
  faXmark,
  faPlus,
  faRightToBracket,
  faMagnifyingGlass,
  faBolt,
  faChevronRight,
  faUsers,
  faHeartPulse,
  faGun,
  faTriangleExclamation,
  faStore,
  faArrowTrendUp,
  faUserPen,
  faRotate,
  faFloppyDisk,
  faKitMedical,
  faBandage,
  faBottleWater,
  faDrumstickBite,
  faScrewdriverWrench,
  faMicrochip,
  faLayerGroup,
  faUserGroup,
  faUserPlus,
  faUserMinus,
  faRightFromBracket,
  faVault,
  faBagShopping,
  faLock,
  faArrowRightArrowLeft,
  faHammer,
  faFlask,
  faBoltLightning,
  faVolumeHigh,
  faKeyboard,
  faGaugeHigh,
  faCircleCheck,
  faCarSide,
} from '@fortawesome/free-solid-svg-icons';

// Disable auto CSS injection (we import the stylesheet explicitly above).
config.autoAddCss = false;

const ICONS = {
  biohazard: faBiohazard,
  play: faPlay,
  inventory: faBoxOpen,
  marketplace: faScaleBalanced,
  store: faStore,
  profile: faUser,
  leaderboard: faRankingStar,
  settings: faGear,
  skull: faSkull,
  radiation: faRadiation,
  shield: faShieldHalved,
  crosshairs: faCrosshairs,
  location: faLocationDot,
  dot: faCircle,
  gcoins: faCoins,
  cash: faSackDollar,
  weight: faWeightHanging,
  close: faXmark,
  plus: faPlus,
  deploy: faRightToBracket,
  search: faMagnifyingGlass,
  bolt: faBolt,
  chevron: faChevronRight,
  crew: faUsers,
  health: faHeartPulse,
  gun: faGun,
  warning: faTriangleExclamation,
  trend: faArrowTrendUp,
  character: faUserPen,
  rotate: faRotate,
  save: faFloppyDisk,
  medkit: faKitMedical,
  bandage: faBandage,
  water: faBottleWater,
  food: faDrumstickBite,
  scrap: faScrewdriverWrench,
  chip: faMicrochip,
  ammo: faLayerGroup,
  crews: faUserGroup,
  userAdd: faUserPlus,
  userRemove: faUserMinus,
  leave: faRightFromBracket,
  vault: faVault,
  bag: faBagShopping,
  lock: faLock,
  transfer: faArrowRightArrowLeft,
  craft: faHammer,
  flask: faFlask,
  boost: faBoltLightning,
  audio: faVolumeHigh,
  keyboard: faKeyboard,
  gauge: faGaugeHigh,
  check: faCircleCheck,
  car: faCarSide,
} satisfies Record<string, IconDefinition>;

library.add(...Object.values(ICONS));

export type IconName = keyof typeof ICONS;

export function Icon({
  name,
  className,
  spin,
}: {
  name: IconName;
  className?: string;
  spin?: boolean;
}) {
  return <FontAwesomeIcon icon={ICONS[name]} className={className} spin={spin} fixedWidth />;
}

// Per-item icon: exact item first, then category fallback.
const ITEM_ICON: Record<string, IconName> = {
  weapon_pistol: 'gun',
  weapon_smg: 'gun',
  weapon_carbine: 'gun',
  ammo_pistol: 'ammo',
  ammo_rifle: 'ammo',
  armor_plate: 'shield',
  medkit: 'medkit',
  bandage: 'bandage',
  scrap_metal: 'scrap',
  electronics: 'chip',
  water_bottle: 'water',
  canned_food: 'food',
};

const CATEGORY_ICON: Record<string, IconName> = {
  weapon: 'gun',
  ammo: 'ammo',
  equipment: 'health',
  vehicle: 'car',
  misc: 'inventory',
};

export function itemIcon(itemId: string, category?: string): IconName {
  return ITEM_ICON[itemId] ?? (category ? CATEGORY_ICON[category] : undefined) ?? 'inventory';
}

// Rarity is cosmetic and resolved here (kept out of the DB content pipeline).
export type Rarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary';

const ITEM_RARITY: Record<string, Rarity> = {
  weapon_pistol: 'uncommon',
  weapon_smg: 'rare',
  weapon_carbine: 'epic',
  armor_plate: 'rare',
  medkit: 'uncommon',
  electronics: 'uncommon',
};

const CATEGORY_RARITY: Record<string, Rarity> = {
  weapon: 'rare',
  equipment: 'uncommon',
  ammo: 'common',
  misc: 'common',
  vehicle: 'epic',
};

/** Resolve an item's rarity: explicit def value → id map → category → common. */
export function itemRarity(itemId: string, category?: string, defRarity?: Rarity): Rarity {
  return (
    defRarity ?? ITEM_RARITY[itemId] ?? (category ? CATEGORY_RARITY[category] : undefined) ?? 'common'
  );
}
