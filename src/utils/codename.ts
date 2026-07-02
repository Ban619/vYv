/**
 * Generates random anonymous codenames and avatar colors for users.
 * No personal information is used or stored.
 */

const ADJECTIVES = [
  'Silent', 'Neon', 'Phantom', 'Cosmic', 'Shadow', 'Electric', 'Mystic',
  'Rogue', 'Stealth', 'Quantum', 'Arctic', 'Void', 'Solar', 'Dark', 'Ghost',
  'Storm', 'Prism', 'Echo', 'Surge', 'Flux', 'Apex', 'Nova', 'Cipher', 'Drift',
  'Frozen', 'Lunar', 'Inferno', 'Ember', 'Glitch', 'Vector', 'Blaze', 'Crystal',
];

const NOUNS = [
  'Fox', 'Wolf', 'Raven', 'Hawk', 'Viper', 'Phoenix', 'Dragon', 'Tiger',
  'Falcon', 'Lynx', 'Puma', 'Cobra', 'Mantis', 'Panther', 'Hydra', 'Orca',
  'Specter', 'Cipher', 'Wraith', 'Shade', 'Sprite', 'Golem', 'Titan', 'Aegis',
  'Nomad', 'Ranger', 'Scout', 'Hunter', 'Seeker', 'Warden', 'Striker', 'Vanguard',
];

export const AVATAR_COLORS = [
  '#7C3AED', // violet
  '#2563EB', // blue
  '#059669', // emerald
  '#DC2626', // red
  '#D97706', // amber
  '#06B6D4', // sky
  '#0891B2', // cyan
  '#BE185D', // pink
  '#4F46E5', // indigo
  '#16A34A', // green
  '#EA580C', // orange
  '#9333EA', // fuchsia
];

/**
 * Generates a random anonymous codename like "SilentFox#4821"
 */
export function generateCodename(): string {
  const adjective = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const number = Math.floor(Math.random() * 9000) + 1000;
  return `${adjective}${noun}#${number}`;
}

/**
 * Returns a deterministic display name without the tag suffix (for avatars)
 */
export function getDisplayName(codename: string): string {
  return codename.split('#')[0];
}

/**
 * Returns initials from a codename for use in avatar circles
 */
export function getInitials(codename: string): string {
  const name = getDisplayName(codename);
  // Split on capital letters: "SilentFox" → "SF"
  const parts = name.match(/[A-Z][a-z]*/g);
  if (!parts || parts.length < 2) return name.slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

/**
 * Picks a random avatar color from the palette
 */
export function pickAvatarColor(): string {
  return AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
}

/**
 * Gets a deterministic color for a given codename (consistent across sessions)
 */
export function getCodenameColor(codename: string): string {
  let hash = 0;
  for (let i = 0; i < codename.length; i++) {
    hash = codename.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}
