export const PROJECT_CATEGORIES = [
  "AI / ML",
  "Full-Stack Web",
  "Mobile App",
  "Backend / Infra",
] as const;

export function normalizeTechStack(raw: unknown, maxItems = 12): string[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((item): item is string => typeof item === "string")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, maxItems);
  }

  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!trimmed) return [];
    if (trimmed.startsWith("[")) {
      try {
        const parsed: unknown = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed
            .filter((item): item is string => typeof item === "string")
            .map((item) => item.trim())
            .filter(Boolean)
            .slice(0, maxItems);
        }
      } catch {
        // Fallback to comma-separated parsing below
      }
    }
    return trimmed
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, maxItems);
  }

  return [];
}

export interface Project {
  id: number;
  title: string;
  description: string;
  image: string;
  link: string;
  created_at: string;
  category?: string | null;
  tech_stack?: string[] | null;
  repo_url?: string | null;
  role?: string | null;
  impact?: string | null;
  is_private?: boolean | null;
}

export interface Experience {
  id: number;
  title: string;
  company?: string;
  description: string;
  date_start: string;
  date_end?: string;
  link?: string;
  image: string;
  created_at: string;
  order: number;
}

export interface Profile {
  id: number;
  name: string;
  photo_url: string;
  cv_url?: string;
  bio: string;
  description?: string;
  titles?: string;
  created_at: string;
}

export interface Section {
  id: number;
  type: string; // 'develop' | 'create'
  skills: string; // JSON string array of Skill objects
  created_at: string;
}

export interface Certificate {
  id: number;
  title: string;
  image: string;
  link: string;
  created_at: string;
  issuer?: string | null;
  issued_year?: string | null;
  credential_id?: string | null;
}

export const SKILL_CATEGORIES = [
  "Frontend",
  "Mobile",
  "Backend & DB",
  "AI & ML",
  "Tools & Cloud",
] as const;

export interface Skill {
  name: string;
  logo: string;
  category?: string;
}

export type NotificationType = "success" | "error";
export type NotifyFn = (message: string, type: NotificationType) => void;

export const ADMIN_PAGE_SIZE = 8;

const MAX_CLIENT_IMAGE_DIMENSION = 1600;
const CLIENT_WEBP_QUALITY = 0.88;
const PASSTHROUGH_WEBP_BYTES = 180 * 1024;

async function compressRasterImageToWebP(file: File): Promise<File> {
  if (
    typeof window === "undefined" ||
    file.type === "application/pdf" ||
    file.type === "image/svg+xml" ||
    !file.type.startsWith("image/")
  ) {
    return file;
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Image decode failed"));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    if (!origW || !origH) return file;

    const scale = Math.min(1, MAX_CLIENT_IMAGE_DIMENSION / Math.max(origW, origH));
    if (file.type === "image/webp" && scale === 1 && file.size <= PASSTHROUGH_WEBP_BYTES) {
      return file;
    }

    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));
    const canvas = document.createElement("canvas");
    canvas.width = targetW;
    canvas.height = targetH;

    const ctx = canvas.getContext("2d");
    if (!ctx) return file;

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob((result) => resolve(result), "image/webp", CLIENT_WEBP_QUALITY);
    });

    if (!blob || blob.type !== "image/webp") {
      return file;
    }

    if (file.type === "image/webp" && scale === 1 && file.size <= blob.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^/.]+$/, "") || "upload";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadAdminFile(file: File, bucket: string): Promise<string> {
  const preparedFile =
    bucket === "cv-files" ? file : await compressRasterImageToWebP(file);

  const formData = new FormData();
  formData.append("file", preparedFile);
  formData.append("bucket", bucket);

  const res = await fetch("/api/admin/upload", {
    method: "POST",
    body: formData,
  });

  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || "Gagal mengupload file!");
  }

  return data.url;
}
