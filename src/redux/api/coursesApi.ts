import { baseApi } from "./baseApi";
import type { IncludeItem, IncludePayloadItem, Paginated } from "./types";

export type Course = {
  id: number;
  title: string;
  slug: string;
  category: number;
  short_description: string;
  full_description: string;
  why_needed: string;
  thumbnail: string | null;
  cover_image: string | null;
  promo_video_url: string;
  promo_video_thumbnail: string | null;
  syllabus_pdf: string | null;
  syllabus_drive_link: string;
  price: string;
  /** Null when no discount is set. */
  old_price: string | null;
  discount_amount: string;
  discount: string;
  is_free: boolean;
  units: number[];
  unit_names: string[];
  optional_enabled: boolean;
  optional_subjects: string[];
  optional_common_marks: string;
  optional_choice_marks: string;
  access_grants_enabled: boolean;
  access_targets: AccessTarget[];
  is_published: boolean;
  verification_required: boolean;
  enrollment_count: number;
  batch_start_date: string | null;
  class_start_date: string | null;
  level: string;
  duration: string;
  total_classes: number;
  total_quizzes: number;
  total_assignments: number;
  /** Default inherited by newly-created online MCQ exams. */
  default_mcq_attempts: number;
  inactivity_reminder_days: number | null;
  telegram_group_link: string;
  telegram_group_chat_id: number | null;
  telegram_group_title: string;
  telegram_group_connect_code: string | null;
  telegram_group_connected_at: string | null;
  teachers: number[];
  includes_title: string;
  includes: IncludeItem[];
  /** "offline" = classroom batch (routine + marks only). Missing on an older API. */
  delivery_mode?: CourseDeliveryMode;
  venue?: string;
  schedule_text?: string;
  branch_name?: string;
  room_number?: string;
  map_url?: string;
  class_days?: string[];
  class_start_time?: string | null;
  class_end_time?: string | null;
  enrollment_deadline?: string | null;
  batch_end_date?: string | null;
  seat_capacity?: number | null;
  remaining_seats?: number | null;
  enrollment_open?: boolean;
  contact_name?: string;
  contact_phone?: string;
};

export type AccessTarget = { type: "course" | "exam_batch"; id: number };
export type AccessTargetOption = { id: number; title: string; is_published: boolean };

export type CourseDeliveryMode = "online" | "offline";

export type CourseStudentPreview = {
  read_only: true;
  course: {
    id: number;
    title: string;
    slug: string;
    short_description: string;
    full_description: string;
    thumbnail: string | null;
    cover_image: string | null;
    is_free: boolean;
    level: string;
    duration: string;
    total_classes: number;
    total_quizzes: number;
    total_assignments: number;
    category: { id: number; name: string };
    subjects: { id: number; name: string; description: string }[];
    enrollment_is_verified: boolean;
    activation_pending: boolean;
  };
  classes: {
    id: number;
    subject: number | null;
    subject_name: string;
    title: string;
    description: string;
    class_date: string | null;
    start_time: string | null;
    status: string;
    is_live: boolean;
    stream_status: string;
    thumbnail: string | null;
    videos: {
      id: number;
      title: string;
      duration: string;
      thumbnail: string | null;
      video_url: string;
      source_type: string;
    }[];
    class_materials: { id: number; title: string; kind: string }[];
    quizzes: {
      id: number;
      title: string;
      duration_minutes: number;
      total_questions: number;
      total_marks: string;
      status: string;
    }[];
  }[];
  resources: {
    id: number;
    title: string;
    subject: number | null;
    subject_name: string;
    resource_type: string;
    file: string | null;
    external_link: string;
    file_size: string;
    download_count: number;
    created_at: string;
  }[];
  exams: {
    id: number;
    course_class: number | null;
    title: string;
    subject: string | null;
    total_questions: number;
    duration_minutes: number;
    total_marks: string;
    exam_date: string | null;
    start_time: string | null;
    status: string;
  }[];
  assignments: {
    id: number;
    course_class: number | null;
    title: string;
    description: string;
    subject_name: string;
    course_class_title: string;
    due_date: string | null;
    max_marks: string;
    status: string;
    attachments: { id: number; filename: string; size: string }[];
  }[];
};

export type CourseListParams = {
  category?: number;
  is_published?: boolean;
  is_free?: boolean;
  delivery_mode?: CourseDeliveryMode;
  search?: string;
  page?: number;
  page_size?: number;
};

export type CreateCourseInput = Partial<
  Omit<Course, "id" | "slug" | "enrollment_count" | "includes">
> & {
  includes?: IncludePayloadItem[];
  title: string;
  category: number;
};

export type UpdateCourseInput = Partial<CreateCourseInput>;

export type UpdateCourseMcqAttemptLimitOutput = {
  default_mcq_attempts: number;
  updated_exams: number;
  notified: boolean;
};

export type CourseCategory = {
  id: number;
  name: string;
  slug: string;
  kind: string;
  description: string;
  ordering: number;
  is_active: boolean;
};

export type CreateCourseCategoryInput = {
  name: string;
  kind?: string;
  description?: string;
  ordering?: number;
  is_active?: boolean;
};

export type Enrollment = {
  id: number;
  student: number;
  course: number;
  course_detail: Course;
  source: string;
  enrolled_at: string;
  is_active: boolean;
  is_verified: boolean;
  verified_at: string | null;
  verified_by: number | null;
  student_name?: string;
  /** Profile photo URL (absolute, or a /media path); null when none. */
  student_image?: string | null;
  student_email?: string | null;
  student_phone?: string | null;
  /** The 8-digit roll shown to students. */
  student_code?: string | null;
  /** Blocked by an admin (নিষ্ক্রিয়): still enrolled, but cannot open the course. */
  is_suspended: boolean;
  suspended_at: string | null;
  suspended_by_name: string;
  /** Set when an admin removed the student (null if an order refund did it). */
  removed_at: string | null;
  removed_by_name: string;
};

/** Enrolled-student tabs: everyone enrolled, only the blocked, or removed. */
export type EnrollmentTab = "" | "suspended" | "removed";

export type EnrollmentCounts = { enrolled: number; suspended: number; removed: number };

export type EnrollmentStatusAction = "suspend" | "activate" | "remove" | "restore";

export type BulkEnrollmentIssue = {
  row_number: number;
  email: string;
  phone: string;
  status: string;
  detail: string;
};

/** What a CSV/manual import enrolls students into: a course or an exam batch. */
export type BulkEnrollmentTarget = { course: number } | { exam_batch: number };

export type BulkEnrollmentJob = {
  id: number;
  /** Exactly one of `course` / `exam_batch` is set. */
  course: number | null;
  course_title: string | null;
  exam_batch?: number | null;
  exam_batch_title?: string | null;
  /** The course's or the exam batch's title. */
  target_title?: string;
  uploaded_by_email: string | null;
  original_filename: string;
  status: "draft" | "queued" | "processing" | "completed" | "cancelled";
  total_rows: number;
  summary: {
    ready_new: number;
    ready_existing: number;
    new_accounts: number;
    existing_accounts: number;
    already_enrolled: number;
    invalid: number;
    conflict: number;
    completed: number;
    failed: number;
    message_failed: number;
    messages_sent: number;
    processable: number;
  };
  issues: BulkEnrollmentIssue[];
  created_at: string;
  started_at: string | null;
  completed_at: string | null;
};

export const coursesApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getAccessTargetOptions: builder.query<AccessTargetOption[], AccessTarget["type"]>({
      query: (type) => ({ url: "admin/access-target-options/", params: { type } }),
      providesTags: (_result, _error, type) => [type === "course" ? "Courses" : "ExamBatches"],
    }),
    getCourses: builder.query<Paginated<Course>, CourseListParams | void>({
      query: (params) => ({ url: "admin/courses/", params: params ?? undefined }),
      providesTags: (result) =>
        result
          ? [
              ...result.results.map((c) => ({ type: "Courses" as const, id: c.id })),
              { type: "Courses" as const, id: "LIST" },
            ]
          : [{ type: "Courses" as const, id: "LIST" }],
    }),
    getCourse: builder.query<Course, number>({
      query: (id) => `admin/courses/${id}/`,
      providesTags: (_result, _error, id) => [{ type: "Courses", id }],
    }),
    getCourseStudentPreview: builder.query<CourseStudentPreview, number>({
      query: (id) => `admin/courses/${id}/student-preview/`,
      providesTags: (_result, _error, id) => [{ type: "Courses", id }],
    }),
    createCourse: builder.mutation<Course, CreateCourseInput | FormData>({
      query: (body) => ({ url: "admin/courses/", method: "POST", body }),
      invalidatesTags: [{ type: "Courses", id: "LIST" }],
    }),
    updateCourse: builder.mutation<Course, { id: number; data: UpdateCourseInput | FormData }>({
      query: ({ id, data }) => ({ url: `admin/courses/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Courses", id },
        { type: "Courses", id: "LIST" },
      ],
    }),
    updateCourseMcqAttemptLimit: builder.mutation<
      UpdateCourseMcqAttemptLimitOutput,
      { id: number; max_attempts: number; apply_to_existing: boolean }
    >({
      query: ({ id, ...body }) => ({
        url: `admin/courses/${id}/mcq-attempt-limit/`,
        method: "POST",
        body,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Courses", id },
        { type: "Courses", id: "LIST" },
        { type: "Exams", id: "LIST" },
      ],
    }),
    deleteCourse: builder.mutation<void, number>({
      query: (id) => ({ url: `admin/courses/${id}/`, method: "DELETE" }),
      invalidatesTags: [{ type: "Courses", id: "LIST" }],
    }),
    publishCourse: builder.mutation<{ is_published: boolean }, number>({
      query: (id) => ({ url: `admin/courses/${id}/publish/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Courses", id },
        { type: "Courses", id: "LIST" },
      ],
    }),
    getCourseEnrollments: builder.query<
      Paginated<Enrollment> & { counts?: EnrollmentCounts },
      { id: number; page?: number; search?: string; status?: EnrollmentTab }
    >({
      // `search` is sent to the server: filtering the returned page in the
      // browser hid any student who was not on the page already loaded.
      query: ({ id, page, search, status }) => ({
        url: `admin/courses/${id}/enrollments/`,
        // `q`, not `search`: the course viewset's SearchFilter claims `search`.
        params: {
          page,
          ...(search ? { q: search } : {}),
          ...(status ? { status } : {}),
        },
      }),
      providesTags: (_result, _error, { id }) => [{ type: "Enrollments", id }],
    }),
    downloadCourseEnrollmentCsv: builder.mutation<string, number>({
      query: (id) => ({
        url: `admin/courses/${id}/enrollments/export/`,
        responseHandler: (response) => response.text(),
      }),
    }),
    downloadCourseEnrollmentXlsx: builder.mutation<ArrayBuffer, number>({
      query: (id) => ({
        url: `admin/courses/${id}/enrollments/export/?download=xlsx`,
        responseHandler: (response) => response.arrayBuffer(),
      }),
    }),
    /** Block (নিষ্ক্রিয়), unblock, remove from, or restore to one course. */
    updateEnrollmentStatus: builder.mutation<
      Enrollment,
      { courseId: number; enrollmentId: number; action: EnrollmentStatusAction }
    >({
      query: ({ courseId, enrollmentId, action }) => ({
        url: `admin/courses/${courseId}/enrollments/${enrollmentId}/status/`,
        method: "POST",
        body: { action },
      }),
      // The course's enrolled count changes on remove/restore too.
      invalidatesTags: (_result, _error, { courseId }) => [
        { type: "Enrollments", id: courseId },
        { type: "Courses", id: courseId },
      ],
    }),
    updateEnrollmentVerification: builder.mutation<
      Enrollment,
      { courseId: number; enrollmentId: number; is_verified: boolean }
    >({
      query: ({ courseId, enrollmentId, is_verified }) => ({
        url: `admin/courses/${courseId}/enrollments/${enrollmentId}/verification/`,
        method: "PATCH",
        body: { is_verified },
      }),
      invalidatesTags: (_result, _error, { courseId }) => [
        { type: "Enrollments", id: courseId },
      ],
    }),
    getBulkEnrollmentJobs: builder.query<Paginated<BulkEnrollmentJob>, BulkEnrollmentTarget>({
      query: (target) => ({ url: "admin/bulk-enrollments/", params: target }),
      providesTags: [{ type: "BulkEnrollments", id: "LIST" }],
    }),
    getBulkEnrollmentJob: builder.query<BulkEnrollmentJob, number>({
      query: (id) => `admin/bulk-enrollments/${id}/`,
      providesTags: (_result, _error, id) => [{ type: "BulkEnrollments", id }],
    }),
    uploadBulkEnrollmentCsv: builder.mutation<BulkEnrollmentJob, FormData>({
      query: (body) => ({ url: "admin/bulk-enrollments/", method: "POST", body }),
      invalidatesTags: [{ type: "BulkEnrollments", id: "LIST" }],
    }),
    startBulkEnrollment: builder.mutation<BulkEnrollmentJob, number>({
      query: (id) => ({ url: `admin/bulk-enrollments/${id}/start/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "BulkEnrollments", id },
        { type: "BulkEnrollments", id: "LIST" },
      ],
    }),
    cancelBulkEnrollment: builder.mutation<BulkEnrollmentJob, number>({
      query: (id) => ({ url: `admin/bulk-enrollments/${id}/cancel/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "BulkEnrollments", id },
        { type: "BulkEnrollments", id: "LIST" },
      ],
    }),
    retryBulkEnrollmentMessages: builder.mutation<BulkEnrollmentJob, number>({
      query: (id) => ({ url: `admin/bulk-enrollments/${id}/retry-messages/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "BulkEnrollments", id },
        { type: "BulkEnrollments", id: "LIST" },
      ],
    }),
    downloadBulkEnrollmentReport: builder.mutation<string, number>({
      query: (id) => ({
        url: `admin/bulk-enrollments/${id}/report/`,
        responseHandler: (response) => response.text(),
      }),
    }),
    getCourseCategories: builder.query<CourseCategory[] | Paginated<CourseCategory>, void>({
      query: () => "public/categories/",
      providesTags: ["CourseCategories"],
    }),
    // Admin list returns ALL categories (incl. inactive) for the manage modal.
    getAdminCourseCategories: builder.query<
      CourseCategory[] | Paginated<CourseCategory>,
      void
    >({
      query: () => "admin/course-categories/",
      providesTags: ["CourseCategories"],
    }),
    createCourseCategory: builder.mutation<CourseCategory, CreateCourseCategoryInput>({
      query: (body) => ({ url: "admin/course-categories/", method: "POST", body }),
      invalidatesTags: ["CourseCategories"],
    }),
    updateCourseCategory: builder.mutation<
      CourseCategory,
      { id: number; data: Partial<CreateCourseCategoryInput> }
    >({
      query: ({ id, data }) => ({
        url: `admin/course-categories/${id}/`,
        method: "PATCH",
        body: data,
      }),
      invalidatesTags: ["CourseCategories"],
    }),
    deleteCourseCategory: builder.mutation<void, number>({
      query: (id) => ({ url: `admin/course-categories/${id}/`, method: "DELETE" }),
      invalidatesTags: ["CourseCategories"],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetAccessTargetOptionsQuery,
  useGetCoursesQuery,
  useGetCourseQuery,
  useGetCourseStudentPreviewQuery,
  useCreateCourseMutation,
  useUpdateCourseMutation,
  useUpdateCourseMcqAttemptLimitMutation,
  useDeleteCourseMutation,
  usePublishCourseMutation,
  useGetCourseEnrollmentsQuery,
  useDownloadCourseEnrollmentCsvMutation,
  useDownloadCourseEnrollmentXlsxMutation,
  useUpdateEnrollmentVerificationMutation,
  useUpdateEnrollmentStatusMutation,
  useGetBulkEnrollmentJobsQuery,
  useGetBulkEnrollmentJobQuery,
  useUploadBulkEnrollmentCsvMutation,
  useStartBulkEnrollmentMutation,
  useCancelBulkEnrollmentMutation,
  useRetryBulkEnrollmentMessagesMutation,
  useDownloadBulkEnrollmentReportMutation,
  useGetCourseCategoriesQuery,
  useGetAdminCourseCategoriesQuery,
  useCreateCourseCategoryMutation,
  useUpdateCourseCategoryMutation,
  useDeleteCourseCategoryMutation,
} = coursesApi;
