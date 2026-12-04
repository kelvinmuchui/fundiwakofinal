export interface InstitutionStudentApplication {
  _id: string;
  applicantEmail: string;
  institution: string;
}

export interface InstitutionStudentCount {
  institution: string;
  count: number;
}

function normalizeInstitution(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
}

export function getInstitutionStudentCounts(
  applications: InstitutionStudentApplication[],
): InstitutionStudentCount[] {
  const institutions = new Map<string, { institution: string; students: Set<string> }>();

  for (const application of applications) {
    const institution = application.institution.trim().replace(/\s+/g, ' ');
    const institutionKey = normalizeInstitution(institution);
    if (!institutionKey) continue;

    let group = institutions.get(institutionKey);
    if (!group) {
      group = { institution, students: new Set<string>() };
      institutions.set(institutionKey, group);
    }

    const email = application.applicantEmail.trim().toLocaleLowerCase();
    group.students.add(email || `application:${application._id}`);
  }

  return [...institutions.values()]
    .map(({ institution, students }) => ({ institution, count: students.size }))
    .sort((a, b) => b.count - a.count || a.institution.localeCompare(b.institution));
}

export function filterApplicationsByInstitution<T extends { institution: string }>(
  applications: T[],
  institution: string,
): T[] {
  const institutionKey = normalizeInstitution(institution);
  if (!institutionKey) return applications;

  return applications.filter(
    (application) => normalizeInstitution(application.institution) === institutionKey,
  );
}
