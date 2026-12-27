import React, { useCallback, useEffect, useState } from 'react';
import { UserPlus, Trash2, Users, ShieldCheck, Info } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  inviteBusinessMember,
  listBusinessMembers,
  removeBusinessMember,
} from '../services/storageService';
import type { BusinessMember } from '../types/models';
import { isValidEmail } from '../utils/validation';
import { ConfirmDialog, EmptyState, TableSkeleton } from '../components/UiPrimitives';
import { AppShell } from '../components/AppShell';
import { DEFAULT_PLAN_CONFIGS } from '../utils/formatters';

export function TeamPage() {
  const { business, subscription } = useAuth();
  const toast = useToast();

  const [members, setMembers] = useState<BusinessMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInvite, setShowInvite] = useState(false);
  const [email, setEmail] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [role, setRole] = useState<'admin' | 'staff'>('staff');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BusinessMember | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    if (!business) return;
    setLoading(true);
    try {
      const list = await listBusinessMembers(business.id, business.ownerId);
      setMembers(list);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not load team members.');
    } finally {
      setLoading(false);
    }
  }, [business, toast]);

  useEffect(() => {
    void load();
  }, [load]);

  const currentPlan =
    DEFAULT_PLAN_CONFIGS.find((p) => p.planId === (subscription?.planId || 'free')) ||
    DEFAULT_PLAN_CONFIGS[0];
  const atLimit = members.length >= currentPlan.teamLimit;

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!business) return;
    if (!displayName.trim()) {
      toast.error('Please enter the team member’s name.');
      return;
    }
    if (!isValidEmail(email)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    if (members.some((m) => m.email.toLowerCase() === email.trim().toLowerCase())) {
      toast.error('This email is already in your team list.');
      return;
    }
    if (atLimit) {
      toast.error(`Your ${currentPlan.name} plan allows up to ${currentPlan.teamLimit} member(s).`);
      return;
    }
    setSaving(true);
    try {
      await inviteBusinessMember(business.id, email, displayName, role);
      toast.success('Team invitation record saved.');
      setEmail('');
      setDisplayName('');
      setRole('staff');
      setShowInvite(false);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add team member.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await removeBusinessMember(deleteTarget.id);
      toast.success('Team member removed.');
      setDeleteTarget(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove team member.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppShell
      title="Team"
      subtitle={`${members.length} of ${currentPlan.teamLimit} seats used (${currentPlan.name} plan)`}
      actions={
        <button
          type="button"
          onClick={() => setShowInvite(true)}
          disabled={atLimit}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-[#14243A] dark:bg-[#12A878] text-white text-sm font-semibold hover:bg-[#1D3250] dark:hover:bg-[#0E8E65] disabled:opacity-50 transition-colors"
        >
          <UserPlus className="w-4 h-4" />
          Add member
        </button>
      }
    >
    <div className="space-y-6">

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] px-5 py-4 flex items-start gap-3">
        <Info className="w-4 h-4 text-[#12A878] mt-0.5 shrink-0" />
        <p className="text-xs leading-relaxed text-[#718096] dark:text-slate-400">
          Invitation records are saved directly to your workspace directory with role metadata (<span className="font-semibold text-[#172437] dark:text-slate-200">owner</span>, <span className="font-semibold text-[#172437] dark:text-slate-200">admin</span>, <span className="font-semibold text-[#172437] dark:text-slate-200">staff</span>). Automatic invite email delivery requires an active SMTP / Resend configuration under Integrations.
        </p>
      </div>

      {showInvite && (
        <form
          onSubmit={handleInvite}
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#14243A] dark:text-white">Invite a team member</h2>
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="text-xs font-medium text-[#718096] hover:text-[#14243A] dark:hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Full name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Aarav Sharma"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#172437] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12A878]/30 focus:border-[#12A878]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Work email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@company.in"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#172437] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12A878]/30 focus:border-[#12A878]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#172437] dark:text-slate-300 mb-1.5">
                Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as 'admin' | 'staff')}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0B1220] px-3.5 py-2 text-sm text-[#172437] dark:text-white focus:outline-none focus:ring-2 focus:ring-[#12A878]/30 focus:border-[#12A878]"
              >
                <option value="staff">Staff — Create & view records</option>
                <option value="admin">Admin — Manage billing & settings</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowInvite(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-sm font-medium text-[#172437] dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#12A878] hover:bg-[#0E8E65] text-white text-sm font-semibold disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : 'Save invitation'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <TableSkeleton rows={4} />
      ) : members.length === 0 ? (
        <EmptyState
          icon={<Users className="w-5 h-5" />}
          title="No team members yet"
          description="Add accountants, managers, or staff records to prepare your workspace for multi-user access."
          actionLabel="Add member"
          onAction={() => setShowInvite(true)}
        />
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[600px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-[#718096] dark:text-slate-400">
                <th className="px-5 py-3.5">Member</th>
                <th className="px-5 py-3.5">Email</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
              {members.map((member) => {
                const isOwner = member.role === 'owner';
                return (
                  <tr key={member.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors">
                    <td className="px-5 py-3.5 font-semibold text-[#14243A] dark:text-white">
                      {member.displayName}
                    </td>
                    <td className="px-5 py-3.5 text-[#718096] dark:text-slate-400">{member.email}</td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold capitalize text-[#172437] dark:text-slate-200">
                        {isOwner && <ShieldCheck className="w-3.5 h-3.5 text-[#12A878]" />}
                        {member.role}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#718096] dark:text-slate-400 capitalize">
                      {member.status === 'active' ? (
                        <span className="text-[#0E8E65] dark:text-[#34D399] font-semibold">Active</span>
                      ) : (
                        <span className="text-[#C27803] dark:text-[#FBBF24] font-semibold">Pending invite</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {!isOwner ? (
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(member)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#E45858] hover:underline"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Remove
                        </button>
                      ) : (
                        <span className="text-xs text-[#718096] dark:text-slate-500">Workspace owner</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#111A2B] p-6">
        <h2 className="text-sm font-bold text-[#14243A] dark:text-white mb-4">Role permissions overview</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-xs text-[#718096] dark:text-slate-400">
          <div>
            <p className="font-semibold text-[#14243A] dark:text-white mb-1">Owner</p>
            <p className="leading-relaxed">Full access to invoices, customers, payments, settings, billing, team roles, and workspace exports.</p>
          </div>
          <div>
            <p className="font-semibold text-[#14243A] dark:text-white mb-1">Admin</p>
            <p className="leading-relaxed">Manage day-to-day billing, reports, reminders, catalog items, and expense records.</p>
          </div>
          <div>
            <p className="font-semibold text-[#14243A] dark:text-white mb-1">Staff</p>
            <p className="leading-relaxed">Create invoices, update customer records, and review expense entries without billing access.</p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove team member?"
        description={`Remove ${deleteTarget?.displayName || 'this member'} (${deleteTarget?.email || ''}) from your workspace directory?`}
        confirmLabel="Remove member"
        destructive
        loading={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleRemove}
      />
    </div>
    </AppShell>
  );
}
