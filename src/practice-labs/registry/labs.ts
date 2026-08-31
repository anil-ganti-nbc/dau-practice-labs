export const LAB_STATUSES = ["available", "implemented-external", "planned", "disabled"] as const;
export type LabStatus = (typeof LAB_STATUSES)[number];

export const LAUNCH_TYPES = ["external-url", "none"] as const;
export type LaunchType = (typeof LAUNCH_TYPES)[number];

export interface PracticeLab {
  labId: string;
  name: string;
  description: string;
  status: LabStatus;
  supportedSubjects: string[];
  supportedCourseIds: string[];
  conceptPatterns?: string[];
  capabilities: string[];
  launchType: LaunchType;
  launchUrl?: string;
  schemaVersions: number[];
}

export const LABS: PracticeLab[] = [
  {
    labId: "chudbox",
    name: "Chudbox",
    description: "Interactive rhythm, riff, bass and drum construction.",
    status: "implemented-external",
    supportedSubjects: ["music-theory", "death-metal"],
    supportedCourseIds: [
      "mus-foundations",
      "mus-harmony",
      "mus-heavy",
      "dm-history",
      "dm-construction",
      "dm-advanced",
    ],
    conceptPatterns: ["mus-*", "dm-*"],
    capabilities: ["rhythm", "riff", "bass", "drums", "pattern", "swing", "mutation"],
    launchType: "external-url",
    schemaVersions: [1],
  },
  {
    labId: "fab-lab",
    name: "Fab Lab",
    description: "Interactive semiconductor and process exercises.",
    status: "planned",
    supportedSubjects: ["semiconductors"],
    supportedCourseIds: ["semi-process", "semi-litho", "semi-leading"],
    conceptPatterns: ["semi-*"],
    capabilities: ["process", "lithography", "wafer"],
    launchType: "none",
    schemaVersions: [1],
  },
  {
    labId: "compiler-workbench",
    name: "Compiler Workbench",
    description: "Step through tokens, ASTs, IR, optimisation and generated code.",
    status: "planned",
    supportedSubjects: ["compilers"],
    supportedCourseIds: ["cmp-frontend", "cmp-ir", "cmp-backend"],
    conceptPatterns: ["cmp-*"],
    capabilities: ["tokens", "ast", "ir", "optimisation", "codegen"],
    launchType: "none",
    schemaVersions: [1],
  },
  {
    labId: "packet-lab",
    name: "Packet Lab",
    description: "Interactive packet, protocol, topology and routing exercises.",
    status: "planned",
    supportedSubjects: ["networking"],
    supportedCourseIds: ["net-foundations", "net-transport", "net-internet"],
    conceptPatterns: ["net-*"],
    capabilities: ["packets", "protocols", "topology", "routing"],
    launchType: "none",
    schemaVersions: [1],
  },
  {
    labId: "movement-bench",
    name: "Movement Bench",
    description: "Interactive watch movement, gear train, escapement and regulation exercises.",
    status: "planned",
    supportedSubjects: ["horology"],
    supportedCourseIds: ["horo-foundations", "horo-regulation", "horo-complications"],
    conceptPatterns: ["horo-*"],
    capabilities: ["movement", "gear-train", "escapement", "regulation"],
    launchType: "none",
    schemaVersions: [1],
  },
  {
    labId: "pipeline-playground",
    name: "Pipeline Playground",
    description: "Interactive pipelines, hazards, scheduling, caches, SIMT and execution behaviour.",
    status: "planned",
    supportedSubjects: ["cpu"],
    supportedCourseIds: ["cpu-foundations", "cpu-microarch", "arch-gpu"],
    conceptPatterns: ["cpu-*", "arch-*", "gpu-*"],
    capabilities: ["pipeline", "hazards", "scheduling", "caches", "simt"],
    launchType: "none",
    schemaVersions: [1],
  },
  {
    labId: "clank-systems-handbook",
    name: "Clank Systems Handbook",
    description: "Frozen v0.1 incident investigation. External app; DAU records untrusted evidence only.",
    status: "implemented-external",
    supportedSubjects: [],
    supportedCourseIds: [],
    conceptPatterns: ["scheduler", "materialization-gap", "execution-liveness"],
    capabilities: ["incident-investigation", "hypothesis-freeze"],
    launchType: "external-url",
    schemaVersions: [1],
  },
];

export const LAB_MAP: Record<string, PracticeLab> = Object.fromEntries(LABS.map((lab) => [lab.labId, lab]));
