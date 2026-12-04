import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export type Role =
  | 'school_owner'
  | 'school_admin'
  | 'headteacher'
  | 'bursar'
  | 'teacher'
  | 'parent'
  | 'student';

export interface Profile {
  id: string;
  school_id: string | null;
  full_name: string;
  phone: string | null;
  role: Role;
  created_at: string;
}

export interface School {
  id: string;
  name: string;
  short_name: string | null;
  country: string;
  currency: string;
  grading_scale: string;
  motto: string | null;
  address: string | null;
  phone: string | null;
  email: string | null;
  logo_url: string | null;
  plan: string;
  status: string;
  created_at: string;
}

export interface Staff {
  id: string;
  school_id: string;
  user_id: string | null;
  full_name: string;
  staff_no: string | null;
  department: string | null;
  role_title: string | null;
  phone: string | null;
  email: string | null;
  is_teaching: boolean;
  created_at: string;
}

export interface SchoolClass {
  id: string;
  school_id: string;
  name: string;
  level: string | null;
  stream: string | null;
  capacity: number;
  class_teacher_id: string | null;
  created_at: string;
}

export interface Student {
  id: string;
  school_id: string;
  admission_no: string | null;
  first_name: string;
  last_name: string;
  gender: 'male' | 'female' | 'other' | null;
  date_of_birth: string | null;
  class_id: string | null;
  guardian_name: string | null;
  guardian_phone: string | null;
  guardian_email: string | null;
  address: string | null;
  photo_url: string | null;
  status: 'active' | 'transferred' | 'withdrawn';
  created_at: string;
}

export interface Term {
  id: string;
  school_id: string;
  name: string;
  start_date: string | null;
  end_date: string | null;
  is_current: boolean;
  created_at: string;
}

export interface Subject {
  id: string;
  school_id: string;
  name: string;
  code: string | null;
  created_at: string;
}

export interface Attendance {
  id: string;
  school_id: string;
  student_id: string;
  class_id: string | null;
  date: string;
  status: 'present' | 'absent' | 'late' | 'excused';
  recorded_by: string | null;
  created_at: string;
}

export interface Exam {
  id: string;
  school_id: string;
  name: string;
  term_id: string | null;
  class_id: string | null;
  subject_id: string | null;
  max_marks: number;
  exam_date: string | null;
  created_at: string;
}

export interface Mark {
  id: string;
  school_id: string;
  exam_id: string;
  student_id: string;
  score: number | null;
  created_at: string;
}

export interface FeeStructure {
  id: string;
  school_id: string;
  class_id: string | null;
  term_id: string | null;
  title: string;
  amount: number;
  category: string;
  created_at: string;
}

export interface Invoice {
  id: string;
  school_id: string;
  student_id: string;
  term_id: string | null;
  total_amount: number;
  paid_amount: number;
  status: 'unpaid' | 'partial' | 'paid';
  category: string;
  created_at: string;
}

export interface Payment {
  id: string;
  school_id: string;
  invoice_id: string | null;
  student_id: string;
  amount: number;
  method: 'cash' | 'bank' | 'mobile_money' | 'card';
  reference: string | null;
  recorded_by: string | null;
  paid_at: string;
  created_at: string;
}

export interface Announcement {
  id: string;
  school_id: string;
  title: string;
  body: string;
  pinned: boolean;
  created_by: string | null;
  created_at: string;
}

export function formatMoney(amount: number, currency: string): string {
  try {
    return new Intl.NumberFormat('en', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString()}`;
  }
}
