import { getSupabasePublicClient } from '@/utils/supabaseClient';
import {
  normalizeTechStack,
  type Certificate,
  type Experience,
  type Profile,
  type Project,
  type Section,
  type Skill,
} from '@/types/portfolio';

export interface PortfolioData {
  profile: Profile | null;
  titles: string[];
  skills: Skill[];
  experiences: Experience[];
  projects: Project[];
  certificates: Certificate[];
}

const EMPTY_PORTFOLIO_DATA: PortfolioData = {
  profile: null,
  titles: [],
  skills: [],
  experiences: [],
  projects: [],
  certificates: [],
};

function optionalTrimmed(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed || null;
}

function parseTitles(rawTitles: string | null | undefined): string[] {
  if (!rawTitles) return [];
  try {
    const parsed: unknown = JSON.parse(rawTitles);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t): t is string => typeof t === 'string')
      .map((t) => t.replaceAll('_', ' '));
  } catch {
    return [];
  }
}

function parseCreateSkills(sections: Section[]): Skill[] {
  const createSection = sections.find((s) => s.type === 'create');
  if (!createSection?.skills) return [];

  try {
    const parsed: unknown = JSON.parse(createSection.skills);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((skill): Skill | null => {
        if (typeof skill === 'string') {
          const trimmed = skill.trim();
          return trimmed
            ? { name: trimmed, logo: `/techstack/${trimmed.toLowerCase()}.svg` }
            : null;
        }
        if (skill && typeof skill === 'object') {
          const s = skill as Partial<Skill>;
          if (typeof s.name === 'string' && s.name.trim()) {
            const category =
              typeof s.category === 'string' && s.category.trim()
                ? s.category.trim()
                : undefined;
            return {
              name: s.name.trim(),
              logo: typeof s.logo === 'string' ? s.logo.trim() : '',
              ...(category ? { category } : {}),
            };
          }
        }
        return null;
      })
      .filter((s): s is Skill => s !== null);
  } catch {
    return [];
  }
}

function normalizeProjectRow(raw: Record<string, unknown>): Project {
  const techStack = normalizeTechStack(raw.tech_stack);
  return {
    id: Number(raw.id),
    title: typeof raw.title === 'string' ? raw.title : '',
    description: typeof raw.description === 'string' ? raw.description : '',
    image: typeof raw.image === 'string' ? raw.image : '',
    link: typeof raw.link === 'string' ? raw.link : '',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : '',
    category: optionalTrimmed(raw.category),
    tech_stack: techStack.length > 0 ? techStack : null,
    repo_url: optionalTrimmed(raw.repo_url),
    role: optionalTrimmed(raw.role),
    impact: optionalTrimmed(raw.impact),
    is_private: Boolean(raw.is_private),
  };
}

function normalizeCertificateRow(raw: Record<string, unknown>): Certificate {
  return {
    id: Number(raw.id),
    title: typeof raw.title === 'string' ? raw.title : '',
    image: typeof raw.image === 'string' ? raw.image : '',
    link: typeof raw.link === 'string' ? raw.link : '',
    created_at: typeof raw.created_at === 'string' ? raw.created_at : '',
    issuer: optionalTrimmed(raw.issuer),
    issued_year: optionalTrimmed(raw.issued_year),
    credential_id: optionalTrimmed(raw.credential_id),
  };
}

export async function getPortfolioData(): Promise<PortfolioData> {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  ) {
    return EMPTY_PORTFOLIO_DATA;
  }

  try {
    const supabasePublic = getSupabasePublicClient();

    const [profileRes, sectionsRes, experiencesRes, projectsRes, certificatesRes] =
      await Promise.all([
        supabasePublic.from('profile').select('*').maybeSingle(),
        supabasePublic
          .from('sections')
          .select('*')
          .order('created_at', { ascending: true }),
        supabasePublic
          .from('experiences')
          .select('*')
          .order('order', { ascending: true })
          .order('id', { ascending: false }),
        supabasePublic
          .from('projects')
          .select('*')
          .order('id', { ascending: false }),
        supabasePublic
          .from('certificates')
          .select('*')
          .order('id', { ascending: false }),
      ]);

    if (profileRes.error) {
      console.error('Error fetching profile:', profileRes.error);
    }
    if (sectionsRes.error) {
      console.error('Error fetching sections:', sectionsRes.error);
    }
    if (experiencesRes.error) {
      console.error('Error fetching experiences:', experiencesRes.error);
    }
    if (projectsRes.error) {
      console.error('Error fetching projects:', projectsRes.error);
    }
    if (certificatesRes.error) {
      console.error('Error fetching certificates:', certificatesRes.error);
    }

    const profile = (profileRes.data as Profile | null) ?? null;
    const sections = Array.isArray(sectionsRes.data)
      ? (sectionsRes.data as Section[])
      : [];
    const experiences = Array.isArray(experiencesRes.data)
      ? (experiencesRes.data as Experience[])
      : [];
    const projects = Array.isArray(projectsRes.data)
      ? (projectsRes.data as Record<string, unknown>[]).map(normalizeProjectRow)
      : [];
    const certificates = Array.isArray(certificatesRes.data)
      ? (certificatesRes.data as Record<string, unknown>[]).map(normalizeCertificateRow)
      : [];

    return {
      profile,
      titles: parseTitles(profile?.titles),
      skills: parseCreateSkills(sections),
      experiences,
      projects,
      certificates,
    };
  } catch (error) {
    console.error('Error loading portfolio data:', error);
    return EMPTY_PORTFOLIO_DATA;
  }
}
