import { getSupabaseAdminClient } from './supabaseAdmin';

export const ALLOWED_STORAGE_BUCKETS = [
  'project-images',
  'certificate-images',
  'experience-images',
  'profile-images',
  'cv-files',
] as const;

export type StorageBucket = (typeof ALLOWED_STORAGE_BUCKETS)[number];

const ALLOWED_BUCKET_SET = new Set<string>(ALLOWED_STORAGE_BUCKETS);
const STORAGE_LIST_PAGE_SIZE = 1000;
const STORAGE_REMOVE_CHUNK_SIZE = 100;

/**
 * Mem-parse URL publik Supabase Storage menjadi `{ bucket, filePath }`.
 * Mengembalikan `null` bila URL bukan milik project Supabase ini atau bucket tidak dikenali.
 */
export function parseSupabaseStorageUrl(
  rawUrl: string | null | undefined
): { bucket: StorageBucket; filePath: string } | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;

  const supabaseBase = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!supabaseBase) return null;

  try {
    const baseUrl = new URL(supabaseBase);
    const parsedUrl = new URL(rawUrl);
    if (parsedUrl.origin !== baseUrl.origin) return null;

    const prefix = '/storage/v1/object/public/';
    if (!parsedUrl.pathname.startsWith(prefix)) return null;

    const rest = parsedUrl.pathname.slice(prefix.length);
    const slashIdx = rest.indexOf('/');
    if (slashIdx <= 0) return null;

    const bucket = rest.slice(0, slashIdx);
    const rawPath = rest.slice(slashIdx + 1);
    if (!ALLOWED_BUCKET_SET.has(bucket) || !rawPath) return null;

    const segments = rawPath.split('/').map((seg) => decodeURIComponent(seg));
    if (segments.some((seg) => !seg || seg === '.' || seg === '..')) {
      return null;
    }

    return {
      bucket: bucket as StorageBucket,
      filePath: segments.join('/'),
    };
  } catch {
    return null;
  }
}

/**
 * Menghapus satu file dari Supabase Storage berdasarkan public URL-nya.
 */
export async function deleteStorageFileByUrl(
  rawUrl: string | null | undefined
): Promise<boolean> {
  const parsed = parseSupabaseStorageUrl(rawUrl);
  if (!parsed) return false;

  const supabaseAdmin = getSupabaseAdminClient();
  const { error } = await supabaseAdmin.storage
    .from(parsed.bucket)
    .remove([parsed.filePath]);

  if (error) {
    console.error(`Error deleting file ${parsed.bucket}/${parsed.filePath}:`, error);
    return false;
  }

  return true;
}

/**
 * Mengambil seluruh path file yang sedang direferensikan di database, dikelompokkan per bucket.
 * Jika ada SATU saja query yang gagal, fungsi ini melempar error agar proses cleanup dibatalkan.
 */
export async function getUsedFiles(): Promise<Map<StorageBucket, Set<string>>> {
  const supabaseAdmin = getSupabaseAdminClient();
  const usedByBucket = new Map<StorageBucket, Set<string>>();
  for (const bucket of ALLOWED_STORAGE_BUCKETS) {
    usedByBucket.set(bucket, new Set<string>());
  }

  const addReference = (url: string | null | undefined) => {
    const parsed = parseSupabaseStorageUrl(url);
    if (parsed) {
      usedByBucket.get(parsed.bucket)!.add(parsed.filePath);
    }
  };

  const [projectsRes, certificatesRes, experiencesRes, profileRes] = await Promise.all([
    supabaseAdmin.from('projects').select('image').not('image', 'is', null),
    supabaseAdmin.from('certificates').select('image').not('image', 'is', null),
    supabaseAdmin.from('experiences').select('image').not('image', 'is', null),
    supabaseAdmin.from('profile').select('cv_url, photo_url').maybeSingle(),
  ]);

  if (projectsRes.error) {
    throw new Error(`Failed to fetch used files from projects: ${projectsRes.error.message}`);
  }
  if (certificatesRes.error) {
    throw new Error(`Failed to fetch used files from certificates: ${certificatesRes.error.message}`);
  }
  if (experiencesRes.error) {
    throw new Error(`Failed to fetch used files from experiences: ${experiencesRes.error.message}`);
  }
  if (profileRes.error) {
    throw new Error(`Failed to fetch used files from profile: ${profileRes.error.message}`);
  }

  for (const row of projectsRes.data ?? []) {
    addReference(row.image);
  }
  for (const row of certificatesRes.data ?? []) {
    addReference(row.image);
  }
  for (const row of experiencesRes.data ?? []) {
    addReference(row.image);
  }
  if (profileRes.data) {
    addReference(profileRes.data.cv_url);
    addReference(profileRes.data.photo_url);
  }

  return usedByBucket;
}

/**
 * Mengambil seluruh daftar objek di satu bucket dengan pagination agar file >1000 tidak terlewat.
 */
export async function getAllStorageFiles(bucketName: StorageBucket) {
  const supabaseAdmin = getSupabaseAdminClient();
  const allFiles = [];
  let offset = 0;

  while (true) {
    const { data: batch, error } = await supabaseAdmin.storage
      .from(bucketName)
      .list('', {
        limit: STORAGE_LIST_PAGE_SIZE,
        offset,
        sortBy: { column: 'created_at', order: 'desc' },
      });

    if (error) {
      throw new Error(`Error listing storage files in ${bucketName}: ${error.message}`);
    }

    if (!batch || batch.length === 0) break;
    allFiles.push(...batch);

    if (batch.length < STORAGE_LIST_PAGE_SIZE) break;
    offset += STORAGE_LIST_PAGE_SIZE;
  }

  return allFiles;
}

async function removeFilesInChunks(bucketName: StorageBucket, fileNames: string[]): Promise<number> {
  const supabaseAdmin = getSupabaseAdminClient();
  let deleted = 0;

  for (let i = 0; i < fileNames.length; i += STORAGE_REMOVE_CHUNK_SIZE) {
    const chunk = fileNames.slice(i, i + STORAGE_REMOVE_CHUNK_SIZE);
    const { error } = await supabaseAdmin.storage.from(bucketName).remove(chunk);
    if (error) {
      throw new Error(`Error deleting files from ${bucketName}: ${error.message}`);
    }
    deleted += chunk.length;
  }

  return deleted;
}

/**
 * Menghapus seluruh file di bucket yang tidak lagi direferensikan oleh tabel mana pun.
 */
export async function cleanupUnusedFiles() {
  const usedByBucket = await getUsedFiles();
  let totalDeleted = 0;

  for (const bucketName of ALLOWED_STORAGE_BUCKETS) {
    const usedInBucket = usedByBucket.get(bucketName) ?? new Set<string>();
    const storageFiles = await getAllStorageFiles(bucketName);

    const unusedFiles = storageFiles.filter(
      (file) =>
        Boolean(file.id) &&
        file.name !== '.emptyFolderPlaceholder' &&
        !usedInBucket.has(file.name)
    );

    if (unusedFiles.length > 0) {
      const filesToDelete = unusedFiles.map((file) => file.name);
      totalDeleted += await removeFilesInChunks(bucketName, filesToDelete);
    }
  }

  return { success: true, deletedCount: totalDeleted };
}

/**
 * Menghapus file tidak terpakai yang berumur lebih dari `daysOld` hari.
 */
export async function cleanupOldUnusedFiles(daysOld: number = 30) {
  const safeDaysOld =
    typeof daysOld === 'number' && Number.isFinite(daysOld) && daysOld >= 1
      ? Math.floor(daysOld)
      : 30;
  const usedByBucket = await getUsedFiles();
  const cutoffDate = new Date();
  cutoffDate.setDate(cutoffDate.getDate() - safeDaysOld);

  let totalDeleted = 0;

  for (const bucketName of ALLOWED_STORAGE_BUCKETS) {
    const usedInBucket = usedByBucket.get(bucketName) ?? new Set<string>();
    const storageFiles = await getAllStorageFiles(bucketName);

    const oldUnusedFiles = storageFiles.filter((file) => {
      if (!file.id || file.name === '.emptyFolderPlaceholder' || usedInBucket.has(file.name)) {
        return false;
      }
      if (!file.created_at) return false;
      return new Date(file.created_at) < cutoffDate;
    });

    if (oldUnusedFiles.length > 0) {
      const filesToDelete = oldUnusedFiles.map((file) => file.name);
      totalDeleted += await removeFilesInChunks(bucketName, filesToDelete);
    }
  }

  return { success: true, deletedCount: totalDeleted };
}
