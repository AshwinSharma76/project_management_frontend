import type { CurrentUser, ProjectItem, TaskItem } from '@/types/api';

export const PERMISSIONS = {
  USER_VIEW: 'USER_VIEW',
  USER_CREATE: 'USER_CREATE',
  USER_UPDATE: 'USER_UPDATE',
  USER_STATUS: 'USER_STATUS',
  USER_ACCESS_MANAGE: 'USER_ACCESS_MANAGE',
  ROLE_VIEW: 'ROLE_VIEW',
  ROLE_CREATE: 'ROLE_CREATE',
  ROLE_UPDATE: 'ROLE_UPDATE',
  ROLE_STATUS: 'ROLE_STATUS',
  ROLE_DELETE: 'ROLE_DELETE',
  ROLE_PERMISSION_MANAGE: 'ROLE_PERMISSION_MANAGE',
  PROJECT_VIEW: 'PROJECT_VIEW',
  PROJECT_VIEW_ALL: 'PROJECT_VIEW_ALL',
  PROJECT_CREATE: 'PROJECT_CREATE',
  PROJECT_UPDATE: 'PROJECT_UPDATE',
  PROJECT_ARCHIVE: 'PROJECT_ARCHIVE',
  PROJECT_MEMBER_MANAGE: 'PROJECT_MEMBER_MANAGE',
  TASK_VIEW: 'TASK_VIEW',
  TASK_CREATE: 'TASK_CREATE',
  TASK_UPDATE: 'TASK_UPDATE',
  TASK_STATUS: 'TASK_STATUS',
  TASK_COMMENT: 'TASK_COMMENT',
  ATTENDANCE_VIEW: 'ATTENDANCE_VIEW',
  ATTENDANCE_MANAGE: 'ATTENDANCE_MANAGE',
  ATTENDANCE_APPROVE: 'ATTENDANCE_APPROVE',
  LEAVE_APPROVE: 'LEAVE_APPROVE',
  LEAVE_POLICY_MANAGE: 'LEAVE_POLICY_MANAGE',
  DEPARTMENT_MANAGE: 'DEPARTMENT_MANAGE',
} as const;

export function hasPermission(
  user: CurrentUser | null,
  permission: string,
): boolean {
  return Boolean(user?.permissions.includes(permission));
}

export function hasAnyPermission(
  user: CurrentUser | null,
  permissions: string[],
): boolean {
  if (!user) return false;
  return permissions.some((p) => user.permissions.includes(p));
}

export function isProjectOwnerOrAll(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project) return false;
  return (
    project.owner.id === user.id ||
    project.myRole === 'OWNER' ||
    hasPermission(user, PERMISSIONS.PROJECT_VIEW_ALL)
  );
}

export function canEditProject(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  return (
    hasPermission(user, PERMISSIONS.PROJECT_UPDATE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canArchiveProject(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project) return false;
  return (
    hasPermission(user, PERMISSIONS.PROJECT_ARCHIVE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canManageProjectTeam(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  return (
    hasPermission(user, PERMISSIONS.PROJECT_MEMBER_MANAGE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canManageMilestones(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  if (project.myRole === 'LEAD') return true;
  return (
    hasPermission(user, PERMISSIONS.PROJECT_UPDATE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canCreateTask(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  if (project.myRole === 'LEAD') return true;
  return (
    hasPermission(user, PERMISSIONS.TASK_CREATE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canUpdateTask(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  if (project.myRole === 'LEAD') return true;
  return (
    hasPermission(user, PERMISSIONS.TASK_UPDATE) &&
    isProjectOwnerOrAll(user, project)
  );
}

export function canChangeTaskStatus(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
  task: TaskItem | null | undefined,
): boolean {
  if (!user || !task) return false;
  if (project?.archived) return false;
  if (project?.myRole === 'LEAD') return true;
  if (project?.myRole === 'VIEWER') return false;
  if (!hasPermission(user, PERMISSIONS.TASK_STATUS)) return false;
  if (task.assignee?.id === user.id) return true;
  if (project && isProjectOwnerOrAll(user, project)) return true;
  return !project; // e.g., on /tasks/my where every task is assigned to user
}

export function canCommentOnProject(
  user: CurrentUser | null,
  project: ProjectItem | null | undefined,
): boolean {
  if (!user || !project || project.archived) return false;
  if (project.myRole === 'VIEWER') return false;
  return hasPermission(user, PERMISSIONS.TASK_COMMENT);
}
