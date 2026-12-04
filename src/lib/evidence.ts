import { decode } from 'base64-arraybuffer';
import * as ImagePicker from 'expo-image-picker';
import { supabase } from './supabase';

export const EVIDENCE_BUCKET = 'case-evidence';

export interface Evidence {
  id: string;
  case_id: string;
  organization_id: string;
  storage_path: string;
  caption: string | null;
  created_by: string | null;
  created_at: string;
  url?: string | null;
}

export async function listEvidence(caseId: string): Promise<Evidence[]> {
  const { data, error } = await supabase
    .from('case_evidence')
    .select('*')
    .eq('case_id', caseId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const rows = (data ?? []) as Evidence[];
  if (rows.length === 0) return rows;

  // Private bucket -> short-lived signed URLs for display
  const { data: signed } = await supabase.storage
    .from(EVIDENCE_BUCKET)
    .createSignedUrls(rows.map((r) => r.storage_path), 60 * 60);
  const byPath = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return rows.map((r) => ({ ...r, url: byPath.get(r.storage_path) ?? null }));
}

/** Opens the camera or gallery. Returns null if the user cancels. */
export async function pickPhoto(source: 'camera' | 'library'): Promise<ImagePicker.ImagePickerAsset | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new Error('Camera permission is needed to take evidence photos. Enable it in your phone settings.');
  } else {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) throw new Error('Photo library permission is needed. Enable it in your phone settings.');
  }
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.6, base64: true, exif: false };
  const res = source === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets?.length) return null;
  return res.assets[0];
}

export async function uploadEvidence(params: {
  organizationId: string;
  caseId: string;
  userId: string;
  asset: ImagePicker.ImagePickerAsset;
  caption?: string;
}) {
  const { asset } = params;
  if (!asset.base64) throw new Error('Could not read the photo. Please try again.');
  const mime = asset.mimeType ?? 'image/jpeg';
  const ext = mime.includes('png') ? 'png' : mime.includes('heic') ? 'heic' : 'jpg';
  const name = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const path = `${params.organizationId}/${params.caseId}/${name}`;

  const { error: upErr } = await supabase.storage.from(EVIDENCE_BUCKET).upload(path, decode(asset.base64), {
    contentType: mime,
    upsert: false,
  });
  if (upErr) throw upErr;

  const { error } = await supabase.from('case_evidence').insert({
    case_id: params.caseId,
    organization_id: params.organizationId,
    storage_path: path,
    caption: params.caption?.trim() || null,
    created_by: params.userId,
  });
  if (error) {
    await supabase.storage.from(EVIDENCE_BUCKET).remove([path]);
    throw error;
  }
}

export async function deleteEvidence(e: Evidence) {
  const { error } = await supabase.from('case_evidence').delete().eq('id', e.id);
  if (error) throw error;
  await supabase.storage.from(EVIDENCE_BUCKET).remove([e.storage_path]);
}
