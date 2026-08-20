import { LAB_MAP, LABS, type PracticeLab } from "./labs";

export function getLab(labId: string): PracticeLab | undefined {
  return LAB_MAP[labId];
}

export function canLaunchLab(labId: string): boolean {
  const lab = getLab(labId);
  if (!lab) return false;
  return lab.status === "available" || lab.status === "implemented-external";
}

export function matchesConceptPattern(conceptId: string, pattern: string): boolean {
  if (pattern.endsWith("*")) return conceptId.startsWith(pattern.slice(0, -1));
  if (pattern.startsWith("*")) return conceptId.endsWith(pattern.slice(1));
  return conceptId === pattern;
}

export function getCompatibleLabs(courseId: string, conceptId: string): PracticeLab[] {
  return LABS.filter((lab) => {
    if (lab.status === "disabled") return false;
    if (lab.supportedCourseIds.includes(courseId)) return true;
    return Boolean(lab.conceptPatterns?.some((pattern) => matchesConceptPattern(conceptId, pattern)));
  });
}
