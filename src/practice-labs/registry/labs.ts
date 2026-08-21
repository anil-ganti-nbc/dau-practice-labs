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
    // Self-hosted default (chudbox dev server). Override per deployment.
    launchUrl: "http://localhost:8080/",
    schemaVersions: [1],
  },
  {
    labId: "movement-bench",
    name: "Movement Bench",
    description: "Interactive gear trains, escapements, regulation and complications.",
    status: "implemented-external",
    supportedSubjects: ["horology"],
    supportedCourseIds: ["horo-foundations", "horo-regulation", "horo-complications"],
    conceptPatterns: ["horo-*"],
    capabilities: ["movement", "gear-train", "escapement", "regulation"],
    launchType: "external-url",
    // Self-hosted default (movement-bench dev server). Override per deployment.
    launchUrl: "http://localhost:8091/",
    schemaVersions: [1],
  },
  {
    labId: "fab-lab",
    name: "Fab Lab",
    description: "Interactive litho math, yield economics and process sequencing.",
    status: "implemented-external",
    supportedSubjects: ["semiconductors"],
    supportedCourseIds: ["semi-process", "semi-litho", "semi-leading"],
    conceptPatterns: ["semi-*"],
    capabilities: ["process", "lithography", "wafer"],
    launchType: "external-url",
    // Self-hosted default (fab-lab dev server). Override per deployment.
    launchUrl: "http://localhost:8092/",
    schemaVersions: [1],
  },
  {
    labId: "compiler-workbench",
    name: "Compiler Workbench",
    description: "Tokens, trees, transformations and the road to machine code.",
    status: "implemented-external",
    supportedSubjects: ["compilers"],
    supportedCourseIds: ["cmp-frontend", "cmp-ir", "cmp-backend"],
    conceptPatterns: ["cmp-*"],
    capabilities: ["tokens", "ast", "ir", "optimisation", "codegen"],
    launchType: "external-url",
    // Self-hosted default (compiler-workbench dev server). Override per deployment.
    launchUrl: "http://localhost:8094/",
    schemaVersions: [1],
  },
  {
    labId: "packet-lab",
    name: "Packet Lab",
    description: "Wrap headers, step handshakes, ride congestion windows, match prefixes.",
    status: "implemented-external",
    supportedSubjects: ["networking"],
    supportedCourseIds: ["net-foundations", "net-transport", "net-internet"],
    conceptPatterns: ["net-*"],
    capabilities: ["packets", "protocols", "topology", "routing"],
    launchType: "external-url",
    // Self-hosted default (packet-lab dev server). Override per deployment.
    launchUrl: "http://localhost:8095/",
    schemaVersions: [1],
  },
  {
    labId: "os-lab",
    name: "OS Lab",
    description: "Schedule threads, dodge deadlocks, walk page faults, survive crashes.",
    status: "implemented-external",
    supportedSubjects: ["operating-systems"],
    supportedCourseIds: ["os-foundations", "os-concurrency", "os-storage"],
    conceptPatterns: ["os-*"],
    capabilities: ["scheduling", "concurrency", "virtual-memory", "storage"],
    launchType: "external-url",
    // Self-hosted default (os-lab dev server). Override per deployment.
    launchUrl: "http://localhost:8096/",
    schemaVersions: [1],
  },
  {
    labId: "ml-lab",
    name: "ML Lab",
    description: "Ride gradients, catch overfitting, look inside attention.",
    status: "implemented-external",
    supportedSubjects: ["machine-learning"],
    supportedCourseIds: ["ml-foundations", "ml-neural", "ml-transformers"],
    conceptPatterns: ["ml-*"],
    capabilities: ["gradient-descent", "neural-nets", "transformers", "evaluation"],
    launchType: "external-url",
    // Self-hosted default (ml-lab dev server). Override per deployment.
    launchUrl: "http://localhost:8097/",
    schemaVersions: [1],
  },
  {
    labId: "pipeline-playground",
    name: "Pipeline Playground",
    description: "Step a pipeline, predict misses, schedule out of order, guess branches.",
    status: "implemented-external",
    supportedSubjects: ["cpu"],
    supportedCourseIds: ["cpu-foundations", "cpu-microarch", "arch-gpu"],
    conceptPatterns: ["cpu-*", "arch-*", "gpu-*"],
    capabilities: ["pipeline", "hazards", "scheduling", "caches", "simt"],
    launchType: "external-url",
    // Self-hosted default (pipeline-playground dev server). Override per deployment.
    launchUrl: "http://localhost:8093/",
    schemaVersions: [1],
  },
];

export const LAB_MAP: Record<string, PracticeLab> = Object.fromEntries(LABS.map((lab) => [lab.labId, lab]));
