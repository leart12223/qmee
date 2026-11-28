// ---------- static world data (all clubs, brands and awards are fictional) ----------
const COUNTRIES = {
  ENG: { name: 'England', region: 'EU', lang: 'English', q: 2, lg: ['Premier Division', 'The Championship'], cup: 'Crown Cup',
    cities: ['Kingsbridge', 'Harrowgate', 'Northfield', 'Ashcombe', 'Wexley', 'Bramvale', 'Stourmouth', 'Highmoor', 'Calderford', 'Eastwick', 'Redcliffe', 'Thornbury', 'Millbrook', 'Larkhaven', 'Oakham Cross', 'Westmere', 'Fenwick', 'Grayport', 'Hollinsby', 'Saltmarsh'],
    fmt: ['{c} United', '{c} City', '{c} Rovers', '{c} Athletic', '{c} Town', '{c} Albion', '{c} Wanderers', '{c} County'],
    stad: ['{c} Park', '{c} Road', 'The {s} Ground', '{s} Lane', '{c} Community Stadium'],
    first: ['Jack', 'Harry', 'Callum', 'Owen', 'Reece', 'Mason', 'Tyler', 'Kieran', 'Lewis', 'Jamie', 'Connor', 'Ben', 'Aaron', 'Declan', 'Ryan', 'Liam', 'Sam', 'Josh', 'Ethan', 'Noah', 'Kofi', 'Alfie'],
    last: ['Hartley', 'Cole', 'Whitmore', 'Barnes', 'Fletcher', 'Pryce', 'Doyle', 'Ashworth', 'Kemp', 'Rowe', 'Sutton', 'Bramwell', 'Haynes', 'Okafor', 'Mensah', 'Turner', 'Gallagher', 'Ridley', 'Carver', 'Osei', 'Lambert', 'Thorne'] },
  ESP: { name: 'Spain', region: 'EU', lang: 'Spanish', q: 2, lg: ['Primera Liga', 'Segunda Liga'], cup: 'Copa del Sol',
    cities: ['Valdoria', 'Sierra Alta', 'Puerto Lumbre', 'Castellmar', 'Almedina', 'Riosol', 'Montearena', 'Villaclara', 'Torreblanca', 'San Ilario', 'Costaverde', 'Peñaroja', 'Lagomar', 'Alcarria', 'Belmonte', 'Arenales', 'Campovivo', 'Robledo', 'Fuentesol', 'Marisma'],
    fmt: ['Real {c}', '{c} CF', 'Atlético {c}', 'CD {c}', 'UD {c}', 'Deportivo {c}', 'Racing {c}', 'SD {c}'],
    stad: ['Estadio {c}', 'Estadio {s}', 'Campo de {c}', 'Nuevo {c}'],
    first: ['Álvaro', 'Sergio', 'Pablo', 'Iker', 'Mario', 'Hugo', 'Dani', 'Marcos', 'Rubén', 'Javi', 'Adrián', 'Raúl', 'Diego', 'Unai', 'Óscar', 'Carlos', 'Nico', 'Víctor', 'Andrés', 'Rodrigo'],
    last: ['Ferrer', 'Molina', 'Navarro', 'Ortega', 'Castaño', 'Iglesias', 'Vidal', 'Prieto', 'Herrera', 'Rubio', 'Salgado', 'Medina', 'Cortés', 'Lozano', 'Peña', 'Gil', 'Vega', 'Romero', 'Aranda', 'Cuesta'] },
  GER: { name: 'Germany', region: 'EU', lang: 'German', q: 0, lg: ['Erste Liga', 'Zweite Liga'], cup: 'Landespokal',
    cities: ['Hohenwald', 'Altmark', 'Steinburg', 'Kesselfeld', 'Rheinau', 'Wolfsheim', 'Eisenbach', 'Lindenau', 'Grauhafen', 'Bergstadt', 'Falkenried', 'Nordhagen', 'Silberberg', 'Weidental', 'Kronau', 'Brückenhof', 'Sonnfeld', 'Tannberg', 'Ostwall', 'Mühlheide'],
    fmt: ['FC {c}', 'SV {c}', 'VfL {c}', 'TSV {c}', '1. FC {c}', 'Eintracht {c}', 'Borussia {c}', 'SC {c}'],
    stad: ['{c} Arena', '{s}-Stadion', 'Waldstadion {c}', 'Sportpark {c}'],
    first: ['Lukas', 'Jonas', 'Felix', 'Leon', 'Niklas', 'Tim', 'Jan', 'Paul', 'Max', 'Moritz', 'Florian', 'Julian', 'Kai', 'Tobias', 'Lennart', 'Erik', 'Fabian', 'Marvin', 'Simon', 'Dennis'],
    last: ['Brandt', 'Vogel', 'Krüger', 'Lehmann', 'Hoffmann', 'Schuster', 'Keller', 'Wagner', 'Albrecht', 'Seidel', 'Winter', 'Hartmann', 'Becker', 'Graf', 'Ziegler', 'Baumann', 'Roth', 'Kraus', 'Neumann', 'Dietrich'] },
  ITA: { name: 'Italy', region: 'EU', lang: 'Italian', q: 0, lg: ['Lega Prima', 'Lega Seconda'], cup: 'Coppa Nazionale',
    cities: ['Valmonte', 'Castelfiore', 'Porto Ardente', 'San Vito', 'Rocca Serena', 'Lucerna', 'Montebasso', 'Pietralba', 'Torrenova', 'Vallarosa', 'Collina', 'Ferramonte', 'Lagoscuro', 'Borgo Reale', 'Sabbiadoro', 'Altamura', 'Fontegrande', 'Riva Bianca', 'Marenzo', 'Campobello'],
    fmt: ['AC {c}', '{c} Calcio', 'US {c}', 'Sporting {c}', 'AS {c}', 'Virtus {c}', 'Unione {c}', 'FC {c}'],
    stad: ['Stadio {c}', 'Stadio {s}', 'Stadio Comunale {c}', 'Arena {c}'],
    first: ['Lorenzo', 'Matteo', 'Alessandro', 'Federico', 'Davide', 'Riccardo', 'Andrea', 'Simone', 'Gianluca', 'Marco', 'Nicolò', 'Tommaso', 'Filippo', 'Stefano', 'Luca', 'Emanuele', 'Giacomo', 'Pietro', 'Fabio', 'Daniele'],
    last: ['Rinaldi', 'Marchetti', 'Bellini', 'Ferraro', 'Galli', 'Conti', 'Mancuso', 'Sartori', 'Benedetti', 'Orlando', 'Fumagalli', 'Caruso', 'Santoro', 'Moretti', 'De Luca', 'Vitale', 'Longo', 'Testa', 'Barbieri', 'Grasso'] },
  BRA: { name: 'Brazil', region: 'SA', lang: 'Portuguese', q: -3, lg: ['Liga Nacional A', 'Liga Nacional B'], cup: 'Taça Nacional',
    cities: ['Rio Claro', 'Porto Sereno', 'Vila Esperança', 'São Lauro', 'Campo Verde', 'Serra Azul', 'Itaporã', 'Boa Ventura', 'Nova Aurora', 'Rio Dourado', 'Santa Clarice', 'Pedra Alta', 'Mar Aberto', 'Ouro Fino', 'Ventania', 'Lagoa Funda', 'Morro Alegre', 'São Teodoro', 'Bela Praia', 'Jacarandá'],
    fmt: ['{c} FC', 'EC {c}', 'Atlético {c}', 'Sport {c}', 'Clube {c}', 'AA {c}', 'União {c}', 'Esporte {c}'],
    stad: ['Estádio {c}', 'Arena {c}', 'Estádio {s}'],
    first: ['Gabriel', 'Lucas', 'Matheus', 'Thiago', 'Rafael', 'Bruno', 'Felipe', 'Caio', 'Igor', 'Renan', 'Wesley', 'Arthur', 'Davi', 'Guilherme', 'Kauã', 'Leandro', 'Pedro', 'Henrique', 'João', 'Ruan'],
    last: ['Souza', 'Carvalho', 'Ribeiro', 'Barbosa', 'Araújo', 'Moreira', 'Teixeira', 'Cardoso', 'Rocha', 'Nogueira', 'Pires', 'Macedo', 'Lima', 'Freitas', 'Batista', 'Monteiro', 'Correia', 'Siqueira', 'Prado', 'Vasconcelos'] },
  JPN: { name: 'Japan', region: 'AS', lang: 'Japanese', q: -7, lg: ['Pro League One', 'Pro League Two'], cup: "Emperor's Shield",
    cities: ['Aomatsu', 'Kirishima', 'Hanazono', 'Takamura', 'Minato', 'Shirakawa', 'Kazegaoka', 'Yumehara', 'Asahidai', 'Ishimori', 'Hoshizora', 'Tsubaki', 'Kawanami', 'Moriyama', 'Sakuragawa', 'Umibe', 'Fujimino', 'Akagane', 'Nanairo', 'Sorano'],
    fmt: ['{c} FC', '{c} United', '{c} Thunder', '{c} Blaze', '{c} Marine', '{c} Stars', '{c} Falcons', '{c} SC'],
    stad: ['{c} Stadium', '{c} Dome', '{c} Athletic Park'],
    first: ['Haruto', 'Sota', 'Yuto', 'Riku', 'Kaito', 'Ren', 'Daiki', 'Takumi', 'Shota', 'Kenta', 'Hiroki', 'Yuma', 'Sora', 'Kosei', 'Ryo', 'Taiga', 'Itsuki', 'Naoki', 'Kazuki', 'Yamato'],
    last: ['Sato', 'Takahashi', 'Watanabe', 'Ito', 'Nakamura', 'Kobayashi', 'Yamada', 'Matsumoto', 'Inoue', 'Kimura', 'Hayashi', 'Shimizu', 'Ishikawa', 'Ogawa', 'Fujita', 'Okada', 'Hasegawa', 'Mori', 'Ikeda', 'Aoki'] },
};
const CONT_CUPS = { EU: 'Continental Champions Cup', SA: 'Copa Continental', AS: 'Asian Champions Cup' };
const INTL_CHAMPS = { EU: 'European Championship', SA: 'South American Championship', AS: 'Asian Cup' };

const NATIONS = {
  ENG: { n: 'England', s: 82, r: 'EU' }, ESP: { n: 'Spain', s: 85, r: 'EU' }, GER: { n: 'Germany', s: 83, r: 'EU' }, ITA: { n: 'Italy', s: 81, r: 'EU' },
  BRA: { n: 'Brazil', s: 85, r: 'SA' }, JPN: { n: 'Japan', s: 75, r: 'AS' }, FRA: { n: 'France', s: 86, r: 'EU' }, POR: { n: 'Portugal', s: 83, r: 'EU' },
  NED: { n: 'Netherlands', s: 81, r: 'EU' }, BEL: { n: 'Belgium', s: 78, r: 'EU' }, CRO: { n: 'Croatia', s: 78, r: 'EU' }, DEN: { n: 'Denmark', s: 77, r: 'EU' },
  SUI: { n: 'Switzerland', s: 75, r: 'EU' }, AUT: { n: 'Austria', s: 75, r: 'EU' }, TUR: { n: 'Türkiye', s: 74, r: 'EU' }, NOR: { n: 'Norway', s: 74, r: 'EU' },
  POL: { n: 'Poland', s: 72, r: 'EU' }, SRB: { n: 'Serbia', s: 73, r: 'EU' }, SCO: { n: 'Scotland', s: 70, r: 'EU' }, SWE: { n: 'Sweden', s: 73, r: 'EU' },
  ARG: { n: 'Argentina', s: 86, r: 'SA' }, URU: { n: 'Uruguay', s: 77, r: 'SA' }, COL: { n: 'Colombia', s: 76, r: 'SA' }, ECU: { n: 'Ecuador', s: 72, r: 'SA' },
  CHI: { n: 'Chile', s: 69, r: 'SA' }, PAR: { n: 'Paraguay', s: 70, r: 'SA' }, PER: { n: 'Peru', s: 68, r: 'SA' }, VEN: { n: 'Venezuela', s: 67, r: 'SA' },
  KOR: { n: 'Korea Republic', s: 73, r: 'AS' }, IRN: { n: 'Iran', s: 69, r: 'AS' }, AUS: { n: 'Australia', s: 70, r: 'AS' }, KSA: { n: 'Saudi Arabia', s: 65, r: 'AS' },
  QAT: { n: 'Qatar', s: 62, r: 'AS' }, UZB: { n: 'Uzbekistan', s: 65, r: 'AS' }, IRQ: { n: 'Iraq', s: 62, r: 'AS' }, UAE: { n: 'UAE', s: 61, r: 'AS' },
  MEX: { n: 'Mexico', s: 73, r: 'NA' }, USA: { n: 'USA', s: 73, r: 'NA' }, CAN: { n: 'Canada', s: 70, r: 'NA' },
  SEN: { n: 'Senegal', s: 75, r: 'AF' }, MAR: { n: 'Morocco', s: 77, r: 'AF' }, NGA: { n: 'Nigeria', s: 73, r: 'AF' }, EGY: { n: 'Egypt', s: 70, r: 'AF' },
  CMR: { n: 'Cameroon', s: 70, r: 'AF' }, GHA: { n: 'Ghana', s: 69, r: 'AF' }, CIV: { n: 'Ivory Coast', s: 73, r: 'AF' },
};
const NAT_COL = { ENG: ['#f4f4f4', '#1a2a6c'], ESP: ['#c60b1e', '#ffc400'], GER: ['#f4f4f4', '#151515'], ITA: ['#1f5fd1', '#f4f4f4'], BRA: ['#ffd400', '#0a7d3b'], JPN: ['#16226b', '#f4f4f4'],
  FRA: ['#1b2f6b', '#f4f4f4'], POR: ['#b5121b', '#0c6b2e'], NED: ['#ff7a00', '#151515'], ARG: ['#7cc4f2', '#f4f4f4'], BEL: ['#c8102e', '#151515'], CRO: ['#f4f4f4', '#d0102e'],
  URU: ['#68b7ea', '#151515'], KOR: ['#d81e34', '#151515'], MEX: ['#0a6b3a', '#f4f4f4'], USA: ['#f4f4f4', '#1a2a6c'], MAR: ['#c1272d', '#0a6b3a'], SEN: ['#f4f4f4', '#0a8a3a'] };
const natColor = code => NAT_COL[code] || (() => { const c = CLUB_COLS[[...code].reduce((s, ch) => s + ch.charCodeAt(0), 0) % CLUB_COLS.length]; return c; })();

const CLUB_COLS = [['#c8102e', '#ffffff'], ['#1d4fa3', '#ffffff'], ['#ffd100', '#1d1d1b'], ['#132257', '#ffffff'], ['#6cabdd', '#1c2c5b'], ['#e8222b', '#ffffff'],
  ['#00a650', '#ffffff'], ['#7a263a', '#62c5f0'], ['#fdb913', '#231f20'], ['#1a1a1a', '#ffffff'], ['#ffffff', '#0b2a4a'], ['#ff6a00', '#101820'], ['#5a2d82', '#f2c300'],
  ['#0057b8', '#ffd700'], ['#d71920', '#111111'], ['#1e7b3c', '#ffd400'], ['#00205b', '#e03a3e'], ['#8b0000', '#f5d76e'], ['#2a9df4', '#ffffff'], ['#e4002b', '#0033a0'],
  ['#4b1e8a', '#ffffff'], ['#00808a', '#ffffff'], ['#f4a300', '#00205b'], ['#9b111e', '#1a1a1a'], ['#ffffff', '#c8102e'], ['#0b5e3c', '#ffffff']];
const PATS = ['plain', 'stripes', 'hoops', 'sash', 'halves', 'pinstripes', 'chevron', 'quarters'];
const SPONSORS = ['Northwind Air', 'Bluepeak Bank', 'Solara Energy', 'Kaiju Mobile', 'Velo Motors', 'Harbor Insurance', 'Pixelforge', 'Crestline', 'Orbit Telecom', 'Vanta Tyres',
  'Lumen Tech', 'Oakridge Homes', 'Fjord Shipping', 'Sakura Bank', 'Atlas Freight', 'Brisa Airlines', 'Monteverde Coffee', 'Halcyon Hotels', 'Quanta Cloud', 'Riverstone'];

const BRANDS = [
  { id: 'strivo', n: 'Strivo', c: '#ff5b3a', rep: 12 }, { id: 'kinetiq', n: 'Kinetiq', c: '#3fc1ff', rep: 22 }, { id: 'nimbus', n: 'Nimbus', c: '#29b866', rep: 32 },
  { id: 'volta', n: 'Volta', c: '#ffd23f', rep: 42 }, { id: 'apexa', n: 'Apexa', c: '#a483ff', rep: 55 }, { id: 'ferox', n: 'Ferox', c: '#ff6fa8', rep: 68 }];
const BOOT_STYLES = ['Classic Leather', 'Speed Knit', 'Control Grip', 'Sock Collar'];
const BOOT_COLORS = ['#111111', '#f4f4f4', '#ff5b3a', '#ffd23f', '#3fc1ff', '#29b866', '#a483ff', '#ff6fa8', '#ff9b1a', '#1d4fa3'];

const ATTRS = ['pac', 'sho', 'pas', 'dri', 'def', 'phy', 'com'];
const ATTR_NAME = { pac: 'Pace', sho: 'Shooting', pas: 'Passing', dri: 'Dribbling', def: 'Defending', phy: 'Physical', com: 'Composure' };
const POS_W = {
  ST: { sho: 0.34, pac: 0.2, dri: 0.16, phy: 0.15, com: 0.15 }, W: { pac: 0.3, dri: 0.3, sho: 0.15, pas: 0.15, com: 0.1 },
  CAM: { pas: 0.3, dri: 0.25, sho: 0.2, com: 0.15, pac: 0.1 }, CM: { pas: 0.35, def: 0.15, dri: 0.15, phy: 0.15, com: 0.2 },
  CDM: { def: 0.35, pas: 0.25, phy: 0.25, com: 0.15 }, FB: { def: 0.3, pac: 0.3, phy: 0.2, pas: 0.2 },
  WB: { pac: 0.3, def: 0.2, pas: 0.25, dri: 0.15, phy: 0.1 }, CB: { def: 0.45, phy: 0.3, pac: 0.1, com: 0.15 } };
const POS_NAME = { ST: 'Striker', W: 'Winger', CAM: 'Attacking Mid', CM: 'Central Mid', CDM: 'Defensive Mid', FB: 'Full-Back', WB: 'Wing-Back', CB: 'Centre-Back', GK: 'Goalkeeper' };
const RETRAIN = { W: ['ST', 'CAM', 'WB'], ST: ['W', 'CAM'], CAM: ['CM', 'W', 'ST'], CM: ['CAM', 'CDM'], CDM: ['CM', 'CB'], FB: ['WB', 'CB'], WB: ['FB', 'W'], CB: ['CDM', 'FB'] };
const ROLES = ['Academy', 'Bench', 'Rotation', 'Starter', 'Key Player'];
const CATS = ['friendly', 'youth', 'league', 'cup', 'cont', 'intl'];
const CAT_NAME = { friendly: 'Friendlies', youth: 'U21 / Reserves', league: 'League', cup: 'Domestic Cup', cont: 'Continental', intl: 'International' };

const PERKS = {
  finesse: { n: 'Finesse Curler', d: 'Curl on shots and passes +30%', req: a => a.sho >= 70 && a.dri >= 66, cost: 3, rq: 'SHO 70 · DRI 66' },
  power: { n: 'Power Shot', d: 'Shots fly 12% faster, keepers react later', req: a => a.sho >= 76 && a.phy >= 62, cost: 3, rq: 'SHO 76 · PHY 62' },
  ice: { n: 'Ice Veins', d: 'Penalties and free-kicks wobble 40% less', req: a => a.com >= 74, cost: 3, rq: 'COM 74' },
  vision: { n: 'Vision', d: 'Teammates read your through-balls sooner', req: a => a.pas >= 74, cost: 3, rq: 'PAS 74' },
  poacher: { n: 'Fox in the Box', d: '1v1s and headers wobble 25% less', req: a => a.sho >= 72 && a.com >= 66, cost: 3, rq: 'SHO 72 · COM 66' },
  wall: { n: 'Brick Wall', d: 'Bigger block radius, longer slide tackles', req: a => a.def >= 72, cost: 3, rq: 'DEF 72' },
  engine: { n: 'Engine', d: 'Pace declines half as fast after 30', req: a => a.phy >= 72, cost: 2, rq: 'PHY 72' },
  leader: { n: 'Natural Leader', d: 'Leadership grows faster, longer captain shouts', req: () => P.leadership >= 50, cost: 2, rq: 'Leadership 50' },
};

const HL_W = {
  ST: { shot1v1: 4, longshot: 1, header: 2, throughball: 0.6, cross: 0.2, freekick: 0.8, penalty: 0.5, block: 0.2 },
  W: { shot1v1: 2.2, longshot: 1, header: 0.5, throughball: 1.8, cross: 2.6, freekick: 0.9, penalty: 0.3, block: 0.5 },
  CAM: { shot1v1: 1.4, longshot: 1.6, header: 0.3, throughball: 3.2, cross: 0.8, freekick: 1.8, penalty: 0.4, block: 0.4 },
  CM: { shot1v1: 0.6, longshot: 1.8, header: 0.4, throughball: 2.8, cross: 0.6, freekick: 1.2, penalty: 0.2, block: 1.6 },
  CDM: { shot1v1: 0.2, longshot: 1, header: 0.4, throughball: 2.2, freekick: 0.6, block: 3.4 },
  FB: { shot1v1: 0.3, longshot: 0.4, cross: 3, throughball: 1, block: 3 },
  WB: { shot1v1: 0.6, longshot: 0.4, cross: 3.2, throughball: 1.3, block: 2.2 },
  CB: { header: 1.4, longshot: 0.2, throughball: 0.6, block: 4.2 } };
const HL_NAME = { shot1v1: '1v1 with the keeper', longshot: 'Shot from distance', header: 'Cross incoming — attack it', throughball: 'Through-ball on', cross: 'Whip in a cross',
  freekick: 'Free-kick in range', penalty: 'Penalty!', block: 'Defend the counter', shootout: 'Shoot-out penalty', testimonial: 'Testimonial moment' };
