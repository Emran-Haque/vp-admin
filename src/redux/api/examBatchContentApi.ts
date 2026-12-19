import { baseApi } from "./baseApi";

/** What a batch resource or lecture material holds. */
export type BatchResourceKind = "pdf" | "doc" | "image" | "link";

export type BatchResource = {
  id: number;
  batch: number;
  lecture: number | null;
  title: string;
  subject: string;
  kind: BatchResourceKind;
  link: string;
  file_name: string;
  file_size: number;
  /** Signed, expiring link to the private file, or the link itself. */
  open_url: string | null;
  is_visible: boolean;
  ordering: number;
};

export type BatchLecture = {
  id: number;
  batch: number;
  title: string;
  subject: string;
  description: string;
  video_url: string;
  is_visible: boolean;
  ordering: number;
  materials: BatchResource[];
};

export type BatchLectureInput = Partial<
  Pick<BatchLecture, "title" | "subject" | "description" | "video_url" | "is_visible">
> & { batch?: number };

export type BatchResourceInput = Partial<
  Pick<BatchResource, "title" | "subject" | "kind" | "link" | "is_visible">
> & { batch?: number; lecture?: number | null };

const contentTag = (batchId: number) => ({ type: "ExamBatchContent" as const, id: batchId });

export const examBatchContentApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getBatchLectures: builder.query<BatchLecture[], number>({
      query: (batchId) => ({ url: "admin/exam-batch-lectures/", params: { batch: batchId } }),
      providesTags: (_r, _e, batchId) => [contentTag(batchId)],
    }),
    getBatchResources: builder.query<BatchResource[], number>({
      query: (batchId) => ({
        url: "admin/exam-batch-resources/",
        params: { batch: batchId, lecture: "none" },
      }),
      providesTags: (_r, _e, batchId) => [contentTag(batchId)],
    }),
    createBatchLecture: builder.mutation<BatchLecture, BatchLectureInput & { batch: number }>({
      query: (body) => ({ url: "admin/exam-batch-lectures/", method: "POST", body }),
      invalidatesTags: (_r, _e, body) => [contentTag(body.batch)],
    }),
    updateBatchLecture: builder.mutation<BatchLecture, { id: number; batchId: number; data: BatchLectureInput }>({
      query: ({ id, data }) => ({ url: `admin/exam-batch-lectures/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    deleteBatchLecture: builder.mutation<void, { id: number; batchId: number }>({
      query: ({ id }) => ({ url: `admin/exam-batch-lectures/${id}/`, method: "DELETE" }),
      invalidatesTags: (_r, _e, { batchId }) => [contentTag(batchId)],
    }),
    reorderBatchLectures: builder.mutation<void, { batchId: number; ids: number[] }>({
      query: ({ batchId, ids }) => ({
        url: "admin/exam-batch-lectures/reorder/",
        method: "POST",
        body: { batch: batchId, ids },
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
    reorderBatchResources: builder.mutation<void, { batchId: number; lecture: number | null; ids: number[] }>({
      query: ({ batchId, lecture, ids }) => ({
        url: "admin/exam-batch-resources/reorder/",
        method: "POST",
        body: { batch: batchId, lecture, ids },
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
