import { createContext, useContext, useState, useCallback, type ReactNode } from 'react';
import type { PortalRole, DemoSession } from '@/lib/types';

interface SessionContextValue {
  session: DemoSession | null;
  setPortal: (role: PortalRole, actorId?: string, teamId?: string) => void;
  clearSession: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<DemoSession | null>(null);

  const setPortal = useCallback(
    (role: PortalRole, actorId?: string, teamId?: string) => {
      const id =
        actorId ||
        (role === 'CITIZEN'
          ? 'DEMO-CITIZEN-01'
          : role === 'GOVERNMENT_AUTHORITY'
            ? 'DEMO-AUTHORITY-01'
            : 'RESCUE-R1');
      setSession({
        session_id: crypto.randomUUID(),
        portal_role: role,
        actor_id: id,
        team_id: teamId,
      });
    },
    [],
  );

  const clearSession = useCallback(() => setSession(null), []);

  return (
    <SessionContext.Provider value={{ session, setPortal, clearSession }}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession must be used within SessionProvider');
  return ctx;
}
