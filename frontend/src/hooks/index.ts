import { useCallback } from "react";
import { useDispatch, useSelector, type TypedUseSelectorHook } from "react-redux";
import type { AppDispatch, RootState } from "../state/store";
import { clearCredentials, setCredentials, setUser } from "../state/authSlice";
import type { User } from "../apis/types";

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector: TypedUseSelectorHook<RootState> = useSelector;

/** Provides stable auth state selectors and state transitions to UI components. */
export function useAuth() {
  const dispatch = useAppDispatch();
  const { accessToken, user } = useAppSelector((state) => state.auth);
  const signIn = useCallback((credentials: { accessToken: string; user?: User }) => {
    dispatch(setCredentials(credentials));
  }, [dispatch]);
  const updateUser = useCallback((nextUser: User) => {
    dispatch(setUser(nextUser));
  }, [dispatch]);
  const clearAuth = useCallback(() => {
    dispatch(clearCredentials());
  }, [dispatch]);

  return { accessToken, user, signIn, updateUser, clearAuth };
}

export {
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
} from "../apis/api";
