import React, { useState } from 'react';
import { Sparkles, ShieldCheck, CheckCircle2, ArrowRight } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useApp } from '../context/AppContext';

export function OnboardingModal() {
  const { user, refreshUser, refreshBadges, showToast } = useApp();
  const [step, setStep] = useState(1);
  const [name, setName] = useState(user?.name || 'Aarav');
  const [timezone, setTimezone] = useState(user?.timezone || 'Asia/Kolkata');
  const [currency, setCurrency] = useState(user?.currency || 'INR');
  const [reminderDays, setReminderDays] = useState(user?.reminder_days_default ?? 3);
  const [saving, setSaving] = useState(false);

  if (!user || user.onboarding_completed === 1) return null;

  const completeOnboarding = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiFetch('/api/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          name: name.trim() || 'Aarav',
          timezone,
          currency,
          reminder_days_default: Number(reminderDays),
        }),
      });
      await Promise.all([refreshUser(), refreshBadges()]);
      showToast('Welcome to LifePilot AI! Your demo workspace is ready.');
    } catch (err: any) {
      showToast(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#202923]/30 backdrop-blur-[3px]">
      <div className="w-full max-w-lg bg-white border border-[#E8EEE9] rounded-[20px] shadow-card overflow-hidden">
        <div className="px-6 py-5 bg-[#EFF8F2]/70 border-b border-[#E8EEE9] flex items-center gap-3">
          <div className="w-10 h-10 rounded-[12px] bg-[#25866B] text-white flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-[#202923]">Welcome to LifePilot AI</h2>
            <p className="text-xs text-[#77827B]">Less life admin. More life.</p>
          </div>
        </div>

        {step === 1 ? (
          <div className="p-6 space-y-4">
            <p className="text-sm text-[#202923] leading-relaxed">
              LifePilot AI helps you stay on top of bills, subscriptions, renewals, documents, bookings, travel, and groceries—all from one calm workspace.
            </p>
            <div className="space-y-2.5">
              {[
                { icon: Sparkles, title: 'Natural-Language Assistant', desc: 'Just tell LifePilot what you need in plain English.' },
                { icon: ShieldCheck, title: 'Human Approval First', desc: 'Payments, cancellations, and form submissions always ask for your explicit approval.' },
                { icon: CheckCircle2, title: 'Sample Workspace Ready', desc: 'Explore with clearly labeled Sample records, or clear them anytime in Settings.' },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.title} className="flex items-start gap-3 p-3 rounded-[12px] bg-[#F8FAF8] border border-[#E8EEE9]">
                    <Icon className="w-4 h-4 text-[#25866B] mt-0.5 shrink-0" />
                    <div>
                      <div className="text-xs font-semibold text-[#202923]">{item.title}</div>
                      <div className="text-xs text-[#77827B] mt-0.5">{item.desc}</div>
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setStep(2)} className="lp-btn-primary">
                Personalize Preferences <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={completeOnboarding} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-medium mb-1">What should we call you?</label>
              <input value={name} onChange={(e) => setName(e.target.value)} className="lp-input" required />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium mb-1">Timezone</label>
                <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="lp-input">
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="America/New_York">America/New_York (EST)</option>
                  <option value="Europe/London">Europe/London (GMT)</option>
                  <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Currency</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)} className="lp-input">
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                  <option value="GBP">GBP (£)</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Default Reminder Lead Time (days before due)</label>
              <input
                type="number"
                min={1}
                max={30}
                value={reminderDays}
                onChange={(e) => setReminderDays(Number(e.target.value))}
                className="lp-input"
              />
            </div>
            <div className="flex items-center justify-between pt-2">
              <button type="button" onClick={() => setStep(1)} className="lp-btn-outline">
                Back
              </button>
              <button type="submit" disabled={saving} className="lp-btn-primary">
                {saving ? 'Setting up...' : 'Launch LifePilot AI'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
