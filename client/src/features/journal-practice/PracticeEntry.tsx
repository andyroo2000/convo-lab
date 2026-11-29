import { useState } from 'react';
import JournalConversationComposer from '../journal/JournalConversationComposer';
import type { JournalAnalysis } from '../journal/types';
import PracticeInvitation from './PracticeInvitation';

function hasSavedAnswer(owner: string, root: string, analysis: string) {
  try {
    const key = `convolab:journal-answer:${owner}:${root}:${analysis}:conversation`;
    const draft = JSON.parse(localStorage.getItem(key) ?? 'null');
    return Boolean(draft?.body || draft?.request);
  } catch {
    return true;
  }
}

const PracticeEntry = (props: {
  ownerId: string;
  rootId: string;
  entryId: string;
  analysis: JournalAnalysis;
  onSaved: () => Promise<unknown>;
}) => {
  const { ownerId, rootId, entryId, analysis, onSaved } = props;
  const [legacy, setLegacy] = useState(() => hasSavedAnswer(ownerId, rootId, analysis.id));
  const saved = async () => {
    await onSaved();
    setLegacy(false);
  };
  if (legacy) return <JournalConversationComposer {...props} onSaved={saved} />;
  return <PracticeInvitation ownerId={ownerId} entryId={entryId} analysisId={analysis.id} />;
};
export default PracticeEntry;
