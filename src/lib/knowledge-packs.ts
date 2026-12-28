// Curated, clearly labelled starter knowledge packs for common Indian MSME machines.
// Importing a pack ALWAYS inserts records as `status: "pending"` (owner must approve)
// and `is_sample: true`, strictly scoped to the subscribing workshop.

export interface KnowledgePackItem {
  symptom: string;
  cause: string;
  fix: string;
  parts: string[];
  downtime_minutes: number;
  language: "en-IN" | "ta-IN" | "hi-IN";
  noticed_first: string;
  ruled_out: string;
  beginner_pitfall: string;
}

export interface KnowledgePack {
  id: string;
  title: string;
  machineModel: string;
  category: string;
  summary: string;
  items: KnowledgePackItem[];
}

export const KNOWLEDGE_PACKS: KnowledgePack[] = [
  {
    id: "elgi-eg15-comp",
    title: "ELGi EG-15 Screw Air Compressor",
    machineModel: "ELGi EG-15",
    category: "Air Systems",
    summary: "Common pressure drop, overheating, and oil carryover fixes.",
    items: [
      {
        symptom: "Compressor discharges below 6 bar with loud intake hiss",
        cause: "Worn intake valve seal or clogged air intake filter element",
        fix: "Isolate power, fully depressurize receiver tank, inspect/replace intake valve seal kit and blow out or replace air intake filter.",
        parts: ["Intake Valve Seal Kit", "Air Filter Element"],
        downtime_minutes: 30,
        language: "en-IN",
        noticed_first: "Slower tank build-up from 4 to 7 bar than normal",
        ruled_out: "Receiver safety relief valve leak",
        beginner_pitfall: "Opening intake housing before tank pressure gauge reads zero",
      },
      {
        symptom: "High discharge temperature trip above 105°C",
        cause: "Fouled oil cooler fins or low compressor oil level",
        fix: "Isolate power, cool machine down, clean radiator/oil cooler fins with low-pressure air, check sight glass and top up approved compressor oil.",
        parts: ["Screw Compressor Oil"],
        downtime_minutes: 40,
        language: "en-IN",
        noticed_first: "Cabinet exhaust fan felt much hotter than usual",
        ruled_out: "Faulty temperature thermistor",
        beginner_pitfall: "Mixing different oil grades in the separator tank",
      },
    ],
  },
  {
    id: "jyoti-px20-cnc",
    title: "Jyoti PX-20 CNC Spindle Mill",
    machineModel: "Jyoti PX-20",
    category: "CNC Machining",
    summary: "Spindle noise, coolant starvation, and tool-change alarm checklists.",
    items: [
      {
        symptom: "Spindle bearing whine and excessive housing heat",
        cause: "Blocked coolant filter starving spindle chiller or worn 6205 bearing",
        fix: "Isolate power and lock out panel, flush coolant filter mesh, inspect spindle bearing play, replace 6205-2RS bearing if rough, and verify runout.",
        parts: ["6205-2RS Bearing", "Coolant Filter"],
        downtime_minutes: 55,
        language: "en-IN",
        noticed_first: "Surface finish chatter appeared on aluminum cuts",
        ruled_out: "Tool holder imbalance",
        beginner_pitfall: "Hammering bearing directly on inner race instead of using a puller/press",
      },
      {
        symptom: "Tool clamp/unclamp alarm during ATC cycle",
        cause: "Low drawbar air pressure or sticking solenoid spool",
        fix: "Isolate air and power, confirm FRL regulator reads 6 bar, drain water trap, and clean/replace 5/2 solenoid valve.",
        parts: ["5/2 Solenoid Valve", "FRL Filter Bowl"],
        downtime_minutes: 25,
        language: "en-IN",
        noticed_first: "Condensation visible inside FRL moisture bowl",
        ruled_out: "Broken drawbar Belleville washers",
        beginner_pitfall: "Clearing the alarm repeatedly without checking actual air pressure",
      },
    ],
  },
  {
    id: "kirloskar-lathe",
    title: "Kirloskar Turnmaster Heavy Lathe",
    machineModel: "Kirloskar Turnmaster",
    category: "Turning",
    summary: "MCB trips, chuck runout, and gearbox lubrication troubleshooting.",
    items: [
      {
        symptom: "Chuck stalls and main MCB trips on heavy cut",
        cause: "Low gearbox oil increasing drag and loose relay terminal",
        fix: "Isolate main isolator, tighten contactor/relay lugs in electrical panel, check gearbox oil level and top up ISO 68 gear oil.",
        parts: ["Relay Contact", "Gearbox Oil 68"],
        downtime_minutes: 35,
        language: "en-IN",
        noticed_first: "Faint burning smell near panel when starting under load",
        ruled_out: "Worn V-belts slipping",
        beginner_pitfall: "Resetting MCB immediately without checking for loose hot terminals",
      },
    ],
  },
];
