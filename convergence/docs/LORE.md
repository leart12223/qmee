# Bleach: Convergence of the Abyss — Lore Bible

Private, non-commercial fan project. This document summarises Bleach canon (Tite Kubo's manga, the Studio Pierrot anime, and the official light novels) in our own words, for use by game designers. Where canon is unclear or anime-only, it says so. Ability data lives in `data/abilities.json`, built by `data/build_abilities.py`.

> **Kidō incantations.** Canon Kidō chants are published translation text, so we do not reproduce them. Every `incantation` field is `null`; the ability's `lore` notes when a canon chant exists. Writers should create original chants for in-game use if needed.

---

## 1. Cosmology

### The Three Worlds (and beyond)
Bleach's universe is a set of linked worlds that souls move between. The balance of souls among them must hold steady. If it doesn't, the worlds risk collapse, which is why the Soul Reapers' duty (and their conflict with the Quincy) matters.

| Realm | Summary |
|---|---|
| **World of the Living (Human World)** | The material world. Spiritually aware humans can see Pluses and Hollows. The story is centred on **Karakura Town**, a spiritually dense town watched over by a Soul Reaper on assignment. |
| **Soul Society (尸魂界)** | The afterlife where purified souls go. Made of reishi, so spiritual beings have physical bodies there. It holds the Seireitei and Rukongai. |
| **Seireitei (瀞霊廷)** | The walled inner city of Soul Society. Home to the Gotei 13, the noble houses, Central 46 and the Shin'ō Academy. Its walls are made of **sekkiseki** (殺気石), a stone that blocks reiatsu, and when threatened they fall into place as a barrier. |
| **Rukongai (流魂街)** | The "Wandering Souls' Town" around the Seireitei. It has 80 districts in each of four directions (North, South, East, West). District 1 is the most orderly and District 80 is the most lawless (Zaraki is the 80th North district). Most residents need little food, unless they have spiritual power. |
| **Hueco Mundo (虚圏)** | The Hollows' world: an endless night desert of white sand, a crescent moon and quartz-like trees. Under the sand lies the **Menos Forest**. Aizen built the fortress **Las Noches** there, with a false sky inside its dome. |
| **Dangai (断界)** | The Precipice World, a corridor between Soul Society and the Human World crossed through a **Senkaimon**. The **Kōtotsu** (a cleaner) sweeps it periodically, and the **Kōryū** (current of restriction) traps travellers. Time inside can be manipulated (Urahara's and Aizen's training, the Dangai training in the Arrancar arc). |
| **Hell (地獄)** | A realm for souls whose sins in life were too great for Soul Society. Its gates (the **Jigoku no Mon**) open when such a soul's Hollow is purified. Captains who die are given a special funeral (the Konsō Reisai) so their great reiatsu does not drift into Hell. Hell is explored in the anime film *Hell Verse* and in the manga's final one-shot *No Breathes From Hell*. |
| **Reiōkyū (霊王宮)** | The Soul King's Palace, floating above Soul Society in its own dimension. Guarded by the **Royal Guard (Zero Division)**. It is reached through the **Ōken** (royal key) or the light-bridge entrance. |
| **Shadow Realm (Schatten Bereich)** | The Wandenreich's hidden empire inside the Seireitei's own shadows. Shadows serve as gateways into it. |

### The Soul King (霊王)
The Soul King is the linchpin that keeps the worlds separated and stable. In ancient times, the founders of the five great noble houses sealed a primordial being, the Soul King. They removed his limbs and organs and imprisoned him as a living keystone. His severed parts became independent entities:

- **Right Arm**: Mimihagi, a deity worshipped by the Shiba clan; its power stops things.
- **Left Arm**: Pernida Parnkgjas, a Sternritter, whose power advances things.
- **Heart**: Gérard Valkyrie.
- **Brain**: unseen.

Yhwach is the Soul King's son. When Yhwach absorbed the Soul King, the world began to collapse. It was stabilised only when the remains of Yhwach were set in place as a new linchpin.

### Souls, Chains and the Cycle
- **Plus (整)**: a normal departed soul. A **Chain of Fate** (因果の鎖) links it to its body or to a place.
- **Encroachment**: once the chain is cut, it is slowly eaten away. When it is gone, the soul's heart turns into a Hollow mask and a hole opens in its chest.
- **Konsō (魂葬)**: the soul burial a Soul Reaper performs with the butt of the Zanpakutō hilt, sending a Plus to Soul Society.
- **Purification**: when a Zanpakutō cuts a Hollow, it washes away the Hollow's sins and sends it on. If it was a sinner, it goes to Hell instead.
- **Quincy destruction**: Quincy arrows destroy a Hollow's soul completely. That removes souls from the cycle and upsets the balance.

### Spiritual energy terms
| Term | Meaning |
|---|---|
| **Reiryoku (霊力)** | Raw spiritual power: the potential a being holds. |
| **Reiatsu (霊圧)** | Spiritual pressure: reiryoku pushed outward, which can be felt and can crush weaker beings. |
| **Reishi (霊子)** | Spirit particles: what spiritual matter is made of. Quincy gather them. |
| **Reiraku (霊絡)** | Visual "ribbons" that show a soul's spiritual ties. A Soul Reaper's ribbon is red. |
| **Saketsu & Hakusui (鎖結・魄睡)** | The organs that hold a Soul Reaper's power. If they are pierced, the power is lost (Senka targets them). |

---

## 2. Playable Races

### 2.1 Soul Reapers (死神, Shinigami)
**Role:** guardians of soul balance. They wield Zanpakutō and master four combat arts. **Resource:** Reiatsu. **Movement:** Shunpo.

**Training.** Soul Reapers train at the **Shin'ō Academy** (真央霊術院), a six-year course that gifted students can finish early (Gin graduated in one year, Tōshirō quickly). Graduates join the Gotei 13, the Kidō Corps, the Onmitsukidō, or the Royal Guard if they are elite. Each division is ranked by seats: Captain, Lieutenant, then 3rd through 20th seats.

**The four arts (斬拳走鬼, Zan-Ken-Sō-Ki):**
1. **Zanjutsu (斬術)**: swordsmanship. Kenpachi, Unohana (the first Kenpachi), Byakuya and Ichibē show different extremes of it.
2. **Hakuda (白打)**: unarmed combat. Its peak is **Shunkō** (瞬閧), which fuses Kidō into Hakuda (Yoruichi, Suì-Fēng).
3. **Hohō (歩法)**: footwork. **Shunpo** is the core skill. Advanced forms include **Utsusemi** (an afterimage decoy) and **Senka** (strike from behind at the Saketsu and Hakusui).
4. **Kidō (鬼道)**: spellcasting, split into:
   - **Hadō (破道)**: Way of Destruction, numbered #1–#99. Higher numbers are more powerful and harder to cast.
   - **Bakudō (縛道)**: Way of Binding, numbered #1–#99. Binding, sealing, barriers and utility.
   - **Kaidō (回道)**: healing. It is the 4th Division's specialty.
   - **Forbidden Kidō (禁術)**: for example **Kūkanten'i** (spatial transfer) and **Jikanteishi** (time stop). Tessai Tsukabishi used both to save the Visored, and was exiled for it.
   - **Techniques**: **Eishōhaki** (skip the chant at a power cost), **Nijū Eishō** (chant two spells together), **Kōjutsu Eishō** (chant after casting), and counter-kidō.

**Canon numbered Kidō in the database:**
- **Hadō**: #1 Shō, #4 Byakurai, #11 Tsuzuri Raiden, #31 Shakkahō, #32 Ōkasen, #33 Sōkatsui, #54 Haien, #57 Daichi Tenyō (anime), #58 Tenran, #63 Raikōhō, #73 Sōren Sōkatsui, #78 Zangerin (anime), #88 Hiryū Gekizoku Shinten Raihō, #90 Kurohitsugi, #91 Senjū Kōten Taihō, #96 Ittō Kasō, #99 Goryū Tenmetsu (supplementary; attribution uncertain).
- **Bakudō**: #1 Sai, #4 Hainawa, #8 Seki, #9 Geki, #9 Hōrin (anime), #12 Fushibi, #21 Sekienton, #26 Kyokkō, #30 Shitotsu Sansen, #37 Tsuriboshi, #39 Enkōsen, #58 Kakushitsuijaku, #61 Rikujōkōrō, #62 Hyapporankan, #63 Sajō Sabaku, #73 Tozanshō, #75 Gochūtekkan, #77 Tenteikūra, #79 Kuyō Shibari, #81 Dankū, #99 Kin and Bankin.

**Zanpakutō (斬魄刀).** Every Zanpakutō starts as an **Asauchi** forged by Ōetsu Nimaiya of the Royal Guard. Over time it takes on its owner's soul and develops a living **spirit** with a name, a personality and an inner world. Owners reach the spirit through **Jinzen** (sword meditation).

**Release states:**

| State | Requirement | Effect |
|---|---|---|
| Sealed | — | An ordinary katana (shape varies). |
| **Shikai (始解)** | Learn the spirit's name. Release with a command plus the name, e.g. Byakuya's "Scatter, Senbonzakura". | The blade transforms and gains its core ability. Some are always released, like Zangetsu and Kenpachi's Nozarashi. |
| **Bankai (卍解)** | Materialise the spirit in the outer world and subjugate it. Usually takes 10+ years; Ichigo did it in three days with the **Tenshintai** doll. | Power rises roughly 5–10×, with a new form and name. A damaged Bankai cannot be fully repaired except through Nimaiya's re-forging. Wandenreich medallions can steal a Bankai, but Hollow-infused users are immune. |

**Zanpakutō categories:** Zanpakutō fall into several types:
- **Direct attack**: Zangetsu, Nozarashi.
- **Elemental**: Hyōrinmaru, the strongest ice type; Ryūjin Jakka, the strongest fire type.
- **Kidō type**: Tobiume, Sōgyo no Kotowari.
- **Illusion**: Kyōka Suigetsu.
- **Poison**: Ashisogi Jizō.
- **Healing**: Minazuki.
- **Conceptual**: Katen Kyōkotsu, Ichimonji.

The database's `zanpakutoArchetypes` list 28 canon blades, and `customization.soul_reaper` provides creator archetypes.

**Hybrid unlocks:**
- **Visored (仮面の軍勢)**: Soul Reapers hollowfied by Aizen's experiments 110 years before the story. They learned to control an inner Hollow and wear its mask for a limited time:
  - Shinji Hirako, Hiyori Sarugaki, Lisa Yadōmaru, Love Aikawa, Rose Ōtoribashi, Kensei Muguruma, Mashiro Kuna and Hachigen Ushōda.
  - Ichigo is also a Visored.
  - Masked Visored can fire Ceros.
- **Fullbring (完現術)**: human powers that draw out the soul inside objects. Fullbringers' mothers were attacked by Hollows before they were born. **Xcution** (Ginjō, Tsukishima, Riruka, Yukio, Jackie, Giriko, Shishigawara) taught Ichigo his Fullbring. Chad's arms and Orihime's Shun Shun Rikka are closely related human powers.

#### Gotei 13 (護廷十三隊)
The table below shows the line-up at the start of the series, with later holders in brackets.

| Div | Captain | Lieutenant | Specialty | Flower |
|---|---|---|---|---|
| 1 | Yamamoto (→ Kyōraku) | Sasakibe (→ Nanao Ise) | Command | Chrysanthemum |
| 2 | Suì-Fēng | Ōmaeda | Onmitsukidō, covert ops | Pasqueflower |
| 3 | Gin Ichimaru (→ Rose) | Izuru Kira | Frontline | Marigold |
| 4 | Retsu Unohana (→ Isane) | Isane Kotetsu | Relief, Kaidō | Bellflower |
| 5 | Sōsuke Aizen (→ Shinji) | Momo Hinamori | General / Kidō | Lily of the valley |
| 6 | Byakuya Kuchiki | Renji Abarai | Law and discipline | Camellia |
| 7 | Sajin Komamura (→ Iba) | Tetsuzaemon Iba | Frontline | Iris |
| 8 | Shunsui Kyōraku (→ Lisa) | Nanao Ise | General / Kidō scholarship | Strelitzia |
| 9 | Kaname Tōsen (→ Kensei) | Shūhei Hisagi | Security; *Seireitei Communication* | White poppy |
| 10 | Tōshirō Hitsugaya | Rangiku Matsumoto | Frontline / Karakura deployment | Narcissus |
| 11 | Kenpachi Zaraki | Yachiru Kusajishi | Pure combat | Yarrow |
| 12 | Mayuri Kurotsuchi | Nemu Kurotsuchi | SRDI (research) | Thistle |
| 13 | Jūshirō Ukitake (→ Rukia) | (Kaien Shiba †; later Rukia) | General | Snowdrop |

*Flower insignia should be checked against the official Character Books before final art.*

**Other Soul Society bodies:**
- **Central 46** (四十六室): the judicial council of 40 sages and 6 judges.
- **Kidō Corps** (鬼道衆): Kidō specialists. Tessai was once their Grand Kidō Chief.
- **Onmitsukidō** (隠密機動): the Stealth Force, which includes the Executive Militia and the Detention Unit.
- **Royal Guard / Zero Division** (零番隊): Ichibē Hyōsube, Ōetsu Nimaiya, Tenjirō Kirinji, Kirio Hikifune and Senjumaru Shutara.
- **Shin'ō Academy**: the Soul Reaper training school.
- **The four (formerly five) great noble houses**: Kuchiki, Shihōin, Shiba (fallen) and Tsunayashiro, plus the Ise lineage of Kyōraku and the Kyōraku family itself.

### 2.2 Quincy (滅却師)
**Role:** human Hollow-hunters who destroy rather than purify. **Resource:** Reishi, gathered from the surroundings, so they grow stronger in reishi-rich realms. **Movement:** Hirenkyaku.

**History.** The Quincy descend from **Yhwach**, the Soul King's son. As an infant he could neither see, hear nor speak. He learned by giving pieces of his soul to others, healing their flaws, and taking back their power and knowledge when they died.

Because Quincy destroyed Hollows, the Gotei 13 waged a war of extermination about 1,000 years ago, and again about 200 years before the story. Survivors scattered:
- The Ishida family (Sōken, Ryūken, Uryū) lived among humans.
- Yhwach's **Wandenreich** (Vandenreich, 見えざる帝国, "Invisible Empire") hid in the Seireitei's shadows and returned for the **Thousand-Year Blood War**.

**Bloodlines:**
- **Echt (純血統)**: pure Quincy lineage.
- **Gemischt (混血統)**: mixed lineage. When Yhwach regained his power with **Auswählen** (聖別), nine years before the story, he drained the "impure" Gemischt. Masaki Kurosaki was Echt, but her Hollow-tainted power was still taken, which left her defenceless against Grand Fisher.

**Core arts:**
- **Heilig Bogen / Heilig Pfeil (神聖滅矢)**: a reishi bow and arrows. A Quincy's bow takes a personal form, such as Uryū's Kojaku and **Ginrei Kojaku** (named for Sōken), or Ryūken's handgun bow.
- **Hirenkyaku (飛廉脚)**: high-speed movement on a stream of reishi.
- **Blut (血装)**: reishi carried in the blood:
  - **Blut Vene (静血装)**: defence.
  - **Blut Arterie (動血装)**: offence.
  - Only one can be active at a time, except for Yhwach.
  - Yhwach's **Blut Vene Anhaben** extends it as a protective shell.
- **Seele Schneider (魂を切り裂くもの)**: a vibrating reishi blade that can also be fired as an arrow.
- **Gintō (銀筒)**: silver tubes of liquid reishi used to cast spells.
  - Known spells include **Gritz, Heizen, Wolke** and **Sprenger** (four Seele Schneider plus one Gintō in a pentacle).
  - Chanted spells are **Kirchenlied** (hymns), for example **Sankt Zwinger** (Holy Cage).
- **Ransōtengai (乱装天傀)**: reishi threads that move one's own body, so a Quincy can fight on through injuries.
- **Sklaverei (聖隷)**: forcibly absorbs reishi, including reishi that makes up other beings.
- **Licht Regen (光の雨)**: a storm of about 1,200 arrows.
- **Schatten (影)**: travel through shadows.
- **Medallions**: steal Bankai.
- **Sankt Altar (簒奪聖壇)**: Yhwach takes others' powers for himself.

**Sanrei Glove (散霊手套)**: a Quincy training gauntlet that scatters gathered reishi. Training with it and then removing it at the limit unleashes **Quincy: Letzt Stil** (滅却師最終形態), a final form that historically costs the Quincy his powers.

**Quincy cross variants.** All crosses focus reishi:
- Uryū's pentacle pendant and bracelet.
- Sōken's cross.
- Ryūken's.
- The Wandenreich's star and cross emblems.
- Sternritter crosses built into weapons.

**Vollständig (完聖体)**: the Wandenreich's modern holy form. It replaces Letzt Stil with a halo and wings. Named examples:

| Vollständig | User |
|---|---|
| **Biskiel** | Quilge Opie |
| **Tatarforas** | Äs Nödt |
| **Freund Schild** | Jugram Haschwalth |
| **Jilliel** | Lille Barro |

**Ranks of the Wandenreich:**
- **Sternritter (星十字騎士団)**: elite knights, each granted a **Schrift** (聖文字) letter by Yhwach.
- **Schutzstaffel**: Yhwach's personal guard.
- **Jagdarmee**: the hunting army.
- **Soldat**: rank-and-file soldiers.

**Sternritter Schrift (A–Z):**

| Letter | Bearer | Schrift |
|---|---|---|
| A | Yhwach / Uryū Ishida | The Almighty / The Antithesis |
| B | Jugram Haschwalth | The Balance |
| C | Pernida Parnkgjas | The Compulsory |
| D | Askin Nakk Le Vaar | The Deathdealing |
| E | Bambietta Basterbine | The Explode |
| F | Äs Nödt | The Fear |
| G | Liltotto Lamperd | The Glutton |
| H | Bazz-B | The Heat |
| I | Cang Du | The Iron |
| J | Quilge Opie | The Jail |
| K | BG9 | (unrevealed) |
| L | PePe Waccabrada | The Love |
| M | Gérard Valkyrie | The Miracle |
| N | Robert Accutrone | The Nightmare |
| O | Driscoll Berci | The Overkill |
| P | Meninas McAllon | The Power |
| Q | Berenice Gabrielli | The Question |
| R | Jerome Guizbatt | The Roar |
| S | Mask De Masculine | The Superstar |
| T | Candice Catnipp | The Thunderbolt |
| U | NaNaNa Najahkoop | The Underbelly |
| V | Gremmy Thoumeaux | The Visionary |
| W | Nianzol Weizol | The Wind |
| X | Lille Barro | The X-Axis |
| Y | Royd & Loyd Lloyd | The Yourself |
| Z | Giselle Gewelle | The Zombie |

### 2.3 Hollows and Arrancar (虚・破面)
**Role:** fallen souls driven by hunger. They evolve through devouring others. **Resource:** Hunger. **Movement:** Sonído (Arrancar).

**Evolution ladder:**

1. **Plus**: Encroachment eats away the Chain of Fate.
2. **Hollow**: the soul loses its heart, gains a mask and a hole in its chest, and devours souls. Common Hollows regenerate and have beast-like powers.
3. **Gillian (Menos Grande)**: hundreds of Hollows merge into a black-robed giant with a long nose. It fires Ceros and is usually mindless.
4. **Adjuchas**: one mind wins out inside the Gillian. Adjuchas are smaller, intelligent and individually shaped. They must keep eating or they regress and lose themselves. Grimmjow was a panther Adjuchas.
5. **Vasto Lorde**: human-sized and extremely rare. Aizen judged them stronger than captains. Harribel, Stark, Barragan and Ulquiorra came from this class.
6. **Arrancar (破面)**: Hollows whose masks are torn off, either naturally (as with Grimmjow's original pack) or with the Hōgyoku. They have a humanoid form, a mask fragment, a Hollow hole and a **Zanpakutō** that seals their true form. Arrancar that are not Espada are numbered 11 and up. **Numeros** are numbered 11 and above; **Privaron Espada** are former Espada with three-digit numbers.

**Arrancar arts:**
- **Cero (虚閃)**: a charged energy beam. Its colour depends on the user. Canon variants:
  - **Gran Rey Cero**: Espada only; the user mixes in blood from a cut hand.
  - **Cero Oscuras**: Ulquiorra's black Cero.
  - **Cero Metralleta**: Stark fires a thousand Ceros at once.
  - **Cero Doble**: Nel swallows an incoming Cero and returns it.
  - **Cero Sincrético**: Pesche and Dondochakka combine their Ceros.
  - **Tongue Cero**: Nnoitra.
  - "Cero Cornea" is listed but has unclear attribution.
- **Bala (虚弾)**: hardened-reiatsu bullets. About 20 times faster than a Cero, but weaker.
- **Sonído (響転)**: high-speed step. Zommari's **Gemelos Sonído** creates clones.
- **Hierro (鋼皮)**: steel skin. Nnoitra's was the hardest.
- **Pesquisa (探査回路)**: a radar for sensing reiatsu.
- **Garganta (黒腔)**: tears through space between worlds.
- **Negación (反膜)**: a Menos rescue light that isolates its target. The **Caja Negación** is a punishment cube that seals someone away temporarily.
- **High-speed regeneration (超速再生)**: most Arrancar lose it. Ulquiorra kept it, except for his brain and organs.
- **Resurrección (帰刃)**: releases the sealed Hollow form with a command and a name, e.g. Grimmjow's "Grind, Pantera".
- **Resurrección: Segunda Etapa (刀剣解放第二階層)**: a second release. Only Ulquiorra has shown it.

**The Espada (十刃)**: the ten strongest of Aizen's Arrancar. Each one embodies an **aspect of death**, and their number tattoo marks their rank.

| # | Espada | Aspect | Resurrección | Command |
|---|---|---|---|---|
| 0 (10) | Yammy Llargo | Rage | Ira | Enrage |
| 1 | Coyote Stark (with Lilynette) | Solitude | Los Lobos | Kick about |
| 2 | Barragan Louisenbairn | Old Age | Arrogante | Rot |
| 3 | Tier Harribel | Sacrifice | Tiburón | Hunt/Destroy (*Ute*) |
| 4 | Ulquiorra Cifer | Nihilism | Murciélago (+ Segunda Etapa) | Enclose |
| 5 | Nnoitra Gilga | Despair | Santa Teresa | Pray |
| 6 | Grimmjow Jaegerjaquez | Destruction | Pantera | Grind |
| 7 | Zommari Rureaux | Intoxication | Brujería | (unconfirmed) |
| 8 | Szayel Aporro Granz | Madness | Fornicarás | Sip |
| 9 | Aaroniero Arruruerie | Greed | Glotonería | Devour |

**Other notable Arrancar:**
- Nelliel Tu Odelschwanck, former 3rd Espada (Gamuza, Lanzador Verde).
- Luppi Antenor, temporary 6th Espada (Trepadora).
- Dordoni and Cirucci of the Privaron Espada (Giralda, Golondrina).
- Wonderweiss Margela (Extinguir), built to seal Ryūjin Jakka.
- The Tres Bestias: Harribel's fracción.
- Grand Fisher, a pre-Arrancar Hollow who later became an Arrancar in the anime.

**After the war.** Barragan ruled Hueco Mundo before Aizen. After Aizen's defeat, Harribel became its ruler until the Wandenreich invaded. In the Thousand-Year Blood War, the Quincy enslaved Arrancar into the **Jagdarmee**.

---

## 3. Major factions and timeline (brief)

1. **Ancient era**: the five founding houses seal the Soul King. Yhwach is born, and Quincy and Soul Reapers clash about 1,000 years ago. Unohana (as Yachiru, the first Kenpachi) and Yamamoto found the Gotei 13.
2. **About 200 years ago**: the Quincy extermination.
3. **110 years ago (Turn Back the Pendulum)**: Aizen's hollowfication experiments create the Visored. Urahara, Tessai and Yoruichi flee to the Human World.
4. **Substitute Soul Reaper arc**: Rukia gives her power to Ichigo.
5. **Soul Society arc**: Rukia's execution and Aizen's betrayal. Aizen takes the Hōgyoku and leaves with Gin and Tōsen.
6. **Arrancar / Hueco Mundo arcs**: Orihime is captured and the Espada are fought in Las Noches.
7. **Fake Karakura Town arc**: Aizen is defeated with Ichigo's Mugetsu, and Ichigo loses his powers.
8. **Lost Substitute Shinigami (Fullbring) arc**: Xcution. Ichigo's powers are restored by the captains' reiatsu.
9. **Thousand-Year Blood War**: Yamamoto dies, Bankai are stolen and the Soul King is killed. The Royal Guard falls and Yhwach is defeated with Uryū's help and Ichigo's strike.
10. **Epilogue (10 years later)**: the next generation (Kazui, Ichika). Afterwards comes the *No Breathes From Hell* one-shot.

**The Hōgyoku (崩玉)**: an orb created by Urahara and also by Aizen. It erases the boundary between Soul Reaper and Hollow, and grants the wishes of the hearts around it. It is the engine behind Aizen's Arrancar.

---

## 4. Power systems at a glance

| | Soul Reaper | Quincy | Hollow / Arrancar |
|---|---|---|---|
| Source of power | Own reiryoku | Ambient reishi | Devoured souls |
| Weapon | Zanpakutō | Reishi weapons (bow etc.) | Body; Arrancar Zanpakutō |
| Movement | Shunpo | Hirenkyaku | Sonído |
| Ranged attack | Kidō (Hadō) | Heilig Pfeil | Cero / Bala |
| Defence | Bakudō barriers | Blut Vene | Hierro |
| Sensing | Reiatsu sense / Kakushitsuijaku | Reishi sense | Pesquisa |
| Release states | Shikai → Bankai (→ Hollowfication) | Letzt Stil / Vollständig, Schrift | Resurrección → Segunda Etapa |
| Healing | Kaidō | (Ryūken's medicine; Gintō arts) | High-speed regeneration |
| Travel between worlds | Senkaimon / Dangai | Schatten | Garganta |

## 5. Game data notes
- `data/abilities.json` covers 303 abilities across `soul_reaper`, `quincy`, `hollow` and `shared`. Shared trees (Spiritual Power, Fullbring) are added to every race's skill-tree list.
- `source: "game"` marks techniques invented for gameplay variety that are grounded in canon behaviour. Their `lore` field explains the canon basis.
- Damage tiers: weak 20–60, mid 80–200, strong 250–600, ultimate 800+.

## Sources
- Tite Kubo, *Bleach* (manga, 74 volumes, Shueisha / VIZ Media), and *Bleach Official Character Books* (SOULs., MASKED, UNMASKED, Bleach: Official Bootleg).
- *Bleach* anime (Studio Pierrot, 2004–2012) and *Bleach: Thousand-Year Blood War* (2022–) for anime-only Kidō such as Daichi Tenyō, Zangerin and Hōrin.
- Light novels: *Can't Fear Your Own World* (Ryōgo Narita), and *Bleach: We Do Knot Always Love You*, for the Kazeshini Bankai and other supplementary details.
- *Bleach: No Breathes From Hell* (one-shot, 2021) for Hell lore.
- Community references (Bleach Wiki on Fandom: the Kidō, Gintō, Cero, Schrift, Espada, Vollständig, Hohō and Hollow list pages) were consulted where reachable. Several were not accessible during compilation, so entries marked uncertain should be checked against them.
