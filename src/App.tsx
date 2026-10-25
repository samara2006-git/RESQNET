import { SessionProvider, useSession } from '@/lib/session';
import PortalSelector from '@/components/PortalSelector';
import CitizenPortal from '@/portals/CitizenPortal';
import RescueTeamPortal from '@/portals/RescueTeamPortal';
import GovernmentPortal from '@/portals/GovernmentPortal';

function AppContent() {
  const { session } = useSession();

  if (!session) return <PortalSelector />;

  switch (session.portal_role) {
    case 'CITIZEN':
      return <CitizenPortal />;
    case 'RESCUE_TEAM':
      return <RescueTeamPortal />;
    case 'GOVERNMENT_AUTHORITY':
      return <GovernmentPortal />;
    default:
      return <PortalSelector />;
  }
}

export default function App() {
  return (
    <SessionProvider>
      <AppContent />
    </SessionProvider>
  );
}
