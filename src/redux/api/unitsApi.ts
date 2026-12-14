import { baseApi } from "./baseApi";

export type Unit = { id: number; code: string; name: string; ordering: number; is_active: boolean };

export const unitsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getUnits: builder.query<Unit[], void>({
      query: () => "admin/units/",
      providesTags: ["Courses"],
    }),
    createUnit: builder.mutation<Unit, Omit<Unit, "id">>({
      query: (body) => ({ url: "admin/units/", method: "POST", body }),
      invalidatesTags: ["Courses"],
    }),
    updateUnit: builder.mutation<Unit, { id: number; data: Partial<Omit<Unit, "id">> }>({
      query: ({ id, data }) => ({ url: `admin/units/${id}/`, method: "PATCH", body: data }),
      invalidatesTags: ["Courses"],
    }),
  }),
});

export const { useGetUnitsQuery, useCreateUnitMutation, useUpdateUnitMutation } = unitsApi;
