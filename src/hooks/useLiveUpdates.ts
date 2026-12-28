import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { emitChatEvent } from '@/features/chat/chatEvents';
import { refreshPresence } from '@/features/chat/chatCache';
import { startLiveUpdates, type LiveConnectionState } from '@/services/live';
import type { LiveEvent, LiveResource } from '@/types/api';

// Everything that is shown on the "My profile" page
const PROFILE_RESOURCES: LiveResource[] = [
  'PROJECT',
  'PROJECT_MEMBER',
  'TASK',
  'USER',
  'ROLE',
  'DEPARTMENT',
  'SHIFT',
];

function invalidateForResource(
  queryClient: ReturnType<typeof useQueryClient>,
  resource: LiveResource,
  id: number | null,
  projectId: number | null,
  currentUserId: number | undefined,
  refreshMe: () => Promise<unknown>,
): void {
  if (PROFILE_RESOURCES.includes(resource)) {
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
  }
  switch (resource) {
    case 'PROJECT':
    case 'PROJECT_MEMBER':
      void queryClient.invalidateQueries({ queryKey: ['projects'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      // Who can read or write a project chat depends on the project
      void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
      void queryClient.invalidateQueries({ queryKey: ['chats', 'detail'] });
      if (id || projectId) {
        const pid = projectId ?? id;
        void queryClient.invalidateQueries({ queryKey: ['project', pid] });
        void queryClient.invalidateQueries({
          queryKey: ['project-members', pid],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-summary', pid],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-activity', pid],
        });
      }
      break;
    case 'TASK':
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['tasks', 'my'] });
      if (projectId) {
        void queryClient.invalidateQueries({
          queryKey: ['project-tasks', projectId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-summary', projectId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-activity', projectId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['milestones', projectId],
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['project-tasks'] });
        void queryClient.invalidateQueries({ queryKey: ['project-summary'] });
      }
      if (id) {
        void queryClient.invalidateQueries({ queryKey: ['task', id] });
        void queryClient.invalidateQueries({ queryKey: ['task-activity', id] });
      }
      break;
    case 'MILESTONE':
      if (projectId) {
        void queryClient.invalidateQueries({
          queryKey: ['milestones', projectId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-tasks', projectId],
        });
        void queryClient.invalidateQueries({
          queryKey: ['project-activity', projectId],
        });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['milestones'] });
      }
      break;
    case 'COMMENT':
      if (id) {
        void queryClient.invalidateQueries({ queryKey: ['comments', id] });
        void queryClient.invalidateQueries({ queryKey: ['task-activity', id] });
      } else {
        void queryClient.invalidateQueries({ queryKey: ['comments'] });
      }
      if (projectId) {
        void queryClient.invalidateQueries({
          queryKey: ['project-activity', projectId],
        });
      }
      break;
    case 'NOTIFICATION':
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      break;
    case 'USER':
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      if (!id || id === currentUserId) {
        void refreshMe();
      }
      break;
    case 'ROLE':
      void queryClient.invalidateQueries({ queryKey: ['roles'] });
      void queryClient.invalidateQueries({ queryKey: ['users'] });
      void refreshMe();
      break;
    case 'DEPARTMENT':
    case 'LEAVE_TYPE':
    case 'LEAVE_LIMIT':
      void queryClient.invalidateQueries({ queryKey: ['departments'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-types'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-limits'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      break;
    case 'HOLIDAY':
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['holidays'] });
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      break;
    case 'LEAVE':
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['leaves'] });
      void queryClient.invalidateQueries({ queryKey: ['leave-balances'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      break;
    case 'ATTENDANCE':
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      break;
    case 'ATTENDANCE_CORRECTION':
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['corrections'] });
      void queryClient.invalidateQueries({ queryKey: ['attendance'] });
      break;
    case 'SHIFT':
      void queryClient.invalidateQueries({ queryKey: ['shifts'] });
      break;
    case 'CHAT':
      void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
      void queryClient.invalidateQueries({
        queryKey: ['chats', 'unread-count'],
      });
      if (id) {
        void queryClient.invalidateQueries({
          queryKey: ['chats', 'detail', id],
        });
        void queryClient.invalidateQueries({
          queryKey: ['chats', 'members', id],
        });
        emitChatEvent({ type: 'chat', id });
      }
      break;
    case 'CHAT_MESSAGE':
      void queryClient.invalidateQueries({ queryKey: ['chats', 'list'] });
      if (id) emitChatEvent({ type: 'message', id });
      break;
    case 'PRESENCE':
      // Handled for the whole batch in one request
      break;
  }
}

export function useLiveUpdates(): LiveConnectionState {
  const { isAuthenticated, user, refreshMe } = useAuth();
  const queryClient = useQueryClient();
  const [state, setState] = useState<LiveConnectionState>('offline');
  const pendingEvents = useRef<LiveEvent[]>([]);
  const flushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hasConnectedOnce = useRef(false);

  useEffect(() => {
    if (!isAuthenticated) {
      hasConnectedOnce.current = false;
      return;
    }

    const flush = () => {
      flushTimer.current = null;
      const batch = pendingEvents.current.splice(
        0,
        pendingEvents.current.length,
      );
      if (batch.length === 0) return;

      const sawReady = batch.some((ev) => ev.type === 'ready');
      if (sawReady) {
        if (hasConnectedOnce.current) {
          void queryClient.invalidateQueries();
          emitChatEvent({ type: 'ready' });
          return;
        } else {
          hasConnectedOnce.current = true;
          void queryClient.invalidateQueries({
            queryKey: ['notifications', 'unread-count'],
          });
          // Messages can arrive between loading the page and connecting
          void queryClient.invalidateQueries({ queryKey: ['chats'] });
          emitChatEvent({ type: 'ready' });
        }
      }

      const onlineChanged = batch.flatMap((ev) =>
        ev.type === 'change' && ev.resource === 'PRESENCE' && ev.id
          ? [ev.id]
          : [],
      );
      if (onlineChanged.length > 0) {
        void refreshPresence(queryClient, onlineChanged);
      }

      const seen = new Set<string>();
      for (const ev of batch) {
        if (ev.type !== 'change') continue;
        const key = `${ev.resource}:${ev.id ?? '*'}:${ev.projectId ?? '*'}`;
        if (seen.has(key)) continue;
        seen.add(key);
        invalidateForResource(
          queryClient,
          ev.resource,
          ev.id,
          ev.projectId,
          user?.id,
          refreshMe,
        );
      }
    };

    const stop = startLiveUpdates({
      onStateChange: setState,
      onEvent: (event) => {
        pendingEvents.current.push(event);
        if (!flushTimer.current) {
          flushTimer.current = setTimeout(flush, 300);
        }
      },
    });

    return () => {
      stop();
      if (flushTimer.current) {
        clearTimeout(flushTimer.current);
        flushTimer.current = null;
      }
    };
  }, [isAuthenticated, queryClient, refreshMe, user?.id]);

  // Fallback polling when server refuses SSE streams (503 / 429)
  useEffect(() => {
    if (state !== 'polling' || !isAuthenticated) return;
    const interval = setInterval(() => {
      void queryClient.invalidateQueries({
        queryKey: ['notifications', 'unread-count'],
      });
      void queryClient.invalidateQueries({ queryKey: ['chats'] });
      emitChatEvent({ type: 'ready' });
    }, 60000);
    return () => clearInterval(interval);
  }, [state, isAuthenticated, queryClient]);

  return isAuthenticated ? state : 'offline';
}
