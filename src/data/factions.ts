// Catálogo de facciones y destacamentos de la 11ª edición.
// Fuente: Faction Packs publicados en Warhammer Community (junio 2026).
// GW añade y retira destacamentos con cada dataslate: actualiza esta lista
// (o, más adelante, la tabla `catalog_detachments` de Supabase) cuando cambie.

export type Allegiance = 'imperium' | 'chaos' | 'xenos';

export interface Faction {
  id: string;
  name: string;
  allegiance: Allegiance;
  detachments: string[];
}

export const FACTIONS: Faction[] = [
  // ── Imperium: Adeptus Astartes ──
  {
    id: 'space-marines',
    name: 'Space Marines',
    allegiance: 'imperium',
    detachments: [
      'Fulguris Task Force', 'Librarius Conclave', 'Subversion Assets', '1st Company Task Force',
      'Anvil Siege Force', 'Armoured Speartip', 'Bastion Task Force', 'Blade of Ultramar',
      'Ceramite Sentinels', "Emperor's Shield", 'Firestorm Assault Force', "Forgefather's Seekers",
      'Gladius Task Force', 'Hammer of Avernii', 'Headhunter Task Force', 'Ironstorm Spearhead',
      'Orbital Assault Force', 'Reclamation Force', 'Shadowmark Talon', 'Spearpoint Task Force',
      'Stormlance Task Force', 'Vanguard Spearhead',
    ],
  },
  {
    id: 'dark-angels',
    name: 'Dark Angels',
    allegiance: 'imperium',
    detachments: [
      'Dark Age Arsenal', 'Darkflight Pursuit', 'Interrogation Conclave', 'Company of Hunters',
      'Inner Circle Task Force', "Lion's Blade Task Force", 'Unforgiven Task Force', 'Wrath of the Rock',
    ],
  },
  {
    id: 'blood-angels',
    name: 'Blood Angels',
    allegiance: 'imperium',
    detachments: [
      'Encarmine Speartip', 'Legacy of Grace', 'Wrath of the Doomed', 'Angelic Inheritors',
      'Liberator Assault Group', 'Rage-cursed Onslaught', 'The Angelic Host', 'The Lost Brethren',
    ],
  },
  {
    id: 'space-wolves',
    name: 'Space Wolves',
    allegiance: 'imperium',
    detachments: [
      'Champions of Fenris', 'Legends of Saga and Song', 'Veterans of the Fang', 'Saga of the Beastslayer',
      'Saga of the Bold', 'Saga of the Great Wolf', 'Saga of the Hunter',
    ],
  },
  {
    id: 'black-templars',
    name: 'Black Templars',
    allegiance: 'imperium',
    detachments: [
      "Marshal's Household", 'The Living Miracle', 'Wrathful Procession', 'Companions of Vehemence',
      'Godhammer Assault Force', 'Vindication Task Force',
    ],
  },
  { id: 'deathwatch', name: 'Deathwatch', allegiance: 'imperium', detachments: ['Black Spear Task Force'] },
  {
    id: 'grey-knights',
    name: 'Grey Knights',
    allegiance: 'imperium',
    detachments: [
      'Argent Assault', 'Fires of Purgation', 'Immaterial Interdiction', 'Augurium Task Force', 'Banishers',
      'Brotherhood Strike', 'Hallowed Conclave', 'Sanctic Spearhead', 'Warpbane Task Force',
    ],
  },
  // ── Imperium ──
  {
    id: 'astra-militarum',
    name: 'Astra Militarum',
    allegiance: 'imperium',
    detachments: [
      'Abhuman Auxiliaries', 'Bridgehead Strike', 'Designation Force', 'Armoured Infantry', 'Combined Arms',
      'Grizzled Company', 'Hammer of the Emperor', 'Mechanised Assault', 'Recon Element', 'Siege Regiment',
      'Steel Hammer',
    ],
  },
  {
    id: 'adepta-sororitas',
    name: 'Adepta Sororitas',
    allegiance: 'imperium',
    detachments: [
      'Chorus of Condemnation', 'Sacred Champions', 'Sanctified Orators', 'Army of Faith', 'Bringers of Flame',
      'Champions of Faith', 'Hallowed Martyrs', 'Penitent Host',
    ],
  },
  {
    id: 'adeptus-mechanicus',
    name: 'Adeptus Mechanicus',
    allegiance: 'imperium',
    detachments: [
      'Cohort Acquisitus', 'Lords of the Forge', 'Luminen Auto-Choir', 'Cohort Cybernetica',
      'Data-psalm Conclave', 'Eradication Cohort', 'Explorator Maniple', 'Haloscreed Battle Clade',
      'Rad-zone Corps', 'Skitarii Hunter Cohort',
    ],
  },
  {
    id: 'imperial-knights',
    name: 'Imperial Knights',
    allegiance: 'imperium',
    detachments: [
      'Dominus Foebreakers', 'Questor Forgepact', 'Throne-bonded Outriders', 'Freeblade Company',
      'Gate Warden Lance', 'Questoris Companions', 'Spearhead-at-arms', 'Valourstrike Lance',
    ],
  },
  {
    id: 'adeptus-custodes',
    name: 'Adeptus Custodes',
    allegiance: 'imperium',
    detachments: [
      'Might of the Moritoi', 'Silent Hunters', 'Tharanatoi Hammerblow', 'Auric Champions',
      'Lions of the Emperor', 'Null Maiden Vigil', 'Shield Host', 'Solar Spearhead', 'Talons of the Emperor',
    ],
  },
  {
    id: 'imperial-agents',
    name: 'Imperial Agents',
    allegiance: 'imperium',
    detachments: [
      'Imperialis Fleet', 'Ordo Hereticus Purgation Force', 'Ordo Malleus Daemon Hunters',
      'Ordo Xenos Alien Hunters', 'Veiled Blade Elimination Force',
    ],
  },
  // ── Chaos ──
  {
    id: 'chaos-space-marines',
    name: 'Chaos Space Marines',
    allegiance: 'chaos',
    detachments: [
      'Cabal of Chaos', 'Devotees of Destruction', 'Murdertalon Raiders', 'Chaos Cult', 'Creations of Bile',
      'Cult of the Arkifane', 'Deceptors', 'Dread Talons', 'Fellhammer Siege-host', "Huron's Marauders",
      'Nightmare Hunt', 'Pactbound Zealots', 'Renegade Raiders', 'Renegade Warband', 'Soulforged Warpack',
      'Veterans of the Long War', 'Warpstrike Champions',
    ],
  },
  {
    id: 'world-eaters',
    name: 'World Eaters',
    allegiance: 'chaos',
    detachments: [
      'Butchers of Khorne', 'Brazen Engines', 'Vessels of Wrath', 'Berzerker Warband', 'Cult of Blood',
      'Goretrack Onslaught', 'Khorne Daemonkin', 'Possessed Slaughterband',
    ],
  },
  {
    id: 'emperors-children',
    name: "Emperor's Children",
    allegiance: 'chaos',
    detachments: [
      'Elegant Brutes', 'Frenzied Host', 'Spectacle of Slaughter', 'Carnival of Excess',
      'Coterie of the Conceited', 'Court of the Phoenician', 'Mercurial Host', 'Peerless Bladesmen',
      'Rapid Evisceration', "Slaanesh's Chosen",
    ],
  },
  {
    id: 'death-guard',
    name: 'Death Guard',
    allegiance: 'chaos',
    detachments: [
      'Paragons of Putrescence', 'Contagion Engines', 'Flyblown Host', 'Champions of Contagion',
      "Death Lord's Chosen", "Mortarion's Hammer", 'Shamblerot Vectorium', 'Tallyband Summoners',
      'Virulent Vectorium',
    ],
  },
  {
    id: 'thousand-sons',
    name: 'Thousand Sons',
    allegiance: 'chaos',
    detachments: [
      'Ritual of Regeneration', 'Sekhetar Cohort', 'Servants of Change', 'Changehost of Deceit', 'Grand Coven',
      'Hexwarp Thrallband', 'Rubricae Phalanx', 'Warpforged Cabal', 'Warpmeld Pact',
    ],
  },
  {
    id: 'chaos-knights',
    name: 'Chaos Knights',
    allegiance: 'chaos',
    detachments: [
      'Bastions of Tyranny', 'Hunting Warpack', 'Iconoclast Fiefdom', 'Helhunt Lance', 'Houndpack Lance',
      'Infernal Lance', 'Lords of Dread', 'Traitoris Lance',
    ],
  },
  {
    id: 'chaos-daemons',
    name: 'Chaos Daemons',
    allegiance: 'chaos',
    detachments: [
      'Cavalcade of Chaos', 'Lords of the Warp', 'Warptide', 'Blood Legion', 'Daemonic Incursion',
      'Legion of Excess', 'Plague Legion', 'Scintillating Legion', 'Shadow Legion',
    ],
  },
  // ── Xenos ──
  {
    id: 'orks',
    name: 'Orks',
    allegiance: 'xenos',
    detachments: [
      'More Dakka!', "Rollin' Deff", 'Taktikal Brigade', 'Blitz Brigade', 'Bully Boyz', 'Da Big Hunt',
      'Dread Mob', 'Freebooter Krew', 'Green Tide', 'Kult of Speed', 'Speedwaaagh!', 'War Horde',
    ],
  },
  {
    id: 'aeldari',
    name: 'Aeldari',
    allegiance: 'xenos',
    detachments: [
      'Armoured Warhost', 'Fateful Performance', 'Path of the Outcast', 'Twilight Flickers', 'Aspect Host',
      'Corsair Coterie', 'Devoted of Ynnead', 'Eldritch Raiders', 'Ghosts of the Webway', 'Guardian Battlehost',
      'Seer Council', "Serpent's Brood", 'Spirit Conclave', 'Warhost', 'Windrider Host',
    ],
  },
  {
    id: 'drukhari',
    name: 'Drukhari',
    allegiance: 'xenos',
    detachments: [
      'Exhibition of Slaughter', 'Kabalite Agonysts', 'Tools of Torment', 'Covenite Coterie', 'Kabalite Cartel',
      'Realspace Raiders', "Reaper's Wager", 'Skysplinter Assault', 'Spectacle of Spite',
    ],
  },
  {
    id: 'tyranids',
    name: 'Tyranids',
    allegiance: 'xenos',
    detachments: [
      'Ambush Predators', 'Talons of the Norn Queen', 'Warrior Bioform Onslaught', 'Assimilation Swarm',
      'Crusher Stampede', 'Invasion Fleet', 'Subterranean Assault', 'Synaptic Nexus', 'Unending Swarm',
      'Vanguard Onslaught',
    ],
  },
  {
    id: 'genestealer-cults',
    name: 'Genestealer Cults',
    allegiance: 'xenos',
    detachments: [
      'Heroes of the Uprising', 'Purestrain Broodswarm', 'Xenocult Masses', 'Biosanctic Broodsurge',
      'Brood Brothers Auxilia', 'Final Day', 'Host of Ascension', 'Outlander Claw', 'Xenocreed Congregation',
    ],
  },
  {
    id: 'necrons',
    name: 'Necrons',
    allegiance: 'xenos',
    detachments: [
      'Hand of the Dynasty', 'Skyshroud Spearhead', "The Phaeron's Armoury", 'Annihilation Legion',
      'Awakened Dynasty', 'Canoptek Court', 'Cryptek Conclave', 'Cursed Legion', 'Hypercrypt Legion',
      'Obeisance Phalanx', 'Pantheon of Woe', 'Starshatter Arsenal',
    ],
  },
  {
    id: 'leagues-of-votann',
    name: 'Leagues of Votann',
    allegiance: 'xenos',
    detachments: [
      'Armoured Trailblazers', 'Farseekers', 'Hearthguard Covenant', 'Brandfast Oathband', 'Dêlve Assault Shift',
      'Hearthband', 'Hearthfyre Arsenal', 'Mercenary Oathband', 'Needgaârd Oathband', 'Persecution Prospect',
    ],
  },
  {
    id: 'tau-empire',
    name: "T'au Empire",
    allegiance: 'xenos',
    detachments: [
      'Advanced Acquisition Cadre', 'Auxiliary Cadre', 'Experimental Prototype Cadre', 'Kauyon',
      'Kroot Hunting Pack', "Mont'ka", 'Retaliation Cadre',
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
