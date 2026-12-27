// Verlinkungs-Konvention Baustein → Werkzeug (themenneutral, DOM-frei).
//
// Der Kernnutzen der Werkzeuge entsteht, wenn ein Baustein sie VORBELEGT öffnet:
// eine Timing-Übung startet das Metronom mit passendem Tempo, ein Tuning-Baustein
// öffnet das Stimmgerät, ein Gesangs-Baustein den Referenzton.
//
// KONVENTION (in CLAUDE.md dokumentiert):
//   Route-Form:  #/werkzeug/<name>?<preset>
//   Preset:      einfache Query-Parameter, die die Werkzeug-View beim Laden liest
//                (z. B. bpm, rampe, stil, note). Unbekannte Parameter ignoriert
//                die View — Vorbelegung ist immer optional.
//
// Zwei Ebenen, spezifisch schlägt generisch:
//   1. ID_REGELN     — explizite Zuordnung für einzelne Bausteine.
//   2. GENERISCH      — Regeln über spielziele/stil/domaene, die viele Bausteine
//                       auf einmal anbinden (z. B. jede Timing-Übung → Metronom).
//
// Neue Anbindungen NUR hier ergänzen — die Werkzeuge selbst bleiben unabhängig
// und kennen die Bausteine nicht.

// Explizite Baustein-ID → Werkzeug(e). params werden zu Query-Parametern.
const ID_REGELN = {
  metronom_prinzip: [{ werkzeug: 'metronom' }],
  mentale_temposteigerung: [{ werkzeug: 'metronom', params: { rampe: '1' } }],
  // Genre-Groove-Bausteine öffnen den passenden Play-along-Beat vorbelegt.
  d_beat: [{ werkzeug: 'loops', params: { beat: 'd_beat' } }],
  blastbeat: [{ werkzeug: 'loops', params: { beat: 'blastbeat' } }],
  galopp_rhythmus: [{ werkzeug: 'loops', params: { beat: 'thrash_galopp' } }],
  metalcore_groove: [{ werkzeug: 'loops', params: { beat: 'metalcore_groove' } }],
  doom_feel: [{ werkzeug: 'loops', params: { beat: 'doom_feel' } }],
  // Tuning-/Ton-Bausteine öffnen das Stimmgerät; Tonzentrum-/Gesangs-Bausteine
  // die Referenzton-Drone vorbelegt.
  drop_tuning: [{ werkzeug: 'stimmgeraet', params: { tuning: 'drop_d' } }],
  duo_bv_tonzentrum: [{ werkzeug: 'stimmgeraet', params: { note: 'E2' } }],
  duo_gv_tonart_melodie: [{ werkzeug: 'stimmgeraet', params: { note: 'E2' } }],
  tonhoehe_clean: [{ werkzeug: 'stimmgeraet', params: { note: 'A2' } }],
  // Töne-, Skalen- und Akkord-Bausteine öffnen „Töne & Akkorde“ (hören, bauen) und
  // das Griffbrett (Lage auf dem Hals) mit genau dem, worum es im Baustein geht.
  ton_und_tonhoehe: [{ werkzeug: 'toene', params: { schritt: 'ton' } }],
  zwoelf_toene: [{ werkzeug: 'toene', params: { schritt: 'ton' } }],
  warum_toene_wirken: [{ werkzeug: 'toene', params: { schritt: 'abstand' } }],
  konsonanz_als_kontrast: [{ werkzeug: 'toene', params: { schritt: 'abstand', intervall: 'quinte' } }],
  tonleiter_und_stufen: [{ werkzeug: 'toene', params: { schritt: 'tonleiter', skala: 'dur' } }, { werkzeug: 'griffbrett', params: { skala: 'dur' } }],
  dreiklang_bauen: [{ werkzeug: 'toene', params: { schritt: 'akkord', akkord: 'moll' } }, { werkzeug: 'griffbrett', params: { akkord: 'moll' } }],
  warum_powerchords: [{ werkzeug: 'toene', params: { schritt: 'akkord', akkord: 'powerchord' } }],
  erweiterte_harmonik: [{ werkzeug: 'toene', params: { schritt: 'akkord', akkord: 'moll7' } }],
  akkorde_einer_tonart: [{ werkzeug: 'toene', params: { schritt: 'tonart' } }],
  akkordfolgen_metal: [{ werkzeug: 'toene', params: { schritt: 'tonart' } }],
  intervalle_grundlagen: [{ werkzeug: 'toene', params: { schritt: 'abstand', intervall: 'quinte' } }, { werkzeug: 'griffbrett', params: { intervall: 'quinte' } }],
  intervalle_hoeren: [{ werkzeug: 'toene', params: { schritt: 'hoertest', test: 'abstand_leicht' } }, { werkzeug: 'griffbrett', params: { intervall: 'kleine_sekunde' } }],
  tritonus_dissonanz: [{ werkzeug: 'toene', params: { schritt: 'abstand', intervall: 'tritonus' } }, { werkzeug: 'griffbrett', params: { intervall: 'tritonus' } }],
  dissonante_intervalle: [{ werkzeug: 'griffbrett', params: { intervall: 'tritonus' } }],
  powerchord_theorie: [{ werkzeug: 'toene', params: { schritt: 'akkord', akkord: 'powerchord' } }, { werkzeug: 'griffbrett', params: { akkord: 'powerchord' } }],
  bass_akkordspiel: [{ werkzeug: 'griffbrett', params: { instrument: 'bass', akkord: 'powerchord' } }],
  moll_phrygisch: [{ werkzeug: 'toene', params: { schritt: 'tonleiter', skala: 'phrygisch' } }, { werkzeug: 'griffbrett', params: { skala: 'phrygisch' } }],
  modi_im_metal: [{ werkzeug: 'griffbrett', params: { skala: 'phrygisch' } }],
  modale_faerbung: [{ werkzeug: 'toene', params: { schritt: 'tonleiter', skala: 'dorisch' } }, { werkzeug: 'griffbrett', params: { skala: 'dorisch' } }],
  einen_ton_veraendern: [{ werkzeug: 'toene', params: { schritt: 'tonleiter', skala: 'moll_natuerlich' } }, { werkzeug: 'griffbrett', params: { skala: 'moll_natuerlich' } }],
  harmonisch_moll_exotik: [{ werkzeug: 'toene', params: { schritt: 'tonleiter', skala: 'harmonisch_moll' } }, { werkzeug: 'griffbrett', params: { skala: 'harmonisch_moll' } }],
  pentatonik_leads: [{ werkzeug: 'griffbrett', params: { skala: 'moll_pentatonik', grundton: 'A', lage: '5' } }],
  gitarre_improvisation: [{ werkzeug: 'griffbrett', params: { skala: 'moll_pentatonik' } }],
  chromatik_und_bewegung: [{ werkzeug: 'griffbrett', params: { skala: 'chromatisch' } }],
  doom_harmonik: [{ werkzeug: 'griffbrett', params: { intervall: 'tritonus' } }],
  // Heraushören: langsamer abspielen, Töne auf dem Hals suchen.
  gehoer_transkription: [{ werkzeug: 'zeitlupe', params: { tempo: '50' } }, { werkzeug: 'griffbrett' }],
  // Signalketten-/Sound-Bausteine öffnen den Pedalboard-Baukasten (und den
  // Amp-/Box-Baukasten als Fortsetzung der Signalkette Pedalboard → Amp → Box).
  pedalboard_grundlagen: [{ werkzeug: 'pedalboard' }, { werkzeug: 'ampbox' }],
  gitarren_sound_architektur: [{ werkzeug: 'pedalboard', params: { instrument: 'gitarre' } }, { werkzeug: 'ampbox', params: { instrument: 'gitarre' } }],
  bass_signalkette: [{ werkzeug: 'pedalboard', params: { instrument: 'bass' } }, { werkzeug: 'ampbox', params: { instrument: 'bass' } }],
  bass_ton_gear: [{ werkzeug: 'stimmgeraet', params: { tuning: 'bass_e_standard' } }, { werkzeug: 'pedalboard', params: { instrument: 'bass' } }, { werkzeug: 'ampbox', params: { instrument: 'bass' } }],
  // Amp-/Box-Bausteine öffnen den Physik-Baukasten vorbelegt.
  amp_grundlagen: [{ werkzeug: 'verstaerker' }, { werkzeug: 'ampbox' }],
  // Sound-Bausteine öffnen den Verstärker mit passender Vorwahl.
  sound_core_tight: [{ werkzeug: 'verstaerker', params: { amp: 'modern' } }],
  djent_sound_gear: [{ werkzeug: 'verstaerker', params: { amp: 'modern' } }],
  metalcore_sound_staffelung: [{ werkzeug: 'verstaerker', params: { amp: 'modern' } }],
  deathcore_sound_gear: [{ werkzeug: 'verstaerker', params: { amp: 'modern' } }],
  sound_death_wall: [{ werkzeug: 'verstaerker', params: { amp: 'bissig' } }],
  sound_thrash_attack: [{ werkzeug: 'verstaerker', params: { amp: 'bissig' } }],
  thrash_sound_mitten: [{ werkzeug: 'verstaerker', params: { amp: 'bissig' } }],
  doom_sound_gewicht: [{ werkzeug: 'verstaerker', params: { amp: 'dunkel' } }],
  sludge_sound_gear: [{ werkzeug: 'verstaerker', params: { amp: 'dunkel' } }],
  amp_vorstufe_zerre: [{ werkzeug: 'verstaerker', params: { amp: 'dunkel' } }],
  gain_struktur_einstellen: [{ werkzeug: 'verstaerker', params: { amp: 'modern' } }],
  amp_oder_pedal: [{ werkzeug: 'verstaerker', params: { amp: 'crunch' } }],
  box_grundlagen: [{ werkzeug: 'ampbox' }],
  // Songwriting-/Arrangement-Bausteine öffnen den Song-Struktur-Baukasten.
  song_arrangieren_ganz: [{ werkzeug: 'struktur' }],
  parts_verteilen: [{ werkzeug: 'struktur' }],
  uebergaenge_arrangieren: [{ werkzeug: 'struktur' }],
  // Ideen-Bausteine öffnen den Riff-Recorder.
  songidee_teilen: [{ werkzeug: 'recorder' }],
  riff_zu_part_entwickeln: [{ werkzeug: 'recorder' }],
  // Aufnahme-/Pre-Production-Bausteine öffnen den Skizzen-Mehrspur-Rekorder.
  tracking_reihenfolge: [{ werkzeug: 'mehrspur' }, { werkzeug: 'metronom' }],
  pre_production_plan: [{ werkzeug: 'mehrspur' }, { werkzeug: 'metronom' }],
  signal_aufnehmen: [{ werkzeug: 'mehrspur' }, { werkzeug: 'recorder' }],
  // Grenzgänger-Zweig: die Kreativ-Werkzeuge (Gefühlslandkarte + Genre-Mix).
  genres_als_werkzeug: [{ werkzeug: 'landkarte' }],
  spannung_zwischen_genres: [{ werkzeug: 'landkarte' }, { werkzeug: 'genremix' }],
  gefuehl_vor_genre: [{ werkzeug: 'genremix' }, { werkzeug: 'landkarte' }],
  serendipitaet_methode: [{ werkzeug: 'genremix' }],
  eigenen_sound_finden: [{ werkzeug: 'genremix' }, { werkzeug: 'landkarte' }],
  // Die Fusions-Übung öffnet den Generator; „vom Referenz zum eigenen" den Recorder.
  zwei_genres_ein_riff: [{ werkzeug: 'genremix' }, { werkzeug: 'recorder', params: { kreativ: '1' } }],
  von_referenz_zum_eigenen: [{ werkzeug: 'recorder', params: { kreativ: '1' } }, { werkzeug: 'genremix' }],
};

// Genres, für die ein Play-along-Loop existiert (deckungsgleich mit STIL_ZU_BEAT
// in werkzeug-loops.js). Nur diese lösen die generische Loop-Regel aus.
// Muss mit STIL_ZU_BEAT in js/ansichten/werkzeug-loops.js deckungsgleich bleiben —
// beide Listen sind schon einmal auseinandergelaufen: mathcore/screamo/noise_rock
// bekamen ihre Beats, standen hier aber nicht, also blieb der „Passendes
// Werkzeug"-Chip bei diesen Genres aus, obwohl der Loop existiert.
const LOOP_STILE = new Set([
  'hardcore', 'crust', 'powerviolence', 'grindcore', 'black_metal', 'death_metal',
  'thrash', 'metalcore', 'djent', 'deathcore', 'doom', 'sludge', 'stoner_post',
  'mathcore', 'screamo', 'noise_rock',
]);


// Gear-Baustein -> Explorer-Ansicht (Region = Baustein-ID). Jeder Gear-Baustein
// bekommt einen „Im Explorer ansehen"-Link auf die passende Ansicht.
const GEAR_REGION = {
  sattel_typen: 'gitarre_bass', saitenlage_setup: 'gitarre_bass', saiten_mensur: 'gitarre_bass',
  tonabnehmer_typen: 'gitarre_bass', steg_typen: 'gitarre_bass', plektren_saitenpflege: 'gitarre_bass',
  pedalboard_grundlagen: 'signalweg', amp_grundlagen: 'signalweg', box_grundlagen: 'signalweg',
  schlagzeug_komponenten: 'schlagzeug', felle_stimmung: 'schlagzeug', becken_typen: 'schlagzeug',
  fussmaschine_double: 'schlagzeug', trigger_edrums: 'schlagzeug',
  mikrofon_typen: 'gesang', proberaum_ausruestung: 'gesang',
};

// Generische Regeln: liefern für einen Baustein passende Werkzeug-Links.
// Jede Regel bekommt den Baustein und gibt ein Link-Objekt oder null zurück.
const GENERISCHE_REGELN = [
  // Übungen mit Tempo-Anker öffnen das Metronom auf ihrem Starttempo, das Ziel
  // als Rampenziel. Steht vor der Spielziel-Regel: Bis v232 öffnete JEDE
  // Timing-Übung pauschal mit 160 BPM — auch Einsteiger-Übungen, die bei 60
  // beginnen, und Doom-Grooves bei 55.
  (b) => {
    const tempo = b.tempo;
    if (!tempo) return null;
    const params = { bpm: String(tempo.start) };
    if (tempo.ziel !== tempo.start) params.ziel = String(tempo.ziel);
    return { werkzeug: 'metronom', params };
  },
  // Timing-Übungen ohne eigenes Tempo öffnen das Metronom ohne Vorbelegung.
  (b) => ((b.spielziele || []).includes('timing_zum_klick') ? { werkzeug: 'metronom' } : null),
  // Bausteine mit einem Genre, für das es einen Loop gibt, öffnen ihn vorbelegt.
  (b) => {
    const stil = (b.stil || []).find((s) => LOOP_STILE.has(s));
    return stil ? { werkzeug: 'loops', params: { stil } } : null;
  },
  // Gear-Bausteine öffnen den Gear-Explorer auf ihrer Region.
  (b) => (GEAR_REGION[b.id] ? { werkzeug: 'explorer', params: { ansicht: GEAR_REGION[b.id], region: b.id } } : null),
];

// Verfügbare Werkzeuge (Route + i18n-Schlüssel für Beschriftung). Wächst mit den
// weiteren PRs (loops, stimmgeraet, struktur, riff-recorder, mehrspur).
const WERKZEUG_META = {
  metronom: { route: '#/werkzeug/metronom', labelKey: 'wz_metronom_titel' },
  loops: { route: '#/werkzeug/loops', labelKey: 'wz_loops_titel' },
  stimmgeraet: { route: '#/werkzeug/stimmgeraet', labelKey: 'wz_stimmgeraet_titel' },
  pedalboard: { route: '#/werkzeug/pedalboard', labelKey: 'wz_pedalboard_titel' },
  ampbox: { route: '#/werkzeug/ampbox', labelKey: 'wz_ampbox_titel' },
  struktur: { route: '#/werkzeug/struktur', labelKey: 'wz_struktur_titel' },
  recorder: { route: '#/werkzeug/recorder', labelKey: 'wz_recorder_titel' },
  griffbrett: { route: '#/werkzeug/griffbrett', labelKey: 'wz_griffbrett_titel' },
  noten: { route: '#/werkzeug/noten', labelKey: 'wz_noten_titel' },
  zeitlupe: { route: '#/werkzeug/zeitlupe', labelKey: 'wz_zeitlupe_titel' },
  toene: { route: '#/werkzeug/toene', labelKey: 'wz_toene_titel' },
  verstaerker: { route: '#/werkzeug/verstaerker', labelKey: 'wz_verstaerker_titel' },
  mehrspur: { route: '#/werkzeug/mehrspur', labelKey: 'wz_mehrspur_titel' },
  explorer: { route: '#/werkzeug/explorer', labelKey: 'wz_explorer_titel' },
  landkarte: { route: '#/werkzeug/landkarte', labelKey: 'wz_landkarte_titel' },
  genremix: { route: '#/werkzeug/genremix', labelKey: 'wz_genremix_titel' },
};

// Werkzeuge, die für ihren Baustein zentral sind (nicht bloß nützliches Beiwerk):
// Im Grenzgänger-Zweig SIND die Kreativ-Werkzeuge der Kern der Übung. Solche Links
// hebt die Baustein-Ansicht prominent hervor (Aktionskarte statt kleiner Chip),
// statt sie ans Ende zu stellen. `kurzKey` liefert die Werkzeug-Kurzbeschreibung.
const PROMINENTE_WERKZEUGE = {
  toene: 'wz_toene_kurz',
  landkarte: 'wz_landkarte_kurz',
  genremix: 'wz_genremix_kurz',
};

// Baut eine Route mit Query-Preset: #/werkzeug/metronom?bpm=160&rampe=1
export function werkzeugRoute(werkzeug, params) {
  const basis = WERKZEUG_META[werkzeug]?.route || `#/werkzeug/${werkzeug}`;
  const query = new URLSearchParams(params || {}).toString();
  return query ? `${basis}?${query}` : basis;
}

// Liefert die Werkzeug-Links für einen Baustein, dedupliziert (ID-Regel schlägt
// generische Regel für dasselbe Werkzeug). Form:
// [{ werkzeug, route, labelKey, prominent, kurzKey }]. `prominent` markiert
// Kern-Werkzeuge (s. PROMINENTE_WERKZEUGE) für die hervorgehobene Darstellung.
export function werkzeugeFuer(baustein) {
  if (!baustein) return [];
  const roh = [];
  for (const eintrag of ID_REGELN[baustein.id] || []) roh.push(eintrag);
  for (const regel of GENERISCHE_REGELN) {
    const treffer = regel(baustein);
    if (treffer) roh.push(treffer);
  }
  const gesehen = new Set();
  const links = [];
  for (const { werkzeug, params } of roh) {
    if (gesehen.has(werkzeug)) continue; // erstes (spezifischstes) Vorkommen gewinnt
    gesehen.add(werkzeug);
    const meta = WERKZEUG_META[werkzeug];
    if (!meta) continue;
    const kurzKey = PROMINENTE_WERKZEUGE[werkzeug] || null;
    links.push({
      werkzeug,
      route: werkzeugRoute(werkzeug, params),
      labelKey: meta.labelKey,
      prominent: !!kurzKey,
      kurzKey,
    });
  }
  // Prominente Werkzeuge zuerst — die Ansicht rendert sie als Aktionskarte oben.
  links.sort((a, b) => Number(b.prominent) - Number(a.prominent));
  return links;
}
