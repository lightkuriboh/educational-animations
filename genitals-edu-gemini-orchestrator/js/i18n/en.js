/**
 * English Language Translations & Educational Content — Netter Atlas Edition
 */
export const en = {
  pageTitle: "Netter Anatomical Edition — External Genital Homology & Morphogenesis",
  brandTitle: "External Genital Homology · Netter Atlas Edition",
  brandSub: "Week 7 Primordium &rarr; Neonatal &rarr; Adult Maturation, Arousal &amp; Internal Scrotal Anatomy",
  atlasBtn: "Netter Atlas",
  atlasBtnShort: "Atlas",
  atlasTitle: "Netter Clinical Atlas (Realistic Skin, Mucosa, Subsurface & Internal Anatomy)",
  clayBtn: "Embryology Clay",
  clayBtnShort: "Clay",
  clayTitle: "Embryology Clay (Color-Coded Homology Sculpt)",
  advBtn: "Adult & Arousal",
  advTitle: "Toggle Adult Maturation & Physiological Arousal (A)",
  labelsBtn: "Labels",
  labelsTitle: "Anatomical Labels (L)",
  resetBtn: "Reset View",
  resetTitle: "Reset camera view",
  guideBtn: "Guide",
  guideTitle: "Educational Guide & Homology (I)",
  glError: "Failed to load three.js. Check your internet connection and reload.",
  legendTitle: "Anatomical Homology",
  legendHint: "Hover / click to isolate structure",
  btnPlayTitle: "Play / Pause (Space)",
  btnLoopTitle: "Continuous loop",
  scrubberLabel: "Developmental timeline scrubber",

  // Scrotum Opacity Inspector
  scrotumTitle: "Scrotal Wall Opacity (Internal Testis Inspector)",
  scrotumSubMin: "Hidden (0%)",
  scrotumSubMax: "Opaque (100%)",
  scrotumPreset100: "Opaque 100%",
  scrotumPreset35: "Translucent 35%",
  scrotumPreset12: "Ghost 12%",
  scrotumPreset0: "Cutaway 0%",
  scrotumBadgeOpaque: "100% Opaque Skin",
  scrotumBadgeTranslucent: pct => `${pct}% Translucent · Testes Visible`,
  scrotumBadgeCutaway: "0% Cutaway · Testes & Cords Exposed",

  // Arousal Controls
  arousalTitle: "Physiological Vasocongestion & Erection (Arousal)",
  arousalResting: "Resting / Flaccid",
  arousalPeak: "Peak Arousal / Erect",
  arousalPreset0: "Resting (0%)",
  arousalPreset50: "Plateau (50%)",
  arousalPreset100: "Peak (100%)",
  arousalPulsePlay: "\u25B6 Auto Pulse",
  arousalPulseStop: "\u25A0 Stop Pulse",
  arousalPulseTitle: "Animate physiological vasocongestion cycle",
  arousalBadgeResting: "Resting / Flaccid (0%)",
  arousalBadgeMalePlat: pct => `Tumescent / Engorging (${pct}%)`,
  arousalBadgeMalePeak: pct => `Rigid Erection · Cremasteric Ascent (${pct}%)`,
  arousalBadgeFemalePlat: pct => `Plateau Vasocongestion (${pct}%)`,
  arousalBadgeFemalePeak: pct => `Peak Arousal · Parted Labia Minora (${pct}%)`,

  // Panel
  panelBadge: "Netter Anatomical Reference",
  panelTitle: "Embryological Organogenesis & Natural Human Anatomy",
  collapseAll: "Collapse All",
  expandAll: "Expand All",
  closeGuide: "Close guide (Esc)",
  panelDesc: "High-fidelity procedural anatomical model inspired by Netter's Atlas of Human Anatomy (Plates 356–366) and Langman's Medical Embryology, featuring natural tissue asymmetry, hemodynamic arousal mechanics, and separated intrascrotal testes with adjustable scrotal wall opacity.",
  matrixTitle: "Anatomical Homology Matrix",
  matrixHint: "Click any row to isolate and trace that structure across stages.",
  thTissue: "Primordium",
  thS0: "Week 7",
  thFemale: "Female (46,XX)",
  thMale: "Male (46,XY)",
  originsTitle: "Tissue Origins & Netter Structural Notes",
  adultHomologuesLabel: "Adult Derivatives:",
  femaleLabel: "female",
  maleLabel: "male",
  endocrineTitle: "Endocrine Drivers (SRY \u2192 DHT)",
  endocrineSteps: [
    { num: "1. SRY (Yp11.2)", text: "initiates Sertoli &amp; Leydig cell differentiation in the bipotential gonadal ridge.", cls: "" },
    { num: "2. Fetal Testosterone &amp; INSL3.", text: "Leydig cells secrete testosterone (Wolffian/epididymis support) and INSL3 (gubernacular testicular descent).", cls: "" },
    { num: "3. 5&alpha;-reductase type 2", text: "converts testosterone locally to <strong>dihydrotestosterone (DHT)</strong> in external genital tissues.", cls: "" },
    { num: "4. Androgen Receptor Signalling.", text: "Drives phallic elongation (corpora cavernosa &amp; oblique corona), ventral fold fusion (penile raphe &amp; spongy urethra), and scrotal sac fusion with dartos muscle.", cls: "" },
    { num: "5. Absence of DHT (46,XX).", text: "Follows default female morphogenesis: glans clitoridis &amp; prepuce, unfused labia minora bifurcating into hood/frenulum, labia majora, and patent vestibule.", cls: "f" }
  ],
  pubertalTitle: "Pubertal Maturation & Natural Physiology",
  pubertalSteps: [
    {
      lead: "Post-Pubertal Maturation.",
      body: "Estrogens expand labial adipose, clitoral vascularity, and vestibular mucosa in 46,XX. Testosterone/DHT expands penile corpora, oblique coronal rim, dartos rugae, and adult testicular volume (~18–22 mL each, with the left testis naturally hanging slightly lower due to the longer left spermatic cord).",
      cls: "p"
    },
    {
      lead: "Parasympathetic Erection &amp; Vasocongestion (S2&ndash;S4).",
      body: "<strong>NO &rarr; cGMP</strong> relaxes helicine arterioles.<br>&bull; <em>Male:</em> Cavernosal engorgement &amp; veno-occlusion elevates the naturally draped flaccid penis into a rigid upward arc (+52% length, +34% girth); dartos contracts (deeper rugae) and cremaster elevates and slightly engorges both testes.<br>&bull; <em>Female:</em> Clitoral glans swells while prepuce retracts slightly; labia minora thicken, blush burgundy-rose, and part laterally to expose the glistening vestibule &amp; introitus.",
      cls: "p"
    },
    {
      lead: "Sympathetic Detumescence (T11&ndash;L2).",
      body: "Norepinephrine &amp; PDE5 restore resting flaccid drape, relaxed dartos rugae, and dependent intrascrotal testicular position.",
      cls: ""
    }
  ],
  clinicalTitle: "Clinical Correlates",
  clinicalItems: [
    { head: "Hypospadias", text: "Incomplete ventral zippering of urethral folds leaves the urethral meatus proximal on the ventral penile shaft." },
    { head: "Cryptorchidism (Undescended Testis)", text: "Arrested descent of one or both testes along the inguinal pathway; visible by inspecting the spermatic cord &amp; intrascrotal descent." },
    { head: "Androgen Insensitivity Syndrome (CAIS)", text: "46,XY karyotype with non-functional androgen receptors produces typical female external anatomy despite intra-abdominal testes." },
    { head: "Congenital Adrenal Hyperplasia (46,XX)", text: "Excess fetal adrenal androgens virilize external genitalia (clitoromegaly and partial posterior labioscrotal fusion)." }
  ],
  notice: "Medical educational 3D atlas modeled from Netter's Atlas of Human Anatomy (Plates 356–366), Langman's Medical Embryology, and Guyton &amp; Hall Physiology.",
  stagesStd: [
    { t: 0, label: "Week 7 Bipotential", tick: "W7" },
    { t: 0.3333, label: "Female (46,XX)", tick: "\u2640 46,XX" },
    { t: 0.6667, label: "Male (46,XY)", tick: "\u2642 46,XY" },
    { t: 1.0, label: "Return W7", tick: "W7 \u21BA" }
  ],
  stagesAdv: [
    { t: 0, label: "W7 Primordium", tick: "W7" },
    { t: 0.25, label: "\u2640 Neonatal", tick: "\u2640 Neo" },
    { t: 0.50, label: "\u2640 Adult", tick: "\u2640 Adult" },
    { t: 0.75, label: "\u2642 Neonatal", tick: "\u2642 Neo" },
    { t: 1.00, label: "\u2642 Adult", tick: "\u2642 Adult" }
  ],
  stageMeta: {
    s0Title: "Bipotential Primordium (Gestational Week 7)",
    s0Sub: "Gestational Week 7 · Indifferent external genitalia",
    s0SubStd: "Gestational Week 7 · Bipotential primordium",
    femaleNeoTitle: "Female Differentiation (46,XX Neonatal)",
    femaleNeoSub: "Week 16+ · Default 46,XX pathway (no DHT)",
    femaleNeoSubStd: "Week 16+ · Default 46,XX phenotypic pathway",
    femaleAdultTitle: "Adult Female External Genitalia (Netter Plate 356)",
    femaleAdultSub: "Post-pubertal · Natural lithotomy perineal anatomy",
    maleNeoTitle: "Male Differentiation (46,XY Neonatal)",
    maleNeoSub: "Week 16+ · DHT-mediated fusion & testicular descent",
    maleNeoSubStd: "Week 16+ · DHT-mediated 46,XY pathway",
    maleAdultTitle: "Adult Male External Genitalia (Netter Plates 362–366)",
    maleAdultSub: "Post-pubertal · Natural anatomy & separated intrascrotal testes"
  },
  infoLabels: {
    w7: "Week 7",
    female: "Female",
    male: "Male"
  },
  arousalLabels: {
    partedLabia: "Parted Engorged Labia Minora",
    tumescentClitoris: "Tumescent Glans Clitoridis",
    erectPenis: "Erect Shaft & Oblique Corona",
    patentVestibule: "Patent Vestibule & Introitus",
    elevatedTestes: "Elevated Testes & Epididymides"
  },
  tissues: {
    genitalTubercle: {
      name: "Genital Tubercle",
      s0: "Primordial phallus",
      femaleNeo: "Glans clitoridis & prepuce",
      femaleAdult: "Glans clitoridis & clitoral hood",
      maleNeo: "Glans penis, corona & shaft",
      maleAdult: "Penis (corpora, oblique corona, glans)",
      desc: "Anterior midline phallic primordium. In 46,XX it forms the glans clitoridis and prepuce (hood); in 46,XY under DHT it elongates into paired dorsal corpora cavernosa, ventral corpus spongiosum, overhanging oblique corona, frenulum, and glans penis."
    },
    urogenitalFolds: {
      name: "Urogenital Folds",
      s0: "Unfused urethral folds",
      femaleNeo: "Labia minora & fourchette",
      femaleAdult: "Labia minora (anterior bifurcation & fourchette)",
      maleNeo: "Ventral penile raphe",
      maleAdult: "Ventral penile raphe & frenulum",
      desc: "Paired medial folds flanking the urogenital groove. In females they remain unfused as pliant vascular labia minora bifurcating into the clitoral hood/frenulum and uniting at the posterior fourchette; in males they fuse ventrally along the penile raphe."
    },
    labioscrotalSwellings: {
      name: "Labioscrotal Swellings",
      s0: "Lateral genital swellings",
      femaleNeo: "Labia majora & commissures",
      femaleAdult: "Labia majora (adipose folds)",
      maleNeo: "Scrotal sac & median raphe",
      maleAdult: "Scrotum, dartos rugae & raphe",
      desc: "Paired lateral cutaneous swellings. In females they form the plump adipose labia majora; in males they migrate inferomedially and fuse into the bilobate pendulous scrotum (naturally hanging slightly lower on the left) with dartos rugae and median septum."
    },
    urogenitalSinus: {
      name: "Urogenital Sinus",
      s0: "Urogenital groove",
      femaleNeo: "Vestibule, urethra & introitus",
      femaleAdult: "Vestibule, urethral papilla & vaginal introitus",
      maleNeo: "Spongy urethra lumen",
      maleAdult: "Spongy urethra & apical meatus",
      desc: "Central endodermal groove. In females it expands into the glistening vestibule containing the urethral meatus and deep vaginal introitus rimmed by hymenal caruncles; in males fold fusion encloses it into the spongy urethra terminating at the apical glans slit."
    },
    testes: {
      name: "Gonad / Testis & Epididymis",
      s0: "Indifferent gonad (genital ridge)",
      femaleNeo: "Ovary (intrapelvic, not external)",
      femaleAdult: "Ovary (intrapelvic homologue)",
      maleNeo: "Descended testes & epididymides",
      maleAdult: "Testes (tunica albuginea), epididymis & cord",
      desc: "Derived from the gonadal ridge and mesonephric duct (homologous to the internal ovary). In 46,XY males, paired separated ovoid testes wrapped in pearlescent tunica albuginea descend via the inguinal canal into the scrotal compartments, each hugged posterolaterally by the C-shaped epididymis and suspended by the spermatic cord."
    }
  }
};
