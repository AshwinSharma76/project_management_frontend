export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  errors: Record<string, string> | null;
  requestId: string;
  timestamp: string;
}

export interface PageResponse<T> {
  items: T[];
  page: number;
  size: number;
  totalItems: number;
  totalPages: number;
}

export interface ListQuery {
  page?: number;
  size?: number;
  search?: string;
  sort?: string;
}

export interface UserRef {
  id: number;
  fullName: string;
  username: string | null; // null for the administrator, who is shown by name only
}

export interface IdNameRef {
  id: number;
  name: string;
}

export interface RoleRef {
  id: number;
  name: string;
  level: number;
}

// ---------- Auth ----------
export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
}

export interface CurrentUser {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: string;
  level: number;
  department: IdNameRef | null;
  manager: UserRef | null;
  permissions: string[];
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface ForgotPasswordPayload {
  email: string;
}

export interface ResetPasswordPayload {
  email: string;
  otp: string;
  newPassword: string;
}

// ---------- Users ----------
export interface UserItem {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: RoleRef;
  department: IdNameRef | null;
  manager: UserRef | null;
  joiningDate: string | null;
  shift: IdNameRef | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface UserQuery extends ListQuery {
  roleId?: number;
  active?: boolean;
  departmentId?: number;
}

export interface CreateUserPayload {
  fullName: string;
  username: string;
  email: string;
  password: string;
  roleId: number;
  departmentId?: number | null;
  managerId?: number | null;
  joiningDate?: string | null;
  shiftId?: number | null;
}

export interface UpdateUserPayload {
  fullName: string;
  username: string;
  email: string;
}

export interface UpdateUserEmploymentPayload {
  departmentId?: number | null;
  managerId?: number | null;
  joiningDate?: string | null;
  shiftId?: number | null;
}

export interface ProfileProject {
  id: number;
  name: string;
  status: ProjectStatus;
  startDate: string | null;
  endDate: string | null;
  owner: UserRef;
  myRole: ProjectRole | null;
  openTasks: number | null; // null without TASK_VIEW
}

export interface MyProfile {
  id: number;
  fullName: string;
  username: string;
  email: string;
  role: RoleRef;
  department: IdNameRef | null;
  manager: UserRef | null;
  joiningDate: string | null;
  shift:
    | (IdNameRef & {
        startTime: string;
        endTime: string;
        graceMinutes: number;
        breakMinutes: number;
      })
    | null;
  team: UserRef[];
  projects: ProfileProject[];
  createdAt: string;
}

export interface UserAccessPermission extends PermissionItem {
  fromRole: boolean;
  custom: boolean | null; // true = given, false = taken, null = follows the role
  allowed: boolean;
}

export interface UserAccess {
  userId: number;
  role: RoleRef;
  permissions: UserAccessPermission[];
}

/** Open work of a user, which somebody else should take over. */
export interface UserHandover {
  nothingLeft: boolean;
  openTasks: number; // all of them; `tasks` holds the 100 most urgent
  tasks: Array<{
    id: number;
    title: string;
    projectId: number;
    projectName: string;
    status: TaskStatus;
    dueDate: string | null;
  }>;
  projects: Array<IdNameRef & { status: ProjectStatus }>;
  team: UserRef[];
}

/** User ids. A part that is left out stays with the user. */
export interface HandoverPayload {
  tasksTo?: number;
  projectsTo?: number;
  teamTo?: number;
}

export interface UserAccessPayload {
  given: number[];
  taken: number[];
}

// ---------- Roles & Permissions ----------
export interface RoleItem {
  id: number;
  name: string;
  description: string | null;
  level: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RoleQuery extends ListQuery {
  active?: boolean;
}

export interface RolePayload {
  name: string;
  description?: string | null;
  level: number;
}

export interface PermissionItem {
  id: number;
  code: string;
  module: string;
  description: string;
}

export type GroupedPermissions = Record<string, PermissionItem[]>;

// ---------- Projects & Team ----------
export type ProjectStatus = 'PLANNED' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED';
export type ProjectRole = 'OWNER' | 'LEAD' | 'MEMBER' | 'VIEWER';
export type TeamProjectRole = 'LEAD' | 'MEMBER' | 'VIEWER';

export interface ProjectItem {
  id: number;
  name: string;
  description: string | null;
  owner: UserRef;
  startDate: string | null;
  endDate: string | null;
  status: ProjectStatus;
  archived: boolean;
  myRole: ProjectRole | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectQuery extends ListQuery {
  status?: ProjectStatus;
  ownerId?: number;
  archived?: boolean;
}

export interface ProjectPayload {
  name: string;
  description?: string | null;
  ownerId?: number;
  startDate?: string | null;
  endDate?: string | null;
  status?: ProjectStatus;
}

export interface CopyProjectPayload {
  name: string;
  ownerId?: number;
  startDate?: string | null;
  includeMembers?: boolean;
  includeTasks?: boolean;
}

export interface CopyProjectResult {
  project: ProjectItem;
  milestones: number;
  tasks: number;
  members: number;
  skippedMembers: UserRef[];
}

export interface ProjectMember {
  userId: number;
  fullName: string;
  username: string | null;
  role: string;
  projectRole: TeamProjectRole;
  active: boolean;
  addedAt: string;
}

export interface AddProjectMembersPayload {
  userIds: number[];
  role?: TeamProjectRole;
}

// ---------- Milestones ----------
export interface MilestoneItem {
  id: number;
  projectId: number;
  name: string;
  description: string | null;
  dueDate: string | null;
  completed: boolean;
  completedAt: string | null;
  overdue: boolean;
  totalTasks: number;
  doneTasks: number;
  createdAt: string;
  updatedAt: string;
}

export interface MilestoneQuery extends ListQuery {
  completed?: boolean;
}

export interface MilestonePayload {
  name: string;
  description?: string | null;
  dueDate?: string | null;
}

// ---------- Tasks ----------
export type TaskStatus = 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';

export interface TaskItem {
  id: number;
  project: IdNameRef;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  assignee: UserRef | null;
  createdBy: UserRef;
  dueDate: string | null;
  milestone: IdNameRef | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskQuery extends ListQuery {
  status?: TaskStatus;
  priority?: TaskPriority;
  assigneeId?: number;
  milestoneId?: number;
}

export interface TaskPayload {
  title: string;
  description?: string | null;
  priority?: TaskPriority;
  assigneeId?: number | null;
  dueDate?: string | null;
  milestoneId?: number | null;
}

// ---------- Comments ----------
export interface CommentItem {
  id: number;
  text: string | null;
  author: UserRef;
  mentions: UserRef[];
  parentId: number | null;
  deleted: boolean;
  editedAt: string | null;
  createdAt: string;
  replies: CommentItem[];
}

export interface CommentPayload {
  text: string;
  parentId?: number;
  mentionedUserIds?: number[];
}

// ---------- Dashboard & Summary ----------
export interface TaskCounts {
  total: number;
  open: number;
  overdue: number;
  dueSoon: number;
  byStatus: Record<TaskStatus, number>;
}

export interface DashboardData {
  projects: {
    total: number;
    byStatus: Record<ProjectStatus, number>;
  } | null;
  tasks: TaskCounts | null;
  myTasks: TaskCounts | null;
  // null = not for this user, missing = server does not send it yet
  attendanceToday?: AttendanceToday | null;
  pendingApprovals?: PendingApprovals | null;
}

export interface AttendanceToday {
  date: string;
  holiday: string | null;
  total: number;
  notRecorded: number; // nothing entered yet, these users are not absent
  fromHome: number;
  late: number;
  byStatus: Record<Exclude<CalendarDayStatus, null>, number>;
}

export interface PendingApprovals {
  total: number;
  leave: number | null;
  corrections: number | null;
}

export interface WorkloadItem {
  assignee: UserRef | null;
  total: number;
  open: number;
  overdue: number;
}

export interface ProjectSummary {
  id: number;
  name: string;
  status: ProjectStatus;
  endDate: string | null;
  archived: boolean;
  progressPercent: number;
  tasks: TaskCounts;
  workload: WorkloadItem[];
}

// ---------- Activity ----------
export interface ActivityChange {
  field: string;
  from: string | null;
  to: string | null;
}

export interface ActivityItem {
  id: number;
  type: string;
  actor: UserRef;
  task: { id: number; title: string } | null;
  changes: ActivityChange[];
  createdAt: string;
}

export interface ActivityQuery extends ListQuery {
  type?: string;
}

// ---------- Notifications ----------
export type NotificationType =
  | 'TASK_ASSIGNED'
  | 'TASK_DUE_SOON'
  | 'TASK_OVERDUE'
  | 'TEAM_TASK_OVERDUE'
  | 'COMMENT_MENTION'
  | 'COMMENT_REPLY'
  | 'COMMENT_ADDED'
  | 'LEAVE_REQUESTED'
  | 'LEAVE_APPROVED'
  | 'LEAVE_REJECTED'
  | 'LEAVE_CANCELLED'
  | 'CORRECTION_REQUESTED'
  | 'CORRECTION_APPROVED'
  | 'CORRECTION_REJECTED'
  | 'CHAT_MENTION';

export interface NotificationItem {
  id: number;
  type: NotificationType;
  actor: UserRef | null;
  task: {
    id: number;
    title: string;
    dueDate: string | null;
    assignee?: UserRef | null;
  } | null;
  project: IdNameRef | null;
  commentId: number | null;
  leave: {
    id: number;
    leaveType: string;
    startDate: string;
    endDate: string;
    status: string;
  } | null;
  correction: {
    id: number;
    date: string;
    status: string;
  } | null;
  // Missing on servers without chat. The name is null in a direct chat.
  chat?: {
    id: number;
    type: ChatType;
    name: string | null;
    messageId: number;
    text: string | null;
  } | null;
  read: boolean;
  createdAt: string;
}

export interface NotificationQuery extends ListQuery {
  unreadOnly?: boolean;
  type?: NotificationType;
}

export interface NotificationPreference {
  type: NotificationType;
  inApp: boolean;
  email: boolean;
}

export interface NotificationPreferencesData {
  emailAvailable: boolean;
  taskReminderDays?: number; // 0-30 days before the due date, 0 = on the day
  preferences: NotificationPreference[];
}

// ---------- Attendance, Corrections & Shifts ----------
export type WorkMode = 'OFFICE' | 'HOME';
export type CorrectionStatus =
  'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type AttendanceDayStatus =
  'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE' | 'HOLIDAY';
export type CalendarDayStatus =
  'PRESENT' | 'HALF_DAY' | 'LEAVE' | 'HOLIDAY' | 'WEEKEND' | 'ABSENT' | null;

export interface AttendanceShiftRef {
  name: string;
  startAt: string;
  endAt: string;
}

export interface AttendanceBreak {
  startAt: string;
  endAt: string;
}

// Optional fields are missing on servers that do not support them yet.
export interface AttendanceRecord {
  id: number;
  user: UserRef;
  date: string;
  status?: AttendanceDayStatus;
  checkInAt: string | null;
  checkOutAt: string | null;
  workedMinutes: number | null;
  breakMinutes?: number;
  breaks?: AttendanceBreak[];
  workMode: WorkMode | null;
  shift: AttendanceShiftRef | null;
  lateMinutes: number;
  overtimeMinutes: number;
  correctedBy: UserRef | null;
}

export interface AttendanceMyMonth {
  month: string;
  daysPresent: number; // half days included
  halfDays?: number;
  daysFromHome: number;
  daysLate: number;
  workedMinutes: number;
  breakMinutes?: number;
  overtimeMinutes: number;
  days: AttendanceRecord[];
}

export interface CalendarDay {
  date: string;
  status: CalendarDayStatus;
  otherHalf?: 'LEAVE' | 'ABSENT' | null; // only on a HALF_DAY
  holiday: string | null;
  leave: Array<{
    id?: number;
    leaveType?: string;
    halfDay?: HalfDayOption | null;
    status?: string;
  }>;
  checkInAt: string | null;
  checkOutAt: string | null;
  breakMinutes?: number;
  workMode: WorkMode | null;
  lateMinutes: number;
  overtimeMinutes: number;
}

export interface AttendanceCalendar {
  month: string;
  user: UserRef;
  totals: Record<Exclude<CalendarDayStatus, null>, number>;
  days: CalendarDay[];
}

export interface AttendanceQuery extends ListQuery {
  from?: string;
  to?: string;
  userId?: number;
  workMode?: WorkMode;
  status?: AttendanceDayStatus;
  late?: boolean;
}

/** One user on one day. `status` is null while nothing is recorded yet. */
export interface AttendanceDayEntry {
  user: UserRef;
  status: CalendarDayStatus;
  otherHalf: 'LEAVE' | 'ABSENT' | null;
  leave: Array<{
    id: number;
    leaveType: string;
    halfDay: HalfDayOption | null;
  }>;
  checkInAt: string | null;
  checkOutAt: string | null;
  workMode: WorkMode | null;
  lateMinutes: number;
}

export interface AttendanceDayQuery extends ListQuery {
  date?: string;
  status?: Exclude<CalendarDayStatus, null>;
  notRecorded?: boolean;
  departmentId?: number;
}

/** Replaces the whole day. Without `status` the manual entry is taken back. */
export interface AttendanceDayPayload {
  userId: number;
  date: string;
  status?: AttendanceDayStatus;
  workMode?: WorkMode;
  checkInAt?: string;
  checkOutAt?: string;
  breaks?: AttendanceBreak[];
}

export interface AttendanceUploadResult {
  month: string;
  usersInSheet: number;
  usersChanged: number;
  daysChanged: number;
}

export interface AttendanceCorrection {
  id: number;
  user: UserRef;
  date: string;
  checkInAt: string | null;
  checkOutAt: string | null;
  breaks?: AttendanceBreak[] | null;
  workMode: WorkMode | null;
  oldCheckInAt: string | null;
  oldCheckOutAt: string | null;
  oldBreakMinutes?: number | null;
  reason: string;
  status: CorrectionStatus;
  decidedBy: UserRef | null;
  decidedAt: string | null;
  decisionNote: string | null;
  createdAt: string;
}

export interface CreateCorrectionPayload {
  date: string;
  checkInAt?: string;
  checkOutAt?: string;
  breaks?: AttendanceBreak[]; // left out = keep, [] = no break
  workMode?: WorkMode;
  reason: string;
}

export interface CorrectionQuery extends ListQuery {
  status?: CorrectionStatus;
  userId?: number;
}

export interface ShiftItem {
  id: number;
  name: string;
  startTime: string;
  endTime: string;
  endsNextDay: boolean;
  graceMinutes: number;
  breakMinutes?: number;
  halfDayBefore?: string | null;
  defaultShift: boolean;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ShiftPayload {
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  breakMinutes?: number;
  halfDayBefore?: string;
}

export interface ShiftQuery extends ListQuery {
  active?: boolean;
}

// ---------- Departments ----------
export interface DepartmentItem {
  id: number;
  name: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentQuery extends ListQuery {
  active?: boolean;
}

// ---------- Leave Settings & Leave ----------
export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';
export type HalfDayOption = 'FIRST_HALF' | 'SECOND_HALF';

export interface LeaveTypeRef {
  id: number;
  name: string;
  paid: boolean;
}

export interface LeaveTypeItem {
  id: number;
  name: string;
  paid: boolean;
  daysPerYear: number | null;
  backdateDays: number;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveTypePayload {
  name: string;
  paid: boolean;
  daysPerYear?: number | null;
  backdateDays?: number;
  active?: boolean;
}

export interface DepartmentLeaveLimit {
  leaveType: LeaveTypeRef;
  allowed: boolean;
  daysPerYear: number | null;
  isDefault: boolean;
}

export interface HolidayItem {
  id: number;
  date: string;
  name: string;
}

export interface LeaveBalance {
  leaveType: LeaveTypeRef;
  year: number;
  allowed: boolean;
  entitled: number | null;
  adjusted: number;
  used: number;
  pending: number;
  remaining: number | null;
}

export interface LeavePreviewPayload {
  leaveTypeId: number;
  startDate: string;
  endDate: string;
  halfDay?: HalfDayOption | null;
}

export interface LeavePreviewResult {
  days: number;
  skipped: Array<{ date: string; reason: string }>;
  balances: Array<{
    year: number;
    days: number;
    before: number | null;
    after: number | null;
  }>;
}

export interface ApplyLeavePayload extends LeavePreviewPayload {
  reason: string;
}

export interface LeaveItem {
  id: number;
  user: UserRef;
  leaveType: LeaveTypeRef;
  startDate: string;
  endDate: string;
  halfDay: HalfDayOption | null;
  days: number;
  reason: string;
  status: LeaveStatus;
  decidedBy: UserRef | null;
  decidedAt: string | null;
  decisionNote: string | null;
  cancelledBy: UserRef | null;
  cancelledAt: string | null;
  createdAt: string;
}

export interface LeaveDetail {
  leave: LeaveItem;
  canDecide: boolean;
  colleaguesAway: Array<{
    user: UserRef;
    startDate: string;
    endDate: string;
    halfDay: HalfDayOption | null;
    status: LeaveStatus;
  }>;
  tasksDue: Array<{
    id: number;
    title: string;
    dueDate: string;
    status?: TaskStatus;
    project?: IdNameRef;
  }>;
}

export interface LeaveQuery extends ListQuery {
  status?: LeaveStatus;
  userId?: number;
  departmentId?: number;
  from?: string;
  to?: string;
  leaveTypeId?: number;
}

export interface LeaveCalendarEntry {
  user: UserRef;
  startDate: string;
  endDate: string;
  halfDay: HalfDayOption | null;
  status: LeaveStatus;
}

export interface AdjustLeaveBalancePayload {
  leaveTypeId: number;
  days: number;
  year?: number;
  reason: string;
}

// ---------- Heartbeat ----------
export interface HeartbeatData {
  status: 'UP' | 'DOWN';
  environment: string;
  database: 'UP' | 'DOWN';
  uptimeSeconds: number;
}

// ---------- Chat ----------
export type ChatType = 'DIRECT' | 'GROUP' | 'PROJECT';

export interface ChatItem {
  id: number;
  type: ChatType;
  name: string;
  partner: UserRef | null; // only in a direct chat
  partnerOnline: boolean;
  partnerLastSeenAt: string | null;
  projectId: number | null;
  groupAdmin: boolean;
  canWrite: boolean;
  unreadCount: number; // the server stops counting at 100
  lastMessage: {
    id: number;
    author: UserRef;
    text: string | null;
    deleted: boolean;
    createdAt: string;
  } | null;
}

export interface ChatQuery extends ListQuery {
  type?: ChatType;
}

export interface ChatUnreadCount {
  chats: number;
  messages: number;
}

export interface ChatPresence {
  userId: number;
  online: boolean;
  lastSeenAt: string | null;
}

export interface ChatPerson extends UserRef {
  online: boolean;
  lastSeenAt: string | null;
}

export interface ChatMember {
  user: UserRef;
  admin: boolean;
  online: boolean;
  lastSeenAt: string | null;
}

export interface ChatMessage {
  id: number;
  chatId: number;
  author: UserRef;
  text: string | null;
  mentions: UserRef[];
  mentionAll: boolean;
  replyTo: {
    id: number;
    author: UserRef;
    text: string | null;
    deleted: boolean;
  } | null;
  createdAt: string;
  editedAt: string | null;
  deleted: boolean;
  deletedByOther: boolean;
  canEdit: boolean;
  canDeleteForEveryone: boolean;
}

export interface ChatMessagePage {
  items: ChatMessage[]; // oldest first
  hasMore: boolean;
}

export interface ChatMessagePayload {
  text: string;
  mentionedUserIds?: number[];
  mentionAll?: boolean;
}

// ---------- Live SSE ----------
export type LiveResource =
  | 'PROJECT'
  | 'PROJECT_MEMBER'
  | 'TASK'
  | 'MILESTONE'
  | 'COMMENT'
  | 'NOTIFICATION'
  | 'USER'
  | 'ROLE'
  | 'DEPARTMENT'
  | 'LEAVE_TYPE'
  | 'LEAVE_LIMIT'
  | 'HOLIDAY'
  | 'LEAVE'
  | 'ATTENDANCE'
  | 'ATTENDANCE_CORRECTION'
  | 'SHIFT'
  | 'CHAT'
  | 'CHAT_MESSAGE'
  | 'PRESENCE';

export type LiveEvent =
  | { type: 'ready' }
  | {
      type: 'change';
      resource: LiveResource;
      id: number | null;
      projectId: number | null;
    };
