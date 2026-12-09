// Catálogo de facciones y destacamentos de la 11ª edición.
// Fuente: Wahapedia (wh40k11ed), consultado el 2026-12-09: coste en Detachment Points (DP)
// y Force Dispositions que concede cada destacamento.
// GW cambia destacamentos con cada dataslate: actualiza esta lista cuando ocurra.

import type { ForceDisposition } from './missions';

export type Allegiance = 'imperium' | 'chaos' | 'xenos';

export interface Detachment {
  name: string;
  /** Coste en Detachment Points. */
  dp: number;
  dispositions: ForceDisposition[];
}

export interface Faction {
  id: string;
  name: string;
  allegiance: Allegiance;
  /** Capítulos de Space Marines: pueden usar también los destacamentos de esta facción. */
  inherits?: string;
  detachments: Detachment[];
}

const d = (name: string, dp: number, dispositions: ForceDisposition[]): Detachment => ({ name, dp, dispositions });

export const FACTIONS: Faction[] = [
  {
    id: "space-marines",
    name: "Space Marines",
    allegiance: "imperium",
    detachments: [
      d("Gladius Task Force", 3, ["priority-assets", "take-and-hold"]),
      d("Phobos Shadow Force", 1, ["disruption"]),
      d("Phobos Shock Force", 1, ["disruption"]),
      d("Ironclad Champions", 1, ["priority-assets"]),
      d("Tactical Brethren", 1, ["priority-assets"]),
      d("Tacticus Firestorm Force", 1, ["priority-assets"]),
      d("Terminator Storm Force", 1, ["priority-assets"]),
      d("Devastator Brethren", 1, ["purge-the-foe"]),
      d("Ironstorm Spearhead", 1, ["purge-the-foe"]),
      d("Gauntlet Task Force", 1, ["reconnaissance"]),
      d("Stormlance Task Force", 1, ["reconnaissance"]),
      d("Assault Brethren", 1, ["take-and-hold"]),
      d("Gravis Linebreaker Force", 1, ["take-and-hold"]),
      d("Gravis Siege Force", 1, ["take-and-hold"]),
      d("Tacticus Attack Force", 1, ["take-and-hold"]),
      d("Fist of the God-Emperor", 1, ["take-and-hold"]),
      d("Medusa's Wrath", 2, ["purge-the-foe"]),
      d("Ceramite Sentinels", 2, ["take-and-hold"]),
      d("Shadowmark Talon", 2, ["disruption"]),
      d("Forgefather's Seekers", 2, ["priority-assets"]),
      d("Spearpoint Task Force", 2, ["reconnaissance"]),
      d("Blade of Ultramar", 3, ["priority-assets", "take-and-hold"]),
    ],
  },
  {
    id: "black-templars",
    name: "Black Templars",
    allegiance: "imperium",
    inherits: "space-marines",
    detachments: [
      d("Vow-sworn Crusaders", 2, ["purge-the-foe"]),
      d("Marshal's Household", 1, ["priority-assets"]),
    ],
  },
  {
    id: "blood-angels",
    name: "Blood Angels",
    allegiance: "imperium",
    inherits: "space-marines",
    detachments: [
      d("Angelic Inheritors", 3, ["priority-assets", "purge-the-foe"]),
      d("Encarmine Speartip", 1, ["disruption"]),
      d("Wrath of the Doomed", 1, ["purge-the-foe"]),
    ],
  },
  {
    id: "dark-angels",
    name: "Dark Angels",
    allegiance: "imperium",
    inherits: "space-marines",
    detachments: [
      d("Wrath of the Rock", 2, ["take-and-hold"]),
      d("Inner Circle Task Force", 1, ["priority-assets"]),
      d("Darkflight Pursuit", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "deathwatch",
    name: "Deathwatch",
    allegiance: "imperium",
    inherits: "space-marines",
    detachments: [
      d("Black Spear Task Force", 3, ["purge-the-foe", "priority-assets"]),
      d("Deathwatch Support", 1, ["disruption"]),
    ],
  },
  {
    id: "space-wolves",
    name: "Space Wolves",
    allegiance: "imperium",
    inherits: "space-marines",
    detachments: [
      d("Saga of the Great Wolf", 2, ["take-and-hold"]),
      d("Champions of Fenris", 1, ["priority-assets"]),
      d("Saga of the Beastslayer", 1, ["purge-the-foe"]),
    ],
  },
  {
    id: "grey-knights",
    name: "Grey Knights",
    allegiance: "imperium",
    detachments: [
      d("Warpbane Task Force", 3, ["take-and-hold", "purge-the-foe"]),
      d("Banishers", 2, ["disruption"]),
      d("Sanctic Spearhead", 2, ["priority-assets"]),
      d("Brotherhood Strike", 2, ["purge-the-foe"]),
      d("Augurium Task Force", 2, ["reconnaissance"]),
      d("Hallowed Conclave", 2, ["take-and-hold"]),
      d("Fires of Purgation", 1, ["disruption"]),
      d("Argent Assault", 1, ["priority-assets"]),
      d("Immaterial Interdiction", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "astra-militarum",
    name: "Astra Militarum",
    allegiance: "imperium",
    detachments: [
      d("Grizzled Company", 3, ["purge-the-foe", "priority-assets"]),
      d("Siege Regiment", 2, ["disruption"]),
      d("Hammer of the Emperor", 2, ["purge-the-foe"]),
      d("Steel Hammer", 2, ["purge-the-foe"]),
      d("Mechanised Assault", 2, ["reconnaissance"]),
      d("Recon Element", 2, ["reconnaissance"]),
      d("Armoured Infantry", 2, ["take-and-hold"]),
      d("Combined Arms", 2, ["take-and-hold"]),
      d("Bridgehead Strike", 1, ["priority-assets"]),
      d("Designation Force", 1, ["reconnaissance"]),
      d("Abhuman Auxiliaries", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "adepta-sororitas",
    name: "Adepta Sororitas",
    allegiance: "imperium",
    detachments: [
      d("Hallowed Martyrs", 3, ["take-and-hold", "priority-assets"]),
      d("Champions of Faith", 2, ["disruption"]),
      d("Bringers of Flame", 2, ["priority-assets"]),
      d("Penitent Host", 2, ["purge-the-foe"]),
      d("Army of Faith", 2, ["take-and-hold"]),
      d("Sanctified Orators", 1, ["disruption"]),
      d("Chorus of Condemnation", 1, ["reconnaissance"]),
      d("Sacred Champions", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "adeptus-mechanicus",
    name: "Adeptus Mechanicus",
    allegiance: "imperium",
    detachments: [
      d("Haloscreed Battle Clade", 3, ["priority-assets", "purge-the-foe"]),
      d("Data-Psalm Conclave", 2, ["disruption"]),
      d("Explorator Maniple", 2, ["priority-assets"]),
      d("Lords of the Forge", 2, ["priority-assets"]),
      d("Eradication Cohort", 2, ["purge-the-foe"]),
      d("Skitarii Hunter Cohort", 2, ["reconnaissance"]),
      d("Rad-Zone Corps", 2, ["take-and-hold"]),
      d("Luminen Auto-choir", 1, ["disruption"]),
      d("Cohort Acquisitus", 1, ["reconnaissance"]),
      d("Cohort Cybernetica", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "imperial-knights",
    name: "Imperial Knights",
    allegiance: "imperium",
    detachments: [
      d("Freeblade Company", 3, ["priority-assets", "purge-the-foe"]),
      d("Questoris Companions", 3, ["take-and-hold", "reconnaissance"]),
      d("Valourstrike Lance", 2, ["purge-the-foe"]),
      d("Spearhead-at-Arms", 2, ["reconnaissance"]),
      d("Gate Warden Lance", 2, ["take-and-hold"]),
      d("Questor Forgepact", 1, ["disruption"]),
      d("Dominus Foebreakers", 1, ["priority-assets"]),
      d("Throne-bonded Outriders", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "adeptus-custodes",
    name: "Adeptus Custodes",
    allegiance: "imperium",
    detachments: [
      d("Guardians of the Throne", 3, ["priority-assets", "purge-the-foe"]),
      d("Lions of the Emperor", 1, ["disruption"]),
      d("Null Maiden Vigil", 1, ["disruption"]),
      d("Emissaries Imperatus", 1, ["priority-assets"]),
      d("Emperor's Chosen", 1, ["priority-assets"]),
      d("Auric Champions", 1, ["purge-the-foe"]),
      d("Dread Host", 1, ["purge-the-foe"]),
      d("Shadowkeepers", 1, ["purge-the-foe"]),
      d("Grav-Assault Force", 1, ["reconnaissance"]),
      d("Solar Watch", 1, ["reconnaissance"]),
      d("Aquilan Shield", 1, ["take-and-hold"]),
      d("Honoured Companions", 1, ["take-and-hold"]),
      d("Might of the Moritoi", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "imperial-agents",
    name: "Imperial Agents",
    allegiance: "imperium",
    detachments: [
      d("Ordo Malleus Daemon Hunters", 2, ["priority-assets"]),
      d("Ordo Xenos Alien Hunters", 2, ["purge-the-foe"]),
      d("Imperialis Fleet", 2, ["reconnaissance"]),
      d("Ordo Hereticus Purgation Force", 2, ["take-and-hold"]),
      d("Veiled Blade Elimination Force", 1, ["disruption"]),
    ],
  },
  {
    id: "chaos-space-marines",
    name: "Chaos Space Marines",
    allegiance: "chaos",
    detachments: [
      d("Pactbound Zealots", 3, ["disruption", "priority-assets"]),
      d("Huron's Marauders", 3, ["disruption", "purge-the-foe"]),
      d("Renegade Raiders", 3, ["priority-assets", "reconnaissance"]),
      d("Creations of Bile", 3, ["take-and-hold", "purge-the-foe"]),
      d("Deceptors", 2, ["disruption"]),
      d("Dread Talons", 2, ["disruption"]),
      d("Nightmare Hunt", 2, ["disruption"]),
      d("Warpstrike Champions", 2, ["disruption"]),
      d("Chaos Cult", 2, ["priority-assets"]),
      d("Cult of the Arkifane", 2, ["priority-assets"]),
      d("Renegade Warband", 2, ["priority-assets"]),
      d("Fellhammer Siege-host", 2, ["take-and-hold"]),
      d("Soulforged Warpack", 2, ["take-and-hold"]),
      d("Veterans of the Long War", 2, ["take-and-hold"]),
      d("Cabal of Chaos", 1, ["disruption"]),
      d("Devotees of Destruction", 1, ["priority-assets"]),
      d("Murdertalon Raiders", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "world-eaters",
    name: "World Eaters",
    allegiance: "chaos",
    detachments: [
      d("Cult of Blood", 2, ["priority-assets"]),
      d("Berzerker Warband", 2, ["purge-the-foe"]),
      d("Possessed Slaughterband", 2, ["purge-the-foe"]),
      d("Khorne Daemonkin", 2, ["reconnaissance"]),
      d("Goretrack Onslaught", 2, ["take-and-hold"]),
      d("Brazen Engines", 1, ["disruption"]),
      d("Vessels of Wrath", 1, ["priority-assets"]),
      d("Butchers of Khorne", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "emperors-children",
    name: "Emperor's Children",
    allegiance: "chaos",
    detachments: [
      d("Carnival of Excess", 3, ["priority-assets", "disruption"]),
      d("Coterie of the Conceited", 3, ["priority-assets", "purge-the-foe"]),
      d("Rapid Evisceration", 2, ["disruption"]),
      d("Peerless Bladesmen", 2, ["priority-assets"]),
      d("Court of the Phoenician", 2, ["purge-the-foe"]),
      d("Mercurial Host", 2, ["reconnaissance"]),
      d("Spectacle of Slaughter", 1, ["disruption"]),
      d("Slaanesh's Chosen", 1, ["purge-the-foe"]),
      d("Frenzied Host", 1, ["reconnaissance"]),
      d("Elegant Brutes", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "death-guard",
    name: "Death Guard",
    allegiance: "chaos",
    detachments: [
      d("Virulent Vectorium", 3, ["purge-the-foe", "take-and-hold"]),
      d("Shamblerot Vectorium", 2, ["disruption"]),
      d("Tallyband Summoners", 2, ["disruption"]),
      d("Death Lord's Chosen", 2, ["priority-assets"]),
      d("Mortarion's Hammer", 2, ["purge-the-foe"]),
      d("Champions of Contagion", 2, ["take-and-hold"]),
      d("Paragons of Putrescence", 1, ["priority-assets"]),
      d("Contagion Engines", 1, ["reconnaissance"]),
      d("Flyblown Host", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "thousand-sons",
    name: "Thousand Sons",
    allegiance: "chaos",
    detachments: [
      d("Grand Coven", 3, ["priority-assets", "disruption"]),
      d("Rubricae Phalanx", 3, ["priority-assets", "take-and-hold"]),
      d("Hexwarp Thrallband", 3, ["take-and-hold", "reconnaissance"]),
      d("Warpforged Cabal", 2, ["priority-assets"]),
      d("Warpmeld Pact", 2, ["purge-the-foe"]),
      d("Changehost of Deceit", 2, ["reconnaissance"]),
      d("Sekhetar Cohort", 1, ["disruption"]),
      d("Servants of Change", 1, ["reconnaissance"]),
      d("Ritual of Regeneration", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "chaos-knights",
    name: "Chaos Knights",
    allegiance: "chaos",
    detachments: [
      d("Infernal Lance", 3, ["purge-the-foe", "priority-assets"]),
      d("Helhunt Lance", 2, ["disruption"]),
      d("Traitoris Lance", 2, ["purge-the-foe"]),
      d("Houndpack Lance", 2, ["reconnaissance"]),
      d("Lords of Dread", 2, ["take-and-hold"]),
      d("Bastions of Tyranny", 1, ["priority-assets"]),
      d("Hunting Warpack", 1, ["reconnaissance"]),
      d("Iconoclast Fiefdom", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "chaos-daemons",
    name: "Chaos Daemons",
    allegiance: "chaos",
    detachments: [
      d("Daemonic Incursion", 3, ["take-and-hold", "disruption"]),
      d("Legion of Excess", 2, ["priority-assets"]),
      d("Scintillating Legion", 2, ["priority-assets"]),
      d("Blood Legion", 2, ["purge-the-foe"]),
      d("Shadow Legion", 2, ["purge-the-foe"]),
      d("Plague Legion", 2, ["take-and-hold"]),
      d("Cavalcade of Chaos", 1, ["disruption"]),
      d("Warptide", 1, ["reconnaissance"]),
      d("Lords of the Warp", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "orks",
    name: "Orks",
    allegiance: "xenos",
    detachments: [
      d("War Horde", 3, ["take-and-hold", "purge-the-foe"]),
      d("Madcap Meks", 1, ["disruption"]),
      d("Wurrband", 1, ["disruption"]),
      d("Runt Swarm", 1, ["priority-assets"]),
      d("Wreckas", 1, ["priority-assets"]),
      d("Brute Bosses", 1, ["purge-the-foe"]),
      d("Bully Boyz", 1, ["purge-the-foe"]),
      d("Da Big Hunt", 1, ["purge-the-foe"]),
      d("Dread Mob", 1, ["purge-the-foe"]),
      d("Shoota Boyz", 1, ["purge-the-foe"]),
      d("Flyboyz", 1, ["reconnaissance"]),
      d("Kult of Speed", 1, ["reconnaissance"]),
      d("Blitz Brigade", 1, ["take-and-hold"]),
      d("Green Tide", 1, ["take-and-hold"]),
      d("Taktikal Brigade", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "aeldari",
    name: "Aeldari",
    allegiance: "xenos",
    detachments: [
      d("Aspect Host", 3, ["priority-assets", "reconnaissance"]),
      d("Ghosts of the Webway", 2, ["disruption"]),
      d("Windrider Host", 2, ["disruption"]),
      d("Corsair Coterie", 2, ["priority-assets"]),
      d("Devoted of Ynnead", 2, ["priority-assets"]),
      d("Seer Council", 2, ["priority-assets"]),
      d("Eldritch Raiders", 2, ["purge-the-foe"]),
      d("Serpent's Brood", 2, ["purge-the-foe"]),
      d("Warhost", 2, ["reconnaissance"]),
      d("Guardian Battlehost", 2, ["take-and-hold"]),
      d("Spirit Conclave", 2, ["take-and-hold"]),
      d("Fateful Performance", 1, ["disruption"]),
      d("Armoured Warhost", 1, ["reconnaissance"]),
      d("Path of the Outcast", 1, ["reconnaissance"]),
      d("Twilight Flickers", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "drukhari",
    name: "Drukhari",
    allegiance: "xenos",
    detachments: [
      d("Reaper's Wager", 3, ["purge-the-foe", "priority-assets"]),
      d("Kabalite Cartel", 2, ["disruption"]),
      d("Realspace Raiders", 2, ["priority-assets"]),
      d("Spectacle of Spite", 2, ["purge-the-foe"]),
      d("Skysplinter Assault", 2, ["reconnaissance"]),
      d("Covenite Coterie", 2, ["take-and-hold"]),
      d("Kabalite Agonysts", 1, ["disruption"]),
      d("Exhibition of Slaughter", 1, ["reconnaissance"]),
      d("Tools of Torment", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "tyranids",
    name: "Tyranids",
    allegiance: "xenos",
    detachments: [
      d("Invasion Fleet", 3, ["priority-assets", "take-and-hold"]),
      d("Subterranean Assault", 3, ["reconnaissance", "disruption"]),
      d("Synaptic Nexus", 2, ["disruption"]),
      d("Assimilation Swarm", 2, ["priority-assets"]),
      d("Crusher Stampede", 2, ["purge-the-foe"]),
      d("Vanguard Onslaught", 2, ["reconnaissance"]),
      d("Unending Swarm", 2, ["take-and-hold"]),
      d("Ambush Predators", 1, ["disruption"]),
      d("Talons of the Norn Queen", 1, ["take-and-hold"]),
      d("Warrior Bioform Onslaught", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "genestealer-cults",
    name: "Genestealer Cults",
    allegiance: "xenos",
    detachments: [
      d("Host of Ascension", 3, ["take-and-hold", "reconnaissance"]),
      d("Xenocreed Congregation", 2, ["priority-assets"]),
      d("Final Day", 2, ["purge-the-foe"]),
      d("Outlander Claw", 2, ["reconnaissance"]),
      d("Biosanctic Broodsurge", 2, ["take-and-hold"]),
      d("Brood Brother Auxilia", 2, ["take-and-hold"]),
      d("Heroes of the Uprising", 1, ["disruption"]),
      d("Purestrain Broodswarm", 1, ["priority-assets"]),
      d("Xenocult Masses", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "necrons",
    name: "Necrons",
    allegiance: "xenos",
    detachments: [
      d("Starshatter Arsenal", 3, ["priority-assets", "purge-the-foe"]),
      d("Awakened Dynasty", 3, ["take-and-hold", "priority-assets"]),
      d("Obeisance Phalanx", 2, ["disruption"]),
      d("Pantheon of Woe", 2, ["disruption"]),
      d("Cryptek Conclave", 2, ["priority-assets"]),
      d("Annihilation Legion", 2, ["purge-the-foe"]),
      d("Cursed Legion", 2, ["purge-the-foe"]),
      d("Hypercrypt Legion", 2, ["reconnaissance"]),
      d("Canoptek Court", 2, ["take-and-hold"]),
      d("The Phaeron's Armoury", 1, ["priority-assets"]),
      d("Skyshroud Spearhead", 1, ["reconnaissance"]),
      d("Hand of the Dynasty", 1, ["take-and-hold"]),
    ],
  },
  {
    id: "leagues-of-votann",
    name: "Leagues of Votann",
    allegiance: "xenos",
    detachments: [
      d("Hearthband", 3, ["reconnaissance", "priority-assets"]),
      d("Persecution Prospect", 2, ["disruption"]),
      d("Hearthfyre Arsenal", 2, ["priority-assets"]),
      d("Dêlve Assault Shift", 2, ["purge-the-foe"]),
      d("Needgaârd Oathband", 2, ["purge-the-foe"]),
      d("Brandfast Oathband", 2, ["take-and-hold"]),
      d("Mercenary Oathband", 2, ["take-and-hold"]),
      d("Armoured Trailblazers", 1, ["disruption"]),
      d("Hearthguard Covenant", 1, ["priority-assets"]),
      d("Farseekers", 1, ["reconnaissance"]),
    ],
  },
  {
    id: "tau-empire",
    name: "T'au Empire",
    allegiance: "xenos",
    detachments: [
      d("Mont'ka", 3, ["priority-assets", "take-and-hold"]),
      d("Retaliation Cadre", 3, ["purge-the-foe", "reconnaissance"]),
      d("Kauyon", 2, ["reconnaissance"]),
      d("Kroot Hunting Pack", 2, ["take-and-hold"]),
      d("Auxiliary Cadre", 1, ["disruption"]),
      d("Experimental Prototype Cadre", 1, ["priority-assets"]),
      d("Advanced Acquisition Cadre", 1, ["reconnaissance"]),
    ],
  },
];

export const ALLEGIANCE_LABEL: Record<Allegiance, string> = {
  imperium: 'Imperium',
  chaos: 'Caos',
  xenos: 'Xenos',
};

export function getFaction(id: string | null | undefined): Faction | undefined {
  return FACTIONS.find((f) => f.id === id);
}

/** Destacamentos disponibles para una facción (incluye los heredados, p. ej. capítulos de Space Marines). */
export function detachmentsFor(factionId: string | null | undefined): Detachment[] {
  const f = getFaction(factionId);
  if (!f) return [];
  const parent = f.inherits ? (getFaction(f.inherits)?.detachments ?? []) : [];
  return [...f.detachments, ...parent];
}

export function getDetachment(factionId: string | null | undefined, name: string): Detachment | undefined {
  return detachmentsFor(factionId).find((x) => x.name === name);
}

/** Detachment Points disponibles según el tamaño de partida (Incursion 2, Strike Force 3). */
export function detachmentPointBudget(pointsLimit: number): number {
  return pointsLimit <= 1000 ? 2 : 3;
}

/** Dispositions que conceden los destacamentos elegidos, sin repetir. */
export function availableDispositions(factionId: string | null | undefined, detachmentNames: string[]): ForceDisposition[] {
  const set = new Set<ForceDisposition>();
  for (const n of detachmentNames) getDetachment(factionId, n)?.dispositions.forEach((x) => set.add(x));
  return [...set];
}
