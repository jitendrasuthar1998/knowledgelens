import type { ResumeData } from "@/store/useResumeStore";

export interface AtsHealthChecks {
  wordCount: number;
  wordCountStatus: "low" | "optimal" | "high";
  hasContactLinks: boolean;
  actionVerbCount: number;
  hasStrongActionVerbs: boolean;
  metricsCount: number;
  hasQuantifiedMetrics: boolean;
}

export interface AtsScoreBreakdown {
  keywordScore: number; // 0-100 (Hard skills & domain keywords)
  similarityScore: number; // 0-100 (Section-weighted TF-IDF cosine similarity)
  impactScore: number; // 0-100 (Structure, action verbs, quantified metrics)
}

export interface AtsAnalysisResult {
  score: number;
  breakdown: AtsScoreBreakdown;
  matchedKeywords: string[];
  missingKeywords: string[];
  totalKeywords: number;
  healthChecks: AtsHealthChecks;
}

/**
 * Extensive JD stop-words (common English + HR/recruiting boilerplate) so
 * non-skill filler words never pollute keyword extraction or TF-IDF vectors.
 */
const STOP_WORDS = new Set([
  "a", "about", "above", "across", "after", "again", "against", "all", "almost",
  "alone", "along", "already", "also", "although", "always", "am", "among",
  "an", "and", "another", "any", "anyone", "anything", "anywhere", "are",
  "around", "as", "at", "be", "became", "because", "become", "becomes",
  "been", "before", "being", "below", "between", "both", "but", "by", "can",
  "could", "did", "do", "does", "doing", "done", "down", "during", "each",
  "either", "else", "enough", "etc", "even", "ever", "every", "everyone",
  "everything", "few", "for", "from", "further", "get", "give", "go", "going",
  "good", "got", "great", "had", "has", "have", "having", "he", "her", "here",
  "hers", "herself", "him", "himself", "his", "how", "however", "i", "if",
  "in", "into", "is", "it", "its", "itself", "just", "keep", "know", "large",
  "last", "least", "less", "let", "like", "likely", "make", "many", "may",
  "me", "might", "more", "most", "mostly", "much", "must", "my", "myself",
  "need", "neither", "never", "new", "next", "no", "none", "nor", "not",
  "nothing", "now", "of", "off", "often", "on", "once", "one", "only", "or",
  "other", "others", "our", "ours", "ourselves", "out", "over", "own", "part",
  "per", "perhaps", "please", "plus", "put", "quite", "rather", "really",
  "right", "same", "see", "seem", "seems", "several", "she", "should", "since",
  "so", "some", "someone", "something", "sometimes", "still", "such", "take",
  "than", "that", "the", "their", "theirs", "them", "themselves", "then",
  "there", "these", "they", "thing", "things", "this", "those", "though",
  "through", "thus", "to", "together", "too", "toward", "towards", "under",
  "until", "up", "upon", "us", "use", "used", "using", "usually", "various",
  "very", "want", "was", "way", "we", "well", "were", "what", "whatever",
  "when", "where", "whether", "which", "while", "who", "whom", "whose",
  "why", "will", "with", "within", "without", "would", "you", "your", "yours",
  // Recruiting / JD boilerplate
  "ability", "able", "advantage", "applicant", "applicants", "apply",
  "background", "based", "benefits", "best", "bonus", "candidate", "candidates",
  "career", "collaborate", "collaboration", "comfortable", "communicate",
  "communication", "company", "compensation", "competitive", "core",
  "culture", "day", "days", "degree", "demonstrated", "description",
  "detail", "details", "develop", "developing", "development", "diverse",
  "diversity", "driven", "duties", "dynamic", "education", "effective",
  "engineer", "engineering", "ensure", "environment", "equal", "equivalent",
  "essential", "excellent", "exciting", "expected", "experience",
  "experienced", "familiar", "familiarity", "fast", "field", "focus",
  "friendly", "full", "gender", "goal", "goals", "grow", "growth", "hands",
  "help", "helping", "high", "highly", "ideal", "ideally", "impact",
  "include", "including", "includes", "industry", "innovative", "join",
  "joining", "key", "knowledge", "level", "looking", "love", "maintain",
  "making", "minimum", "mission", "modern", "multiple", "must", "nice",
  "offer", "opportunity", "organization", "paced", "passion", "passionate",
  "people", "plus", "position", "preferred", "problem", "problems", "product",
  "products", "proven", "provide", "qualifications", "qualified", "quality",
  "race", "related", "reliable", "religion", "remote", "required",
  "requirement", "requirements", "responsibilities", "responsibility",
  "responsible", "results", "role", "salary", "scale", "seek", "seeking",
  "self", "senior", "sets", "skill", "skills", "solid", "solution",
  "solutions", "solving", "stack", "status", "strong", "success", "successful",
  "support", "team", "teams", "technical", "technologies", "technology",
  "time", "tools", "track", "understanding", "verbal", "vision", "work",
  "working", "world", "written", "year", "years",
]);

/**
 * Canonical skill/concept patterns with aliases so variants like
 * "React.js" / "ReactJS" / "React", "TS" / "TypeScript", "MUI" / "Material UI"
 * normalize to the same canonical concept.
 */
const SKILL_ALIASES: Array<{ label: string; pattern: RegExp }> = [
  { label: "React", pattern: /\breact(?:\.?js)?\b(?!\s+native)/gi },
  { label: "React Native", pattern: /\breact[\s-]+native\b/gi },
  { label: "Next.js", pattern: /\bnext(?:\.?js)?\b/gi },
  { label: "TypeScript", pattern: /\btypescript\b|\bts\b/gi },
  { label: "JavaScript", pattern: /\bjavascript(?:\s*\(es\d+\+?\))?|\bes6\+?\b|\bjs\b/gi },
  { label: "Node.js", pattern: /\bnode(?:\.?js)?\b/gi },
  { label: "Vue.js", pattern: /\bvue(?:\.?js)?\b/gi },
  { label: "Angular", pattern: /\bangular(?:\.?js)?\b/gi },
  { label: "HTML5", pattern: /\bhtml5?\b/gi },
  { label: "CSS3", pattern: /\bcss3?\b/gi },
  { label: "Tailwind CSS", pattern: /\btailwind(?:\s*css)?\b/gi },
  { label: "Material UI", pattern: /\bmaterial[\s-]+ui\b|\bmui\b/gi },
  { label: "Redux", pattern: /\bredux(?:\s+toolkit)?\b/gi },
  { label: "Zustand", pattern: /\bzustand\b/gi },
  { label: "Context API", pattern: /\bcontext\s+api\b/gi },
  { label: "React Hooks", pattern: /\breact\s+hooks\b|\bhooks\b/gi },
  { label: "TanStack Query", pattern: /\btanstack\s+query\b|\breact\s+query\b/gi },
  { label: "State Management", pattern: /\b(?:modern\s+)?state\s*(?:&|and)?\s*(?:data\s+)?management\b|\bstate\s+management\b/gi },
  { label: "Server-Side Rendering (SSR)", pattern: /\bserver[\s-]+side\s+rendering\b|\bssr\b/gi },
  { label: "Caching", pattern: /\bcaching\b|\bcache\b/gi },
  { label: "UI/UX", pattern: /\bui\/ux\b|\buser\s+interface\b|\buser\s+experience\b/gi },
  { label: "REST API", pattern: /\brest(?:ful)?\s+apis?\b|\brest\b/gi },
  { label: "GraphQL", pattern: /\bgraphql\b/gi },
  { label: "WebSockets", pattern: /\bwebsockets?\b/gi },
  { label: "tRPC", pattern: /\btrpc\b/gi },
  { label: "App Router", pattern: /\bapp\s+router\b/gi },
  { label: "Server Components", pattern: /\bserver\s+components\b|\brsc\b/gi },
  { label: "Design Systems", pattern: /\bdesign\s+systems?\b/gi },
  { label: "Component Architecture", pattern: /\bcomponent[\s-]+(?:architecture|based)\b|\breusable\s+(?:ui\s+)?components?\b/gi },
  { label: "Responsive Design", pattern: /\bresponsive\s+(?:web\s+)?(?:design|ui|layouts?|interfaces?)\b/gi },
  { label: "Web Accessibility (WCAG)", pattern: /\b(?:web\s+)?accessibility\b|\bwcag\b|\baria\b|\ba11y\b/gi },
  { label: "Core Web Vitals", pattern: /\bcore\s+web\s+vitals\b/gi },
  { label: "Performance Optimization", pattern: /\b(?:frontend\s+|application\s+)?performance(?:\s+optimization)?\b|\blazy\s+loading\b|\bcode\s+splitting\b/gi },
  { label: "System Design", pattern: /\bsystem\s+design\b/gi },
  { label: "Microservices", pattern: /\bmicroservices?\b/gi },
  { label: "Distributed Systems", pattern: /\bdistributed\s+systems?\b/gi },
  { label: "Data Visualization", pattern: /\bdata\s+visualization\b|\brecharts\b|\bd3(?:\.?js)?\b|\bchart\.?js\b/gi },
  { label: "PostgreSQL", pattern: /\bpostgres(?:ql)?\b/gi },
  { label: "MongoDB", pattern: /\bmongodb\b|\bmongo\b/gi },
  { label: "Redis", pattern: /\bredis\b/gi },
  { label: "Prisma", pattern: /\bprisma\b/gi },
  { label: "Drizzle", pattern: /\bdrizzle\b/gi },
  { label: "SQL", pattern: /\bsql\b/gi },
  { label: "NoSQL", pattern: /\bnosql\b/gi },
  { label: "Docker", pattern: /\bdocker\b/gi },
  { label: "Kubernetes", pattern: /\bkubernetes\b|\bk8s\b/gi },
  { label: "AWS", pattern: /\baws\b|\bamazon\s+web\s+services\b/gi },
  { label: "Google Cloud", pattern: /\bgcp\b|\bgoogle\s+cloud\b/gi },
  { label: "Azure", pattern: /\bazure\b/gi },
  { label: "Firebase", pattern: /\bfirebase\b/gi },
  { label: "CI/CD", pattern: /\bci\/cd\b|\bcontinuous\s+integration\b/gi },
  { label: "GitHub Actions", pattern: /\bgithub\s+actions\b/gi },
  { label: "Git", pattern: /\bgit\b(?!hub)/gi },
  { label: "GitHub", pattern: /\bgithub\b/gi },
  { label: "Unit Testing", pattern: /\bunit\s+testing\b/gi },
  { label: "E2E Testing", pattern: /\b(?:e2e|end-to-end)\s+testing\b/gi },
  { label: "Playwright", pattern: /\bplaywright\b/gi },
  { label: "Cypress", pattern: /\bcypress\b/gi },
  { label: "Vitest", pattern: /\bvitest\b/gi },
  { label: "Jest", pattern: /\bjest\b/gi },
  { label: "Code Review", pattern: /\bcode\s+reviews?\b/gi },
  { label: "Cross-functional", pattern: /\bcross-functional\b/gi },
  { label: "Agile / Scrum", pattern: /\bagile\b|\bscrum\b/gi },
  { label: "Python", pattern: /\bpython\b/gi },
  { label: "Go", pattern: /\bgolang\b|\bgo\b/gi },
  { label: "Rust", pattern: /\brust\b/gi },
  { label: "Java", pattern: /\bjava\b(?!script)/gi },
  { label: "C++", pattern: /\bc\+\+\b/gi },
  { label: "Linux", pattern: /\blinux\b/gi },
  { label: "OAuth / JWT", pattern: /\boauth\b|\bjwt\b|\bauthentication\b|\bauthorization\b/gi },
  { label: "SEO", pattern: /\bseo\b|\bsearch\s+engine\s+optimization\b/gi },
  { label: "LLM / AI", pattern: /\bllm\b|\blarge\s+language\s+models?\b|\bgenerative\s+ai\b/gi },
];

const ACTION_VERBS = new Set([
  "accelerated", "architected", "automated", "built", "created", "cut",
  "decreased", "delivered", "designed", "developed", "drove", "engineered",
  "enhanced", "established", "expanded", "implemented", "improved",
  "increased", "integrated", "launched", "led", "mentored", "migrated",
  "optimized", "orchestrated", "pioneered", "reduced", "refactored",
  "scaled", "shipped", "spearheaded", "streamlined", "transformed",
]);

/**
 * Lightweight Porter-inspired stemmer for normalizing inflected words
 * (e.g., "optimizing"/"optimized"/"optimization" -> "optim", "managing"/"managed" -> "manag").
 */
function stemToken(word: string): string {
  let w = word.toLowerCase();
  if (w.length <= 3) return w;

  // Common suffix stripping in priority order
  const suffixes = [
    "izations", "ization", "ational", "fulness", "ousness", "iveness",
    "ibilities", "ability", "ements", "ement", "ments", "ment", "nesses",
    "ness", "ations", "ation", "ators", "ator", "ities", "ity", "ings",
    "ing", "iers", "ier", "ies", "ied", "ed", "es", "ly", "s",
  ];

  for (const suffix of suffixes) {
    if (w.endsWith(suffix) && w.length - suffix.length >= 3) {
      w = w.slice(0, w.length - suffix.length);
      break;
    }
  }
  return w;
}

/**
 * Tokenizes text into stemmed unigrams + bigrams for TF-IDF Cosine Similarity.
 */
function tokenizeForTfIdf(text: string): string[] {
  const cleaned = text
    .replace(/\*\*|__/g, "")
    .replace(/\*/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9+#.\-/]/g, " ");

  const rawWords = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/^[.,\-/]+|[.,\-/]+$/g, ""))
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w) && !/^\d+$/.test(w));

  const stemmed = rawWords.map(stemToken);
  const tokens: string[] = [...stemmed];

  // Add bigrams to capture phrase context (e.g., "system design", "state manag")
  for (let i = 0; i < stemmed.length - 1; i++) {
    tokens.push(`${stemmed[i]}_${stemmed[i + 1]}`);
  }

  return tokens;
}

/**
 * Strips LinkedIn/job-board application boilerplate (CTC, Notice Period, DM instructions,
 * emojis, email addresses) so non-skill text doesn't pollute TF-IDF or keyword extraction.
 */
function stripJdBoilerplate(jdText: string): string {
  return jdText
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/\S+@\S+\.\S+/g, " ")
    .replace(
      /^.*(?:current ctc|expected ctc|notice period|willing to work|do not dm|no referral|how to apply|send your updated resume|applications missing|if you know someone|all the best).*$/gim,
      " "
    );
}

/**
 * Computes Section-Weighted TF-IDF Cosine Similarity between JD and Resume.
 * Experience & Projects get 1.5x weight; Summary/Title/Skills get 1.15x; Education 0.9x.
 */
function computeSectionWeightedSimilarity(
  resume: ResumeData,
  jdText: string
): number {
  const jdTokens = tokenizeForTfIdf(stripJdBoilerplate(jdText));
  if (jdTokens.length === 0) return 0;

  const experienceText = [
    ...resume.experience.flatMap((e) => [
      e.role,
      e.company,
      ...e.bullets.map((b) => b.text),
    ]),
    ...resume.projects.flatMap((p) => [
      p.name,
      p.techStack,
      ...p.bullets.map((b) => b.text),
    ]),
  ].join(" ");

  const coreText = [
    resume.header.title,
    resume.summary,
    ...resume.skills.flatMap((s) => [s.category, s.items]),
  ].join(" ");

  const educationText = resume.education
    .flatMap((e) => [e.degree, e.school, e.details])
    .join(" ");

  const sections: Array<{ tokens: string[]; weight: number }> = [
    { tokens: tokenizeForTfIdf(experienceText), weight: 1.5 },
    { tokens: tokenizeForTfIdf(coreText), weight: 1.15 },
    { tokens: tokenizeForTfIdf(educationText), weight: 0.9 },
  ];

  // Build weighted term frequency map for resume
  const resTf = new Map<string, number>();
  let totalResWeight = 0;
  for (const sec of sections) {
    for (const tok of sec.tokens) {
      resTf.set(tok, (resTf.get(tok) ?? 0) + sec.weight);
      totalResWeight += sec.weight;
    }
  }
  if (totalResWeight === 0) return 0;

  // Build TF map for JD
  const jdTf = new Map<string, number>();
  for (const tok of jdTokens) {
    jdTf.set(tok, (jdTf.get(tok) ?? 0) + 1);
  }

  // Vocabulary = union of JD and Resume tokens
  const vocab = new Set<string>([...jdTf.keys(), ...resTf.keys()]);

  // Sublinear TF-IDF with 2-document smoothed IDF
  let dot = 0;
  let magJd = 0;
  let magRes = 0;

  for (const term of vocab) {
    const jdCount = jdTf.get(term) ?? 0;
    const resCount = resTf.get(term) ?? 0;

    const df = (jdCount > 0 ? 1 : 0) + (resCount > 0 ? 1 : 0);
    // Boost bigrams slightly (1.3x) over unigrams
    const ngramBoost = term.includes("_") ? 1.3 : 1.0;
    // Smoothed IDF so shared terms still contribute positively
    const idf = (Math.log((2 + 1) / (df + 0.5)) + 1) * ngramBoost;

    const wJd = jdCount > 0 ? (1 + Math.log(jdCount)) * idf : 0;
    const wRes = resCount > 0 ? (1 + Math.log(resCount)) * idf : 0;

    dot += wJd * wRes;
    magJd += wJd * wJd;
    magRes += wRes * wRes;
  }

  if (magJd === 0 || magRes === 0) return 0;
  const cosine = dot / (Math.sqrt(magJd) * Math.sqrt(magRes));

  // Calibrate raw cosine similarity (typically 0.15–0.65 for strong matches) to 0–100
  return Math.min(100, Math.round((cosine / 0.55) * 100));
}

export function flattenResumeText(resume: ResumeData): string {
  const parts: string[] = [
    resume.header.name,
    resume.header.title,
    resume.header.location,
    resume.summary,
  ];

  for (const exp of resume.experience) {
    parts.push(exp.role, exp.company, exp.location, exp.startDate, exp.endDate);
    for (const b of exp.bullets) {
      parts.push(b.text);
    }
  }

  for (const proj of resume.projects) {
    parts.push(proj.name, proj.techStack, proj.date);
    for (const b of proj.bullets) {
      parts.push(b.text);
    }
  }

  for (const skill of resume.skills) {
    parts.push(skill.category, skill.items);
  }

  for (const edu of resume.education) {
    parts.push(
      edu.degree,
      edu.school,
      edu.location,
      edu.graduationDate,
      edu.details
    );
  }

  return parts.filter(Boolean).join(" ").replace(/\*\*|__/g, "").replace(/\*/g, "");
}

interface ExtractedJdKeyword {
  label: string;
  weight: number;
  pattern?: RegExp;
}

/**
 * Extracts high-signal hard skills and domain terms from the JD using our
 * canonical skill/concept taxonomy, weighting "Required" higher than "Preferred".
 */
function extractWeightedJdKeywords(jdText: string): ExtractedJdKeyword[] {
  const cleanedJd = stripJdBoilerplate(jdText);
  if (!cleanedJd.trim()) return [];

  const extracted = new Map<string, ExtractedJdKeyword>();

  // Detect if JD has a "preferred / nice to have" section to adjust weights
  const preferredSplit = cleanedJd.split(
    /\b(?:preferred|nice\s+to\s+have|bonus|good\s+to\s+have)\b/i
  );
  const requiredPart = preferredSplit[0] ?? cleanedJd;

  for (const alias of SKILL_ALIASES) {
    const matches = cleanedJd.match(alias.pattern);
    if (matches && matches.length > 0) {
      const inRequired = new RegExp(alias.pattern.source, "i").test(requiredPart);
      const weight = (inRequired ? 2.0 : 1.0) + Math.min(matches.length - 1, 2) * 0.25;
      extracted.set(alias.label, {
        label: alias.label,
        weight,
        pattern: alias.pattern,
      });
    }
  }

  return Array.from(extracted.values())
    .sort((a, b) => b.weight - a.weight)
    .slice(0, 30);
}

function isKeywordInResume(kw: ExtractedJdKeyword, resumeText: string): boolean {
  if (kw.pattern) {
    return new RegExp(kw.pattern.source, "i").test(resumeText);
  }
  const escaped = kw.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (/^[a-z0-9\s-]+$/i.test(kw.label)) {
    return new RegExp(`\\b${escaped}\\b`, "i").test(resumeText);
  }
  return resumeText.toLowerCase().includes(kw.label.toLowerCase());
}

export function analyzeResumeAgainstJD(
  resume: ResumeData,
  jdText: string
): AtsAnalysisResult {
  const resumeText = flattenResumeText(resume);
  const words = resumeText.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const wordCountStatus: AtsHealthChecks["wordCountStatus"] =
    wordCount < 350 ? "low" : wordCount <= 750 ? "optimal" : "high";

  const hasContactLinks = Boolean(
    resume.header.email.trim() &&
      (resume.header.phone.trim() ||
        resume.header.linkedin.trim() ||
        resume.header.github.trim() ||
        resume.header.website.trim())
  );

  const lowerWords = words.map((w) =>
    w.toLowerCase().replace(/[^a-z]/g, "")
  );
  const matchedVerbs = new Set(lowerWords.filter((w) => ACTION_VERBS.has(w)));
  const actionVerbCount = matchedVerbs.size;

  const metricMatches = resumeText.match(
    /\b\d+(?:\.\d+)?(?:%|x|\+|k|M|B|ms|s)\b|\$\d+(?:\.\d+)?[kKmMbB]?/g
  );
  const metricsCount = metricMatches ? metricMatches.length : 0;

  const healthChecks: AtsHealthChecks = {
    wordCount,
    wordCountStatus,
    hasContactLinks,
    actionVerbCount,
    hasStrongActionVerbs: actionVerbCount >= 5,
    metricsCount,
    hasQuantifiedMetrics: metricsCount >= 3,
  };

  // Impact & Structure Score (0–100)
  let impactPoints = 0;
  if (hasContactLinks) impactPoints += 25;
  if (wordCountStatus === "optimal") impactPoints += 25;
  else if (wordCount >= 250) impactPoints += 12;
  impactPoints += Math.min(25, Math.round((actionVerbCount / 6) * 25));
  impactPoints += Math.min(25, Math.round((metricsCount / 4) * 25));
  const impactScore = Math.min(100, impactPoints);

  const jdKeywords = extractWeightedJdKeywords(jdText);
  if (jdKeywords.length === 0) {
    return {
      score: 0,
      breakdown: {
        keywordScore: 0,
        similarityScore: 0,
        impactScore,
      },
      matchedKeywords: [],
      missingKeywords: [],
      totalKeywords: 0,
      healthChecks,
    };
  }

  const matchedKeywords: string[] = [];
  const missingKeywords: string[] = [];
  let matchedWeight = 0;
  let totalWeight = 0;

  for (const kw of jdKeywords) {
    totalWeight += kw.weight;
    if (isKeywordInResume(kw, resumeText)) {
      matchedKeywords.push(kw.label);
      matchedWeight += kw.weight;
    } else {
      missingKeywords.push(kw.label);
    }
  }

  const keywordScore =
    totalWeight > 0 ? Math.round((matchedWeight / totalWeight) * 100) : 0;
  const similarityScore = computeSectionWeightedSimilarity(resume, jdText);

  // Hybrid ATS Score: 55% Hard Skills + 30% TF-IDF Cosine Similarity + 15% Impact/Structure
  const score = Math.min(
    100,
    Math.round(keywordScore * 0.55 + similarityScore * 0.3 + impactScore * 0.15)
  );

  return {
    score,
    breakdown: {
      keywordScore,
      similarityScore,
      impactScore,
    },
    matchedKeywords,
    missingKeywords,
    totalKeywords: jdKeywords.length,
    healthChecks,
  };
}
