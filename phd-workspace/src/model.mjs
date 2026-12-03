export const eligibleGRE = new Set(['notAccepted', 'notRequired', 'optional']);
export const greLabels = {
  notAccepted: 'GRE not considered', notRequired: 'GRE not required', optional: 'GRE optional',
  required: 'GRE required', unknown: 'GRE unverified', review: 'GRE needs review',
};
export const recruitingLabels = {
  confirmed: 'Recruiting confirmed', general: 'General invitation', closed: 'Recruiting closed',
  unknown: 'Recruitment unverified', review: 'Recruiting needs review',
};
export const stages = ['Researching', 'Planning', 'Drafting', 'Ready', 'Submitted'];
export const docTypes = [
  { id: 'cv', label: 'Academic CV', limit: 0 },
  { id: 'sop', label: 'Statement of purpose', limit: 1000 },
  { id: 'personal', label: 'Personal statement', limit: 650 },
  { id: 'research', label: 'Research statement', limit: 1000 },
  { id: 'essay', label: 'Supplemental essay', limit: 500 },
  { id: 'outreach', label: 'Faculty outreach', limit: 220 },
];
export const defaults = { tone: 'Direct', depth: 'Balanced', prompt: '', question: '', motivation: '', priority: '', omit: [], sections: 'Research first' };
export const starterState = { saved: {}, drafts: {}, localEvidence: [], targetId: '', selectedId: '', preferredCycle: 'Fall 2027' };

export function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function matchesFor(data, state, checks = {}, now = new Date()) {
  const universities = new Map(data.ranking.universities.map(u => [u.id, u]));
  const programs = new Map(data.programs.map(p => [p.id, p]));
  const matches = data.faculty.flatMap(faculty => {
    const program = programs.get(faculty.programId);
    const school = program && universities.get(program.universityId);
    if (!school) return [];
    return [{ id: faculty.id, faculty, program, school }];
  });
  const dateParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(now);
  const part = type => dateParts.find(value => value.type === type).value;
  const today = `${part('year')}-${part('month')}-${part('day')}`;
  for (const program of data.programs) {
    const school = universities.get(program.universityId);
    if (school) {
      matches.push({ id: program.id, faculty: null, program, school });
    }
  }

  return matches.map(match => {
    const { id, faculty, program } = match;
    const overlap = (faculty?.themeIds ?? [])
      .map(id => data.profile.themes.find(theme => theme.id === id)).filter(Boolean);
    const evidence = [...data.profile.evidence, ...state.localEvidence].map(item => ({
      ...item, overlap: item.themeIds.filter(id => overlap.some(theme => theme.id === id)).length,
    })).sort((a, b) => b.overlap - a.overlap);
    const greCheck = checks[`program:${program.id}`];
    const recruitingCheck = faculty && checks[`faculty:${faculty.id}`];
    const keyedCycle = /^Fall \d{4}/i.exec(program.cycle ?? '')?.[0];
    const cycleMismatch = keyedCycle && keyedCycle.toLowerCase() !== state.preferredCycle.toLowerCase();
    const gre = greCheck?.status === 'review' ? 'review' : cycleMismatch ? 'unknown' : program.gre;
    const recruitmentCycle = faculty?.recruitingEvidence?.match(/(?:Fall|Spring) 20\d\d/i)?.[0];
    const deadlineClosed = !cycleMismatch && /^\d{4}-\d{2}-\d{2}$/.test(program.deadline ?? '') && program.deadline < today;
    const recruiting = recruitingCheck?.status === 'review' ? 'review'
      : recruitmentCycle && recruitmentCycle.toLowerCase() !== state.preferredCycle.toLowerCase() ? 'unknown'
      : faculty?.recruiting ?? 'unknown';
    const score = overlap.length * 8 + Math.min(5, evidence.filter(item => item.overlap > 0).length) * 3;
    return { ...match, overlap, evidence, gre, recruiting, greCheck, recruitingCheck, deadlineClosed, score, saved: state.saved[id] };
  });
}

export function targetName(target) {
  return target?.faculty?.name ?? target?.program?.name ?? 'Master profile';
}

function removeEnd(text) {
  return text.trim().replace(/[.!?]+$/, '');
}

function evidenceLine(evidence) {
  return evidence.details || evidence.summary;
}

function appendPeriod(text) {
  const line = text.trim();
  return line && !/[.!?]$/.test(line) ? `${line}.` : line;
}

function applicationSentence(item, concise) {
  const line = item.applicationLine || (concise ? item.summary : evidenceLine(item));
  return /^[A-Z][a-z]+ed\b/.test(line) ? `I ${line[0].toLowerCase()}${line.slice(1)}` : line;
}

function programName(target) {
  return `the ${target.program.name} at ${/^(University of|College of)/.test(target.school.name) ? 'the ' : ''}${target.school.name}`;
}

function fitParagraph(target) {
  if (!target) return '';
  if (!target.faculty) {
    return `I want to develop this line of inquiry through ${programName(target)}. My first priority would be identifying an adviser whose current work and mentoring interests align with the project.`;
  }
  const ideas = target.overlap.slice(0, 3).map(theme => theme.label.toLowerCase());
  const bridge = ideas.length ? ` In particular, I see an opportunity to connect my preparation in ${new Intl.ListFormat('en').format(ideas)} to those questions.` : '';
  return `I am interested in working with ${target.faculty.name} through ${programName(target)}.${bridge} ${appendPeriod(target.faculty.research)}`;
}

export function draftContext(profile, target, settings, type) {
  const items = (target?.evidence ?? profile.evidence).filter(item => !settings.omit.includes(item.id));
  const sorted = items.map((item, order) => ({
    item, order, priority: (item.overlap ?? 0) + Number(item.themeIds.includes(settings.priority)) * 3
      + Number(item.themeIds.includes(target?.overlap[0]?.id)) * 0.5,
  })).sort((a, b) => b.priority - a.priority || a.order - b.order).map(entry => entry.item);
  const maximum = settings.depth === 'Concise' ? 2 : settings.depth === 'Technical' ? 5 : 3;
  return type === 'cv' ? sorted : sorted.slice(0, maximum);
}

export function compileDraft(profile, target, type, settings, limit) {
  const selected = draftContext(profile, target, settings, type);
  const chunks = selected.map(item => applicationSentence(item, settings.depth === 'Concise'));
  const evidence = chunks.map(appendPeriod).filter(Boolean).join(' ');
  const focus = target?.overlap.find(theme => theme.id === settings.priority) ?? target?.overlap[0]
    ?? profile.themes.find(theme => theme.id === settings.priority) ?? profile.themes[0];
  const interest = focus?.label.toLowerCase() ?? 'applied data science';
  const question = settings.question.trim();
  const motivation = settings.motivation.trim();
  const fit = fitParagraph(target);
  const destination = target ? programName(target) : 'doctoral training';
  const precise = settings.tone === 'Scholarly';
  const reflective = settings.tone === 'Reflective';
  let parts = [];
  if (type === 'cv') {
    const order = settings.sections === 'Education first'
      ? ['Education', 'Research', 'Experience', 'Publication', 'Project', 'Award']
      : ['Research', 'Publication', 'Experience', 'Project', 'Education', 'Award'];
    const kinds = [...new Set(selected.map(item => item.kind))];
    const groups = [...order.filter(kind => kinds.includes(kind)), ...kinds.filter(kind => !order.includes(kind))];
    parts = [
      `${profile.name}\n${profile.headline}`,
      `RESEARCH FOCUS\n${target?.overlap.length ? target.overlap.map(theme => theme.label).join(' · ') : profile.themes.slice(0, 4).map(theme => theme.label).join(' · ')}`,
      ...groups.map(kind => `${kind.toUpperCase()}\n${selected.filter(item => item.kind === kind).map(item => `• ${item.title}${item.year ? ` (${item.year})` : ''}\n  ${appendPeriod(evidenceLine(item))}${item.sourceUrl ? `\n  ${item.sourceUrl}` : ''}`).join('\n')}`),
    ];
  } else if (type === 'sop') {
    parts = [
      question ? `My proposed doctoral work begins with a question: ${question}` : reflective
        ? `Working across applied data science has drawn me to questions about ${interest}. I want to explore those questions more deeply through ${destination}.`
        : `I am applying to ${destination} to study ${interest}. I want to develop a research agenda grounded in the quality of the evidence used to make empirical claims.`,
      motivation && appendPeriod(motivation),
      evidence,
      fit,
      precise ? 'During the doctorate, I would develop a focused, testable question, compare feasible designs, and specify assumptions and failure modes before interpreting results.'
        : 'I want doctoral training that gives me the time and methodological depth to turn this direction into a tractable study and explain the limits of its findings clearly.',
    ];
  } else if (type === 'personal') {
    parts = [
      motivation ? appendPeriod(motivation) : '[Add a formative experience and explain why it mattered to you.]',
      chunks[0] && appendPeriod(chunks[0]),
      reflective ? `That experience is part of why I am drawn to a research community where I can develop my interests in ${interest} and learn how others approach the same problems.`
        : `I hope to bring a perspective shaped by applied data work and a willingness to make research processes easier for collaborators to understand and review.`,
      question && `The question I would like to carry into doctoral study is this: ${question}`,
      '[Add one specific example of how you would contribute to this community.]',
    ];
  } else if (type === 'research') {
    parts = [
      `Research direction: ${focus?.label ?? 'Applied data science'}`,
      question || `How can researchers improve the quality and interpretability of evidence in ${interest} projects when data collection introduces systematic uncertainty?`,
      evidence,
      `Proposed approach. I would start by characterizing the data generating and measurement processes, compare a transparent baseline with a more flexible alternative, and check sensitivity to missingness, selection, and measurement choices where relevant. Access, population, and the study design would determine which claims the analysis could support.`,
      fit,
      motivation && appendPeriod(motivation),
    ];
  } else if (type === 'essay') {
    parts = [
      settings.prompt ? `[Application prompt: ${settings.prompt.trim()}]` : '[Paste the exact supplemental prompt.]',
      motivation ? appendPeriod(motivation) : '[Answer the prompt directly in your own words.]',
      chunks[0] && appendPeriod(chunks[0]),
      question && appendPeriod(question),
      '[Connect the example back to the question and add a concrete result or lesson you can substantiate.]',
    ];
  } else {
    const greeting = target?.faculty ? `Dear Professor ${target.faculty.name.split(' ').at(-1)},` : 'Dear Graduate Admissions Team,';
    const questionText = question || 'Are you considering doctoral students for the upcoming cycle, and is this a direction you would be open to discussing?';
    parts = [
      greeting,
      `I am exploring ${destination} for doctoral study in ${interest}.`,
      target?.faculty && `I was interested in your research on ${interest}. ${appendPeriod(target.faculty.research)}`,
      chunks[0] && appendPeriod(chunks[0]),
      appendPeriod(questionText),
      `Best regards,\n${profile.name}`,
    ];
  }
  const included = parts.filter(Boolean);
  if (!limit || countWords(included.join(' ')) <= limit) return included.join('\n\n');
  // Drop optional full passages first so a low word budget does not cut verified facts mid-sentence.
  const optional = [fit, evidence].filter(Boolean);
  for (const passage of optional) {
    const index = included.indexOf(passage);
    if (index >= 0 && countWords(included.join(' ')) > limit) included.splice(index, 1);
  }
  return included.join('\n\n');
}

export function countPending(draft, limit) {
  return Math.max(0, countWords(draft) - limit);
}

export function shorten(text, maxLength = 146) {
  return text?.length > maxLength ? `${removeEnd(text.slice(0, maxLength).replace(/\s+\S*$/, ''))}…` : text;
}
