import { ShieldAlert, LifeBuoy, Landmark, ArrowRight } from 'lucide-react';
import { useSession } from '@/lib/session';
import type { PortalRole } from '@/lib/types';

export default function PortalSelector() {
  const { setPortal } = useSession();

  const portals: {
    role: PortalRole;
    label: string;
    desc: string;
    icon: typeof ShieldAlert;
    color: string;
    actorId: string;
  }[] = [
    {
      role: 'CITIZEN',
      label: 'Citizen',
      desc: 'Send SOS, report emergencies, track response',
      icon: ShieldAlert,
      color: 'border-red-600 bg-white hover:bg-red-50 text-red-700',
      actorId: 'DEMO-CITIZEN-01',
    },
    {
      role: 'RESCUE_TEAM',
      label: 'Rescue Team',
      desc: 'View assigned incidents, send field updates',
      icon: LifeBuoy,
      color: 'border-blue-600 bg-white hover:bg-blue-50 text-blue-700',
      actorId: 'RESCUE-R1',
    },
    {
      role: 'GOVERNMENT_AUTHORITY',
      label: 'Government Authority',
      desc: 'Command center, live map, AI decisions',
      icon: Landmark,
      color: 'border-slate-700 bg-white hover:bg-slate-50 text-slate-800',
      actorId: 'DEMO-AUTHORITY-01',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col items-center justify-center px-4">
      <div className="max-w-3xl w-full text-center">
        <div className="mb-2 flex items-center justify-center gap-2">
          <ShieldAlert className="w-10 h-10 text-red-600" strokeWidth={2} />
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">RESQNET</h1>
        </div>
        <p className="text-lg font-medium text-slate-600 mb-1">
          Intelligent Disaster Response &amp; Relief Coordination
        </p>
        <p className="text-sm text-slate-500 italic mb-10">
          &ldquo;When Every Minute Changes the Answer.&rdquo;
        </p>

        <div className="space-y-4">
          {portals.map((p) => {
            const Icon = p.icon;
            return (
              <button
                key={p.role}
                onClick={() => setPortal(p.role, p.actorId)}
                className={`w-full flex items-center gap-4 p-5 border-2 rounded-lg transition-colors text-left ${p.color}`}
              >
                <Icon className="w-8 h-8 flex-shrink-0" strokeWidth={2} />
                <div className="flex-1">
                  <div className="text-xl font-bold">{p.label}</div>
                  <div className="text-sm opacity-80">{p.desc}</div>
                </div>
                <ArrowRight className="w-6 h-6 opacity-50" />
              </button>
            );
          })}
        </div>

        <p className="mt-8 text-xs text-slate-400">
          No account required. Select a portal to enter directly.
        </p>
      </div>
    </div>
  );
}
