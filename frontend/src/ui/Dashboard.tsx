import { useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  Activity, Archive, Bell, CalendarDays, ChevronLeft, ChevronRight, Command, Filter, Heart, LayoutGrid,
  List, LoaderCircle, LogOut, MessageCircle, MoreHorizontal, Plus, Search, Settings, Sparkles, Users, X, Zap,
} from "lucide-react";
import { io, type Socket } from "socket.io-client";
import {
  useAuth, useCreateTaskMutation, useCreateWorkspaceMutation, useDeleteTaskMutation, useInviteMemberMutation,
  useLogoutMutation, useTasksQuery, useUpdateProfileMutation, useUpdateTaskMutation, useUploadAvatarMutation,
  useWorkspacesQuery,
} from "../hooks";
import type { ChatMessage, Task, TaskStatus } from "../apis/types";

const columns: Array<{ id: TaskStatus; label: string; tone: string }> = [
  { id: "todo", label: "To Do", tone: "bg-slate-400" },
  { id: "in_progress", label: "In Progress", tone: "bg-violet-500" },
  { id: "review", label: "Under Review", tone: "bg-amber-400" },
  { id: "done", label: "Ready", tone: "bg-emerald-500" },
];

const tagColors = ["bg-sky-100 text-sky-700", "bg-violet-100 text-violet-700", "bg-pink-100 text-pink-700", "bg-amber-100 text-amber-700"];

function getErrorMessage(error: unknown): string {
  if (typeof error === "object" && error !== null && "data" in error) {
    const data = error.data;
    if (typeof data === "object" && data !== null && "message" in data && typeof data.message === "string") return data.message;
  }
  return "Something went wrong. Please try again.";
}

function initials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? "").join("").toUpperCase();
}

function Avatar({ name, src, size = "sm" }: { name: string; src?: string | null; size?: "sm" | "md" }) {
  const dimension = size === "md" ? "h-9 w-9 text-xs" : "h-7 w-7 text-[10px]";
  return src
    ? <img src={src} alt="" className={`${dimension} rounded-full border-2 border-white object-cover`} />
    : <span className={`${dimension} grid shrink-0 place-items-center rounded-full border-2 border-white bg-[#ece9ff] font-semibold text-brand-700`}>{initials(name)}</span>;
}

function UserMenu({ onSignOut }: { onSignOut: () => void }) {
  const { user, updateUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user?.name ?? "");
  const [profileError, setProfileError] = useState("");
  const [saveProfile, profileState] = useUpdateProfileMutation();
  const [uploadAvatar] = useUploadAvatarMutation();
  useEffect(() => setName(user?.name ?? ""), [user?.name]);
  if (!user) return null;

  async function updateName(event: FormEvent) {
    event.preventDefault();
    try {
      const { user: updated } = await saveProfile({ name }).unwrap();
      updateUser(updated);
      setProfileError("");
    } catch {
      setProfileError("Could not save your profile.");
    }
  }

  async function updateAvatar(file?: File) {
    if (!file) return;
    const data = new FormData();
    data.append("avatar", file);
    try {
      const { user: updated } = await uploadAvatar(data).unwrap();
      updateUser(updated);
      setProfileError("");
    } catch {
      setProfileError("Could not upload this avatar. Choose a JPEG, PNG, or WebP under 5 MB.");
    }
  }

  return (
    <div className="relative">
      <button onClick={() => setOpen(!open)} className="rounded-full outline-none ring-brand-200 focus:ring-4" aria-label="Open profile menu"><Avatar name={user.name} src={user.avatarUrl} size="md" /></button>
      {open && <div className="absolute bottom-12 left-0 z-30 w-72 rounded-2xl border border-slate-100 bg-white p-4 shadow-xl">
        <div className="flex items-center gap-3 border-b border-slate-100 pb-3"><Avatar name={user.name} src={user.avatarUrl} size="md" /><div className="min-w-0"><p className="truncate text-sm font-semibold text-ink">{user.name}</p><p className="truncate text-xs text-slate-400">{user.email}</p></div></div>
        <form onSubmit={updateName} className="mt-3 space-y-2"><label className="text-xs font-medium text-slate-500">Display name<input value={name} onChange={(event) => setName(event.target.value)} className="form-input mt-1.5 h-9 text-xs" maxLength={50} /></label><button disabled={profileState.isLoading || !name.trim()} className="w-full rounded-lg bg-brand-50 py-2 text-xs font-semibold text-brand-700 hover:bg-brand-100">Save profile</button></form>
        <label className="mt-2 block cursor-pointer rounded-lg px-2 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50">Change avatar<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => void updateAvatar(event.target.files?.[0])} /></label>
        {profileError && <p role="alert" className="px-2 pt-1 text-[11px] text-rose-600">{profileError}</p>}
        <button onClick={onSignOut} className="mt-1 flex w-full items-center gap-2 rounded-lg px-2 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"><LogOut size={14} /> Sign out</button>
      </div>}
    </div>
  );
}

function WorkspaceModal({ onClose, onCreate, busy, error }: { onClose: () => void; onCreate: (name: string, description: string) => Promise<void>; busy: boolean; error: string }) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    await onCreate(name.trim(), description.trim());
  }
  return <Modal title="Create a workspace" onClose={onClose}><form onSubmit={submit} className="space-y-4"><label className="form-label">Workspace name<input autoFocus required minLength={2} maxLength={60} value={name} onChange={(event) => setName(event.target.value)} className="form-input mt-2" placeholder="Product team" /></label><label className="form-label">What are you working on?<textarea value={description} onChange={(event) => setDescription(event.target.value)} className="form-input mt-2 min-h-24 resize-y" placeholder="A short description for your team" maxLength={240} /></label>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}<button disabled={busy} className="primary-button w-full">{busy ? "Creating…" : "Create workspace"}</button></form></Modal>;
}

function InviteModal({ workspaceId, onClose }: { workspaceId: string; onClose: () => void }) {
  const [email, setEmail] = useState("");
  const [invite, state] = useInviteMemberMutation();
  const [message, setMessage] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await invite({ workspaceId, email }).unwrap();
      setMessage(`Invitation sent to ${email}.`);
    } catch (error) {
      setMessage(getErrorMessage(error));
    }
  }
  return <Modal title="Invite a teammate" onClose={onClose}>{message && <p role="status" className={`mb-4 rounded-lg p-3 text-sm ${state.isError ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>{message}</p>}<form onSubmit={submit} className="space-y-4"><label className="form-label">Email address<input required type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="form-input mt-2" placeholder="teammate@company.com" /></label><p className="text-xs leading-5 text-slate-500">They’ll receive a secure invitation link. Invitations expire after seven days.</p><button disabled={state.isLoading} className="primary-button w-full">{state.isLoading ? "Sending…" : "Send invitation"}</button></form></Modal>;
}

function TaskModal({ workspaceId, status, onClose }: { workspaceId: string; status: TaskStatus; onClose: () => void }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [createTask, state] = useCreateTaskMutation();
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    try {
      await createTask({ workspaceId, title: title.trim(), description: description.trim(), status }).unwrap();
      onClose();
    } catch (caught) {
      setError(getErrorMessage(caught));
    }
  }
  return <Modal title="Add a task" onClose={onClose}><form onSubmit={submit} className="space-y-4"><label className="form-label">Task name<input autoFocus required maxLength={140} value={title} onChange={(event) => setTitle(event.target.value)} className="form-input mt-2" placeholder="What needs to get done?" /></label><label className="form-label">Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} className="form-input mt-2 min-h-24 resize-y" placeholder="Add a few helpful details…" maxLength={2000} /></label>{error && <p role="alert" className="text-sm text-rose-600">{error}</p>}<button disabled={state.isLoading} className="primary-button w-full">{state.isLoading ? "Creating…" : "Create task"}</button></form></Modal>;
}

function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-40 grid place-items-center bg-slate-950/25 p-4 backdrop-blur-[2px]" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section role="dialog" aria-modal="true" aria-label={title} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold text-ink">{title}</h2><button onClick={onClose} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-ink"><X size={18} /></button></div>{children}</section></div>;
}

function ChatPanel({ workspaceId, onClose }: { workspaceId: string; onClose: () => void }) {
  const { accessToken: token, user } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [text, setText] = useState("");
  const [sendError, setSendError] = useState("");
  const [online, setOnline] = useState<string[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    if (!token) return;
    const socket = io({ path: "/socket.io", auth: { token }, transports: ["websocket", "polling"] });
    socketRef.current = socket;
    socket.on("connect", () => {
      setConnected(true);
      socket.emit("workspace:join", workspaceId, (response: { success: boolean; messages?: ChatMessage[] }) => {
        if (response.success && response.messages) setMessages(response.messages);
      });
    });
    socket.on("disconnect", () => setConnected(false));
    socket.on("chat:message", (message: ChatMessage) => setMessages((current) => [...current.slice(-99), message]));
    socket.on("presence:changed", (event: { user: { id: string; name: string }; status: "online" | "offline" }) => {
      setOnline((current) => event.status === "online"
        ? Array.from(new Set([...current, event.user.id]))
        : current.filter((id) => id !== event.user.id));
    });
    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, [token, workspaceId]);

  function send(event: FormEvent) {
    event.preventDefault();
    const value = text.trim();
    if (!value || !socketRef.current || value.length > 2000) return;
    socketRef.current.emit("chat:send", { workspaceId, text: value }, (response: { success: boolean; message?: string }) => {
      if (response.success) {
        setText("");
        setSendError("");
      } else {
        setSendError(response.message ?? "Message could not be sent.");
      }
    });
  }

  return <aside className="fixed inset-y-0 right-0 z-30 flex w-full max-w-[360px] flex-col border-l border-slate-200 bg-white shadow-2xl">
    <header className="flex items-center justify-between border-b border-slate-100 px-5 py-4"><div><h2 className="font-semibold text-ink">Team chat</h2><div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400"><span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-500" : "bg-slate-300"}`} />{connected ? `${online.length + 1} online` : "Connecting…"}</div></div><button onClick={onClose} className="rounded-lg p-2 text-slate-400 hover:bg-slate-100"><X size={18} /></button></header>
    <div className="flex-1 space-y-4 overflow-y-auto p-4">{messages.map((message) => {const sender = message.senderId; return <div key={message._id} className={`flex gap-2.5 ${sender?._id === user?.id ? "flex-row-reverse" : ""}`}><Avatar name={sender?.name ?? "Teammate"} src={sender?.avatarUrl} /><div className={`max-w-[82%] ${sender?._id === user?.id ? "text-right" : ""}`}><p className="mb-1 text-[10px] font-medium text-slate-400">{sender?._id === user?.id ? "You" : sender?.name}</p><div className={`rounded-2xl px-3 py-2 text-sm leading-5 ${sender?._id === user?.id ? "rounded-tr-sm bg-brand-500 text-white" : "rounded-tl-sm bg-slate-100 text-slate-700"}`}>{message.text}</div><p className="mt-1 text-[10px] text-slate-400">{new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</p></div></div>;})}{messages.length === 0 && <div className="py-10 text-center text-sm text-slate-400">Start the conversation with your team.</div>}</div>
    <form onSubmit={send} className="border-t border-slate-100 p-4"><div className="flex items-center gap-2"><input value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} className="form-input h-10 text-sm" placeholder="Message your team…" /><button aria-label="Send message" disabled={!connected || !text.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500 text-white disabled:opacity-40"><ChevronRight size={19} /></button></div>{sendError && <p role="alert" className="mt-2 text-xs text-rose-600">{sendError}</p>}</form>
  </aside>;
}

function TaskCard({ task, workspaceId, onDragStart, onError }: { task: Task; workspaceId: string; onDragStart: (event: DragEvent, task: Task) => void; onError: (message: string) => void }) {
  const [deleteTask, deleteState] = useDeleteTaskMutation();
  const [menu, setMenu] = useState(false);
  const assignees = task.assignees ?? [];
  const colors = task.labels?.length ? task.labels : [task.priority];
  async function removeTask() {
    try {
      await deleteTask({ workspaceId, taskId: task._id }).unwrap();
      setMenu(false);
    } catch (error) {
      onError(getErrorMessage(error));
    }
  }
  return <article draggable onDragStart={(event) => onDragStart(event, task)} className="group relative cursor-grab rounded-xl border border-slate-100 bg-white p-4 shadow-[0_3px_14px_rgba(29,36,55,.035)] transition hover:-translate-y-0.5 hover:shadow-card active:cursor-grabbing">
    <div className="flex items-start justify-between gap-2">{colors.slice(0, 2).map((label, index) => <span key={label} className={`rounded px-2 py-1 text-[10px] font-medium capitalize ${tagColors[index % tagColors.length]}`}>{label}</span>)}<button onClick={() => setMenu(!menu)} className="ml-auto rounded p-1 text-slate-300 opacity-0 transition hover:bg-slate-100 hover:text-slate-500 group-hover:opacity-100" aria-label="Task options"><MoreHorizontal size={17} /></button></div>
    {menu && <div className="absolute right-3 top-10 z-10 rounded-lg border border-slate-100 bg-white p-1 shadow-lg"><button onClick={() => void removeTask()} disabled={deleteState.isLoading} className="rounded px-3 py-2 text-xs text-rose-600 hover:bg-rose-50">Delete task</button></div>}
    <h3 className="mt-3 text-[13px] font-semibold leading-5 text-ink">{task.title}</h3>
    {task.description && <p className="mt-1 line-clamp-2 text-[11px] leading-[1.55] text-slate-500">{task.description}</p>}
    <div className="mt-4"><div className="mb-1.5 flex justify-between text-[10px] text-slate-400"><span>Progress</span><span>{task.status === "done" ? 100 : task.status === "review" ? 85 : task.status === "in_progress" ? 45 : 0}%</span></div><div className="h-[3px] overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-[#6252df] transition-all" style={{ width: `${task.status === "done" ? 100 : task.status === "review" ? 85 : task.status === "in_progress" ? 45 : 0}%` }} /></div></div>
    <div className="mt-3 flex items-center justify-between border-t border-slate-50 pt-3 text-[10px] text-slate-400"><span className="inline-flex items-center gap-1"><CalendarDays size={12} />{task.dueDate ? new Date(task.dueDate).toLocaleDateString(undefined, { day: "numeric", month: "short" }) : new Date(task.createdAt).toLocaleDateString(undefined, { day: "numeric", month: "short" })}</span><div className="flex -space-x-2">{assignees.slice(0, 3).map((assignee) => typeof assignee === "string" ? <Avatar key={assignee} name="Member" /> : <Avatar key={assignee._id} name={assignee.name} src={assignee.avatarUrl} />)}{assignees.length > 3 && <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-slate-100 text-[9px] text-slate-500">+{assignees.length - 3}</span>}</div></div>
  </article>;
}

export default function Dashboard() {
  const { user: authUser, accessToken: token, clearAuth } = useAuth();
  const [params, setParams] = useSearchParams();
  const { data: workspaceData, isLoading: workspacesLoading, isError: workspacesError } = useWorkspacesQuery();
  const workspaces = workspaceData?.workspaces ?? [];
  const selectedWorkspace = useMemo(() => workspaces.find((workspace) => workspace._id === params.get("workspace")) ?? workspaces[0], [workspaces, params]);
  const { data: taskData, isLoading: tasksLoading, isError: tasksError, refetch: refetchTasks } = useTasksQuery(selectedWorkspace?._id ?? "", { skip: !selectedWorkspace });
  const [createWorkspace, createWorkspaceState] = useCreateWorkspaceMutation();
  const [logout] = useLogoutMutation();
  const [moveTask] = useUpdateTaskMutation();
  const [activeModal, setActiveModal] = useState<"workspace" | "invite" | "task" | null>(null);
  const [taskStatus, setTaskStatus] = useState<TaskStatus>("todo");
  const [chatOpen, setChatOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [activeNav, setActiveNav] = useState("Board");
  const [taskBeingDragged, setTaskBeingDragged] = useState<Task | null>(null);
  const [error, setError] = useState("");

  const tasks = taskData?.tasks ?? [];
  useEffect(() => {
    if (!token || !selectedWorkspace) return;
    const socket = io({ path: "/socket.io", auth: { token }, transports: ["websocket", "polling"] });
    socket.on("connect", () => socket.emit("workspace:join", selectedWorkspace._id));
    socket.on("board:updated", () => void refetchTasks());
    return () => { socket.disconnect(); };
  }, [refetchTasks, selectedWorkspace?._id, token]);

  async function signOut() {
    try { await logout().unwrap(); } catch { /* Local credentials are always cleared on sign out. */ }
    clearAuth();
  }

  async function addWorkspace(name: string, description: string) {
    try {
      const { workspace } = await createWorkspace({ name, description }).unwrap();
      setParams({ workspace: workspace._id });
      setActiveModal(null);
      setError("");
    } catch (caught) { setError(getErrorMessage(caught)); }
  }

  function handleDrop(event: DragEvent, status: TaskStatus) {
    event.preventDefault();
    if (!taskBeingDragged || taskBeingDragged.status === status || !selectedWorkspace) return;
    void updateTaskForBoard(taskBeingDragged, status, selectedWorkspace._id);
    setTaskBeingDragged(null);
  }

  async function updateTaskForBoard(task: Task, status: TaskStatus, workspaceId: string) {
    try {
      await moveTask({ workspaceId, taskId: task._id, patch: { status } }).unwrap();
    } catch (caught) { setError(getErrorMessage(caught)); }
  }

  const filteredTasks = tasks.filter((task) => `${task.title} ${task.description} ${task.labels?.join(" ")}`.toLowerCase().includes(search.toLowerCase()));
  const isWorkspaceAdmin = selectedWorkspace?.members?.some((member) => member.userId === authUser?.id && member.role === "Admin") ?? false;

  return <div className="flex h-screen min-h-[620px] bg-[#f6f7f9] text-ink">
    <aside className="z-20 flex w-[70px] shrink-0 flex-col items-center border-r border-slate-200 bg-white py-4">
      <Link to="/" className="grid h-10 w-10 place-items-center rounded-xl bg-[#6252df] text-white shadow-sm" aria-label="Collab Board"><Sparkles size={21} fill="white" /></Link>
      <nav className="mt-12 flex flex-col gap-3">{[
        { icon: LayoutGrid, label: "Home" }, { icon: MessageCircle, label: "Messages" }, { icon: Users, label: "Teams" }, { icon: Heart, label: "Favorites" }, { icon: Activity, label: "Activity" }, { icon: Archive, label: "Archive" }, { icon: CalendarDays, label: "Calendar" },
      ].map(({ icon: Icon, label }) => <button key={label} title={label} onClick={() => setActiveNav(label)} className={`grid h-10 w-10 place-items-center rounded-xl transition ${activeNav === label ? "bg-brand-50 text-brand-600" : "text-slate-500 hover:bg-slate-100 hover:text-ink"}`}><Icon size={18} /></button>)}</nav>
      <div className="mt-auto flex flex-col items-center gap-4"><button className="text-slate-400 hover:text-ink" title="Notifications"><Bell size={18} /></button><button className="text-slate-400 hover:text-ink" title="Settings"><Settings size={18} /></button><UserMenu onSignOut={() => void signOut()} /></div>
    </aside>

    <aside className="hidden w-[218px] shrink-0 flex-col border-r border-slate-200 bg-white md:flex xl:w-[242px]">
      <div className="flex h-[60px] items-center justify-between border-b border-slate-100 px-5"><h2 className="text-[13px] font-semibold text-ink">Projects</h2><button onClick={() => setActiveModal("workspace")} title="Create workspace" className="grid h-7 w-7 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-brand-200 hover:text-brand-600"><Plus size={16} /></button></div>
      <div className="space-y-1 px-3 py-3">{workspaces.map((workspace) => <button key={workspace._id} onClick={() => { setParams({ workspace: workspace._id }); setError(""); }} className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs ${selectedWorkspace?._id === workspace._id ? "bg-slate-100 font-semibold text-ink" : "text-slate-600 hover:bg-slate-50"}`}><span className="grid h-6 w-6 place-items-center rounded-md bg-brand-50 text-brand-600"><LayoutGrid size={13} /></span><span className="flex-1 truncate">{workspace.name}</span>{selectedWorkspace?._id === workspace._id && <MoreHorizontal size={15} className="text-slate-400" />}</button>)}
        <button onClick={() => setActiveModal("workspace")} className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-slate-400 hover:bg-slate-50 hover:text-brand-600"><Plus size={15} />Add a workspace</button>
      </div>
      <div className="mx-4 mt-4 border-t border-slate-100 pt-4"><div className="mb-3 flex items-center justify-between"><h3 className="text-xs font-semibold text-ink">Members</h3><button disabled={!selectedWorkspace || !isWorkspaceAdmin} onClick={() => setActiveModal("invite")} title={isWorkspaceAdmin ? "Invite member" : "Workspace admin access required"} className="grid h-7 w-7 place-items-center rounded-full border border-slate-200 text-slate-500 hover:border-brand-200 hover:text-brand-600 disabled:opacity-40"><Plus size={15} /></button></div>
        <div className="space-y-2">{(selectedWorkspace?.members ?? []).slice(0, 5).map((member, index) => <div key={member.userId} className="flex items-center gap-2.5 rounded-lg border border-slate-100 px-2 py-2"><Avatar name={index === 0 ? authUser?.name ?? "You" : "Team member"} size="sm" /><div className="min-w-0 flex-1"><p className="truncate text-[11px] font-medium text-slate-700">{index === 0 ? authUser?.name ?? "You" : member.role}</p><p className="text-[9px] text-slate-400">{member.role === "Admin" ? "Workspace admin" : "Member"}</p></div><span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /></div>)}
          {selectedWorkspace && selectedWorkspace.members.length > 5 && <p className="text-center text-[10px] text-slate-400">+{selectedWorkspace.members.length - 5} teammates</p>}
          {!selectedWorkspace && <p className="text-[11px] leading-5 text-slate-400">Create a workspace to bring your team together.</p>}
        </div>
      </div>
      <div className="mx-4 mb-4 mt-auto rounded-xl bg-gradient-to-br from-[#5e57dc] to-[#a347df] p-3.5 text-white"><div className="mb-2 flex items-center gap-1.5 text-[10px] font-medium text-white/75"><Zap size={12} /> A little inspiration</div><p className="text-xs font-semibold leading-5">Small steps. Big momentum.</p><p className="mt-1 text-[10px] text-white/70">Keep the work moving together.</p><button onClick={() => setChatOpen(true)} className="mt-3 rounded-full bg-white px-3 py-1.5 text-[10px] font-semibold text-[#594cd1] hover:bg-white/90">Say hello <ChevronRight className="ml-1 inline" size={12} /></button></div>
    </aside>

    <main className="flex min-w-0 flex-1 flex-col overflow-hidden">
      <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
        <div className="flex min-w-0 items-center gap-3"><button className="hidden text-slate-400 lg:block"><ChevronLeft size={16} /></button><div className="min-w-0"><div className="flex items-center gap-2"><h1 className="truncate text-sm font-semibold">{selectedWorkspace?.name ?? "Your projects"}</h1>{selectedWorkspace && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-500">{selectedWorkspace.members.length}</span>}</div><p className="mt-0.5 hidden truncate text-[10px] text-slate-400 sm:block">{selectedWorkspace?.description || "Your team workspace"}</p></div></div>
        <div className="flex items-center gap-2"><button onClick={() => setChatOpen(true)} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:flex"><MessageCircle size={14} /> Chat</button><button disabled={!selectedWorkspace} onClick={() => {setTaskStatus("todo");setActiveModal("task");}} className="flex items-center gap-1.5 rounded-lg bg-brand-500 px-3 py-2 text-xs font-semibold text-white hover:bg-brand-600 disabled:opacity-40"><Plus size={14} /><span className="hidden sm:inline">New task</span></button><button disabled={!selectedWorkspace || !isWorkspaceAdmin} onClick={() => setActiveModal("invite")} className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"><Users size={14} /><span className="hidden sm:inline">Invite</span></button><button onClick={() => setChatOpen(!chatOpen)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 sm:hidden"><MessageCircle size={17} /></button><button className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50"><MoreHorizontal size={17} /></button></div>
      </header>

      <div className="flex h-[54px] shrink-0 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-7">
        <div className="flex h-full items-center gap-1"><button onClick={() => setActiveNav("List")} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${activeNav === "List" ? "text-ink" : "text-slate-500 hover:bg-slate-50"}`}><List size={15} />List</button><button onClick={() => setActiveNav("Board")} className={`flex items-center gap-2 rounded-lg px-3 py-2 text-xs ${activeNav === "Board" ? "bg-brand-500 font-semibold text-white" : "text-slate-500 hover:bg-slate-50"}`}><LayoutGrid size={14} />Board</button><button onClick={() => setActiveNav("Workflow")} className={`hidden items-center gap-2 rounded-lg px-3 py-2 text-xs sm:flex ${activeNav === "Workflow" ? "bg-brand-50 text-brand-700" : "text-slate-500 hover:bg-slate-50"}`}><Activity size={14} />Workflow</button><button onClick={() => setActiveNav("View")} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-500 hover:bg-slate-50 md:flex"><Plus size={14} />View</button></div>
        <div className="flex items-center gap-1.5"><div className="relative hidden sm:block"><Search size={14} className="absolute left-3 top-2.5 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} className="h-8 w-40 rounded-lg border-0 bg-slate-50 pl-8 pr-3 text-[11px] outline-none placeholder:text-slate-400 focus:ring-2 focus:ring-brand-100 lg:w-52" placeholder="Search tasks…" /></div><button title="Date filter" className="hidden items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 sm:flex"><CalendarDays size={13} />Date</button><button title="Filter" className="hidden items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600 md:flex"><Filter size={13} />Filters</button><button title="Show options" className="grid h-8 w-8 place-items-center rounded-lg bg-slate-50 text-slate-600 hover:bg-slate-100"><Command size={14} /></button></div>
      </div>

      {error && <div role="alert" className="mx-5 mt-3 flex items-center justify-between rounded-lg bg-rose-50 px-4 py-2.5 text-xs text-rose-700"><span>{error}</span><button onClick={() => setError("")}><X size={14} /></button></div>}
      {workspacesLoading ? <div className="grid flex-1 place-items-center text-sm text-slate-400"><LoaderCircle className="animate-spin" /></div> : workspacesError ? <div className="grid flex-1 place-items-center text-sm text-rose-600">Couldn’t load your workspaces. Refresh to try again.</div> : !selectedWorkspace ? (
        <section className="grid flex-1 place-items-center p-8 text-center"><div className="max-w-sm"><div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600"><LayoutGrid size={25} /></div><h2 className="mt-5 text-xl font-semibold">Start with a workspace</h2><p className="mt-2 text-sm leading-6 text-slate-500">Create a shared home for projects, tasks, and team conversations.</p>{error && <p className="mt-3 text-sm text-rose-600">{error}</p>}<button disabled={createWorkspaceState.isLoading} onClick={() => setActiveModal("workspace")} className="primary-button mt-5"><Plus size={16} />Create workspace</button></div></section>
      ) : <section className="flex-1 overflow-auto px-4 pb-8 pt-5 sm:px-7">
        <div className="mb-5 flex items-center justify-between"><div><h2 className="text-lg font-semibold tracking-tight">{activeNav === "Board" ? "Project board" : activeNav}</h2><p className="mt-1 text-xs text-slate-400">{filteredTasks.length} tasks · updated just now</p></div><div className="flex items-center gap-2"><div className="hidden -space-x-2 sm:flex">{selectedWorkspace.members.slice(0, 4).map((member, index) => <Avatar key={member.userId} name={index === 0 ? authUser?.name ?? "You" : "Team member"} />)}{selectedWorkspace.members.length > 4 && <span className="grid h-7 w-7 place-items-center rounded-full border-2 border-white bg-slate-100 text-[9px] text-slate-500">+{selectedWorkspace.members.length - 4}</span>}</div><button onClick={() => setChatOpen(true)} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-white"><MessageCircle size={15} /></button><button disabled={!isWorkspaceAdmin} onClick={() => setActiveModal("invite")} className="grid h-8 w-8 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:bg-white disabled:opacity-40"><Plus size={15} /></button></div></div>
        <div className="flex min-h-[calc(100%-5rem)] items-start gap-4 overflow-x-auto pb-5">
          {columns.map((column) => {
            const columnTasks = filteredTasks.filter((task) => task.status === column.id);
            return <div key={column.id} onDragOver={(event) => event.preventDefault()} onDrop={(event) => handleDrop(event, column.id)} className="flex w-[260px] min-w-[260px] flex-col rounded-xl bg-[#eff0f3] p-2.5 sm:w-[286px] sm:min-w-[286px]">
              <div className="flex items-center justify-between px-1 pb-2.5 pt-1"><div className="flex items-center gap-2"><span className={`h-2 w-2 rounded-full ${column.tone}`} /><h3 className="text-xs font-semibold text-slate-700">{column.label}</h3><span className="rounded-full bg-white px-1.5 py-0.5 text-[9px] font-medium text-slate-400">{columnTasks.length}</span></div><button title="Add task" onClick={() => {setTaskStatus(column.id);setActiveModal("task");}} className="grid h-6 w-6 place-items-center rounded-md text-slate-400 hover:bg-white hover:text-brand-600"><Plus size={15} /></button></div>
              <div className="flex flex-col gap-2.5">{tasksLoading ? <div className="grid h-24 place-items-center text-slate-400"><LoaderCircle size={16} className="animate-spin" /></div> : columnTasks.map((task) => <TaskCard key={task._id} task={task} workspaceId={selectedWorkspace._id} onError={setError} onDragStart={(event, item) => {setTaskBeingDragged(item);event.dataTransfer.effectAllowed = "move";event.dataTransfer.setData("text/plain", item._id);}} />)}</div>
              <button onClick={() => {setTaskStatus(column.id);setActiveModal("task");}} className="mt-2 flex items-center gap-2 rounded-lg px-2 py-2 text-[11px] text-slate-400 hover:bg-white/60 hover:text-slate-600"><Plus size={14} />Add a task</button>
            </div>;
          })}
        </div>
        {tasksError && <p role="alert" className="mt-2 text-xs text-rose-600">Tasks couldn’t be loaded. Please try again.</p>}
      </section>}
    </main>

    {chatOpen && selectedWorkspace && <ChatPanel workspaceId={selectedWorkspace._id} onClose={() => setChatOpen(false)} />}
    {activeModal === "workspace" && <WorkspaceModal onClose={() => setActiveModal(null)} onCreate={addWorkspace} busy={createWorkspaceState.isLoading} error={error} />}
    {activeModal === "invite" && selectedWorkspace && <InviteModal workspaceId={selectedWorkspace._id} onClose={() => setActiveModal(null)} />}
    {activeModal === "task" && selectedWorkspace && <TaskModal workspaceId={selectedWorkspace._id} status={taskStatus} onClose={() => setActiveModal(null)} />}
  </div>;
}
