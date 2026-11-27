import { useState } from 'react';
import { Check, Copy, Link2, Users, X } from 'lucide-react';
import type { Personnel } from '../types';
import { buildShareUrl } from '../utils/formatters';

interface ShareModalProps {
  personnel: Personnel[];
  onClose: () => void;
}

export function ShareModal({ personnel, onClose }: ShareModalProps) {
  const members = personnel.filter((p) => !p.isCoordinator);
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || '');
  const [copiedGroup, setCopiedGroup] = useState(false);
  const [copiedPersonal, setCopiedPersonal] = useState(false);
  const [copiedInvite, setCopiedInvite] = useState(false);

  const groupUrl = buildShareUrl();
  const personalUrl = buildShareUrl(selectedMemberId);
  const selectedMember = members.find((m) => m.id === selectedMemberId);

  const inviteText = `Ciao ${selectedMember?.name ?? ''}, ecco il link diretto al calendario condiviso dei Briefing Emergenza/Impianti. Puoi verificare le tue date, confermare la presenza o proporre autonomamente un sostituto: ${personalUrl}`;

  const copyText = async (text: string, which: 'group' | 'personal' | 'invite') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'group') {
        setCopiedGroup(true);
        setTimeout(() => setCopiedGroup(false), 2000);
      } else if (which === 'personal') {
        setCopiedPersonal(true);
        setTimeout(() => setCopiedPersonal(false), 2000);
      } else {
        setCopiedInvite(true);
        setTimeout(() => setCopiedInvite(false), 2000);
      }
    } catch {
      // Clipboard API fallback ignored if denied
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-xl shadow-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-blue-700" aria-hidden="true" />
            <h2 id="share-modal-title" className="text-lg font-semibold text-slate-900">
              Condividi Web App con tutto il gruppo
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi finestra"
            className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <p className="text-sm text-slate-600 leading-relaxed">
            Tutti gli utenti che aprono il link accedono allo stesso calendario condiviso sincronizzato in tempo reale: conferme, sostituzioni autonome e completamenti aggiornano automaticamente il log centrale.
          </p>

          <div className="space-y-2">
            <label className="block text-xs font-medium text-slate-700">
              Link generale condivisibile (tutto il personale)
            </label>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-10 px-3 flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-mono text-slate-700 overflow-hidden">
                <Link2 className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{groupUrl}</span>
              </div>
              <button
                type="button"
                onClick={() => copyText(groupUrl, 'group')}
                className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedGroup ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-400" aria-hidden="true" />
                    <span>Copiato</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copia link</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="pt-5 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between gap-4">
              <label
                htmlFor="share-member-select"
                className="text-xs font-medium text-slate-700"
              >
                Link diretto personalizzato per collega
              </label>
              <select
                id="share-member-select"
                value={selectedMemberId}
                onChange={(e) => setSelectedMemberId(e.target.value)}
                className="h-9 px-3 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={personalUrl}
                aria-label="URL personale del collega"
                className="flex-1 h-10 px-3 text-xs font-mono text-slate-700 bg-slate-50 border border-slate-200 rounded-lg"
              />
              <button
                type="button"
                onClick={() => copyText(personalUrl, 'personal')}
                className="inline-flex items-center gap-1.5 h-10 px-4 text-sm font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPersonal ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    <span>Copiato</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    <span>Copia URL</span>
                  </>
                )}
              </button>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
              <p className="text-xs text-slate-600 leading-relaxed">{inviteText}</p>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => copyText(inviteText, 'invite')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 hover:bg-blue-50 rounded-md transition-colors cursor-pointer"
                >
                  {copiedInvite ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Messaggio copiato</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copia messaggio pronto per WhatsApp / Email</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
