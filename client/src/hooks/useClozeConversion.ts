import { useEffect, useRef, useState } from 'react';
import { ulid } from 'ulid';
import {
  applyClozeConversion,
  previewClozeConversion,
  type ClozeConversionDefinition,
  type ClozeConversionPlan,
} from '../lib/clozeConversionApi';
import {
  pendingClozeConversions,
  rejectClozeConversion,
  removeClozeConversion,
  storeClozeConversion,
  type PendingClozeConversion,
} from '../lib/clozeConversionStorage';

export default function useClozeConversion(owner: string, onConverted: (id: string) => void) {
  const [pending, setPending] = useState<PendingClozeConversion | null>(null);
  const [plan, setPlan] = useState<ClozeConversionPlan | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const active = useRef(false);
  const running = useRef(false);
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  useEffect(() => {
    active.current = true;
    try {
      setPending(pendingClozeConversions(owner)[0] ?? null);
      setLoaded(true);
    } catch (failure) {
      setError(String(failure));
    }
    return () => {
      active.current = false;
    };
  }, [owner]);
  const ensureCurrent = () => {
    if (!active.current || currentOwner.current !== owner)
      throw new Error('The study account changed.');
  };
  const run = async (operation: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError(null);
    try {
      ensureCurrent();
      await operation();
    } catch (failure) {
      if (active.current && currentOwner.current === owner)
        setError(failure instanceof Error ? failure.message : String(failure));
    } finally {
      running.current = false;
      if (active.current && currentOwner.current === owner) setBusy(false);
    }
  };
  const preview = async (saved: PendingClozeConversion) => {
    storeClozeConversion(owner, saved);
    setPending(saved);
    const response = await previewClozeConversion(saved.id, saved.definition);
    ensureCurrent();
    if (
      response.plan.id !== saved.id ||
      response.plan.definition.targetId !== saved.definition.targetId
    )
      throw new Error('The conversion response did not match this preview.');
    setPlan(response.plan);
  };
  const submit = async (
    saved: PendingClozeConversion,
    receipt: NonNullable<PendingClozeConversion['receipt']>
  ) => {
    try {
      return await applyClozeConversion(saved.id, receipt);
    } catch (failure) {
      ensureCurrent();
      const rejected = rejectClozeConversion(owner, saved, failure);
      if (rejected) setPending(rejected);
      throw failure;
    }
  };
  const apply = async (saved: PendingClozeConversion) => {
    const submitted = {
      ...saved,
      receipt: saved.receipt ?? {
        previewId: ulid().toLowerCase(),
        previewedAt: new Date().toISOString(),
      },
    };
    storeClozeConversion(owner, submitted);
    setPending(submitted);
    setPlan(null);
    const response = await submit(submitted, submitted.receipt);
    ensureCurrent();
    if (response.plan.id !== submitted.id || response.target.id !== submitted.definition.targetId)
      throw new Error('The conversion response did not match the selected word.');
    if (!response.plan.appliedAt) throw new Error('The conversion has not been applied.');
    removeClozeConversion(owner, submitted.id, true);
    onConverted(response.target.id);
  };
  return {
    pending,
    plan,
    busy,
    error,
    loaded,
    start: (definition: ClozeConversionDefinition) =>
      run(() => preview({ id: ulid().toLowerCase(), definition })),
    retry: () => pending && run(() => (pending.receipt ? apply(pending) : preview(pending))),
    apply: () => pending && plan && run(() => apply(pending)),
    reset: () =>
      run(async () => {
        if (pending) removeClozeConversion(owner, pending.id);
        setPending(null);
        setPlan(null);
      }),
  };
}
