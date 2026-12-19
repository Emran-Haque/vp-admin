import { baseApi, fetchAllPages } from "./baseApi";
import type { IncludeItem, IncludePayloadItem, Paginated } from "./types";

/**
 * How a wrong answer is penalised.
 *
 *  - `flat`       — subtract `negative_mark_per_wrong`, whatever the question
 *                   is worth. The original behaviour, kept by every exam that
 *                   predates mixed marks.
 *  - `percentage` — subtract `negative_mark_percentage`% of *that question's
 *                   own* marks. Chittagong University C unit: a 1-mark question
 *                   loses 0.25 and a 2-mark question loses 0.50, both at 25%.
 */
export type NegativeMarkingMode = "flat" | "percentage";

/** How many questions sit at each mark value, e.g. 75 × 1 + 25 × 2. */
export type MarksBreakdownRow = { marks: string; count: number };

export type Exam = {
  id: number;
  /** null for standalone exam-batch (routine) exams — they have no course. */
  course: number | null;
  course_class: number | null;
  /** Title of `course` (null for exam-batch exams). */
  course_title?: string | null;
  /** Other courses this paper is linked into (see linkingApi). Empty = not linked. */
  linked_courses?: { exam: number; course: number; course_title: string }[];
  title: string;
  optional_enabled: boolean;
  optional_subjects: string[];
  optional_common_marks: string;
  optional_choice_marks: string;
  slug: string;
  subject: number | null;
  instructions: string;
  total_questions: number;
  duration_minutes: number;
  total_marks: string;
  /** Only the default for NEWLY added questions — never retroactive. */
  marks_per_question: string;
  negative_marking_mode: NegativeMarkingMode;
  /** Used by `flat` mode only. */
  negative_mark_per_wrong: string;
  /** Used by `percentage` mode only. 25.00 = a quarter of the question's marks. */
  negative_mark_percentage: string;
  marks_breakdown?: MarksBreakdownRow[];
  pass_mark_percentage: string;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  status: "draft" | "published" | "closed" | string;
  result_status: "hidden" | "pending" | "published" | string;
  is_result_published?: boolean;
  is_leaderboard_visible?: boolean;
  result_publish_at: string | null;
  leaderboard_publish_at: string | null;
  auto_submit_on_time_end: boolean;
  auto_submit_on_violation: boolean;
  allow_late_enrolled_students: boolean;
  /** Maximum submissions per student; only submission one affects ranking. */
  max_attempts: number;
  created_by: number;
  published_by: number | null;
  /** "offline" = paper exam: no questions, marks entered by an admin. */
  mode?: ExamMode;
};

export type ExamMode = "online" | "offline";

export type ExamListParams = {
  course?: number;
  course_class?: number;
  mode?: ExamMode;
  status?: string;
  result_status?: string;
  search?: string;
  /** Only exams attached to a course as a free MCQ material. */
  free_material?: boolean;
  page?: number;
  page_size?: number;
};

export type CreateExamInput = Partial<
  Omit<
    Exam,
    | "id"
    | "slug"
    | "created_by"
    | "published_by"
    | "total_questions"
    | "total_marks"
    // result/leaderboard publish scheduling is not accepted by admin/exams/ — use publishExamResult
    | "result_publish_at"
    | "leaderboard_publish_at"
  >
> & {
  course: number;
  title: string;
  duration_minutes: number;
};

export type UpdateExamInput = Partial<CreateExamInput>;

/** A paper exam: total marks are typed in, since there are no questions. */
export type OfflineExamInput = {
  course: number;
  course_class: number | null;
  subject: number | null;
  title: string;
  exam_date: string | null;
  total_marks: string;
  negative_mark_per_wrong: string;
  pass_mark_percentage: string;
  mode: "offline";
};

export type OfflineMarkRow = {
  student: number;
  /** The 8-digit roll shown to students. */
  student_code: string;
  name: string;
  /** Profile photo URL (a /media path); null when none. */
  student_image?: string | null;
  /** False when the student has left the batch since their row was entered. */
  is_enrolled: boolean;
  /** Joined after the exam date: marks may be given, but are not required. */
  joined_after_exam?: boolean;
  entered: boolean;
  is_present: boolean | null;
  obtained_marks: string | null;
  wrong_count: number | null;
  negative_marks: string | null;
  final_marks: string | null;
  rank: number | null;
};

export type OfflineMarksSheet = {
  exam: {
    id: number;
    title: string;
    course: number;
    course_class: number | null;
    exam_date: string | null;
    total_marks: string;
    pass_mark_percentage: string;
    /** Marks lost per wrong answer, already worked out by the server. */
    negative_per_wrong: string;
    result_published: boolean;
  };
  summary: {
    students: number;
    entered: number;
    present: number;
    absent: number;
    missing: number;
    ready_to_publish: boolean;
  };
  rows: OfflineMarkRow[];
};

export type OfflineMarkInput =
  | {
      student: number;
      is_present: boolean;
      obtained_marks?: string | null;
      wrong_count?: number;
    }
  | { student: number; clear: true };

export type OfflinePublishOutput = {
  result_published: boolean;
  published_now: boolean;
  results: number;
  /** SMS drafts prepared on first publish, by kind. Never sent automatically. */
  sms_campaigns: Record<string, number>;
  sheet: OfflineMarksSheet;
};

/** 400 body from offline-marks / offline-publish: `errors` maps student id → reason. */
export type OfflineMarksErrorBody = {
  detail?: string;
  errors?: Record<string, string>;
};

export type ExamQuestion = {
  id: number;
  exam: number;
  question_text: string;
  image: string | null;
  image_alt_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: "A" | "B" | "C" | "D";
  explanation: string;
  optional_subject?: string;
  /** What this question alone is worth. Omit on write to take the exam default. */
  marks: string;
  order: number;
};

export type CreateExamQuestionInput = Omit<ExamQuestion, "id" | "exam" | "marks" | "image"> & {
  marks?: string;
};
export type UpdateExamQuestionInput = Partial<CreateExamQuestionInput> & {
  image?: null;
};
/** One item of a bulk save: a new question, or with `id` an edited one. */
export type SaveExamQuestionInput = UpdateExamQuestionInput & { id?: number };

/** A refused bulk save: errors by item position, and which positions failed. */
export type SaveExamQuestionsError = {
  detail?: string;
  question_indexes?: number[];
  questions?: Record<string, Record<string, string[] | string>> | string;
  delete?: string;
};

/** Quiz as nested read-only inside a CourseClass (session) response. */
export type ClassQuiz = {
  id: number;
  title: string;
  duration_minutes: number;
  total_questions: number;
  total_marks: string;
  status: string;
  questions: ExamQuestion[];
  /** Other courses this quiz is linked into. Empty = not linked. */
  linked_courses?: { exam: number; course: number; course_title: string }[];
  // Present once the API carries them (offline-batch release onwards).
  mode?: ExamMode;
  subject?: number | null;
  exam_date?: string | null;
  result_status?: string;
  negative_mark_per_wrong?: string;
  pass_mark_percentage?: string;
};

export type PublishResultInput = {
  result_publish_at?: string | null;
  leaderboard_publish_at?: string | null;
};

export type PublishResultOutput = {
  result_status: string;
  result_publish_at: string | null;
  leaderboard_publish_at: string | null;
};

export type RecalculateResultsOutput = {
  detail: string;
  updated_attempts: number;
};

export type LeaderboardRow = {
  rank: number;
  student_id: number;
  student_name: string;
  final_marks: string;
  correct_count: number;
  wrong_count: number;
  time_taken_seconds: number;
  submitted_at: string;
  percentile: string;
};

export type LeaderboardResponse = { rows: LeaderboardRow[] };

export type ExamAnalytics = {
  statistics: {
    total_participants: number;
    average_score: number;
    highest_score: number;
    pass_count: number;
    fail_count: number;
  };
  questions: {
    question_id: number;
    order: number;
    total_answered_count: number;
    correct_answer_count: number;
    correct_percentage: number;
    correct_answer: string;
    explanation: string;
  }[];
};

export type ExamAttempt = {
  id: number;
  exam: number;
  student: number;
  student_name: string;
  /** Profile photo URL (absolute, or a /media path); null when none. */
  student_image?: string | null;
  status: string;
  score: string;
  correct_count: number;
  wrong_count: number;
  unanswered_count: number;
  negative_marks: string;
  final_marks: string;
  time_taken_seconds: number;
  rank: number;
  percentile: string;
  is_passed: boolean;
  submitted_at: string;
  leaderboard_visible: boolean;
  attempt_number: number;
};

export type AnswerSheetQuestion = {
  question_id: number;
  order: number;
  question_text: string;
  image: string | null;
  image_alt_text: string;
  options: Record<"A" | "B" | "C" | "D", string>;
  /** "" when the student left it blank. */
  my_answer: string;
  correct_answer: string;
  is_correct: boolean;
  marks: string;
  marks_awarded: string;
  explanation: string;
};

/** One attempt with every question and the student's answer. */
export type AttemptAnswerSheet = ExamAttempt & {
  exam_title: string;
  exam_total_marks: string;
  exam_mode: string;
  is_result_published: boolean;
  /** Empty for a paper (offline) exam: those have marks only. */
  questions: AnswerSheetQuestion[];
};

export type ExamAttemptListParams = {
  exam?: number;
  course?: number;
  status?: string;
  completed?: boolean;
  is_passed?: boolean;
  search?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
};

export type ExamBatchExam = {
  id: number;
  batch: number;
  exam: number;
  exam_title: string;
  exam_status: string;
  exam_date: string | null;
  start_time: string | null;
  end_time: string | null;
  result_status: string;
  is_result_published: boolean;
  result_publish_at: string | null;
  leaderboard_publish_at: string | null;
  total_questions: number;
  total_marks: string;
  duration_minutes: number;
  /** How many times a student may take this exam. */
  max_attempts?: number;
  marks_per_question: string;
  negative_mark_per_wrong: string;
  negative_marking_mode: NegativeMarkingMode;
  negative_mark_percentage: string;
  marks_breakdown?: MarksBreakdownRow[];
  ordering: number;
  note: string;
  subject_label: string;
  planned_questions: number;
  optional_enabled?: boolean;
  optional_subjects?: string[];
};

export type RoutineImportQuestion = {
  optional_subject?: string;
  question_text: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_option: string;
  explanation?: string;
  /** Omit to inherit the exam's `marks_per_question`. */
  marks?: string;
};

export type RoutineImportExam = {
  optional_enabled?: boolean;
  title: string;
  subject_label?: string;
  exam_date?: string | null;
  start_time?: string | null;
  end_time?: string | null;
  duration_minutes?: number;
  marks_per_question?: string;
  negative_marking_mode?: NegativeMarkingMode;
  negative_mark_per_wrong?: string;
  negative_mark_percentage?: string;
  planned_questions?: number;
  /** Empty for schedule-only routine rows — questions are added per tile later. */
  questions: RoutineImportQuestion[];
};

export type ExamBatch = {
  id: number;
  title: string;
  units: number[];
  unit_names: string[];
  optional_enabled: boolean;
  optional_subjects: string[];
  optional_common_marks: string;
  optional_choice_marks: string;
  /** Attempts each exam in the batch allows; changing it sets them all. */
  default_mcq_attempts: number;
  slug: string;
  description: string;
  short_description: string;
  thumbnail: string | null;
  promo_video_url: string;
  /** Poster for the promo video. Falls back to `thumbnail` when unset. */
  promo_video_thumbnail: string | null;
  price: string;
  old_price: string | null;
  discount_amount: string;
  discount: string;
  is_published: boolean;
  start_date: string | null;
  end_date: string | null;
  routine_note: string;
  includes_title: string;
  includes: IncludeItem[];
  exam_count: number;
  enrolled_count: number;
  is_enrolled: boolean;
  exams: ExamBatchExam[];
  created_at: string;
  updated_at: string;
};

export type ExamBatchInput = Partial<
  Pick<
    ExamBatch,
    | "title"
    | "description"
    | "short_description"
    | "promo_video_url"
    | "price"
    | "discount_amount"
    | "is_published"
    | "start_date"
    | "end_date"
    | "routine_note"
    | "includes_title"
  >
> & { title: string; includes?: IncludePayloadItem[]; unit_ids?: number[]; optional_enabled?: boolean; optional_subjects?: string[]; optional_common_marks?: string; optional_choice_marks?: string; default_mcq_attempts?: string | number };

export type ExamBatchJoinRequest = {
  id: number;
  batch: number;
  student: number;
  student_name: string;
  /** Profile photo URL (absolute, or a /media path); null when none. */
  student_image?: string | null;
  student_email: string;
  /** The name the student uses on Facebook (to be added to the group). */
  name: string;
  is_added: boolean;
  created_at: string;
};

export type ExamBatchEnrollment = {
  id: number;
  student: number;
  student_name: string;
  /** Profile photo URL (absolute, or a /media path); null when none. */
  student_image?: string | null;
  student_email: string;
  batch: number;
  batch_title: string;
  source: string;
  enrolled_at: string;
  is_active: boolean;
  /** Set while an admin has removed the student from the batch. */
  removed_at?: string | null;
  removed_by_name?: string;
};

export type ExamBatchEnrollmentAction = "remove" | "restore";

export const examsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getExams: builder.query<Paginated<Exam>, ExamListParams | void>({
      query: (params) => ({ url: "admin/exams/", params: params ?? undefined }),
      providesTags: (result) =>
        result
          ? [
              ...result.results.map((e) => ({ type: "Exams" as const, id: e.id })),
              { type: "Exams" as const, id: "LIST" },
            ]
          : [{ type: "Exams" as const, id: "LIST" }],
    }),
    /** Every exam matching the filters, across all pages. */
    getAllExams: builder.query<Paginated<Exam>, Omit<ExamListParams, "page" | "page_size">>({
      queryFn: (params, _api, _extra, fetchWithBQ) =>
        fetchAllPages<Exam>(fetchWithBQ, "admin/exams/", params),
      providesTags: (result) =>
        result
          ? [
              ...result.results.map((e) => ({ type: "Exams" as const, id: e.id })),
              { type: "Exams" as const, id: "LIST" },
            ]
          : [{ type: "Exams" as const, id: "LIST" }],
    }),
    /** Scroll-to-load exam list for pickers that must reach every exam. */
    getExamList: builder.infiniteQuery<
      Paginated<Exam>,
      Omit<ExamListParams, "page">,
      number
    >({
      infiniteQueryOptions: {
        initialPageParam: 1,
        getNextPageParam: (lastPage, _all, lastPageParam) =>
          lastPage.next ? lastPageParam + 1 : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        url: "admin/exams/",
        params: { ...queryArg, page: pageParam },
      }),
      providesTags: [{ type: "Exams", id: "LIST" }],
    }),
    getExam: builder.query<Exam, number>({
      query: (id) => `admin/exams/${id}/`,
      providesTags: (_result, _error, id) => [{ type: "Exams", id }],
    }),
    createExam: builder.mutation<Exam, CreateExamInput>({
      query: (body) => ({ url: "admin/exams/", method: "POST", body }),
      invalidatesTags: [{ type: "Exams", id: "LIST" }],
    }),
    updateExam: builder.mutation<Exam, { id: number; data: UpdateExamInput }>({
      query: ({ id, data }) => ({ url: `admin/exams/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Exams", id },
        { type: "Exams", id: "LIST" },
      ],
    }),
    deleteExam: builder.mutation<void, number>({
      query: (id) => ({ url: `admin/exams/${id}/`, method: "DELETE" }),
      invalidatesTags: [{ type: "Exams", id: "LIST" }],
    }),
    getExamQuestions: builder.query<ExamQuestion[], number>({
      query: (examId) => `admin/exams/${examId}/questions/`,
      providesTags: (_result, _error, examId) => [{ type: "ExamQuestions", id: examId }],
    }),
    /**
     * Save a whole paper in one request.
     *
     * The server accepts a list on the same endpoint, which matters: sending
     * questions one at a time cost one round trip AND one full regrade of every
     * submitted attempt *per question*. A 100-question C-unit paper meant 100
     * of each.
     */
    addExamQuestions: builder.mutation<
      ExamQuestion[],
      { examId: number; questions: CreateExamQuestionInput[] }
    >({
      query: ({ examId, questions }) => ({
        url: `admin/exams/${examId}/questions/`,
        method: "POST",
        body: questions,
      }),
      invalidatesTags: (_result, _error, { examId }) => [
        { type: "ExamQuestions", id: examId },
        { type: "Exams", id: examId },
        { type: "Exams", id: "LIST" },
      ],
    }),
    /** Overwrite every question's marks with the exam default, on request only. */
    applyDefaultMarks: builder.mutation<
      { updated: number; total_marks: string; marks_breakdown: MarksBreakdownRow[] },
      number
    >({
      query: (examId) => ({
        url: `admin/exams/${examId}/apply-default-marks/`,
        method: "POST",
      }),
      invalidatesTags: (_result, _error, examId) => [
        { type: "ExamQuestions", id: examId },
        { type: "Exams", id: examId },
        { type: "Exams", id: "LIST" },
      ],
    }),
    addExamQuestion: builder.mutation<
      ExamQuestion,
      { examId: number; data: CreateExamQuestionInput }
    >({
      query: ({ examId, data }) => ({
        url: `admin/exams/${examId}/questions/`,
        method: "POST",
        body: { ...data, exam: examId },
      }),
      invalidatesTags: (_result, _error, { examId }) => [
        { type: "ExamQuestions", id: examId },
        { type: "Exams", id: examId },
        "ExamAttempts",
      ],
    }),
    /**
     * The whole paper's changes in one request: new questions, edited ones
     * (with `id`) and removed ids. All of it is saved or none of it; a refusal
     * says which items (by position in `questions`) were wrong.
     */
    saveExamQuestions: builder.mutation<
      { questions: ExamQuestion[] },
      { examId: number; questions: SaveExamQuestionInput[]; delete: number[] }
    >({
      query: ({ examId, questions, delete: remove }) => ({
        url: `admin/exams/${examId}/save-questions/`,
        method: "POST",
        body: { questions, delete: remove },
      }),
      invalidatesTags: (_result, _error, { examId }) => [
        { type: "ExamQuestions", id: examId },
        { type: "Exams", id: examId },
        "ExamAttempts",
      ],
    }),
    updateQuestion: builder.mutation<ExamQuestion, { id: number; data: UpdateExamQuestionInput }>({
      query: ({ id, data }) => ({ url: `admin/questions/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: ["ExamQuestions", "ExamAttempts", "Exams"],
    }),
    updateQuestionImage: builder.mutation<
      ExamQuestion,
      { id: number; file: File; altText?: string }
    >({
      query: ({ id, file, altText = "" }) => {
        const body = new FormData();
        body.append("image", file);
        body.append("image_alt_text", altText);
        return { url: `admin/questions/${id}/`, method: "PATCH", body };
      },
      invalidatesTags: ["ExamQuestions", "Exams"],
    }),
    deleteQuestion: builder.mutation<void, number>({
      query: (id) => ({ url: `admin/questions/${id}/`, method: "DELETE" }),
      invalidatesTags: ["ExamQuestions", "ExamAttempts", "Exams"],
    }),
    publishExam: builder.mutation<{ status: string }, number>({
      query: (id) => ({ url: `admin/exams/${id}/publish/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Exams", id },
        { type: "Exams", id: "LIST" },
      ],
    }),
    publishExamResult: builder.mutation<
      PublishResultOutput,
      { id: number; data?: PublishResultInput }
    >({
      query: ({ id, data }) => ({
        url: `admin/exams/${id}/publish-result/`,
        method: "POST",
        body: data ?? {},
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Exams", id },
        "ExamAttempts",
      ],
    }),
    createOfflineExam: builder.mutation<Exam, OfflineExamInput>({
      query: (body) => ({ url: "admin/exams/", method: "POST", body }),
      invalidatesTags: [{ type: "Exams", id: "LIST" }],
    }),
    updateOfflineExam: builder.mutation<
      Exam,
      { id: number; data: Partial<Omit<OfflineExamInput, "mode" | "course">> }
    >({
      query: ({ id, data }) => ({ url: `admin/exams/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "Exams", id },
        { type: "Exams", id: "LIST" },
        { type: "OfflineMarks", id },
      ],
    }),
    getOfflineMarks: builder.query<OfflineMarksSheet, number>({
      query: (examId) => `admin/exams/${examId}/offline-marks/`,
      providesTags: (_result, _error, examId) => [{ type: "OfflineMarks", id: examId }],
    }),
    /** Saves rows and returns the whole updated sheet, which replaces the cache. */
    saveOfflineMarks: builder.mutation<
      OfflineMarksSheet,
      { examId: number; rows: OfflineMarkInput[] }
    >({
      query: ({ examId, rows }) => ({
        url: `admin/exams/${examId}/offline-marks/`,
        method: "POST",
        body: { rows },
      }),
      async onQueryStarted({ examId }, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(examsApi.util.upsertQueryData("getOfflineMarks", examId, data));
        } catch {
          // The caller shows the error; the cached sheet stays as it was.
        }
      },
      // Once published, an edit changes live results.
      invalidatesTags: ["ExamAttempts"],
    }),
    publishOfflineResult: builder.mutation<OfflinePublishOutput, number>({
      query: (examId) => ({ url: `admin/exams/${examId}/offline-publish/`, method: "POST" }),
      async onQueryStarted(examId, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(examsApi.util.upsertQueryData("getOfflineMarks", examId, data.sheet));
        } catch {
          // Refused (e.g. marks missing): the caller shows why.
        }
      },
      invalidatesTags: (_result, _error, examId) => [
        { type: "Exams", id: examId },
        { type: "Exams", id: "LIST" },
        "ExamAttempts",
        { type: "SmsCampaigns", id: "LIST" },
      ],
    }),
    recalculateLeaderboard: builder.mutation<RecalculateResultsOutput, number>({
      query: (id) => ({ url: `admin/exams/${id}/recalculate-leaderboard/`, method: "POST" }),
      invalidatesTags: (_result, _error, id) => [
        { type: "Exams", id },
        "ExamAttempts",
      ],
    }),
    getExamLeaderboard: builder.query<LeaderboardResponse, number>({
      query: (id) => `admin/exams/${id}/leaderboard/`,
      providesTags: (_result, _error, id) => [{ type: "ExamAttempts", id: `leaderboard-${id}` }],
    }),
    getExamAnalytics: builder.query<ExamAnalytics, number>({
      query: (id) => `admin/exams/${id}/analytics/`,
      providesTags: (_result, _error, id) => [{ type: "ExamAttempts", id: `analytics-${id}` }],
    }),
    getExamAttempts: builder.query<Paginated<ExamAttempt>, ExamAttemptListParams | void>({
      query: (params) => ({ url: "admin/exam-attempts/", params: params ?? undefined }),
      providesTags: ["ExamAttempts"],
    }),
    getAttemptAnswerSheet: builder.query<AttemptAnswerSheet, number>({
      query: (id) => `admin/exam-attempts/${id}/answers/`,
      providesTags: ["ExamAttempts"],
    }),
    getExamBatches: builder.query<Paginated<ExamBatch>, { search?: string; page?: number } | void>({
      query: (params) => ({ url: "admin/exam-batches/", params: params ?? undefined }),
      providesTags: (result) =>
        result
          ? [
              ...result.results.map((batch) => ({ type: "ExamBatches" as const, id: batch.id })),
              { type: "ExamBatches" as const, id: "LIST" },
            ]
          : [{ type: "ExamBatches" as const, id: "LIST" }],
    }),
    getExamBatch: builder.query<ExamBatch, number>({
      query: (id) => `admin/exam-batches/${id}/`,
      providesTags: (_result, _error, id) => [{ type: "ExamBatches", id }],
    }),
    createExamBatch: builder.mutation<ExamBatch, ExamBatchInput | FormData>({
      query: (body) => ({ url: "admin/exam-batches/", method: "POST", body }),
      invalidatesTags: [{ type: "ExamBatches", id: "LIST" }],
    }),
    updateExamBatch: builder.mutation<ExamBatch, { id: number; data: Partial<ExamBatchInput> | FormData }>({
      query: ({ id, data }) => ({ url: `admin/exam-batches/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: "ExamBatches", id },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
    deleteExamBatch: builder.mutation<void, number>({
      query: (id) => ({ url: `admin/exam-batches/${id}/`, method: "DELETE" }),
      invalidatesTags: [{ type: "ExamBatches", id: "LIST" }],
    }),
    getBatchJoinRequests: builder.query<ExamBatchJoinRequest[], number>({
      query: (batchId) => `admin/exam-batches/${batchId}/join-requests/`,
      providesTags: (_result, _error, batchId) => [{ type: "ExamBatches", id: `join-${batchId}` }],
    }),
    updateJoinRequest: builder.mutation<
      ExamBatchJoinRequest,
      { id: number; batchId: number; data: { is_added?: boolean } }
    >({
      query: ({ id, data }) => ({ url: `admin/exam-batch-join-requests/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { batchId }) => [{ type: "ExamBatches", id: `join-${batchId}` }],
    }),
    addExamToBatch: builder.mutation<
      ExamBatchExam,
      { batch: number; exam: number; ordering?: number; note?: string; subject_label?: string }
    >({
      query: (body) => ({ url: "admin/exam-batch-exams/", method: "POST", body }),
      invalidatesTags: (_result, _error, { batch }) => [
        { type: "ExamBatches", id: batch },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
    updateBatchExam: builder.mutation<
      ExamBatchExam,
      { id: number; batch: number; data: Partial<Pick<ExamBatchExam, "ordering" | "note" | "subject_label" | "planned_questions">> }
    >({
      query: ({ id, data }) => ({ url: `admin/exam-batch-exams/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_result, _error, { batch }) => [
        { type: "ExamBatches", id: batch },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
    removeExamFromBatch: builder.mutation<void, { id: number; batch: number }>({
      query: ({ id }) => ({ url: `admin/exam-batch-exams/${id}/`, method: "DELETE" }),
      invalidatesTags: (_result, _error, { batch }) => [
        { type: "ExamBatches", id: batch },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
    importRoutine: builder.mutation<
      { created: number; batch: ExamBatch },
      { batchId: number; publish: boolean; exams: RoutineImportExam[] }
    >({
      query: ({ batchId, publish, exams }) => ({
        url: `admin/exam-batches/${batchId}/import-routine/`,
        method: "POST",
        body: { publish, exams },
      }),
      invalidatesTags: (_result, _error, { batchId }) => [
        { type: "ExamBatches", id: batchId },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
    getExamBatchEnrollments: builder.query<ExamBatchEnrollment[], number>({
      query: (id) => `admin/exam-batches/${id}/enrollments/`,
      providesTags: (_result, _error, id) => [{ type: "ExamBatches", id: `enrollments-${id}` }],
    }),
    downloadExamBatchEnrollmentCsv: builder.mutation<string, number>({
      query: (id) => ({
        url: `admin/exam-batches/${id}/enrollments/export/`,
        responseHandler: (response) => response.text(),
      }),
    }),
    downloadExamBatchEnrollmentXlsx: builder.mutation<ArrayBuffer, number>({
      query: (id) => ({
        url: `admin/exam-batches/${id}/enrollments/export/?download=xlsx`,
        responseHandler: (response) => response.arrayBuffer(),
      }),
    }),
    updateExamBatchEnrollmentStatus: builder.mutation<
      ExamBatchEnrollment,
      { batchId: number; enrollmentId: number; action: ExamBatchEnrollmentAction }
    >({
      query: ({ batchId, enrollmentId, action }) => ({
        url: `admin/exam-batches/${batchId}/enrollments/${enrollmentId}/status/`,
        method: "POST",
        body: { action },
      }),
      invalidatesTags: (_result, _error, { batchId }) => [
        { type: "ExamBatches", id: `enrollments-${batchId}` },
        { type: "ExamBatches", id: batchId },
        { type: "ExamBatches", id: "LIST" },
      ],
    }),
  }),
  overrideExisting: false,
});

export const {
  useGetExamsQuery,
  useGetAllExamsQuery,
  useGetExamListInfiniteQuery,
  useGetExamQuery,
  useCreateExamMutation,
  useUpdateExamMutation,
  useDeleteExamMutation,
  useGetExamQuestionsQuery,
  useLazyGetExamQuestionsQuery,
  useAddExamQuestionMutation,
  useAddExamQuestionsMutation,
  useSaveExamQuestionsMutation,
  useApplyDefaultMarksMutation,
  useUpdateQuestionMutation,
  useUpdateQuestionImageMutation,
  useDeleteQuestionMutation,
  usePublishExamMutation,
  usePublishExamResultMutation,
  useRecalculateLeaderboardMutation,
  useCreateOfflineExamMutation,
  useUpdateOfflineExamMutation,
  useGetOfflineMarksQuery,
  useSaveOfflineMarksMutation,
  usePublishOfflineResultMutation,
  useGetExamLeaderboardQuery,
  useGetExamAnalyticsQuery,
  useGetExamAttemptsQuery,
  useLazyGetExamAttemptsQuery,
  useGetAttemptAnswerSheetQuery,
  useGetExamBatchesQuery,
  useGetExamBatchQuery,
  useLazyGetExamBatchQuery,
  useCreateExamBatchMutation,
  useUpdateExamBatchMutation,
  useDeleteExamBatchMutation,
  useAddExamToBatchMutation,
  useUpdateBatchExamMutation,
  useRemoveExamFromBatchMutation,
  useImportRoutineMutation,
  useGetExamBatchEnrollmentsQuery,
  useDownloadExamBatchEnrollmentCsvMutation,
  useDownloadExamBatchEnrollmentXlsxMutation,
  useUpdateExamBatchEnrollmentStatusMutation,
  useGetBatchJoinRequestsQuery,
  useUpdateJoinRequestMutation,
} = examsApi;
