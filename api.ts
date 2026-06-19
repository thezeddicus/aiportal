export type UserRole = 'employee' | 'ai_team' | 'admin';
export type InitiativeStatus = 'backlog' | 'review' | 'dev' | 'done' | 'rejected';
export type Priority = 'high' | 'med' | 'low';
export type Decision = 'pending' | 'approved' | 'rejected' | 'hold';

export interface User {
  id: string;
  email: string;
  full_name: string;
  department?: string;
  role: UserRole;
  created_at: string;
}

export interface RoadmapStep {
  label: string;
  state: 0 | 1 | 2; // 0=pending, 1=active, 2=done
}

export interface Assessment {
  id: string;
  initiative_id: string;
  assessed_by?: string;
  decision: Decision;
  effort?: string;
  cost_estimate?: string;
  complexity?: number;
  tech_stack?: string;
  comment?: string;
  roadmap_steps?: RoadmapStep[];
  created_at: string;
  updated_at: string;
  assignees?: User[];
}

export interface FileRecord {
  id: string;
  initiative_id: string;
  uploaded_by?: string;
  original_name: string;
  stored_name: string;
  mime_type?: string;
  size_bytes?: number;
  uploaded_at: string;
}

export interface Initiative {
  id: string;
  title: string;
  description: string;
  department: string;
  submitted_by?: string;
  contact_name: string;
  contact_email: string;
  submitted_at: string;
  business_process?: string;
  prerequisites?: string;
  related_departments?: string[];
  goal: string;
  requirements?: string;
  load_metrics?: string;
  roi_description?: string;
  target_date?: string;
  desired_duration?: string;
  risks?: string;
  applicant_priority: Priority;
  status: InitiativeStatus;
  updated_at: string;
  // joined fields
  likes_count?: number;
  user_liked?: boolean;
  assessment?: Assessment;
  files?: FileRecord[];
  assignees?: User[];
}

export interface CreateInitiativeDto {
  title: string;
  description: string;
  department: string;
  contact_name: string;
  contact_email: string;
  business_process?: string;
  prerequisites?: string;
  related_departments?: string[];
  goal: string;
  requirements?: string;
  load_metrics?: string;
  roi_description?: string;
  target_date?: string;
  desired_duration?: string;
  risks?: string;
  applicant_priority?: Priority;
}

export interface UpdateAssessmentDto {
  decision?: Decision;
  effort?: string;
  cost_estimate?: string;
  complexity?: number;
  tech_stack?: string;
  comment?: string;
  roadmap_steps?: RoadmapStep[];
  assignee_ids?: string[];
}

export interface UpdateStatusDto {
  status: InitiativeStatus;
  comment?: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
}

export interface InitiativeFilters {
  status?: InitiativeStatus;
  priority?: Priority;
  department?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface AuthRequest extends Express.Request {
  user?: User;
}
