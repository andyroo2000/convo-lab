import { useEffect, type ReactNode } from 'react';
import { useLocation } from 'react-router-dom';
import keyboardDocumentPrefixes from '../../config/keyboardDocumentPrefixes.json';

const isWritingDocument = (path: string) =>
  keyboardDocumentPrefixes.some((prefix) => path === prefix || path.startsWith(`${prefix}/`));
const writingDocument = isWritingDocument(window.location.pathname);

// Cross-origin isolation is a document policy, not a client-side route setting.
// The static server uses the same prefixes. Only reload when the policy changes
// so Journal, Learn and settings can share the running keyboard.
const JournalDocumentBoundary = ({ children }: { children: ReactNode }) => {
  const location = useLocation();
  const changingDocument = writingDocument !== isWritingDocument(location.pathname);
  useEffect(() => {
    if (changingDocument) window.location.replace(window.location.href);
  }, [changingDocument, location.key]);
  return changingDocument ? null : children;
};
export default JournalDocumentBoundary;
