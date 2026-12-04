// Fun, stable comment alias from a user id (Phase 7, requirement 4.4), e.g.
// "Sleepy Ghoul #42". Deterministic (FNV-1a), so the same visitor always gets
// the same alias, and one-way, so it never exposes the id or an email.

export const ALIAS_ADJECTIVES: readonly string[] = [
  "Sleepy",
  "Grumpy",
  "Spooky",
  "Sneaky",
  "Dusty",
  "Moody",
  "Jittery",
  "Gloomy",
  "Cheerful",
  "Foggy",
  "Wobbly",
  "Creepy",
  "Clumsy",
  "Mighty",
  "Mellow",
  "Fuzzy",
  "Haunted",
  "Curious",
  "Brave",
  "Midnight",
];

export const ALIAS_MONSTERS: readonly string[] = [
  "Ghoul",
  "Ghost",
  "Vampire",
  "Zombie",
  "Mummy",
  "Werewolf",
  "Witch",
  "Goblin",
  "Banshee",
  "Gargoyle",
  "Skeleton",
  "Phantom",
  "Kraken",
  "Yeti",
  "Wraith",
  "Imp",
  "Golem",
  "Specter",
  "Bat",
  "Pumpkin",
];

/** 32-bit FNV-1a hash of the string's UTF-8 bytes. */
export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (const byte of new TextEncoder().encode(text)) {
    hash ^= byte;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}

/** "Sleepy Ghoul #42": the same user id always gives the same alias. */
export function aliasFor(userId: string): string {
  const hash = fnv1a(userId);
  const adjective = ALIAS_ADJECTIVES[hash % ALIAS_ADJECTIVES.length];
  const monster =
    ALIAS_MONSTERS[Math.floor(hash / ALIAS_ADJECTIVES.length) % ALIAS_MONSTERS.length];
  const number =
    Math.floor(hash / (ALIAS_ADJECTIVES.length * ALIAS_MONSTERS.length)) % 100;
  return `${adjective} ${monster} #${number}`;
}
