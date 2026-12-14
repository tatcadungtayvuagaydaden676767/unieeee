import type { ReactNode } from 'react';
import { useAuth } from '@/shared/auth/AuthContext';
import { Context, useConversation } from './conversation';
import './tuat.css';

function Conversation({
  account,
  student,
  children,
}: {
  account: string;
  student: boolean;
  children: ReactNode;
}) {
  const conversation = useConversation(account, student);
  return <Context.Provider value={conversation}>{children}</Context.Provider>;
}

export function TuatProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const subject = session?.user.subject ?? '';
  const student = session?.user.roles.includes('STUDENT') ?? false;
  return (
    <Conversation key={subject + ':' + student} account={subject} student={student}>
      {children}
    </Conversation>
  );
}
