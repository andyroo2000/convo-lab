import { createContext, useContext, useState, type ReactNode, type RefCallback } from 'react';
import { createPortal } from 'react-dom';

const Mount = createContext<RefCallback<HTMLDivElement> | null>(null);
const Host = createContext<HTMLDivElement | null>(null);

export const StudyActionProvider = ({ children }: { children: ReactNode }) => {
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  return (
    <Mount.Provider value={setHost}>
      <Host.Provider value={host}>{children}</Host.Provider>
    </Mount.Provider>
  );
};

export const StudyActionSlot = () => {
  const mount = useContext(Mount);
  return <div ref={mount} />;
};

export const StudyCardActions = ({ children }: { children: ReactNode }) => {
  const mount = useContext(Mount);
  const host = useContext(Host);
  // The standalone rotating review has no session toolbar.
  if (!mount) {
    return (
      <div className="relative z-10 mx-auto flex w-full max-w-[680px] justify-end">{children}</div>
    );
  }
  return host ? createPortal(children, host) : null;
};
