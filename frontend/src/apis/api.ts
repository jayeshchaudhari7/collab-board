import { createApi } from "@reduxjs/toolkit/query/react";
import axios, { type AxiosRequestConfig } from "axios";
import type { BaseQueryFn } from "@reduxjs/toolkit/query";
import type { ApiEnvelope, Task, User, Workspace } from "./types";
import type { RootState } from "../state/store";
import { clearCredentials, setCredentials, setUser } from "../state/authSlice";

interface AxiosArgs {
  url: string;
  method?: AxiosRequestConfig["method"];
  data?: unknown;
  params?: Record<string, unknown>;
  headers?: Record<string, string>;
}

interface ApiError {
  status: number | string;
  data: unknown;
}

const client = axios.create({ baseURL: "/api/v1", withCredentials: true });
let refreshRequest: Promise<string | null> | null = null;

const axiosBaseQuery: BaseQueryFn<AxiosArgs, unknown, ApiError> = async (args, apiContext) => {
  const token = (apiContext.getState() as RootState).auth.accessToken;
  const execute = (accessToken: string | null) => client.request({
    url: args.url,
    method: args.method ?? "GET",
    data: args.data,
    params: args.params,
    headers: {
      ...args.headers,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
  });

  try {
    const response = await execute(token);
    return { data: response.data };
  } catch (caught) {
    if (!axios.isAxiosError(caught)) return { error: { status: "FETCH_ERROR", data: caught } };
    if (caught.response?.status === 401 && token && !args.url.includes("/auth/refresh") && !args.url.includes("/auth/login")) {
      try {
        refreshRequest ??= client.post<ApiEnvelope<{ accessToken: string }>>("/auth/refresh").then((response) => response.data.data.accessToken).catch(() => null);
        const nextToken = await refreshRequest;
        refreshRequest = null;
        if (nextToken) {
          apiContext.dispatch(setCredentials({ accessToken: nextToken }));
          const retried = await execute(nextToken);
          return { data: retried.data };
        }
        apiContext.dispatch(clearCredentials());
      } catch {
        refreshRequest = null;
        apiContext.dispatch(clearCredentials());
      }
    }
    return {
      error: {
        status: caught.response?.status ?? "FETCH_ERROR",
        data: caught.response?.data ?? caught.message,
      },
    };
  }
};

export const api = createApi({
  reducerPath: "api",
  baseQuery: axiosBaseQuery,
  tagTypes: ["User", "Workspace", "Task", "Chat"],
  endpoints: (builder) => ({
    register: builder.mutation<{ accessToken: string; user: User }, { name: string; email: string; password: string }>({
      query: (data) => ({ url: "/auth/register", method: "POST", data }),
    }),
    login: builder.mutation<{ accessToken: string; user: User }, { email: string; password: string }>({
      query: (data) => ({ url: "/auth/login", method: "POST", data }),
    }),
    logout: builder.mutation<Record<string, never>, void>({
      query: () => ({ url: "/auth/logout", method: "POST" }),
    }),
    me: builder.query<{ user: User }, void>({
      query: () => ({ url: "/auth/me" }),
      providesTags: ["User"],
      async onQueryStarted(_, { dispatch, queryFulfilled }) {
        try {
          const { data } = await queryFulfilled;
          dispatch(setUser(data.user));
        } catch {
          dispatch(clearCredentials());
        }
      },
    }),
    updateProfile: builder.mutation<{ user: User }, { name: string }>({
      query: (data) => ({ url: "/auth/profile", method: "PATCH", data }),
      invalidatesTags: ["User"],
    }),
    uploadAvatar: builder.mutation<{ user: User }, FormData>({
      query: (data) => ({ url: "/auth/avatar", method: "POST", data }),
      invalidatesTags: ["User"],
    }),
    forgotPassword: builder.mutation<Record<string, never>, { email: string }>({
      query: (data) => ({ url: "/auth/forgot-password", method: "POST", data }),
    }),
    resetPassword: builder.mutation<Record<string, never>, { token: string; password: string }>({
      query: (data) => ({ url: "/auth/reset-password", method: "POST", data }),
    }),
    acceptInvitation: builder.mutation<{ workspaceId: string }, { token: string }>({
      query: (data) => ({ url: "/workspaces/invitations/accept", method: "POST", data }),
      invalidatesTags: ["Workspace"],
    }),
    workspaces: builder.query<{ workspaces: Workspace[] }, void>({
      query: () => ({ url: "/workspaces" }),
      providesTags: ["Workspace"],
    }),
    createWorkspace: builder.mutation<{ workspace: Workspace }, { name: string; description?: string }>({
      query: (data) => ({ url: "/workspaces", method: "POST", data }),
      invalidatesTags: ["Workspace"],
    }),
    inviteMember: builder.mutation<{ email: string }, { workspaceId: string; email: string }>({
      query: ({ workspaceId, email }) => ({ url: `/workspaces/${workspaceId}/invitations`, method: "POST", data: { email } }),
    }),
    tasks: builder.query<{ tasks: Task[] }, string>({
      query: (workspaceId) => ({ url: `/workspaces/${workspaceId}/tasks` }),
      providesTags: (_result, _error, workspaceId) => [{ type: "Task", id: workspaceId }],
    }),
    createTask: builder.mutation<{ task: Task }, { workspaceId: string; title: string; description?: string; status?: Task["status"] }>({
      query: ({ workspaceId, ...data }) => ({ url: `/workspaces/${workspaceId}/tasks`, method: "POST", data }),
      invalidatesTags: (_result, _error, input) => [{ type: "Task", id: input.workspaceId }],
    }),
    updateTask: builder.mutation<{ task: Task }, { workspaceId: string; taskId: string; patch: Partial<Task> }>({
      query: ({ workspaceId, taskId, patch }) => ({ url: `/workspaces/${workspaceId}/tasks/${taskId}`, method: "PATCH", data: patch }),
      invalidatesTags: (_result, _error, input) => [{ type: "Task", id: input.workspaceId }],
    }),
    deleteTask: builder.mutation<Record<string, never>, { workspaceId: string; taskId: string }>({
      query: ({ workspaceId, taskId }) => ({ url: `/workspaces/${workspaceId}/tasks/${taskId}`, method: "DELETE" }),
      invalidatesTags: (_result, _error, input) => [{ type: "Task", id: input.workspaceId }],
    }),
  }),
});

export const {
  useRegisterMutation,
  useLoginMutation,
  useLogoutMutation,
  useMeQuery,
  useUpdateProfileMutation,
  useUploadAvatarMutation,
  useForgotPasswordMutation,
  useResetPasswordMutation,
  useAcceptInvitationMutation,
  useWorkspacesQuery,
  useCreateWorkspaceMutation,
  useInviteMemberMutation,
  useTasksQuery,
  useCreateTaskMutation,
  useUpdateTaskMutation,
  useDeleteTaskMutation,
} = api;
