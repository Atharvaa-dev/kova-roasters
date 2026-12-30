import { createContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';

export const ReservationDraft = createContext([]);

// Keep guest contact details in memory only during the reservation and sign-in flow.
export function ReservationDraftProvider({ children }) {
  const { pathname } = useLocation();
  const [draft, setDraft] = useState(null);
  useEffect(() => {
    if (!['/reserve', '/login', '/register'].includes(pathname)) setDraft(null);
  }, [pathname]);

  return (
    <ReservationDraft.Provider value={[draft, setDraft]}>
      {children}
    </ReservationDraft.Provider>
  );
}
