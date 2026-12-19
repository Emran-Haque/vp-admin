import { baseApi } from "./baseApi";

/** What a resource holds. */
export type BatchResourceKind = "pdf" | "doc" | "image" | "link";

/** A file or link under one exam of a batch's routine. */
export type BatchResource = {
  id: number;
  batch: number;
  /** The routine row (ExamBatchExam) it belongs to. */
  batch_exam: number;
  title: string;
  kind: BatchResourceKind;
  link: string;
  file_name: string;
  file_size: number;
  /** Signed, expiring link to the private file, or the link itself. */
  open_url: string | null;
  is_visible: boolean;
  ordering: number;
};

/** A video class under one exam of a batch's routine. */
export type BatchLecture = {
  id: number;
  batch: number;
  batch_exam: number;
  title: string;
  description: string;
  video_url: string;
  is_visible: boolean;
  ordering: number;
};

export type BatchLectureInput = Partial<
  Pick<BatchLecture, "title" | "description" | "video_url" | "is_visible">
>;

export type BatchResourceInput = Partial<Pick<BatchResource, "title" | "kind" | "link" | "is_visible">>;

const contentTag = (batchId: number) => ({ type: "ExamBatchContent" as const, id: batchId });

export const examBatchContentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Every video class of the batch; the page groups them by exam. */
    getBatchLectures: builder.query<BatchLecture[], number>({
      query: (batchId) => ({ url: "admin/exam-batch-lectures/", params: { batch: batchId } }),
      providesTags: (_r, _e, batchId) => [contentTag(batchId)],
    }),
    /** Every resource of the batch; the page groups them by exam. */
    getBatchResources: builder.query<BatchResource[], number>({
      query: (batchId) => ({ url: "admin/exam-batch-resources/", params: { batch: batchId } }),
      providesTags: (_r, _e, batchId) => [contentTag(batchId)],
    }),
    createBatchLecture: builder.mutation<
      BatchLecture,
      { batchId: number; batchExamId: number; data: BatchLectureInput }
    >({
      query: ({ batchExamId, data }) => ({
        url: "admin/exam-batch-lectures/",
        method: "POST",
        body: { ...data, batch_exam: batchExamId },
      }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    updateBatchLecture: builder.mutation<BatchLecture, { id: number; batchId: number; data: BatchLectureInput }>({
      query: ({ id, data }) => ({ url: `admin/exam-batch-lectures/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    deleteBatchLecture: builder.mutation<void, { id: number; batchId: number }>({
      query: ({ id }) => ({ url: `admin/exam-batch-lectures/${id}/`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    reorderBatchLectures: builder.mutation<void, { batchId: number; batchExamId: number; ids: number[] }>({
      query: ({ batchExamId, ids }) => ({
        url: "admin/exam-batch-lectures/reorder/",
        method: "POST",
        body: { batch_exam: batchExamId, ids },
      }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    /** JSON changes only (name, visibility, link). Files go through uploadWithProgress. */
    updateBatchResource: builder.mutation<BatchResource, { id: number; batchId: number; data: BatchResourceInput }>({
      query: ({ id, data }) => ({ url: `admin/exam-batch-resources/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    deleteBatchResource: builder.mutation<void, { id: number; batchId: number }>({
      query: ({ id }) => ({ url: `admin/exam-batch-resources/${id}/`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    reorderBatchResources: builder.mutation<void, { batchId: number; batchExamId: number; ids: number[] }>({
      query: ({ batchExamId, ids }) => ({
        url: "admin/exam-batch-resources/reorder/",
        method: "POST",
        body: { batch_exam: batchExamId, ids },
      }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
  }),
});

export const {
  useGetBatchLecturesQuery,
  useGetBatchResourcesQuery,
  useCreateBatchLectureMutation,
  useUpdateBatchLectureMutation,
  useDeleteBatchLectureMutation,
  useReorderBatchLecturesMutation,
  useUpdateBatchResourceMutation,
  useDeleteBatchResourceMutation,
  useReorderBatchResourcesMutation,
} = examBatchContentApi;

export { contentTag as examBatchContentTag };
