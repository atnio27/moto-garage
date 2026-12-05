export type MotorcycleCategory =
  | "enduro"
  | "trail"
  | "naked"
  | "sport"
  | "scooter"
  | "custom"
  | "touring"
  | "other";

export type TrackingMode = "km" | "hours" | "both";
export type RenderJobStatus = "queued" | "processing" | "completed" | "failed";

export interface MotorcycleSpecs {
  front_tire_bar?: number | null;
  rear_tire_bar?: number | null;
  gearing?: string | null;
  oil_type?: string | null;
  tire_model?: string | null;
  suspension_notes?: string | null;
}

export interface MotorcycleAsset {
  id: string;
  url: string;
  width: number;
  height: number;
  created_at: string;
}

export interface RenderJob {
  id: string;
  status: RenderJobStatus;
  error_message: string | null;
  duration_ms: number | null;
  created_at: string;
  completed_at: string | null;
}

export interface MotorcycleSummary {
  id: string;
  brand: string;
  model: string;
  nickname: string | null;
  year: number;
  displacement_cc: number;
  category: MotorcycleCategory;
  tracking_mode: TrackingMode;
  current_km: number;
  current_hours: number;
  license_plate: string | null;
  is_primary: boolean;
  primary_image_url: string | null;
  image_source: "ai_render" | "reference_photo" | null;
  render_status: RenderJobStatus | null;
  specs: MotorcycleSpecs;
  updated_at: string;
}

export interface MotorcycleDetail extends MotorcycleSummary {
  color_scheme: string | null;
  setup_notes: string | null;
  created_at: string;
  ai_render: MotorcycleAsset | null;
  reference_photos: MotorcycleAsset[];
  render_job: RenderJob | null;
  daily_renders_used: number;
  daily_renders_limit: number;
  ai_render_enabled: boolean;
  max_reference_photos: number;
}

export interface MotorcycleCreateInput {
  brand: string;
  model: string;
  nickname?: string | null;
  year: number;
  displacement_cc: number;
  category: MotorcycleCategory;
  color_scheme?: string | null;
  license_plate?: string | null;
  current_km: number;
  current_hours: number;
  tracking_mode: TrackingMode;
  specs: MotorcycleSpecs;
  setup_notes?: string | null;
  is_primary: boolean;
}

export type MotorcycleUpdateInput = Partial<MotorcycleCreateInput>;

export interface RenderResponse {
  job: RenderJob;
  reused: boolean;
}
