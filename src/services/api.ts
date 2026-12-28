import {
  apiDownload,
  apiRequest,
  apiRequestWithMessage,
} from '@/services/api-client';
import { buildQueryString } from '@/utils/format';
import type {
  ActivityItem,
  ActivityQuery,
  AddProjectMembersPayload,
  AdjustLeaveBalancePayload,
  ApplyLeavePayload,
  AttendanceBreak,
  AttendanceCalendar,
  AttendanceCorrection,
  AttendanceDayEntry,
  AttendanceDayPayload,
  AttendanceDayQuery,
  AttendanceMyMonth,
  AttendanceQuery,
  AttendanceRecord,
  AttendanceUploadResult,
  AuthTokens,
  ChatItem,
  ChatMember,
  ChatMessage,
  ChatMessagePage,
  ChatMessagePayload,
  ChatPerson,
  ChatPresence,
  ChatQuery,
  ChatUnreadCount,
  CommentItem,
  CommentPayload,
  CopyProjectPayload,
  CopyProjectResult,
  CorrectionQuery,
  CreateCorrectionPayload,
  CreateUserPayload,
  CurrentUser,
  DashboardData,
  DepartmentItem,
  DepartmentLeaveLimit,
  DepartmentQuery,
  ForgotPasswordPayload,
  GroupedPermissions,
  HandoverPayload,
  HeartbeatData,
  HolidayItem,
  LeaveBalance,
  LeaveCalendarEntry,
  LeaveDetail,
  LeaveItem,
  LeavePreviewPayload,
  LeavePreviewResult,
  LeaveQuery,
  LeaveTypeItem,
  LeaveTypePayload,
  ListQuery,
  LoginPayload,
  MilestoneItem,
  MilestonePayload,
  MilestoneQuery,
  MyProfile,
  NotificationItem,
  NotificationPreference,
  NotificationPreferencesData,
  NotificationQuery,
  PageResponse,
  PermissionItem,
  ProjectItem,
  ProjectMember,
  ProjectPayload,
  ProjectQuery,
  ProjectSummary,
  ResetPasswordPayload,
  RoleItem,
  RolePayload,
  RoleQuery,
  ShiftItem,
  ShiftPayload,
  ShiftQuery,
  TaskItem,
  TaskPayload,
  TaskQuery,
  TaskStatus,
  TeamProjectRole,
  UpdateUserEmploymentPayload,
  UpdateUserPayload,
  UserAccess,
  UserAccessPayload,
  UserHandover,
  UserItem,
  UserQuery,
} from '@/types/api';

// ---------- Auth ----------
export const authApi = {
  login: (payload: LoginPayload) =>
    apiRequest<AuthTokens>('/auth/login', { method: 'POST', body: payload }),
  logout: (refreshToken: string) =>
    apiRequest<null>('/auth/logout', {
      method: 'POST',
      body: { refreshToken },
    }),
  forgotPassword: (payload: ForgotPasswordPayload) =>
    apiRequest<null>('/auth/forgot-password', {
      method: 'POST',
      body: payload,
    }),
  resetPassword: (payload: ResetPasswordPayload) =>
    apiRequest<null>('/auth/reset-password', { method: 'POST', body: payload }),
  me: () => apiRequest<CurrentUser>('/auth/me'),
};

// ---------- Heartbeat ----------
export const heartbeatApi = {
  check: () => apiRequest<HeartbeatData>('/heartbeat'),
};

// ---------- Dashboard ----------
export const dashboardApi = {
  get: () => apiRequest<DashboardData>('/dashboard'),
};

// ---------- Users ----------
export const usersApi = {
  list: (query: UserQuery = {}) =>
    apiRequest<PageResponse<UserItem>>(
      `/users${buildQueryString({ ...query })}`,
    ),
  get: (id: number) => apiRequest<UserItem>(`/users/${id}`),
  create: (payload: CreateUserPayload) =>
    apiRequest<UserItem>('/users', { method: 'POST', body: payload }),
  update: (id: number, payload: UpdateUserPayload) =>
    apiRequest<UserItem>(`/users/${id}`, { method: 'PUT', body: payload }),
  updateEmployment: (id: number, payload: UpdateUserEmploymentPayload) =>
    apiRequest<UserItem>(`/users/${id}/employment`, {
      method: 'PUT',
      body: payload,
    }),
  changeRole: (id: number, roleId: number) =>
    apiRequest<UserItem>(`/users/${id}/role`, {
      method: 'PATCH',
      body: { roleId },
    }),
  // Deactivating somebody with open work answers 409 unless it is ignored.
  changeStatus: (id: number, active: boolean, ignoreOpenWork = false) =>
    apiRequest<UserItem>(`/users/${id}/status`, {
      method: 'PATCH',
      body: ignoreOpenWork ? { active, ignoreOpenWork } : { active },
    }),
  getHandover: (id: number) =>
    apiRequest<UserHandover>(`/users/${id}/handover`),
  // Answers with what is still left.
  handOver: (id: number, payload: HandoverPayload) =>
    apiRequest<UserHandover>(`/users/${id}/handover`, {
      method: 'POST',
      body: payload,
    }),
  resetPassword: (id: number, newPassword: string) =>
    apiRequest<null>(`/users/${id}/password`, {
      method: 'PATCH',
      body: { newPassword },
    }),
  myProfile: () => apiRequest<MyProfile>('/users/me/profile'),
  changeMyEmail: (currentPassword: string, email: string) =>
    apiRequest<UserItem>('/users/me/email', {
      method: 'PATCH',
      body: { currentPassword, email },
    }),
  // The message names the partly hidden address the OTP went to.
  requestPasswordOtp: () =>
    apiRequestWithMessage<null>('/users/me/password/otp', { method: 'POST' }),
  changeMyPassword: (
    currentPassword: string,
    newPassword: string,
    otp?: string,
  ) =>
    apiRequest<null>('/users/me/password', {
      method: 'PATCH',
      body: { currentPassword, newPassword, ...(otp ? { otp } : {}) },
    }),
  getAccess: (id: number) => apiRequest<UserAccess>(`/users/${id}/permissions`),
  saveAccess: (id: number, payload: UserAccessPayload) =>
    apiRequest<UserAccess>(`/users/${id}/permissions`, {
      method: 'PUT',
      body: payload,
    }),
};

// ---------- Roles & Permissions ----------
export const rolesApi = {
  list: (query: RoleQuery = {}) =>
    apiRequest<PageResponse<RoleItem>>(
      `/roles${buildQueryString({ ...query })}`,
    ),
  get: (id: number) => apiRequest<RoleItem>(`/roles/${id}`),
  create: (payload: RolePayload) =>
    apiRequest<RoleItem>('/roles', { method: 'POST', body: payload }),
  update: (id: number, payload: RolePayload) =>
    apiRequest<RoleItem>(`/roles/${id}`, { method: 'PUT', body: payload }),
  changeStatus: (id: number, active: boolean) =>
    apiRequest<RoleItem>(`/roles/${id}/status`, {
      method: 'PATCH',
      body: { active },
    }),
  remove: (id: number) =>
    apiRequest<null>(`/roles/${id}`, { method: 'DELETE' }),
  getPermissions: (id: number) =>
    apiRequest<PermissionItem[]>(`/roles/${id}/permissions`),
  savePermissions: (id: number, permissionIds: number[]) =>
    apiRequest<PermissionItem[]>(`/roles/${id}/permissions`, {
      method: 'PUT',
      body: { permissionIds },
    }),
  assignPermissions: (id: number, permissionIds: number[]) =>
    apiRequest<PermissionItem[]>(`/roles/${id}/permissions`, {
      method: 'POST',
      body: { permissionIds },
    }),
  revokePermission: (id: number, permissionId: number) =>
    apiRequest<null>(`/roles/${id}/permissions/${permissionId}`, {
      method: 'DELETE',
    }),
  listAllPermissions: () => apiRequest<GroupedPermissions>('/permissions'),
};

// ---------- Projects & Team ----------
export const projectsApi = {
  list: (query: ProjectQuery = {}) =>
    apiRequest<PageResponse<ProjectItem>>(
      `/projects${buildQueryString({ ...query })}`,
    ),
  get: (id: number) => apiRequest<ProjectItem>(`/projects/${id}`),
  summary: (id: number) =>
    apiRequest<ProjectSummary>(`/projects/${id}/summary`),
  create: (payload: ProjectPayload) =>
    apiRequest<ProjectItem>('/projects', { method: 'POST', body: payload }),
  update: (id: number, payload: ProjectPayload) =>
    apiRequest<ProjectItem>(`/projects/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  copy: (id: number, payload: CopyProjectPayload) =>
    apiRequest<CopyProjectResult>(`/projects/${id}/copy`, {
      method: 'POST',
      body: payload,
    }),
  archive: (id: number, archived: boolean) =>
    apiRequest<ProjectItem>(`/projects/${id}/archive`, {
      method: 'PATCH',
      body: { archived },
    }),
  listMembers: (id: number, query: ListQuery = {}) =>
    apiRequest<PageResponse<ProjectMember>>(
      `/projects/${id}/members${buildQueryString({ ...query })}`,
    ),
  addMembers: (id: number, payload: AddProjectMembersPayload) =>
    apiRequest<ProjectMember[]>(`/projects/${id}/members`, {
      method: 'POST',
      body: payload,
    }),
  changeMemberRole: (id: number, userId: number, role: TeamProjectRole) =>
    apiRequest<ProjectMember>(`/projects/${id}/members/${userId}`, {
      method: 'PATCH',
      body: { role },
    }),
  removeMember: (id: number, userId: number) =>
    apiRequest<null>(`/projects/${id}/members/${userId}`, {
      method: 'DELETE',
    }),
  activity: (id: number, query: ActivityQuery = {}) =>
    apiRequest<PageResponse<ActivityItem>>(
      `/projects/${id}/activity${buildQueryString({ ...query })}`,
    ),
};

// ---------- Milestones ----------
export const milestonesApi = {
  list: (projectId: number, query: MilestoneQuery = {}) =>
    apiRequest<PageResponse<MilestoneItem>>(
      `/projects/${projectId}/milestones${buildQueryString({ ...query })}`,
    ),
  create: (projectId: number, payload: MilestonePayload) =>
    apiRequest<MilestoneItem>(`/projects/${projectId}/milestones`, {
      method: 'POST',
      body: payload,
    }),
  update: (id: number, payload: MilestonePayload) =>
    apiRequest<MilestoneItem>(`/milestones/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  setCompleted: (id: number, completed: boolean) =>
    apiRequest<MilestoneItem>(`/milestones/${id}/completed`, {
      method: 'PATCH',
      body: { completed },
    }),
  remove: (id: number) =>
    apiRequest<null>(`/milestones/${id}`, { method: 'DELETE' }),
};

// ---------- Tasks ----------
export const tasksApi = {
  listByProject: (projectId: number, query: TaskQuery = {}) =>
    apiRequest<PageResponse<TaskItem>>(
      `/projects/${projectId}/tasks${buildQueryString({ ...query })}`,
    ),
  listMy: (query: TaskQuery = {}) =>
    apiRequest<PageResponse<TaskItem>>(
      `/tasks/my${buildQueryString({ ...query })}`,
    ),
  get: (id: number) => apiRequest<TaskItem>(`/tasks/${id}`),
  create: (projectId: number, payload: TaskPayload) =>
    apiRequest<TaskItem>(`/projects/${projectId}/tasks`, {
      method: 'POST',
      body: payload,
    }),
  update: (id: number, payload: TaskPayload) =>
    apiRequest<TaskItem>(`/tasks/${id}`, { method: 'PUT', body: payload }),
  changeStatus: (id: number, status: TaskStatus) =>
    apiRequest<TaskItem>(`/tasks/${id}/status`, {
      method: 'PATCH',
      body: { status },
    }),
  activity: (id: number, query: ActivityQuery = {}) =>
    apiRequest<PageResponse<ActivityItem>>(
      `/tasks/${id}/activity${buildQueryString({ ...query })}`,
    ),
};

// ---------- Comments ----------
export const commentsApi = {
  list: (taskId: number, query: ListQuery = {}) =>
    apiRequest<PageResponse<CommentItem>>(
      `/tasks/${taskId}/comments${buildQueryString({ ...query })}`,
    ),
  add: (taskId: number, payload: CommentPayload) =>
    apiRequest<CommentItem>(`/tasks/${taskId}/comments`, {
      method: 'POST',
      body: payload,
    }),
  update: (
    id: number,
    payload: { text: string; mentionedUserIds?: number[] },
  ) =>
    apiRequest<CommentItem>(`/comments/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  remove: (id: number) =>
    apiRequest<null>(`/comments/${id}`, { method: 'DELETE' }),
};

// ---------- Notifications ----------
export const notificationsApi = {
  list: (query: NotificationQuery = {}) =>
    apiRequest<PageResponse<NotificationItem>>(
      `/notifications${buildQueryString({ ...query })}`,
    ),
  unreadCount: () =>
    apiRequest<{ count: number }>('/notifications/unread-count'),
  markRead: (id: number) =>
    apiRequest<null>(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () =>
    apiRequest<null>('/notifications/read-all', { method: 'PATCH' }),
  getPreferences: () =>
    apiRequest<NotificationPreferencesData>('/notifications/preferences'),
  /** Only what is sent changes. */
  updatePreferences: (payload: {
    preferences?: NotificationPreference[];
    taskReminderDays?: number;
  }) =>
    apiRequest<NotificationPreferencesData>('/notifications/preferences', {
      method: 'PUT',
      body: payload,
    }),
};

// ---------- Attendance, Corrections & Shifts ----------
export const attendanceApi = {
  myMonth: (month?: string) =>
    apiRequest<AttendanceMyMonth>(
      `/attendance/my${buildQueryString({ month })}`,
    ),
  calendar: (month?: string, userId?: number) =>
    apiRequest<AttendanceCalendar>(
      `/attendance/calendar${buildQueryString({ month, userId })}`,
    ),
  listTeam: (query: AttendanceQuery = {}) =>
    apiRequest<PageResponse<AttendanceRecord>>(
      `/attendance${buildQueryString({ ...query })}`,
    ),
  /** Every user on one day, also those without an entry. */
  day: (query: AttendanceDayQuery = {}) =>
    apiRequest<PageResponse<AttendanceDayEntry>>(
      `/attendance/day${buildQueryString({ ...query })}`,
    ),
  /** The Excel sheet of one month, filled with what is recorded so far. */
  downloadSheet: (month: string, departmentId?: number) =>
    apiDownload(
      `/attendance/template${buildQueryString({ month, departmentId })}`,
    ),
  uploadSheet: (file: File) => {
    const body = new FormData();
    body.append('file', file);
    return apiRequest<AttendanceUploadResult>('/attendance/upload', {
      method: 'POST',
      body,
    });
  },
  setDay: (payload: AttendanceDayPayload) =>
    apiRequest<AttendanceRecord | null>('/attendance/days', {
      method: 'PUT',
      body: payload,
    }),
  correct: (
    id: number,
    payload: {
      checkInAt?: string;
      checkOutAt?: string;
      breaks?: AttendanceBreak[];
    },
  ) =>
    apiRequest<AttendanceRecord>(`/attendance/${id}`, {
      method: 'PATCH',
      body: payload,
    }),
  createCorrection: (payload: CreateCorrectionPayload) =>
    apiRequest<AttendanceCorrection>('/attendance/corrections', {
      method: 'POST',
      body: payload,
    }),
  myCorrections: (query: CorrectionQuery = {}) =>
    apiRequest<PageResponse<AttendanceCorrection>>(
      `/attendance/corrections/my${buildQueryString({ ...query })}`,
    ),
  cancelCorrection: (id: number) =>
    apiRequest<AttendanceCorrection>(`/attendance/corrections/${id}/cancel`, {
      method: 'PATCH',
    }),
  teamCorrections: (query: CorrectionQuery = {}) =>
    apiRequest<PageResponse<AttendanceCorrection>>(
      `/attendance/corrections${buildQueryString({ ...query })}`,
    ),
  approveCorrection: (id: number, note?: string) =>
    apiRequest<AttendanceCorrection>(`/attendance/corrections/${id}/approve`, {
      method: 'PATCH',
      body: note ? { note } : undefined,
    }),
  rejectCorrection: (id: number, note?: string) =>
    apiRequest<AttendanceCorrection>(`/attendance/corrections/${id}/reject`, {
      method: 'PATCH',
      body: note ? { note } : undefined,
    }),
};

export const shiftsApi = {
  list: (query: ShiftQuery = {}) =>
    apiRequest<PageResponse<ShiftItem>>(
      `/shifts${buildQueryString({ ...query })}`,
    ),
  create: (payload: ShiftPayload) =>
    apiRequest<ShiftItem>('/shifts', { method: 'POST', body: payload }),
  update: (id: number, payload: ShiftPayload) =>
    apiRequest<ShiftItem>(`/shifts/${id}`, { method: 'PUT', body: payload }),
  changeStatus: (id: number, active: boolean) =>
    apiRequest<ShiftItem>(`/shifts/${id}/status`, {
      method: 'PATCH',
      body: { active },
    }),
  setDefault: (id: number) =>
    apiRequest<ShiftItem>(`/shifts/${id}/default`, { method: 'PATCH' }),
};

// ---------- Departments ----------
export const departmentsApi = {
  list: (query: DepartmentQuery = {}) =>
    apiRequest<PageResponse<DepartmentItem>>(
      `/departments${buildQueryString({ ...query })}`,
    ),
  create: (name: string) =>
    apiRequest<DepartmentItem>('/departments', {
      method: 'POST',
      body: { name },
    }),
  rename: (id: number, name: string) =>
    apiRequest<DepartmentItem>(`/departments/${id}`, {
      method: 'PUT',
      body: { name },
    }),
  changeStatus: (id: number, active: boolean) =>
    apiRequest<DepartmentItem>(`/departments/${id}/status`, {
      method: 'PATCH',
      body: { active },
    }),
};

// ---------- Leave Settings & Leave ----------
export const leaveApi = {
  listTypes: (query: ListQuery & { active?: boolean } = {}) =>
    apiRequest<PageResponse<LeaveTypeItem>>(
      `/leave-types${buildQueryString({ ...query })}`,
    ),
  createType: (payload: LeaveTypePayload) =>
    apiRequest<LeaveTypeItem>('/leave-types', {
      method: 'POST',
      body: payload,
    }),
  updateType: (id: number, payload: LeaveTypePayload) =>
    apiRequest<LeaveTypeItem>(`/leave-types/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  getDepartmentLimits: (departmentId: number) =>
    apiRequest<DepartmentLeaveLimit[]>(
      `/departments/${departmentId}/leave-limits`,
    ),
  updateDepartmentLimits: (
    departmentId: number,
    limits: Array<{
      leaveTypeId: number;
      allowed: boolean;
      daysPerYear?: number | null;
    }>,
  ) =>
    apiRequest<DepartmentLeaveLimit[]>(
      `/departments/${departmentId}/leave-limits`,
      { method: 'PUT', body: { limits } },
    ),
  listHolidays: (query: ListQuery & { year?: number } = {}) =>
    apiRequest<PageResponse<HolidayItem>>(
      `/holidays${buildQueryString({ ...query })}`,
    ),
  addHoliday: (payload: { date: string; name: string }) =>
    apiRequest<HolidayItem>('/holidays', { method: 'POST', body: payload }),
  deleteHoliday: (id: number) =>
    apiRequest<null>(`/holidays/${id}`, { method: 'DELETE' }),
  myBalances: (year?: number) =>
    apiRequest<LeaveBalance[]>(
      `/leave-balances/my${buildQueryString({ year })}`,
    ),
  userBalances: (userId: number, year?: number) =>
    apiRequest<LeaveBalance[]>(
      `/leave-balances/${userId}${buildQueryString({ year })}`,
    ),
  adjustBalance: (userId: number, payload: AdjustLeaveBalancePayload) =>
    apiRequest<LeaveBalance[]>(`/leave-balances/${userId}/adjustments`, {
      method: 'POST',
      body: payload,
    }),
  preview: (payload: LeavePreviewPayload) =>
    apiRequest<LeavePreviewResult>('/leaves/preview', {
      method: 'POST',
      body: payload,
    }),
  apply: (payload: ApplyLeavePayload) =>
    apiRequest<LeaveItem>('/leaves', { method: 'POST', body: payload }),
  listMy: (query: LeaveQuery = {}) =>
    apiRequest<PageResponse<LeaveItem>>(
      `/leaves/my${buildQueryString({ ...query })}`,
    ),
  listTeam: (query: LeaveQuery = {}) =>
    apiRequest<PageResponse<LeaveItem>>(
      `/leaves${buildQueryString({ ...query })}`,
    ),
  get: (id: number) => apiRequest<LeaveDetail>(`/leaves/${id}`),
  cancel: (id: number) =>
    apiRequest<LeaveItem>(`/leaves/${id}/cancel`, { method: 'PATCH' }),
  approve: (id: number, note?: string) =>
    apiRequest<LeaveItem>(`/leaves/${id}/approve`, {
      method: 'PATCH',
      body: note ? { note } : undefined,
    }),
  reject: (id: number, note: string) =>
    apiRequest<LeaveItem>(`/leaves/${id}/reject`, {
      method: 'PATCH',
      body: { note },
    }),
  calendar: (from?: string, to?: string) =>
    apiRequest<LeaveCalendarEntry[]>(
      `/leaves/calendar${buildQueryString({ from, to })}`,
    ),
};

// ---------- Chat ----------
export const chatApi = {
  list: (query: ChatQuery = {}) =>
    apiRequest<PageResponse<ChatItem>>(
      `/chats${buildQueryString({ ...query })}`,
    ),
  unreadCount: () => apiRequest<ChatUnreadCount>('/chats/unread-count'),
  people: (query: ListQuery = {}) =>
    apiRequest<PageResponse<ChatPerson>>(
      `/chats/users${buildQueryString({ ...query })}`,
    ),
  presence: (userIds: number[]) =>
    apiRequest<ChatPresence[]>(`/chats/presence?userIds=${userIds.join(',')}`),
  openDirect: (userId: number) =>
    apiRequest<ChatItem>('/chats/direct', { method: 'POST', body: { userId } }),
  createGroup: (payload: { name: string; userIds: number[] }) =>
    apiRequest<ChatItem>('/chats/groups', { method: 'POST', body: payload }),
  ofProject: (projectId: number) =>
    apiRequest<ChatItem>(`/projects/${projectId}/chat`),
  get: (id: number) => apiRequest<ChatItem>(`/chats/${id}`),
  rename: (id: number, name: string) =>
    apiRequest<ChatItem>(`/chats/${id}`, { method: 'PUT', body: { name } }),
  members: (id: number, query: ListQuery = {}) =>
    apiRequest<PageResponse<ChatMember>>(
      `/chats/${id}/members${buildQueryString({ ...query })}`,
    ),
  addMembers: (id: number, userIds: number[]) =>
    apiRequest<ChatItem>(`/chats/${id}/members`, {
      method: 'POST',
      body: { userIds },
    }),
  removeMember: (id: number, userId: number) =>
    apiRequest<null>(`/chats/${id}/members/${userId}`, { method: 'DELETE' }),
  messages: (
    id: number,
    query: { before?: number; after?: number; limit?: number } = {},
  ) =>
    apiRequest<ChatMessagePage>(
      `/chats/${id}/messages${buildQueryString({ ...query })}`,
    ),
  send: (id: number, payload: ChatMessagePayload & { replyToId?: number }) =>
    apiRequest<ChatMessage>(`/chats/${id}/messages`, {
      method: 'POST',
      body: payload,
    }),
  markRead: (id: number, messageId: number) =>
    apiRequest<null>(`/chats/${id}/read`, {
      method: 'PATCH',
      body: { messageId },
    }),
  message: (messageId: number) =>
    apiRequest<ChatMessage>(`/chat-messages/${messageId}`),
  editMessage: (messageId: number, payload: ChatMessagePayload) =>
    apiRequest<ChatMessage>(`/chat-messages/${messageId}`, {
      method: 'PUT',
      body: payload,
    }),
  deleteMessage: (messageId: number, target: 'ME' | 'EVERYONE') =>
    apiRequest<null>(`/chat-messages/${messageId}?for=${target}`, {
      method: 'DELETE',
    }),
};
