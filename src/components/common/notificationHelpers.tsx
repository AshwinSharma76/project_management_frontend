import { CalendarClock, Clock, MessageSquare, Sparkles } from 'lucide-react';
import type { NotificationItem } from '@/types/api';

export function describeNotification(n: NotificationItem): {
  title: string;
  subtitle: string;
  href: string;
} {
  const actorName = n.actor?.fullName ?? 'System reminder';
  switch (n.type) {
    case 'TASK_ASSIGNED':
      return {
        title: `${actorName} assigned you a task`,
        subtitle: n.task?.title ?? n.project?.name ?? 'View task',
        href: n.project
          ? `/projects/${n.project.id}?taskId=${n.task?.id}`
          : '/tasks/my',
      };
    case 'TASK_DUE_SOON':
      return {
        title: 'Task due soon',
        subtitle: n.task?.title ?? 'Upcoming deadline',
        href: n.project
          ? `/projects/${n.project.id}?taskId=${n.task?.id}`
          : '/tasks/my',
      };
    case 'COMMENT_MENTION':
      return {
        title: `${actorName} mentioned you`,
        subtitle: n.task?.title ?? 'Open comment thread',
        href: n.project
          ? `/projects/${n.project.id}?taskId=${n.task?.id}`
          : '/notifications',
      };
    case 'COMMENT_REPLY':
      return {
        title: `${actorName} replied to your comment`,
        subtitle: n.task?.title ?? 'Open comment thread',
        href: n.project
          ? `/projects/${n.project.id}?taskId=${n.task?.id}`
          : '/notifications',
      };
    case 'COMMENT_ADDED':
      return {
        title: `${actorName} commented`,
        subtitle: n.task?.title ?? 'Open task',
        href: n.project
          ? `/projects/${n.project.id}?taskId=${n.task?.id}`
          : '/notifications',
      };
    case 'LEAVE_REQUESTED':
      return {
        title: `${actorName} requested leave`,
        subtitle: n.leave
          ? `${n.leave.leaveType} • ${n.leave.startDate}`
          : 'Review leave',
        href: '/leave?tab=approvals',
      };
    case 'LEAVE_APPROVED':
      return {
        title: `Leave approved by ${actorName}`,
        subtitle: n.leave
          ? `${n.leave.leaveType} • ${n.leave.startDate}`
          : 'View leave',
        href: '/leave',
      };
    case 'LEAVE_REJECTED':
      return {
        title: `Leave rejected by ${actorName}`,
        subtitle: n.leave
          ? `${n.leave.leaveType} • ${n.leave.startDate}`
          : 'View leave',
        href: '/leave',
      };
    case 'LEAVE_CANCELLED':
      return {
        title: `Leave cancelled by ${actorName}`,
        subtitle: n.leave
          ? `${n.leave.leaveType} • ${n.leave.startDate}`
          : 'View leave',
        href: '/leave',
      };
    case 'CORRECTION_REQUESTED':
      return {
        title: `${actorName} requested attendance correction`,
        subtitle: n.correction ? `Date: ${n.correction.date}` : 'Review request',
        href: '/attendance?tab=approvals',
      };
    case 'CORRECTION_APPROVED':
      return {
        title: 'Attendance correction approved',
        subtitle: n.correction ? `Date: ${n.correction.date}` : 'View attendance',
        href: '/attendance?tab=corrections',
      };
    case 'CORRECTION_REJECTED':
      return {
        title: 'Attendance correction rejected',
        subtitle: n.correction ? `Date: ${n.correction.date}` : 'View attendance',
        href: '/attendance?tab=corrections',
      };
    default:
      return {
        title: 'Notification',
        subtitle: actorName,
        href: '/notifications',
      };
  }
}

export function getNotificationIcon(type: NotificationItem['type']) {
  if (type.startsWith('COMMENT'))
    return <MessageSquare className="h-4 w-4 text-sky-500" />;
  if (type.startsWith('LEAVE'))
    return <CalendarClock className="h-4 w-4 text-cyan-500" />;
  if (type.startsWith('CORRECTION'))
    return <Clock className="h-4 w-4 text-amber-500" />;
  return <Sparkles className="h-4 w-4 text-brand-500" />;
}
