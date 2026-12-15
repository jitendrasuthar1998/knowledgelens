import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type SectionId =
  | "summary"
  | "experience"
  | "projects"
  | "skills"
  | "education";

export type FontSizeOption = "compact" | "normal" | "large";
export type LineSpacingOption = "tight" | "normal" | "relaxed";
export type ResumeTemplate = "modern" | "classic";

export interface BulletItem {
  id: string;
  text: string;
}

export interface ExperienceItem {
  id: string;
  role: string;
  company: string;
  location: string;
  startDate: string;
  endDate: string;
  bullets: BulletItem[];
}

export interface ProjectItem {
  id: string;
  name: string;
  techStack: string;
  link: string;
  date: string;
  bullets: BulletItem[];
}

export interface SkillCategory {
  id: string;
  category: string;
  items: string;
}

export interface EducationItem {
  id: string;
  degree: string;
  school: string;
  location: string;
  graduationDate: string;
  details: string;
}

export interface ResumeHeader {
  name: string;
  title: string;
  email: string;
  phone: string;
  location: string;
  website: string;
  github: string;
  linkedin: string;
}

export interface ResumeStyle {
  template: ResumeTemplate;
  fontSize: FontSizeOption;
  lineSpacing: LineSpacingOption;
  accentColor: string;
}

export interface ResumeData {
  header: ResumeHeader;
  summary: string;
  sectionOrder: SectionId[];
  sectionTitles: Record<SectionId, string>;
  hiddenSections: SectionId[];
  experience: ExperienceItem[];
  projects: ProjectItem[];
  skills: SkillCategory[];
  education: EducationItem[];
  style: ResumeStyle;
}

interface ResumeStore extends ResumeData {
  // Header & Summary
  updateHeader: (field: keyof ResumeHeader, value: string) => void;
  updateSummary: (value: string) => void;

  // Section management
  updateSectionTitle: (sectionId: SectionId, title: string) => void;
  toggleSectionVisibility: (sectionId: SectionId) => void;
  reorderSections: (activeId: SectionId, overId: SectionId) => void;

  // Experience
  addExperience: () => void;
  updateExperience: (
    id: string,
    field: keyof Omit<ExperienceItem, "id" | "bullets">,
    value: string
  ) => void;
  duplicateExperience: (id: string) => void;
  deleteExperience: (id: string) => void;
  reorderExperience: (activeId: string, overId: string) => void;
  addExperienceBullet: (expId: string, afterBulletId?: string) => string;
  updateExperienceBullet: (expId: string, bulletId: string, text: string) => void;
  deleteExperienceBullet: (expId: string, bulletId: string) => void;
  replaceExperienceBullets: (expId: string, lines: string[]) => void;
  reorderExperienceBullets: (
    expId: string,
    activeId: string,
    overId: string
  ) => void;

  // Projects
  addProject: () => void;
  updateProject: (
    id: string,
    field: keyof Omit<ProjectItem, "id" | "bullets">,
    value: string
  ) => void;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;
  reorderProjects: (activeId: string, overId: string) => void;
  addProjectBullet: (projId: string, afterBulletId?: string) => string;
  updateProjectBullet: (projId: string, bulletId: string, text: string) => void;
  deleteProjectBullet: (projId: string, bulletId: string) => void;
  replaceProjectBullets: (projId: string, lines: string[]) => void;
  reorderProjectBullets: (
    projId: string,
    activeId: string,
    overId: string
  ) => void;

  // Skills
  addSkillCategory: () => void;
  updateSkillCategory: (
    id: string,
    field: keyof Omit<SkillCategory, "id">,
    value: string
  ) => void;
  deleteSkillCategory: (id: string) => void;
  reorderSkillCategories: (activeId: string, overId: string) => void;

  // Education
  addEducation: () => void;
  updateEducation: (
    id: string,
    field: keyof Omit<EducationItem, "id">,
    value: string
  ) => void;
  duplicateEducation: (id: string) => void;
  deleteEducation: (id: string) => void;
  reorderEducation: (activeId: string, overId: string) => void;

  // Style
  setTemplate: (template: ResumeTemplate) => void;
  setFontSize: (fontSize: FontSizeOption) => void;
  setLineSpacing: (lineSpacing: LineSpacingOption) => void;
  setAccentColor: (color: string) => void;

  // Backup & Reset
  resetToSample: (template?: ResumeTemplate) => void;
  importResumeData: (data: Partial<ResumeData>) => void;
}

const createId = (): string => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
};

function moveItem<T extends { id: string }>(
  items: T[],
  activeId: string,
  overId: string
): T[] {
  const oldIndex = items.findIndex((item) => item.id === activeId);
  const newIndex = items.findIndex((item) => item.id === overId);
  if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return items;
  const next = [...items];
  const [moved] = next.splice(oldIndex, 1);
  next.splice(newIndex, 0, moved);
  return next;
}

function linesToBullets(lines: string[]): BulletItem[] {
  const cleaned = lines
    .map((line) => line.replace(/^\s*(?:[•●▪◦\-*]|\d+[.)])\s+/, "").trim())
    .filter(Boolean);

  if (cleaned.length === 0) {
    return [{ id: createId(), text: "" }];
  }
  return cleaned.map((text) => ({ id: createId(), text }));
}

export const SAMPLE_RESUME_DATA: ResumeData = {
  header: {
    name: "Alex Rivera",
    title: "Senior Full-Stack Software Engineer",
    email: "alex.rivera@devmail.io",
    phone: "+1 (415) 890-3412",
    location: "San Francisco, CA",
    website: "alexrivera.dev",
    github: "github.com/arivera-dev",
    linkedin: "linkedin.com/in/alexrivera",
  },
  summary:
    "Full-stack software engineer with 6+ years of experience building high-throughput web applications with TypeScript, React, Next.js, and Node.js. Proven track record of leading frontend architecture migrations, optimizing Core Web Vitals, and designing resilient REST APIs serving 2M+ monthly active users.",
  sectionOrder: ["summary", "experience", "projects", "skills", "education"],
  sectionTitles: {
    summary: "Professional Summary",
    experience: "Work Experience",
    projects: "Selected Projects",
    skills: "Technical Skills",
    education: "Education",
  },
  hiddenSections: [],
  experience: [
    {
      id: "exp-1",
      role: "Senior Frontend Engineer",
      company: "CloudScale Systems",
      location: "San Francisco, CA",
      startDate: "Mar 2023",
      endDate: "Present",
      bullets: [
        {
          id: "exp-1-b1",
          text: "Architected and shipped a Next.js App Router observability dashboard with TypeScript and Tailwind CSS, reducing initial page load latency by 42% across 180k daily sessions.",
        },
        {
          id: "exp-1-b2",
          text: "Designed a shared accessible component library (WCAG 2.1 AA) adopted by 5 product squads, cutting duplicate UI code by 35% and accelerating feature delivery.",
        },
        {
          id: "exp-1-b3",
          text: "Led CI/CD pipeline hardening with Playwright end-to-end tests and GitHub Actions, decreasing production regressions by 60% over 4 quarters.",
        },
      ],
    },
    {
      id: "exp-2",
      role: "Software Engineer",
      company: "FinPulse Technologies",
      location: "Austin, TX",
      startDate: "Jun 2020",
      endDate: "Feb 2023",
      bullets: [
        {
          id: "exp-2-b1",
          text: "Built real-time portfolio analytics workflows in React, Zustand, and WebSockets, processing 15k+ price updates per second with sub-50ms render times.",
        },
        {
          id: "exp-2-b2",
          text: "Developed and documented Node.js and PostgreSQL REST APIs with Redis caching, improving p95 API response time from 410ms to 85ms.",
        },
        {
          id: "exp-2-b3",
          text: "Mentored 4 junior engineers through weekly code reviews, system design sessions, and automated unit testing practices with Vitest.",
        },
      ],
    },
  ],
  projects: [
    {
      id: "proj-1",
      name: "QueryCraft — Visual SQL & Schema Explorer",
      techStack: "Next.js, TypeScript, PostgreSQL, Tailwind CSS, Docker",
      link: "github.com/arivera-dev/querycraft",
      date: "2024",
      bullets: [
        {
          id: "proj-1-b1",
          text: "Created an open-source browser-based PostgreSQL schema visualizer and query profiler with 2.4k+ GitHub stars.",
        },
        {
          id: "proj-1-b2",
          text: "Implemented client-side AST query validation and explain-plan flamegraphs, reducing slow query debugging time by 50%.",
        },
      ],
    },
  ],
  skills: [
    {
      id: "skill-1",
      category: "Languages & Frameworks",
      items:
        "TypeScript, JavaScript (ES2024), React, Next.js (App Router), Node.js, Python, SQL, HTML5, CSS3, Tailwind CSS",
    },
    {
      id: "skill-2",
      category: "Backend, Data & Cloud",
      items:
        "REST APIs, GraphQL, PostgreSQL, Redis, Prisma, Docker, AWS (S3, ECS, Lambda), GitHub Actions, CI/CD",
    },
    {
      id: "skill-3",
      category: "Architecture & Testing",
      items:
        "System Design, Design Systems, Web Accessibility (WCAG), Core Web Vitals, Zustand, Vitest, Playwright",
    },
  ],
  education: [
    {
      id: "edu-1",
      degree: "B.S. in Computer Science",
      school: "University of Texas at Austin",
      location: "Austin, TX",
      graduationDate: "May 2020",
      details: "Graduated with Honors (GPA: 3.8/4.0) • Focus in Distributed Systems",
    },
  ],
  style: {
    template: "modern",
    fontSize: "normal",
    lineSpacing: "normal",
    accentColor: "#2563eb",
  },
};

export const CLASSIC_SERIF_SAMPLE_DATA: ResumeData = {
  header: {
    name: "Jitendra Suthar",
    title: "Frontend Developer | React.js | React Native | TypeScript | JavaScript | Redux",
    email: "jitendrasuthar995@gmail.com",
    phone: "+91-7014477372",
    location: "",
    website: "",
    github: "github.com/jitendrasuthar1998",
    linkedin: "linkedin.com/in/jitendrasuthar1998",
  },
  summary:
    "**Frontend Developer** with **4+ years of experience** building web and mobile applications using **React.js and React Native**. Experienced in developing reusable UI components, translating application requirements into intuitive user flows, integrating REST APIs, and delivering consistent experiences across web, Android, and iOS. Hands-on with **TypeScript, JavaScript, Redux, and responsive UI development**, with a focus on usability and clean interface implementation.",
  sectionOrder: ["summary", "skills", "experience", "education", "projects"],
  sectionTitles: {
    summary: "SUMMARY",
    skills: "SKILLS",
    experience: "WORK EXPERIENCE",
    education: "EDUCATION",
    projects: "PROJECTS",
  },
  hiddenSections: ["projects"],
  experience: [
    {
      id: "classic-exp-1",
      role: "Frontend Developer",
      company: "Dreamcast",
      location: "",
      startDate: "March 2025",
      endDate: "Present",
      bullets: [
        {
          id: "classic-exp-1-b1",
          text: "Developed an **Event Management Platform and client-side application** used by event organizers and attendees, covering sessions, attendees, exhibitors, speakers, notifications, and other complex workflows with **20+ reusable UI components and 40+ REST API integrations**.",
        },
        {
          id: "classic-exp-1-b2",
          text: "Built responsive admin interfaces for managing **sessions, attendees, exhibitors, speakers, and event content**, with CRUD operations, pagination, filtering, and search across key event management workflows.",
        },
        {
          id: "classic-exp-1-b3",
          text: "Delivered Avis's **International Self-Drive booking journey using Next.js and TypeScript**, taking users from location search and vehicle availability through pricing, checkout, and booking confirmation as a complete customer-facing product workflow.",
        },
        {
          id: "classic-exp-1-b4",
          text: "Enhanced the **SEBI Digital Museum** with accessible and user-friendly interfaces using **ARIA attributes, alt text, and keyboard navigation**, improving usability for keyboard and assistive-technology users.",
        },
        {
          id: "classic-exp-1-b5",
          text: "Improved **initial load time from 4.2s to 3.1s** by identifying frontend bottlenecks with **Chrome DevTools** and applying **lazy loading and code splitting** across the application.",
        },
      ],
    },
    {
      id: "classic-exp-2",
      role: "Software Development Engineer",
      company: "Skugal Technologies",
      location: "",
      startDate: "April 2024",
      endDate: "October 2024",
      bullets: [
        {
          id: "classic-exp-2-b1",
          text: "Built the frontend for a **live-video auction platform** using **React.js and Material UI**, enabling users to participate in auctions through real-time bidding, live price updates, countdown timers, bid history, and chat without disrupting the auction flow.",
        },
        {
          id: "classic-exp-2-b2",
          text: "Developed responsive **Next.js** interfaces using **Tailwind CSS** for authentication, document uploads, processing states, and analytics dashboards, providing clear UI feedback across different stages of user workflows.",
        },
        {
          id: "classic-exp-2-b3",
          text: "Created **Design Systems and Component Architecture** with reusable, component-based UI patterns across bidding, chat, and auction workflows, reducing repeated implementation and keeping interactions consistent across responsive layouts.",
        },
      ],
    },
    {
      id: "classic-exp-3",
      role: "Software Developer",
      company: "Borderfree Technologies",
      location: "",
      startDate: "November 2022",
      endDate: "August 2023",
      bullets: [
        {
          id: "classic-exp-3-b1",
          text: "Developed **Enterprise SaaS Dashboards** using React.js and Recharts for **Data Visualization** of sales, revenue, video engagement, and conversion-related metrics for the Revo Live creator ecosystem.",
        },
        {
          id: "classic-exp-3-b2",
          text: "Integrated backend data via REST API integration and Redux-based **state management** to transform data into KPI cards, tables, filters, and interactive dashboard visualizations.",
        },
        {
          id: "classic-exp-3-b3",
          text: "Created reusable frontend components using **React.js, HTML5, CSS3** and Tailwind CSS, applying responsive design and UI/UX principles across reporting interfaces.",
        },
      ],
    },
    {
      id: "classic-exp-4",
      role: "Frontend Developer - Mobile & Web",
      company: "Growcify",
      location: "",
      startDate: "July 2021",
      endDate: "October 2022",
      bullets: [
        {
          id: "classic-exp-4-b1",
          text: "Migrated an existing Ionic Angular application to **React Native**, developing **20+ screens** across onboarding, home, categories, products, cart, checkout, search, profile, and orders for Android and iOS.",
        },
        {
          id: "classic-exp-4-b2",
          text: "Optimized **Search UI** by implementing debouncing and API request cancellation, ensuring users received the latest search results while reducing unnecessary API requests.",
        },
        {
          id: "classic-exp-4-b3",
          text: "Applied **component-based development** while ensuring **mobile responsiveness** and **cross-browser compatibility** across **20+ screens**, improving user experience on Android and iOS.",
        },
        {
          id: "classic-exp-4-b4",
          text: "Implemented **authorization flows** with Firebase Authentication during the React Native migration, securing user sessions across 20+ screens.",
        },
      ],
    },
  ],
  projects: [],
  skills: [
    {
      id: "classic-skill-1",
      category: "Frontend Development:",
      items:
        "React.js | Next.js | JavaScript (ES6+) | TypeScript | Redux | React Hooks | Context API | HTML | CSS | Tailwind CSS | Responsive Web Design | Reusable UI Components",
    },
    {
      id: "classic-skill-2",
      category: "APIs, Testing & Development:",
      items: "REST APIs | Git | GitHub | NPM",
    },
  ],
  education: [
    {
      id: "classic-edu-1",
      degree: "Master of Computer Applications (MCA)",
      school: "Manipal University, Jaipur, Rajasthan",
      location: "",
      graduationDate: "June 2025",
      details: "",
    },
    {
      id: "classic-edu-2",
      degree: "Bachelor of Computer Applications (BCA)",
      school: "Ajeenkya D. Y. Patil University, Pune, Maharashtra",
      location: "",
      graduationDate: "June 2021",
      details: "",
    },
  ],
  style: {
    template: "classic",
    fontSize: "normal",
    lineSpacing: "normal",
    accentColor: "#1d4ed8",
  },
};

export const useResumeStore = create<ResumeStore>()(
  persist(
    (set) => ({
      ...SAMPLE_RESUME_DATA,

      updateHeader: (field, value) =>
        set((state) => ({
          header: { ...state.header, [field]: value },
        })),

      updateSummary: (value) => set({ summary: value }),

      updateSectionTitle: (sectionId, title) =>
        set((state) => ({
          sectionTitles: { ...state.sectionTitles, [sectionId]: title },
        })),

      toggleSectionVisibility: (sectionId) =>
        set((state) => {
          const isHidden = state.hiddenSections.includes(sectionId);
          return {
            hiddenSections: isHidden
              ? state.hiddenSections.filter((id) => id !== sectionId)
              : [...state.hiddenSections, sectionId],
          };
        }),

      reorderSections: (activeId, overId) =>
        set((state) => {
          const oldIndex = state.sectionOrder.indexOf(activeId);
          const newIndex = state.sectionOrder.indexOf(overId);
          if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) {
            return state;
          }
          const next = [...state.sectionOrder];
          const [moved] = next.splice(oldIndex, 1);
          next.splice(newIndex, 0, moved);
          return { sectionOrder: next };
        }),

      // Experience
      addExperience: () =>
        set((state) => ({
          experience: [
            ...state.experience,
            {
              id: createId(),
              role: "Software Engineer",
              company: "Company Name",
              location: "City, State",
              startDate: "Jan 2024",
              endDate: "Present",
              bullets: [
                {
                  id: createId(),
                  text: "Delivered measurable impact by building scalable features with TypeScript and React.",
                },
              ],
            },
          ],
        })),

      updateExperience: (id, field, value) =>
        set((state) => ({
          experience: state.experience.map((exp) =>
            exp.id === id ? { ...exp, [field]: value } : exp
          ),
        })),

      duplicateExperience: (id) =>
        set((state) => {
          const index = state.experience.findIndex((e) => e.id === id);
          if (index === -1) return state;
          const source = state.experience[index];
          const copy: ExperienceItem = {
            ...source,
            id: createId(),
            bullets: source.bullets.map((b) => ({ ...b, id: createId() })),
          };
          const next = [...state.experience];
          next.splice(index + 1, 0, copy);
          return { experience: next };
        }),

      deleteExperience: (id) =>
        set((state) => ({
          experience: state.experience.filter((exp) => exp.id !== id),
        })),

      reorderExperience: (activeId, overId) =>
        set((state) => ({
          experience: moveItem(state.experience, activeId, overId),
        })),

      addExperienceBullet: (expId, afterBulletId) => {
        const newId = createId();
        set((state) => ({
          experience: state.experience.map((exp) => {
            if (exp.id !== expId) return exp;
            const newBullet: BulletItem = { id: newId, text: "" };
            if (!afterBulletId) {
              return { ...exp, bullets: [...exp.bullets, newBullet] };
            }
            const idx = exp.bullets.findIndex((b) => b.id === afterBulletId);
            const nextBullets = [...exp.bullets];
            nextBullets.splice(idx + 1, 0, newBullet);
            return { ...exp, bullets: nextBullets };
          }),
        }));
        return newId;
      },

      updateExperienceBullet: (expId, bulletId, text) =>
        set((state) => ({
          experience: state.experience.map((exp) =>
            exp.id === expId
              ? {
                  ...exp,
                  bullets: exp.bullets.map((b) =>
                    b.id === bulletId ? { ...b, text } : b
                  ),
                }
              : exp
          ),
        })),

      deleteExperienceBullet: (expId, bulletId) =>
        set((state) => ({
          experience: state.experience.map((exp) =>
            exp.id === expId
              ? {
                  ...exp,
                  bullets: exp.bullets.filter((b) => b.id !== bulletId),
                }
              : exp
          ),
        })),

      replaceExperienceBullets: (expId, lines) =>
        set((state) => ({
          experience: state.experience.map((exp) =>
            exp.id === expId ? { ...exp, bullets: linesToBullets(lines) } : exp
          ),
        })),

      reorderExperienceBullets: (expId, activeId, overId) =>
        set((state) => ({
          experience: state.experience.map((exp) =>
            exp.id === expId
              ? { ...exp, bullets: moveItem(exp.bullets, activeId, overId) }
              : exp
          ),
        })),

      // Projects
      addProject: () =>
        set((state) => ({
          projects: [
            ...state.projects,
            {
              id: createId(),
              name: "Project Name",
              techStack: "Next.js, TypeScript, Tailwind CSS",
              link: "github.com/username/project",
              date: "2025",
              bullets: [
                {
                  id: createId(),
                  text: "Built a full-stack application with clean architecture and automated tests.",
                },
              ],
            },
          ],
        })),

      updateProject: (id, field, value) =>
        set((state) => ({
          projects: state.projects.map((proj) =>
            proj.id === id ? { ...proj, [field]: value } : proj
          ),
        })),

      duplicateProject: (id) =>
        set((state) => {
          const index = state.projects.findIndex((p) => p.id === id);
          if (index === -1) return state;
          const source = state.projects[index];
          const copy: ProjectItem = {
            ...source,
            id: createId(),
            bullets: source.bullets.map((b) => ({ ...b, id: createId() })),
          };
          const next = [...state.projects];
          next.splice(index + 1, 0, copy);
          return { projects: next };
        }),

      deleteProject: (id) =>
        set((state) => ({
          projects: state.projects.filter((proj) => proj.id !== id),
        })),

      reorderProjects: (activeId, overId) =>
        set((state) => ({
          projects: moveItem(state.projects, activeId, overId),
        })),

      addProjectBullet: (projId, afterBulletId) => {
        const newId = createId();
        set((state) => ({
          projects: state.projects.map((proj) => {
            if (proj.id !== projId) return proj;
            const newBullet: BulletItem = { id: newId, text: "" };
            if (!afterBulletId) {
              return { ...proj, bullets: [...proj.bullets, newBullet] };
            }
            const idx = proj.bullets.findIndex((b) => b.id === afterBulletId);
            const nextBullets = [...proj.bullets];
            nextBullets.splice(idx + 1, 0, newBullet);
            return { ...proj, bullets: nextBullets };
          }),
        }));
        return newId;
      },

      updateProjectBullet: (projId, bulletId, text) =>
        set((state) => ({
          projects: state.projects.map((proj) =>
            proj.id === projId
              ? {
                  ...proj,
                  bullets: proj.bullets.map((b) =>
                    b.id === bulletId ? { ...b, text } : b
                  ),
                }
              : proj
          ),
        })),

      deleteProjectBullet: (projId, bulletId) =>
        set((state) => ({
          projects: state.projects.map((proj) =>
            proj.id === projId
              ? {
                  ...proj,
                  bullets: proj.bullets.filter((b) => b.id !== bulletId),
                }
              : proj
          ),
        })),

      replaceProjectBullets: (projId, lines) =>
        set((state) => ({
          projects: state.projects.map((proj) =>
            proj.id === projId
              ? { ...proj, bullets: linesToBullets(lines) }
              : proj
          ),
        })),

      reorderProjectBullets: (projId, activeId, overId) =>
        set((state) => ({
          projects: state.projects.map((proj) =>
            proj.id === projId
              ? { ...proj, bullets: moveItem(proj.bullets, activeId, overId) }
              : proj
          ),
        })),

      // Skills
      addSkillCategory: () =>
        set((state) => ({
          skills: [
            ...state.skills,
            {
              id: createId(),
              category: "Tools & Platforms",
              items: "Git, Docker, Linux, Figma",
            },
          ],
        })),

      updateSkillCategory: (id, field, value) =>
        set((state) => ({
          skills: state.skills.map((skill) =>
            skill.id === id ? { ...skill, [field]: value } : skill
          ),
        })),

      deleteSkillCategory: (id) =>
        set((state) => ({
          skills: state.skills.filter((skill) => skill.id !== id),
        })),

      reorderSkillCategories: (activeId, overId) =>
        set((state) => ({
          skills: moveItem(state.skills, activeId, overId),
        })),

      // Education
      addEducation: () =>
        set((state) => ({
          education: [
            ...state.education,
            {
              id: createId(),
              degree: "Degree / Certification",
              school: "University Name",
              location: "City, State",
              graduationDate: "May 2024",
              details: "Relevant coursework or honors",
            },
          ],
        })),

      updateEducation: (id, field, value) =>
        set((state) => ({
          education: state.education.map((edu) =>
            edu.id === id ? { ...edu, [field]: value } : edu
          ),
        })),

      duplicateEducation: (id) =>
        set((state) => {
          const index = state.education.findIndex((e) => e.id === id);
          if (index === -1) return state;
          const source = state.education[index];
          const copy: EducationItem = { ...source, id: createId() };
          const next = [...state.education];
          next.splice(index + 1, 0, copy);
          return { education: next };
        }),

      deleteEducation: (id) =>
        set((state) => ({
          education: state.education.filter((edu) => edu.id !== id),
        })),

      reorderEducation: (activeId, overId) =>
        set((state) => ({
          education: moveItem(state.education, activeId, overId),
        })),

      // Style
      setTemplate: (template) =>
        set((state) => ({ style: { ...state.style, template } })),

      setFontSize: (fontSize) =>
        set((state) => ({ style: { ...state.style, fontSize } })),

      setLineSpacing: (lineSpacing) =>
        set((state) => ({ style: { ...state.style, lineSpacing } })),

      setAccentColor: (accentColor) =>
        set((state) => ({ style: { ...state.style, accentColor } })),

      // Backup & Reset
      resetToSample: (template) =>
        set((state) => {
          const target = template ?? state.style.template ?? "modern";
          return target === "classic"
            ? { ...CLASSIC_SERIF_SAMPLE_DATA }
            : { ...SAMPLE_RESUME_DATA };
        }),

      importResumeData: (data) =>
        set((state) => ({
          header: data.header ? { ...state.header, ...data.header } : state.header,
          summary: typeof data.summary === "string" ? data.summary : state.summary,
          sectionOrder: Array.isArray(data.sectionOrder)
            ? data.sectionOrder
            : state.sectionOrder,
          sectionTitles: data.sectionTitles
            ? { ...state.sectionTitles, ...data.sectionTitles }
            : state.sectionTitles,
          hiddenSections: Array.isArray(data.hiddenSections)
            ? data.hiddenSections
            : state.hiddenSections,
          experience: Array.isArray(data.experience)
            ? data.experience
            : state.experience,
          projects: Array.isArray(data.projects) ? data.projects : state.projects,
          skills: Array.isArray(data.skills) ? data.skills : state.skills,
          education: Array.isArray(data.education)
            ? data.education
            : state.education,
          style: data.style ? { ...state.style, ...data.style } : state.style,
        })),
    }),
    {
      name: "knowledgelens-resume-editor-v1",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        header: state.header,
        summary: state.summary,
        sectionOrder: state.sectionOrder,
        sectionTitles: state.sectionTitles,
        hiddenSections: state.hiddenSections,
        experience: state.experience,
        projects: state.projects,
        skills: state.skills,
        education: state.education,
        style: state.style,
      }),
    }
  )
);

