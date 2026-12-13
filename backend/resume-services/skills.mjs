const catalog = new Map([
  ['aws', 'AWS'], ['azure', 'Azure'], ['c#', 'C#'], ['c++', 'C++'], ['docker', 'Docker'],
  ['excel', 'Excel'], ['git', 'Git'], ['java', 'Java'], ['javascript', 'JavaScript'],
  ['kubernetes', 'Kubernetes'], ['linux', 'Linux'], ['node.js', 'Node.js'], ['postgresql', 'PostgreSQL'],
  ['python', 'Python'], ['react', 'React'], ['salesforce', 'Salesforce'], ['sql', 'SQL'],
  ['tableau', 'Tableau'], ['typescript', 'TypeScript'], ['workday', 'Workday'],
  ['customer support', 'Customer Support'], ['data entry', 'Data Entry'], ['medical billing', 'Medical Billing'],
  ['payment posting', 'Payment Posting'], ['prior authorization', 'Prior Authorization'],
]);

export function explicitSkills(text) {
  const heading = /^(?:technical skills|skills|tools and technologies|tools & technologies)\s*:?\s*$/i;
  const inlineHeading = /^(?:technical skills|skills|tools and technologies|tools & technologies)\s*:\s*(\S.*)$/i;
  const otherSection = /^(?:work experience|experience|employment|projects|certifications|education|summary|interests)\s*(?::|$)/i;
  const skills = new Set();
  let remaining = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    const inline = line.match(inlineHeading);
    if (heading.test(line)) {
      remaining = 8;
      continue;
    }
    if (!line || otherSection.test(line)) remaining = 0;
    if (!inline && remaining === 0) continue;
    const section = inline?.[1] ?? line;
    if (!inline) remaining--;
    for (const item of section.split(/[;,|•▪]/u)) {
      const normalized = item.trim().replace(/^[-–]\s*/, '').replace(/\s+/g, ' ').toLowerCase();
      const skill = catalog.get(normalized);
      if (skill) skills.add(skill);
    }
  }
  return [...skills].sort().slice(0, 25);
}
